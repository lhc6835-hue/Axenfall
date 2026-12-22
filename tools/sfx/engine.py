"""Small offline mixer for the game's sound effects: find a recording, cut / pitch / filter it, stack a few
of them (plus a little synthesis) and write one trimmed, loudness-matched mp3. numpy + ffmpeg only."""
import os, re, subprocess, functools
import numpy as np

SR = 44100
ROOTS = {}   # alias -> directory
INDEX = {}   # alias -> {normalised stem: path}
USED = {}    # output name -> set of source paths


def norm(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())


def add_root(alias, path):
    INDEX[alias] = {}
    for d, _, fs in os.walk(path):
        for f in sorted(fs):
            stem, ext = os.path.splitext(f)
            if ext.lower() in ('.wav', '.ogg', '.mp3', '.flac'):
                k = norm(stem)
                # a .wav beats an .ogg of the same name
                if k not in INDEX[alias] or ext.lower() == '.wav':
                    INDEX[alias][k] = os.path.join(d, f)


@functools.lru_cache(maxsize=None)
def load(key):
    alias, stem = key.split('/', 1)
    path = INDEX[alias].get(norm(stem))
    if not path:
        raise KeyError(key)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    pk = np.max(np.abs(x)) if len(x) else 0
    if pk <= 0:
        raise ValueError('silent ' + key)
    x = x / pk
    # start on the sound itself, not on the silence in front of it
    i = int(np.argmax(np.abs(x) > 0.012))
    return x[max(0, i - 40):]


def filt(x, lp=None, hp=None):
    n = len(x)
    if n < 8:
        return x
    m = n + 2048
    X = np.fft.rfft(x, m)
    f = np.fft.rfftfreq(m, 1 / SR)
    H = np.ones_like(f)
    if lp:
        H /= np.sqrt(1 + (f / lp) ** 6)
    if hp:
        H /= np.sqrt(1 + (hp / np.maximum(f, 1e-3)) ** 6)
    return np.fft.irfft(X * H, m)[:n]


def rate(x, r):
    if r == 1:
        return x
    if r > 1:
        x = filt(x, lp=min(20000, 20000 / r))
    n = int(len(x) / r)
    return np.interp(np.arange(n) * r, np.arange(len(x)), x)


def fade(x, fi, fo):
    x = x.copy()
    a, b = min(len(x), int(fi * SR)), min(len(x), int(fo * SR))
    if a:
        x[:a] *= np.linspace(0, 1, a)
    if b:
        x[-b:] *= np.linspace(1, 0, b) ** 1.6
    return x


class Layer:
    def __init__(self, x, g, at, src=None):
        self.x, self.g, self.at, self.src = x, g, at, src


def S(key, g=1.0, r=1.0, at=0.0, ss=0.0, d=None, lp=None, hp=None, fi=0.001, fo=0.04, rev=False, bend=None):
    """a recording: gain, playback rate, start time, skip-in, length, filters, fades, reversed, pitch bend to a rate"""
    x = load(key)
    if ss:
        x = x[int(ss * SR):]
    if rev:
        x = x[::-1]
    if bend:
        n = int(len(x) / ((r + bend) / 2))
        pos = np.cumsum(np.linspace(r, bend, n))
        x = np.interp(pos[pos < len(x) - 1], np.arange(len(x)), x)
    else:
        x = rate(x, r)
    if d:
        x = x[:int(d * SR)]
    if lp or hp:
        x = filt(x, lp, hp)
    pk = np.max(np.abs(x)) or 1
    return Layer(fade(x / pk, fi, fo), g, at, INDEX[key.split('/')[0]][norm(key.split('/', 1)[1])])


def rng(seed):
    return np.random.default_rng(seed)


def env(n, a, dec, curve=1.0):
    t = np.arange(n) / SR
    e = np.exp(-t / dec) ** curve
    k = int(a * SR)
    if k:
        e[:k] *= np.linspace(0, 1, k)
    return e


def T(f0, f1=None, d=0.3, g=1.0, at=0.0, a=0.002, dec=None, wave='sin', vib=0, vibr=30, fo=0.03):
    """a tone gliding from f0 to f1"""
    n = int(d * SR)
    t = np.arange(n) / SR
    f = f0 * (f1 / f0) ** (t / d) if f1 else np.full(n, float(f0))
    if vib:
        f = f * (1 + vib * np.sin(2 * np.pi * vibr * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = {'sin': np.sin(ph), 'tri': 2 / np.pi * np.arcsin(np.sin(ph)), 'saw': 2 * ((ph / (2 * np.pi)) % 1) - 1, 'sq': np.tanh(4 * np.sin(ph))}[wave]
    return Layer(fade(x * env(n, a, dec or d / 3), 0, fo), g, at)


def B(freqs, d=1.0, g=1.0, at=0.0, dec=0.4, det=0.003, seed=1, a=0.001):
    """struck bell / glass: partials that die at their own speed"""
    n = int(d * SR)
    t = np.arange(n) / SR
    q = rng(seed)
    x = np.zeros(n)
    for i, f in enumerate(freqs):
        dk = dec / (1 + 0.55 * i)
        for s in (-1, 1):
            x += np.sin(2 * np.pi * f * (1 + s * det) * t + q.uniform(0, 6.28)) * np.exp(-t / dk) / (1 + 0.6 * i)
    k = max(1, int(a * SR))
    x[:k] *= np.linspace(0, 1, k)
    return Layer(fade(x / np.max(np.abs(x)), 0, 0.05), g, at)


def N(d=0.3, g=1.0, at=0.0, lp=None, hp=None, a=0.002, dec=None, seed=1, sweep=None, am=0, amr=30):
    """noise; sweep=(from, to) moves a band through it; am makes it flutter"""
    n = int(d * SR)
    x = rng(seed).standard_normal(n)
    t = np.arange(n) / SR
    if sweep:
        # a resonant band whose centre glides
        f = sweep[0] * (sweep[1] / sweep[0]) ** (t / d)
        w = 2 * np.pi * f / SR
        y = np.zeros(n)
        lo = bp = 0.0
        q = 0.55
        for i in range(n):
            k = min(1.2, w[i])
            lo += k * bp
            hi = x[i] - lo - q * bp
            bp += k * hi
            y[i] = bp
        x = y
    if lp or hp:
        x = filt(x, lp, hp)
    x = x / np.max(np.abs(x))
    if am:
        x = x * (1 - am + am * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * amr * t))))
    return Layer(fade(x * env(n, a, dec or d / 3), 0, 0.03), g, at)


def crackle(d=0.3, g=1.0, at=0.0, rate_=90, hp=1500, dec=None, seed=1):
    """random sparks: short clicks of very different size"""
    n = int(d * SR)
    q = rng(seed)
    x = np.zeros(n)
    for _ in range(max(1, int(d * rate_))):
        i = q.integers(0, max(1, n - 400))
        m = q.integers(30, 380)
        x[i:i + m] += q.standard_normal(m)[: n - i] * np.exp(-np.arange(m) / (m / 4)) * q.uniform(0.1, 1) ** 2
    x = filt(x, hp=hp)
    return Layer(fade(x / np.max(np.abs(x)) * env(n, 0, dec or d), 0, 0.03), g, at)


def loud(x):
    """peak short-term loudness: rms of the loudest 60 ms, with the lows and extreme highs weighed down like the ear does"""
    y = filt(np.pad(x, (0, 200)), lp=9000, hp=180)
    w = int(0.06 * SR)
    if len(y) < w:
        y = np.pad(y, (0, w - len(y)))
    c = np.cumsum(np.concatenate([[0], y ** 2]))
    return float(np.sqrt(np.max(c[w:] - c[:-w]) / w))


def snap_to(x, snap):
    """cut the run-up so the body of the sound arrives `snap` seconds after it is triggered"""
    w = int(0.005 * SR)
    e = np.convolve(x ** 2, np.ones(w) / w, 'same')
    i = int(np.argmax(e > e.max() * 0.4))
    cut = i - int(snap * SR)
    return fade(x[cut:], 0.004, 0) if cut > 0 else x


def presence(x):
    """deep sounds vanish on a phone speaker: give those some overtones it can play"""
    hi, al = filt(x, hp=380), np.sqrt(np.mean(x ** 2)) or 1
    k = np.sqrt(np.mean(hi ** 2)) / al
    if k > 0.4:
        return x
    pk = np.max(np.abs(x)) or 1
    od = filt(np.tanh(5 * x / pk), lp=2600, hp=320)
    od /= np.sqrt(np.mean(od ** 2)) or 1
    return x + od * al * (0.5 - k)


def mix(name, layers, d=None, fo=0.06, room=None, drive=1.0, lvl=0.2, lp=None, hp=30, snap=None):
    n = max(int(l.at * SR) + len(l.x) for l in layers)
    if room:
        n += int(room[1] * SR)
    x = np.zeros(n)
    USED[name] = {l.src for l in layers if l.src}
    for l in layers:
        i = int(l.at * SR)
        x[i:i + len(l.x)] += l.x * l.g
    if room:
        # (amount, seconds): a short bright-to-dark tail
        amt, sec = room
        m = int(sec * SR)
        ir = rng(7).standard_normal(m) * np.exp(-np.arange(m) / (m / 5.5))
        ir = filt(ir, lp=5200, hp=250)
        ir /= np.sqrt(np.sum(ir ** 2))
        k = n + m
        x = x + amt * np.fft.irfft(np.fft.rfft(x, k) * np.fft.rfft(ir, k), k)[:n]
    x = filt(x, lp, hp)
    if snap is not None:
        x = snap_to(x, snap)
    x = presence(x)
    x = x / (np.max(np.abs(x)) or 1)
    if drive != 1:
        x = np.tanh(x * drive) / np.tanh(drive)
    if d:
        x = x[:int(d * SR)]
    # drop the inaudible tail
    e = np.max(np.abs(x)) * 0.004
    last = len(x) - int(np.argmax(np.abs(x[::-1]) > e))
    x = fade(x[:last], 0.0005, min(fo, len(x) / SR / 2))
    x = x * (lvl / (loud(x) or 1))
    # peaks fold over softly instead of clipping
    over = np.abs(x) > 0.8
    x[over] = np.sign(x[over]) * (0.8 + 0.12 * np.tanh((np.abs(x[over]) - 0.8) / 0.12))
    return x


def write(path, x):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-q:a', '6', path],
                   input=x.astype(np.float32).tobytes(), check=True)
