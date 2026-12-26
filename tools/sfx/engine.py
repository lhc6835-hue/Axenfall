"""Small offline mixer for the game's sound effects: find a recording, cut / pitch / filter it, stack a few
of them and write one trimmed, loudness-matched mp3. numpy + ffmpeg only."""
import json, os, re, subprocess, functools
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


def S(key, g=1.0, r=1.0, at=0.0, ss=0.0, d=None, lp=None, hp=None, fi=0.001, fo=0.04, rev=False, bend=None, dec=None):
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
    if dec:
        x = x * np.exp(-np.arange(len(x)) / SR / dec)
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


CAST = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cast.json'))) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cast.json')) else {}


def sig(kind, args, kw):
    """what a described layer sounds like, without how loud or when"""
    return kind + json.dumps([[round(a, 4) if isinstance(a, float) else a for a in args], {k: v for k, v in sorted(kw.items()) if k not in ('g', 'at', 'seed')}], separators=(',', ':'))


def wanted(kind, args, kw, g, at):
    """the recordings cast.py chose for this description, laid over each other"""
    parts = [S(c['key'], c.get('g', 1), c.get('r', 1), c.get('at', 0), c.get('ss', 0), c.get('d'), c.get('lp'), c.get('hp'), c.get('fi', .001), c.get('fo', .04), dec=c.get('dec')) for c in CAST[sig(kind, args, kw)]]
    n = max(int(p.at * SR) + len(p.x) for p in parts)
    x = np.zeros(n)
    for p in parts:
        i = int(p.at * SR)
        x[i:i + len(p.x)] += p.x * p.g
    return Layer(x / (np.max(np.abs(x)) or 1), g, at, [p.src for p in parts])


# These four used to be oscillators. Now they only describe a layer, and cast.json names the recording that plays it.
def T(f0, f1=None, d=0.3, g=1.0, at=0.0, **kw):
    """a tone gliding from f0 to f1"""
    return wanted('T', [f0, f1 or f0, d], kw, g, at)


def B(freqs, d=1.0, g=1.0, at=0.0, **kw):
    """something struck that rings: bell, glass, bar"""
    return wanted('B', [list(freqs), d], kw, g, at)


def N(d=0.3, g=1.0, at=0.0, **kw):
    """a rush of air or grit"""
    return wanted('N', [d], kw, g, at)


def crackle(d=0.3, g=1.0, at=0.0, **kw):
    """sparks"""
    return wanted('C', [d], kw, g, at)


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
    USED[name] = {p for l in layers for p in (l.src if isinstance(l.src, list) else [l.src]) if p}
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
