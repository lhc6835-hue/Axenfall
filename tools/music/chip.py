"""World Arcade's music: our own tunes, played by the voices of an old console (pulse, triangle, saw, noise) with a wide,
clean mix around them.

    blocks   stage 1, the block factory: a driving march in D minor that opens into F major
    press    the block press: slow iron, low riffs, hammers on the beat
    tetra    the piece that is all seven: fast, seven short turns, each in another mood
    maze     stage 2, the neon maze: a sly walk in E minor over a hopping bass, that finds its way out into G major
    lock     the triple bolt: clockwork in G minor, with bars where everything stops dead
    laby     the labyrinth: a chase in B minor whose turns keep landing in other keys
    palace   stage 3, the pinball palace: a swinging show tune in C with a walking bass
    chrome   the great bumper: quick and bright in E minor, always off the wall again
    jackpot  the last machine: brass in F minor whose stake is raised by a semitone
    over     stage 4, the last screen: the three stages' tunes meet over timpani and a choir, D minor
    zero     the counter: choir, brass and bells in C minor, a scale that counts down, and a last round a semitone up

    python3 tools/music/chip.py blocks|press|tetra|maze|lock|laby|palace|chrome|jackpot|over|zero OUT.wav        needs: numpy

A section is a chord a bar (or two, 'Dm/Bb') and a melody; the players below make their parts from those.
"""
import sys, wave
import numpy as np

SR = 44100
PC = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
Q = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'dim': (0, 3, 6), 'sus': (0, 5, 7), 'maj7': (0, 4, 7, 11)}
rng = np.random.default_rng(11)


def pitch(n):
    return PC[n[:-1]] + 12 * (int(n[-1]) + 1)


def tune(text):
    out, bars = [], [b for b in text.replace('\n', ' | ').split('|') if b.strip()]
    for b in bars:
        s = 0
        for w in b.split():
            n, _, d = w.partition(':')
            d = float(d or 1)
            out.append((None if n == 'r' else pitch(n), d))
            s += d
        assert abs(s - 4) < 1e-6, (b, s)
    return out


def chord(c):
    root = c[:2] if c[:2] in PC else c[0]
    return PC[root], [(PC[root] + i) % 12 for i in Q[c[len(root):]]]


# ---------------------------------------------------------------- voices
def blep(ph, dp):
    o = np.zeros_like(ph)
    a = ph < dp
    t = ph[a] / dp[a]
    o[a] = t + t - t * t - 1
    b = ph > 1 - dp
    t = (ph[b] - 1) / dp[b]
    o[b] = t * t + t + t + 1
    return o


def osc(kind, f, n, duty=.5, vib=0., slide=0.):
    t = np.arange(n) / SR
    fr = np.full(n, float(f))
    if vib:
        fr *= 2 ** (vib / 1200 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - .16) * 5, 0, 1))
    if slide:
        fr *= 2 ** (slide / 12 * np.exp(-t * 60))
    dp = fr / SR
    ph = (np.cumsum(dp) + rng.random()) % 1
    if kind == 'tri':
        return 4 * np.abs(ph - .5) - 1
    if kind == 'sin':
        return np.sin(2 * np.pi * ph)
    if kind == 'saw':
        return 2 * ph - 1 - blep(ph, dp)
    return np.where(ph < duty, 1., -1.) + blep(ph, dp) - blep((ph + 1 - duty) % 1, dp) - (2 * duty - 1)


def adsr(n, a=.003, d=.08, s=.6, r=.03):
    t = np.arange(n) / SR
    e = np.minimum(t / a, 1) * (s + (1 - s) * np.exp(-t / d))
    k = min(n, int(r * SR))
    e[n - k:] *= np.linspace(1, 0, k)
    return e


def lp(x, fc):
    """a gentle low-pass, done in the spectrum"""
    X = np.fft.rfft(x, axis=0)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    g = 1 / np.sqrt(1 + (f / fc) ** 4)
    return np.fft.irfft(X * (g[:, None] if x.ndim == 2 else g), len(x), axis=0)


def hp(x, fc):
    return x - lp(x, fc)


# ---------------------------------------------------------------- drums
def kick(big=False):
    n = int((.42 if big else .24) * SR)
    t = np.arange(n) / SR
    f = 46 + (190 if big else 150) * np.exp(-t * 34)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (8 if big else 14))
    return np.tanh(x * 1.7) + rng.normal(0, 1, n) * np.exp(-t * 420) * .25


def snare(big=False):
    n = int((.34 if big else .2) * SR)
    t = np.arange(n) / SR
    x = hp(rng.normal(0, 1, n), 900) * np.exp(-t * (13 if big else 22)) * .75
    return x + np.sin(2 * np.pi * np.cumsum(170 + 90 * np.exp(-t * 50)) / SR) * np.exp(-t * 22) * .8


def hat(open_=False):
    n = int((.2 if open_ else .045) * SR)
    t = np.arange(n) / SR
    return hp(np.sign(np.sin(2 * np.pi * 5400 * t) + np.sin(2 * np.pi * 8130 * t)) * .4 + rng.normal(0, .7, n), 6500) * np.exp(-t * (18 if open_ else 95))


def clank():
    """a hammer on a plate"""
    n = int(.5 * SR)
    t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * t + i) * np.exp(-t * (9 + i * 3)) for i, f in enumerate((311, 507, 822, 1243, 1987)))
    return x * .32 + hp(rng.normal(0, 1, n), 2000) * np.exp(-t * 70) * .5


def tom(f):
    n = int(.26 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(f * (1 + .7 * np.exp(-t * 26))) / SR) * np.exp(-t * 13)


class Song:
    def __init__(self, bpm, bars):
        self.beat = 60 / bpm
        self.n = int(bars * 4 * self.beat * SR)
        self.ch = {}
        self.bar = 0

    def put(self, name, at, x, g=1., pan=0.):
        """at in beats from the start; what runs past the end comes in again at the start, so the loop has no seam"""
        b = self.ch.setdefault(name, np.zeros((self.n, 2)))
        i = np.arange(len(x)) + int(at * self.beat * SR)
        i %= self.n
        a = (pan + 1) * np.pi / 4
        b[i, 0] += x * g * np.cos(a) * 1.414
        b[i, 1] += x * g * np.sin(a) * 1.414

    def note(self, name, at, d, p, kind='pulse', g=1., pan=0., duty=.5, vib=0., slide=0., env=(.003, .08, .6, .03), det=0.):
        n = int(d * self.beat * SR)
        f = 440 * 2 ** ((p - 69 + det / 100) / 12)
        self.put(name, at, osc(kind, f, n, duty, vib, slide) * adsr(n, *env), g, pan)

    # one stretch of music: `chords` one a bar, `mel` as text or None, `o`: how each player plays
    def section(self, chords, mel=None, **o):
        bars, t0 = len(chords), self.bar * 4
        half = []
        for c in chords:
            two = c.split('/')
            half += [chord(two[0]), chord(two[-1])]
        at = lambda b: half[int(b // 2) % len(half)]
        # ---- lead: two voices a hair apart, a third under them, an octave above when it counts
        if mel:
            b, duty = 0., o.get('duty', .25)
            for p, d in tune(mel):
                if p is not None:
                    p += o.get('up', 0)
                    L = max(.12, d * .94)
                    for s in (-1, 1):
                        self.note('lead', t0 + b, L, p, 'pulse', .5, s * .22, duty, 14 if d >= 1 else 0, -1 if d >= 1 else 0, (.003, .16, .62, .04), s * 5)
                    if o.get('third'):
                        r, pcs = at(b)
                        q = next((p - k for k in range(3, 10) if (p - k) % 12 in pcs), None)
                        if q:
                            self.note('harm', t0 + b, L, q, 'pulse', .5, .45, .125, 10 if d >= 1 else 0, 0, (.004, .14, .5, .04))
                    if o.get('high'):
                        self.note('harm', t0 + b, L, p + 12, 'tri', .5, -.4, vib=12 if d >= 1 else 0, env=(.004, .2, .5, .05))
                b += d
        # ---- arpeggio: sixteenths running through the chord
        k = o.get('arp')
        if k:
            shape = {'up': (0, 1, 2, 3), 'wave': (0, 2, 1, 3, 2, 4, 3, 1), 'gate': (0, 0, 2, 0, 3, 0, 2, 1), 'fall': (4, 3, 2, 1)}[k]
            for i in range(bars * 16):
                if k == 'gate' and i % 8 in (1, 5):
                    continue
                r, pcs = at(i / 4)
                v = shape[i % len(shape)]
                p = 60 + o.get('arpup', 0) + pcs[v % len(pcs)] + 12 * (v // len(pcs))
                self.note('arp', t0 + i / 4, .24, p, 'pulse', .8 if i % 4 == 0 else .55, .55 if i & 1 else -.55, .125, env=(.002, .05, .25, .02))
        # ---- bass
        k = o.get('bass', 'eight')
        for i in range(bars * 8) if k else ():
            r, pcs = at(i / 2)
            p = 36 + (r if r < 8 else r - 12)
            if k == 'eight':
                q, d = p + (12 if i % 2 else 0), .46
            elif k == 'drive':
                q, d = p + (0, 0, 12, 0, 0, 12, 7, 12)[i % 8], .44
            elif k == 'riff':
                q = o['riff'][i % len(o['riff'])]
                if q is None:
                    continue
                q, d = p + q, .47
            else:
                if i % 8:
                    continue
                q, d = p, 3.9
            self.note('bass', t0 + i / 2, d, q, 'saw', .55, 0, env=(.003, .12, .55, .02))
            self.note('bass', t0 + i / 2, d, q, 'tri', .9, 0, env=(.003, .2, .8, .02))
            self.note('sub', t0 + i / 2, d, p, 'sin', .8, 0, env=(.004, .3, .8, .03))
        # ---- a soft bed under it all
        if o.get('pad'):
            for h in range(bars * 2):
                r, pcs = half[h]
                for j, c in enumerate(pcs):
                    p = 48 + c + (12 if c < 5 else 0)
                    for s in (-1, 1):
                        self.note('pad', t0 + h * 2, 2.04, p, 'saw', .4, s * .8, env=(.09, 1, .9, .12), det=s * 9 + j)
        # ---- drums, sixteen steps a bar
        kits = {
            'four': ('x...x...x...x...', '....s.......s...', 'h.h.h.h.h.h.h.o.'),
            'rush': ('x..x..x.x..x..x.', '....s.......s..s', 'hhhhhhhhhhhhhhoh'),
            'half': ('x.......x.x.....', '........s.......', 'h...h...h...h...'),
            'iron': ('X.....x.X.......', '....c.......c...', 'h.h.h.h.h.h.h.h.'),
            'iron2': ('X..x..x.X..x..x.', '....C.......C.c.', 'hhhhhhhhhhhhhhhh'),
            'tick': ('................', '................', 'h...h...h.h.h...'),
        }
        k = o.get('drums')
        for b in range(bars) if k else ():
            kk, ss, hh = kits[k]
            fill = o.get('fill', True) and b == bars - 1
            for i in range(16):
                T = t0 + b * 4 + i / 4
                if fill and i >= 8:
                    if k == 'tick' and i < 12:
                        continue
                    self.put('drum', T, snare() if i % 3 else tom(220 - (i - 8) * 14), .45 + (i - 8) * .05, (i - 12) * .08)
                    if i % 4 == 0:
                        self.put('drum', T, kick(), 1)
                    continue
                if kk[i] != '.':
                    self.put('drum', T, kick(kk[i] == 'X'), 1.1 if kk[i] == 'X' else 1)
                if ss[i] in 'sS':
                    self.put('drum', T, snare(), .72 if i % 4 == 0 else .4)
                elif ss[i] in 'cC':
                    self.put('drum', T, snare(True), .55)
                    self.put('metal', T, clank(), .8 if ss[i] == 'C' else .6, -.25)
                if hh[i] in 'ho':
                    self.put('hat', T, hat(hh[i] == 'o'), .5 if i % 4 == 0 else .3, .3)
        if o.get('crash', True):
            n = int(1.6 * SR)
            t = np.arange(n) / SR
            self.put('hat', t0, hp(rng.normal(0, 1, n), 3800) * np.exp(-t * 3.4), .4, -.2)
        self.bar += bars

    def echo(self, name, beats, fb, wet, cross=True):
        x = self.ch[name]
        d, y, g = int(beats * self.beat * SR), x.copy(), wet
        for i in range(1, 6):
            z = np.roll(x, d * i, axis=0)
            if cross and i % 2:
                z = z[:, ::-1]
            y += lp(z, 5200 - i * 500) * g
            g *= fb
        self.ch[name] = y

    def mix(self, levels, path):
        out = np.zeros((self.n, 2))
        env = np.ones(self.n)
        # everything but the drums steps back a little for each kick
        if 'drum' in self.ch:
            k = np.abs(self.ch['drum']).max(1)
            w = int(.05 * SR)
            c = np.cumsum(np.concatenate([k[-w:], k]))
            env = 1 - .3 * np.clip((c[w:] - c[:-w]) / w * 1.6, 0, 1)
        for name, x in self.ch.items():
            rms = np.sqrt((x ** 2).mean()) + 1e-9
            y = x / rms * levels[name]
            out += y if name in ('drum', 'metal', 'hat', 'lead') else y * env[:, None]
            print(f'  {name}: {levels[name]:.3f}', file=sys.stderr)
        out = hp(out, 28)
        out /= np.sqrt((out ** 2).mean())
        out = np.tanh(out * .3) / .3
        out *= .89 / np.abs(out).max()
        with wave.open(path, 'wb') as f:
            f.setnchannels(2), f.setsampwidth(2), f.setframerate(SR)
            f.writeframes((out * 32767).astype('<i2').tobytes())
        print(f'{path}: {self.n / SR:.1f} s, rms {20 * np.log10(np.sqrt((out ** 2).mean())):.1f} dB', file=sys.stderr)


# ---------------------------------------------------------------- the great hall: what the old console never had
class Hall(Song):
    """a choir, a row of brass, timpani and a tolling bell round the console, for the last stage"""

    def voice(self, name, at, d, p, g, pan, bright, a, seed):
        n = int(d * self.beat * SR)
        f = 440 * 2 ** ((p - 69) / 12)
        t = np.arange(n) / SR
        x = sum(osc('saw', f * 2 ** (o / 1200), n, vib=11 if name == 'choir' else 5) for o in ((-13, -5, 6, 12) if name == 'choir' else (-6, 5)))
        X, fr = np.fft.rfft(x), np.fft.rfftfreq(n, 1 / SR)
        if name == 'choir':
            # an open 'ah': three humps in the spectrum
            w = sum(k * np.exp(-((fr - c) / b) ** 2) for c, b, k in ((700, 260, 1), (1150, 260, .7), (2700, 500, .28))) + .5 * np.exp(-(fr / 420) ** 2)
        else:
            w = 1 / (1 + (fr / bright) ** 3)
        x = np.fft.irfft(X * w, n)
        e = np.clip(t / a, 0, 1) * (1 if name == 'choir' else .72 + .28 * np.exp(-t * 5))
        k = min(n, int(.12 * SR))
        e[n - k:] *= np.linspace(1, 0, k)
        self.put(name, at, x * e, g, pan)

    def grand(self, chords, mel=None, choir=1, brass=1, timp='x...x.x.', toll=0, up=0):
        t0 = self.bar * 4
        half = []
        for c in chords:
            two = c.split('/')
            half += [chord(two[0]), chord(two[-1])]
        if choir:
            h = 0
            while h < len(half):
                # a chord that lasts is held, not sung twice
                w = 2 if h % 2 == 0 and half[h] == half[h + 1] else 1
                r, pcs = half[h]
                for j, c in enumerate(sorted(set(p % 12 for p in pcs))):
                    for o in (48, 60):
                        self.voice('choir', t0 + h * 2, w * 2 + .1, o + c + (12 if c < 4 else 0), .5 if o == 48 else .38, (-.6, .1, .6, -.2)[j % 4], 0, .16, j)
                h += w
        if brass and mel:
            b = 0.
            for p, d in tune(mel):
                if p is not None:
                    self.voice('brass', t0 + b, max(.2, d * .96), p + up - 12, .7, -.25, 1900, .03, 0)
                    self.voice('brass', t0 + b, max(.2, d * .96), p + up - 24, .5, .3, 1300, .03, 1)
                b += d
        for i in range(len(chords) * 8):
            if timp and timp[i % len(timp)] == 'x':
                r, _ = half[int(i / 4) % len(half)]
                f = 440 * 2 ** ((36 + (r if r < 7 else r - 12) + 5 - 69) / 12)
                n = int(.9 * SR)
                t = np.arange(n) / SR
                self.put('timp', t0 + i / 2, (np.sin(2 * np.pi * np.cumsum(f * (1 + .25 * np.exp(-t * 40))) / SR) + .35 * np.sin(2 * np.pi * f * 1.5 * t) * np.exp(-t * 9)) * np.exp(-t * 4.4) + lp(rng.normal(0, 1, n), 700) * np.exp(-t * 40) * .8, 1 if i % 8 == 0 else .7)
        for b in range(0, len(chords), toll or 10 ** 6):
            r, _ = half[b * 2]
            f = 440 * 2 ** ((60 + r - 69) / 12)
            n = int(3.4 * SR)
            t = np.arange(n) / SR
            self.put('toll', t0 + b * 4, sum(k * np.sin(2 * np.pi * f * m * t) * np.exp(-t * q) for m, k, q in ((.5, .7, .8), (1, 1, 1.1), (1.19, .6, 1.5), (1.5, .45, 2), (2, .6, 2.4), (2.74, .3, 4), (4.1, .2, 7))), 1, .15)


def steps(chords, n):
    """the same chords, n semitones up"""
    names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

    def one(c):
        k = 2 if len(c) > 1 and c[1] in '#b' else 1
        return names[(PC[c[:k]] + n) % 12] + c[k:]
    return ['/'.join(one(q) for q in c.split('/')) for c in chords]


# ---------------------------------------------------------------- the tunes
def blocks(path):
    A1 = '''D5:.5 r:.25 D5:.25 F5:.5 A5:1 G5:.5 F5:.5 E5:.5 | F5:1.5 D5:.5 Bb4:1 D5:1
E5:.5 r:.25 E5:.25 G5:.5 C6:1 Bb5:.5 A5:.5 G5:.5 | A5:2 E5:1 C5:.5 E5:.5
D5:.5 r:.25 D5:.25 F5:.5 A5:1 D6:.5 C6:.5 A5:.5 | Bb5:1.5 A5:.5 G5:1 F5:1
G5:.5 A5:.5 Bb5:.5 G5:.5 A5:.5 F5:.5 E5:.5 C5:.5 | D5:3 r:.5 A4:.5'''
    A2 = A1.replace('D5:3 r:.5 A4:.5', 'D5:1.5 F5:.5 A5:.5 D6:1.5')
    B = '''C5:.5 F5:.5 A5:1 G5:.5 F5:.5 G5:1 | G5:1.5 E5:.5 C5:2
D5:.5 F5:.5 A5:1 C6:.5 Bb5:.5 A5:1 | Bb5:1.5 A5:.5 F5:2
C5:.5 F5:.5 A5:1 C6:1 F6:1 | E6:1 C6:1 G5:1 C6:1
D6:1.5 C6:.5 Bb5:1 G5:1 | A5:1 C#6:1 E6:1 A5:1'''
    C = '''G4:.5 Bb4:.5 D5:2 C5:.5 Bb4:.5 | C5:1 Bb4:1 G4:2
A4:.5 D5:.5 F5:2 E5:.5 D5:.5 | E5:1 D5:1 A4:2
Bb4:.5 D5:.5 G5:2 F5:.5 D5:.5 | E5:1 F5:1 G5:1 Bb5:1
A5:3 G5:.5 F5:.5 | E5:1 C#5:1 A4:1 E5:1'''
    a, b, c = ['Dm', 'Bb', 'C', 'Am', 'Dm', 'Bb', 'Gm/C', 'Dm'], ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb/Gm', 'A7'], ['Gm', 'Gm', 'Dm', 'Dm', 'Gm', 'C', 'A', 'A7']
    s = Song(150, 60)
    s.section(['Dm', 'Bb', 'C', 'A7'], None, arp='gate', bass='drive', drums='four', pad=1)
    s.section(a, A1, bass='drive', drums='four', arp='gate')
    s.section(a, A2, bass='drive', drums='rush', arp='wave', third=1, pad=1)
    s.section(b, B, bass='eight', drums='four', arp='up', pad=1, third=1, duty=.5)
    s.section(c, C, bass='hold', drums='half', arp='wave', pad=1, duty=.5)
    s.section(a, A1, bass='drive', drums='rush', arp='gate', arpup=12, high=1, pad=1)
    s.section(b, B, bass='drive', drums='rush', arp='up', arpup=12, third=1, high=1, pad=1)
    s.section(a, A2, bass='drive', drums='rush', arp='wave', third=1, high=1, pad=1)
    s.echo('lead', .75, .45, .24)
    s.echo('arp', .75, .5, .35)
    s.echo('harm', .75, .4, .2)
    s.mix(dict(lead=.42, harm=.17, arp=.17, bass=.36, sub=.26, pad=.15, drum=.46, hat=.09, metal=.1), path)


def press(path):
    R1 = [0, None, 0, 12, 0, 6, 5, 3]
    R2 = [0, 0, 12, 0, 6, 5, 3, -2]
    M1 = '''C5:1.5 Eb5:.5 F#5:1 F5:1 | Eb5:1 C5:1 r:2 | C5:1.5 Eb5:.5 G5:1 F#5:1 | F5:3 r:1
Ab5:1.5 G5:.5 F5:1 Eb5:1 | F5:1 Eb5:1 D5:1 Eb5:1 | C5:1 G4:1 C5:1 Eb5:1 | D5:2 B4:2'''
    M2 = '''Eb5:.5 F5:.5 G5:1 C6:1.5 Bb5:.5 | Ab5:1 G5:1 F5:2 | D5:.5 Eb5:.5 F5:1 Bb5:1.5 Ab5:.5 | G5:1 F5:1 Eb5:2
C5:.5 Eb5:.5 Ab5:1 C6:1.5 Eb6:.5 | D6:1 C6:1 Bb5:1 Ab5:1 | G5:1 Ab5:.5 G5:.5 F5:1 D5:1 | G5:2 B5:2'''
    M3 = '''C5:.5 r:.5 C5:.5 r:.5 F#5:1 F5:1 | Eb5:.5 r:.5 C5:.5 r:.5 r:2 | C5:.5 r:.5 Eb5:.5 r:.5 Bb5:1 A5:1 | Ab5:2 G5:2'''
    a, b = ['Cm', 'Cm', 'Cm', 'Fm', 'Ab', 'Fm', 'Cm', 'G7'], ['Cm', 'Fm', 'Bb', 'Eb', 'Ab', 'Fm', 'G7', 'G7']
    s = Song(138, 48)
    s.section(['Cm'] * 4, None, bass='riff', riff=R1, drums='iron', pad=1)
    s.section(a, M1, bass='riff', riff=R1, drums='iron', pad=1, duty=.5)
    s.section(b, M2, bass='drive', drums='iron2', arp='gate', pad=1, third=1)
    s.section(['Cm', 'Cm', 'Cm', 'G7'], M3, bass='riff', riff=R2, drums='iron2', duty=.125, third=1)
    s.section(['Fm', 'Cm', 'Ab', 'G7'], '''Ab5:3 G5:1 | Eb5:4 | C5:2 Eb5:1 Ab5:1 | G5:2 D5:1 B4:1''', bass='hold', drums='half', arp='wave', pad=1, duty=.5)
    s.section(a, M1, bass='riff', riff=R2, drums='iron2', arp='fall', pad=1, third=1, high=1)
    s.section(b, M2, bass='drive', drums='iron2', arp='up', arpup=12, pad=1, third=1, high=1)
    s.section(['Cm', 'Cm', 'Cm', 'G7'], M3, bass='riff', riff=R1, drums='iron', arp='gate', duty=.5)
    s.echo('lead', .75, .4, .22)
    if 'arp' in s.ch:
        s.echo('arp', .75, .5, .35)
    s.mix(dict(lead=.36, harm=.15, arp=.13, bass=.46, sub=.32, pad=.17, drum=.5, hat=.08, metal=.17), path)


def tetra(path):
    # seven turns, one for each piece
    s = Song(168, 72)
    I = '''E5:.5 A5:.5 C6:.5 A5:.5 E6:1 D6:.5 C6:.5 | B5:.5 C6:.5 D6:1 B5:1 G5:1 | C6:.5 A5:.5 F5:.5 A5:.5 C6:1 B5:.5 A5:.5 | G#5:1 B5:1 E5:2
E5:.5 A5:.5 C6:.5 A5:.5 E6:1 G6:.5 E6:.5 | F6:1 D6:1 B5:1 D6:1 | C6:.5 B5:.5 A5:.5 C6:.5 B5:.5 A5:.5 G#5:.5 B5:.5 | A5:3 r:1'''
    ai = ['Am', 'G', 'F', 'E7', 'Am', 'Dm/G', 'F/E7', 'Am']
    s.section(['Am', 'Am', 'F', 'E7'], None, arp='wave', arpup=12, bass='hold', drums='tick', pad=1)
    s.section(ai, I, bass='drive', drums='rush', arp='gate', pad=1)
    O = '''A5:1 C6:1 F6:1 E6:1 | D6:2 G5:2 | B5:1 D6:1 G6:1 F6:1 | E6:2 C6:2 | A5:1 C6:1 F6:1 A6:1 | G6:1 F6:1 D6:1 B5:1 | C6:1.5 D6:.5 E6:1 C6:1 | E6:2 G#5:2'''
    s.section(['F', 'G', 'G', 'C', 'F', 'G', 'C/Am', 'E7'], O, bass='eight', drums='four', arp='up', pad=1, third=1, duty=.5)
    T = '''D5:.5 F5:.5 A5:.5 D6:.5 C6:1 A5:1 | Bb5:1.5 A5:.5 G5:1 F5:1 | E5:.5 G5:.5 Bb5:.5 E6:.5 D6:1 Bb5:1 | A5:3 r:1
D5:.5 F5:.5 A5:.5 D6:.5 F6:1 E6:1 | D6:1.5 C6:.5 Bb5:1 G5:1 | F5:1 A5:1 G5:1 E5:1 | D5:2 E5:1 G#5:1'''
    s.section(['Dm', 'Gm', 'C', 'F', 'Dm', 'Bb', 'Dm/A7', 'Dm/E7'], T, bass='drive', drums='rush', arp='fall', arpup=12, third=1)
    s.section(['Am', 'F', 'Dm', 'E7'], '''A4:.5 r:.5 C5:.5 r:.5 E5:.5 r:.5 A5:1 | A4:.5 r:.5 C5:.5 r:.5 F5:.5 r:.5 A5:1 | D5:.5 r:.5 F5:.5 r:.5 A5:.5 r:.5 D6:1 | B5:.5 r:.5 G#5:.5 r:.5 E5:1 B5:1''', bass='riff', riff=[0, None, 0, 0, None, 0, 12, 0], drums='four', duty=.125, high=1)
    S = '''C6:2 G5:1 E5:1 | F5:1 G5:1 A5:2 | D6:2 A5:1 F5:1 | G5:1 A5:1 B5:2 | E6:2 C6:1 G5:1 | A5:1 B5:1 C6:1 E6:1 | F6:1.5 E6:.5 D6:1 C6:1 | B5:2 G#5:1 B5:1'''
    s.section(['C', 'F', 'Dm', 'G', 'C', 'Am', 'F/Dm', 'E7'], S, bass='hold', drums='half', arp='wave', arpup=12, pad=1, duty=.5, high=1)
    s.section(ai, I, bass='drive', drums='rush', arp='gate', arpup=12, pad=1, third=1, high=1)
    s.section(['F', 'G', 'G', 'C', 'F', 'G', 'C/Am', 'E7'], O, bass='drive', drums='rush', arp='up', arpup=12, pad=1, third=1, high=1)
    # up a third for the last turn, and back by way of E7
    J = I.replace('A5:3 r:1', 'A5:2 B5:1 G#5:1')
    s.section(ai, J, bass='drive', drums='rush', arp='wave', arpup=12, pad=1, third=1, high=1, duty=.5)
    s.section(['F', 'G', 'Am', 'Am', 'F', 'G', 'E7', 'E7'], '''F5:.5 A5:.5 C6:.5 F6:.5 E6:1 C6:1 | D6:.5 B5:.5 G5:.5 B5:.5 D6:2 | C6:.5 E6:.5 A6:1 G6:1 E6:1 | C6:1 B5:1 A5:2
F5:.5 A5:.5 C6:.5 F6:.5 A6:1 F6:1 | G6:1 F6:1 D6:1 B5:1 | E6:1.5 D6:.5 B5:1 G#5:1 | E5:1 G#5:1 B5:1 D6:1''', bass='eight', drums='rush', arp='fall', arpup=12, pad=1, third=1)
    s.echo('lead', .75, .4, .22)
    s.echo('arp', .75, .5, .32)
    s.echo('harm', .75, .4, .2)
    s.mix(dict(lead=.42, harm=.18, arp=.16, bass=.37, sub=.26, pad=.15, drum=.47, hat=.09, metal=.1), path)


def maze(path):
    W = [0, None, 12, 0, None, 7, 0, 10]
    A1 = '''E5:.5 r:.5 G5:.5 B5:.5 r:.5 A5:.5 G5:.5 F#5:.5 | G5:1 E5:.5 B4:1.5 r:1
C5:.5 r:.5 E5:.5 G5:.5 r:.5 F#5:.5 E5:.5 D5:.5 | D#5:1 F#5:.5 B5:1.5 r:1
E5:.5 r:.5 G5:.5 B5:.5 r:.5 D6:.5 C6:.5 B5:.5 | C6:1 A5:.5 E5:1.5 G5:1
F#5:.5 A5:.5 G5:.5 F#5:.5 E5:.5 D#5:.5 F#5:.5 A5:.5 | G5:1 E5:2 r:1'''
    A2 = A1.replace('G5:1 E5:2 r:1', 'E5:1 B5:1 D6:2')
    B = '''B5:1.5 D6:.5 G6:1 F#6:1 | E6:1.5 D6:.5 B5:2 | C6:1.5 E6:.5 G6:1 E6:1 | D6:3 B5:1
B5:1.5 D6:.5 G6:1 A6:1 | F#6:1.5 D6:.5 B5:2 | C6:1 E6:1 D6:1 C6:1 | B5:2 D#6:2'''
    C = '''A4:1 C5:1 E5:1.5 D5:.5 | C5:1 B4:1 A4:2 | G4:1 B4:1 E5:1.5 D5:.5 | B4:4
A4:1 C5:1 E5:1.5 G5:.5 | F#5:1 E5:1 C5:2 | B4:1 D#5:1 F#5:1 A5:1 | B5:3 r:1'''
    a, b = ['Em', 'Em', 'C', 'B7', 'Em', 'Am', 'B7', 'Em'], ['G', 'Em', 'C', 'G/D', 'G', 'Bm', 'Am/D', 'B7']
    s = Song(144, 60)
    s.section(['Em', 'Em', 'C', 'B7'], None, bass='riff', riff=W, drums='tick', arp='wave')
    s.section(a, A1, bass='riff', riff=W, drums='four', arp='wave', duty=.25)
    s.section(a, A2, bass='riff', riff=W, drums='rush', arp='gate', arpup=12, pad=1, third=1)
    s.section(b, B, bass='eight', drums='four', arp='up', pad=1, third=1, duty=.5)
    s.section(['Am', 'Am', 'Em', 'Em', 'Am', 'F#dim', 'B7', 'B7'], C, bass='hold', drums='half', arp='fall', arpup=12, pad=1, duty=.5)
    s.section(a, A1, bass='riff', riff=W, drums='rush', arp='gate', arpup=12, high=1, pad=1)
    s.section(b, B, bass='drive', drums='rush', arp='up', arpup=12, third=1, high=1, pad=1)
    s.section(a, A2.replace('E5:1 B5:1 D6:2', 'E5:3 r:1'), bass='drive', drums='rush', arp='wave', third=1, high=1, pad=1)
    s.echo('lead', .75, .5, .28)
    s.echo('arp', .75, .5, .38)
    s.echo('harm', .75, .4, .2)
    s.mix(dict(lead=.41, harm=.17, arp=.18, bass=.38, sub=.27, pad=.15, drum=.45, hat=.09, metal=.1), path)


def bolt(path):
    K1 = [0, 0, None, 0, 12, None, 0, 3]
    K2 = [0, None, 0, 1, 0, None, 7, 6]
    M1 = '''G5:.5 r:.5 D5:.5 r:.5 Bb5:1 A5:.5 G5:.5 | F#5:1 A5:1 D5:1 r:1 | G5:.5 r:.5 D5:.5 r:.5 C6:1 Bb5:.5 A5:.5 | Bb5:1 G5:1 D5:1 r:1
Eb5:.5 r:.5 G5:.5 r:.5 Bb5:1 Eb6:1 | D6:1 C6:.5 Bb5:.5 A5:1 G5:1 | F#5:.5 G5:.5 A5:1 C6:1 Eb6:1 | D6:3 r:1'''
    M2 = '''Bb5:1 D6:1 G6:1.5 F6:.5 | Eb6:1 D6:1 C6:2 | A5:1 C6:1 F6:1.5 Eb6:.5 | D6:1 C6:1 Bb5:2
G5:1 Bb5:1 Eb6:1.5 D6:.5 | C6:1 Bb5:1 A5:1 G5:1 | F#5:1 A5:1 C6:1 Eb6:1 | D6:2 F#6:2'''
    a, b = ['Gm', 'D7', 'Gm', 'Gm', 'Eb', 'Gm', 'D7', 'D7'], ['Gm', 'Cm', 'F', 'Bb', 'Eb', 'Cm', 'D7', 'D7']
    s = Song(140, 48)
    s.section(['Gm', 'Gm', 'Gm', 'D7'], None, bass='riff', riff=K1, drums='tick', arp='gate')
    s.section(a, M1, bass='riff', riff=K1, drums='four', arp='gate', duty=.5)
    # go, stop: two bars run, half a bar stands still
    for c, m, st in ((['Gm', 'Gm'], 'G5:.5 A5:.5 Bb5:.5 C6:.5 D6:.5 C6:.5 Bb5:.5 A5:.5 | G5:.5 A5:.5 Bb5:.5 G5:.5 r:2', 'iron2'), (['Eb', 'D7'], 'Eb6:.5 D6:.5 C6:.5 Bb5:.5 C6:.5 D6:.5 Eb6:.5 G6:.5 | F#6:.5 D6:.5 A5:.5 F#5:.5 r:2', 'iron2')):
        s.section(c, m, bass='riff', riff=[0, 0, 12, 0, 0, 12, 0, 0, 0, 0, 12, 0, None, None, None, None], drums=st, fill=False, third=1)
    s.section(b, M2, bass='drive', drums='rush', arp='up', pad=1, third=1)
    s.section(['Cm', 'Gm', 'Eb', 'D7'], 'C5:1 Eb5:1 G5:2 | Bb5:1 A5:1 G5:2 | Eb5:1 G5:1 Bb5:1 Eb6:1 | D6:2 A5:1 F#5:1', bass='hold', drums='half', arp='wave', arpup=12, pad=1, duty=.5)
    s.section(a, M1, bass='riff', riff=K2, drums='iron2', arp='fall', arpup=12, pad=1, third=1, high=1)
    s.section(b, M2, bass='drive', drums='iron2', arp='up', arpup=12, pad=1, third=1, high=1)
    s.section(['Gm', 'Gm', 'Eb', 'D7'], None, bass='riff', riff=K1, drums='iron', arp='gate', arpup=12, pad=1)
    s.echo('lead', .75, .4, .24)
    s.echo('arp', .75, .5, .35)
    s.mix(dict(lead=.38, harm=.16, arp=.15, bass=.42, sub=.3, pad=.16, drum=.5, hat=.09, metal=.14), path)


def laby(path):
    s = Song(172, 72)
    A = '''B5:.5 C#6:.5 D6:.5 F#6:.5 E6:1 D6:.5 C#6:.5 | D6:.5 B5:.5 F#5:.5 B5:.5 D6:2 | G6:.5 F#6:.5 E6:.5 D6:.5 E6:1 B5:1 | C#6:1 A#5:1 F#5:2
B5:.5 C#6:.5 D6:.5 F#6:.5 A6:1 G6:.5 F#6:.5 | G6:1 E6:1 B5:1 E6:1 | D6:.5 C#6:.5 B5:.5 D6:.5 C#6:.5 B5:.5 A#5:.5 C#6:.5 | B5:3 r:1'''
    ca = ['Bm', 'Bm', 'G', 'F#7', 'Bm', 'Em', 'G/F#7', 'Bm']
    # the same path, but the corner comes out somewhere else: up a fourth, up a semitone
    B = '''D6:2 A5:1 F#5:1 | G5:1 A5:1 B5:2 | E6:2 C#6:1 A5:1 | D6:3 r:1 | F6:2 C6:1 A5:1 | Bb5:1 C6:1 D6:2 | G6:2 E6:1 C#6:1 | F#6:2 A#5:2'''
    cb = ['D', 'G', 'A', 'D', 'F', 'Bb', 'A7', 'F#7']
    C = '''F#5:.5 r:.5 F#5:.5 G5:.5 F#5:1 D5:1 | F#5:.5 r:.5 F#5:.5 A5:.5 G5:1 E5:1 | G5:.5 r:.5 G5:.5 A#5:.5 G5:1 E5:1 | F#5:2 C#6:2'''
    s.section(['Bm', 'Bm', 'G', 'F#7'], None, arp='fall', arpup=12, bass='hold', drums='tick', pad=1)
    s.section(ca, A, bass='drive', drums='rush', arp='wave', pad=1)
    s.section(cb, B, bass='eight', drums='four', arp='up', arpup=12, pad=1, third=1, duty=.5)
    s.section(['Bm', 'Bm', 'Em', 'F#7'], C, bass='riff', riff=[0, None, 0, 1, None, 0, 12, 0], drums='iron2', duty=.125, third=1)
    s.section(['Em', 'Am', 'D7', 'G', 'C', 'F#dim', 'F#7', 'F#7'], '''E6:1.5 F#6:.5 G6:1 E6:1 | C6:1.5 B5:.5 A5:2 | F#5:1 A5:1 C6:1 D6:1 | B5:4 | E6:1.5 D6:.5 C6:1 G5:1 | A5:1 C6:1 E6:2 | C#6:1 E6:1 A#5:1 C#6:1 | F#6:2 E6:1 C#6:1''', bass='hold', drums='half', arp='wave', arpup=12, pad=1, duty=.5, high=1)
    s.section(ca, A, bass='drive', drums='rush', arp='gate', arpup=12, pad=1, third=1, high=1)
    s.section(['Cm', 'Cm', 'Ab', 'G7', 'Cm', 'Fm', 'Ab/G7', 'F#7'], '''C6:.5 D6:.5 Eb6:.5 G6:.5 F6:1 Eb6:.5 D6:.5 | Eb6:.5 C6:.5 G5:.5 C6:.5 Eb6:2 | Ab6:.5 G6:.5 F6:.5 Eb6:.5 F6:1 C6:1 | D6:1 B5:1 G5:2
C6:.5 D6:.5 Eb6:.5 G6:.5 Bb6:1 Ab6:.5 G6:.5 | Ab6:1 F6:1 C6:1 F6:1 | Eb6:.5 D6:.5 C6:.5 Eb6:.5 D6:.5 C6:.5 B5:.5 D6:.5 | C#6:1 E6:1 F#6:2''', bass='drive', drums='rush', arp='gate', arpup=12, pad=1, third=1)
    s.section(cb, B, bass='drive', drums='rush', arp='up', arpup=12, pad=1, third=1, high=1)
    s.section(['Bm', 'Bm', 'Em', 'F#7'], C, bass='riff', riff=[0, 0, 12, 1, 0, 0, 12, 0], drums='iron2', arp='fall', arpup=12, third=1, high=1)
    s.section(ca, A, bass='drive', drums='rush', arp='wave', arpup=12, pad=1, third=1, high=1, duty=.5)
    s.section(['G', 'F#7', 'G', 'F#7'], 'B5:.5 D6:.5 G6:1 F#6:1 D6:1 | C#6:.5 E6:.5 A#5:1 C#6:2 | B5:.5 D6:.5 G6:1 B6:1 G6:1 | F#6:2 C#6:1 A#5:1', bass='eight', drums='rush', arp='fall', arpup=12, pad=1, third=1)
    s.echo('lead', .75, .4, .22)
    s.echo('arp', .75, .5, .32)
    s.echo('harm', .75, .4, .2)
    s.mix(dict(lead=.41, harm=.18, arp=.16, bass=.38, sub=.27, pad=.15, drum=.47, hat=.09, metal=.12), path)


def palace(path):
    """long, short: the melody swings by itself, over a bass that walks"""
    K = [0, 7, 12, 7, 0, 4, 7, 9]
    KM = [0, 7, 12, 7, 0, 3, 7, 10]
    A = '''G5:.75 E5:.25 G5:.5 C6:.5 B5:.5 A5:.5 G5:1 | A5:.75 F5:.25 A5:.5 D6:.5 C6:.5 A5:.5 F5:1 | B5:.75 G5:.25 B5:.5 D6:.5 F6:1 D6:1 | E6:.75 D6:.25 C6:.5 G5:.5 E5:1 r:1
G5:.75 E5:.25 G5:.5 C6:.5 E6:1 D6:.5 C6:.5 | A5:.75 C6:.25 F6:1 E6:.5 D6:.5 C6:1 | B5:.5 D6:.5 G6:1 F6:.5 E6:.5 D6:.5 B5:.5 | C6:1 G5:.5 E6:.5 C6:2'''
    ca = ['C', 'Dm', 'G7', 'C', 'C', 'F', 'G7', 'C']
    B = '''A5:1.5 C6:.5 E6:1 C6:1 | G#5:1.5 B5:.5 E6:1 B5:1 | A5:1.5 C6:.5 F6:1 E6:1 | D6:1 B5:1 G5:2
A5:1.5 C6:.5 E6:1 A6:1 | G#6:1 E6:1 B5:1 G#5:1 | A5:.5 B5:.5 C6:.5 D6:.5 E6:.5 F6:.5 F#6:1 | G6:3 r:1'''
    cb = ['Am', 'E7', 'F', 'G7', 'Am', 'E7', 'F/D7', 'G7']
    C = '''Eb6:.75 C6:.25 G5:.5 C6:.5 Eb6:1 D6:.5 C6:.5 | F6:.75 D6:.25 Bb5:.5 D6:.5 F6:1 D6:1 | G6:1 Eb6:.5 C6:.5 Ab5:1 C6:1 | B5:1 D6:1 G5:2'''
    s = Song(152, 64)
    s.section(['C', 'C', 'F', 'G7'], None, bass='riff', riff=K, drums='tick', arp='gate', pad=1)
    s.section(ca, A, bass='riff', riff=K, drums='four', arp='gate')
    s.section(cb, B, bass='riff', riff=KM, drums='four', arp='up', arpup=12, pad=1, third=1, duty=.5)
    s.section(ca, A, bass='riff', riff=K, drums='rush', arp='wave', arpup=12, third=1, high=1)
    s.section(['Cm', 'Bb', 'Ab', 'G7'], C, bass='drive', drums='iron', arp='fall', arpup=12, pad=1, duty=.125)
    s.section(['Cm', 'Bb', 'Ab', 'G7'], C, bass='drive', drums='iron2', arp='fall', arpup=12, pad=1, third=1, duty=.125)
    s.section(['F', 'C', 'F', 'C', 'Dm', 'Am', 'D7', 'G7'], '''A5:2 C6:2 | G5:3 E5:1 | A5:1 C6:1 F6:2 | E6:3 r:1 | D6:2 F6:1 D6:1 | C6:2 A5:2 | F#5:1 A5:1 C6:1 D6:1 | B5:2 D6:1 F6:1''', bass='hold', drums='half', arp='wave', arpup=12, pad=1, duty=.5, high=1)
    s.section(cb, B, bass='drive', drums='rush', arp='up', arpup=12, pad=1, third=1, high=1)
    s.section(ca, A, bass='riff', riff=K, drums='rush', arp='gate', arpup=12, pad=1, third=1, high=1)
    s.section(['F', 'G7', 'Em', 'Am'], 'A5:.5 C6:.5 F6:1 E6:.5 C6:.5 A5:1 | B5:.5 D6:.5 G6:1 F6:.5 D6:.5 B5:1 | G5:.5 B5:.5 E6:1 D6:.5 B5:.5 G5:1 | A5:.5 C6:.5 E6:1 A6:2', bass='eight', drums='four', arp='fall', arpup=12, pad=1, third=1)
    s.echo('lead', .75, .4, .2)
    s.echo('arp', .75, .5, .32)
    s.mix(dict(lead=.4, harm=.17, arp=.16, bass=.4, sub=.27, pad=.15, drum=.46, hat=.09, metal=.1), path)


def bumper(path):
    """steel on rubber: quick, bright, always off the wall again"""
    K = [0, 0, 12, 0, 10, 0, 7, 5]
    A = '''E5:.5 E5:.5 G5:.5 E5:.5 B5:.5 A5:.5 G5:.5 E5:.5 | D5:.5 D5:.5 F#5:.5 D5:.5 A5:.5 G5:.5 F#5:.5 D5:.5 | C5:.5 E5:.5 G5:.5 C6:.5 B5:1 G5:1 | F#5:.5 B5:.5 D#6:.5 F#6:.5 B5:2
E5:.5 E5:.5 G5:.5 E5:.5 B5:.5 A5:.5 B5:.5 D6:.5 | E6:1 D6:.5 B5:.5 A5:1 D6:1 | C6:.5 B5:.5 A5:.5 G5:.5 A5:.5 B5:.5 C6:.5 E6:.5 | D#6:1 F#6:1 B5:2'''
    ca = ['Em', 'D', 'C', 'B7', 'Em', 'D', 'C', 'B7']
    B = '''G6:1.5 F#6:.5 E6:1 B5:1 | A5:1 C6:1 E6:2 | F#6:1.5 E6:.5 D6:1 A5:1 | B5:1 D6:1 G6:2 | E6:1 C6:1 G5:1 C6:1 | A5:1 C6:1 F#6:1 E6:1 | D#6:1 F#6:1 A6:1 F#6:1 | B6:3 r:1'''
    cb = ['Em', 'Am', 'D', 'G', 'C', 'Am', 'B7', 'B7']
    s = Song(168, 56)
    s.section(['Em', 'Em', 'C', 'B7'], None, bass='riff', riff=K, drums='iron', arp='gate')
    s.section(ca, A, bass='riff', riff=K, drums='rush', arp='gate', duty=.125, third=1)
    s.section(cb, B, bass='drive', drums='rush', arp='up', arpup=12, pad=1, third=1)
    s.section(['Em', 'F', 'Em', 'F', 'G', 'A', 'B7', 'B7'], '''E5:1 r:.5 E5:.5 B5:1 r:1 | F5:1 r:.5 F5:.5 C6:1 r:1 | E5:.5 G5:.5 B5:.5 E6:.5 D6:1 B5:1 | F5:.5 A5:.5 C6:.5 F6:.5 E6:1 C6:1 | G5:.5 B5:.5 D6:1 G6:2 | A5:.5 C#6:.5 E6:1 A6:2 | B5:.5 D#6:.5 F#6:.5 A6:.5 F#6:1 D#6:1 | B5:1 D#6:1 F#6:2''', bass='riff', riff=[0, None, 0, 12, None, 0, 12, 0], drums='iron2', arp='wave', arpup=12, pad=1)
    s.section(ca, A, bass='riff', riff=K, drums='iron2', arp='fall', arpup=12, pad=1, third=1, high=1)
    s.section(['C', 'D', 'Bm', 'Em', 'C', 'D', 'B7', 'B7'], '''E6:2 G6:1 E6:1 | F#6:2 D6:2 | D6:1 F#6:1 B6:1 F#6:1 | G6:2 E6:2 | C6:1 E6:1 G6:2 | A6:1.5 G6:.5 F#6:1 D6:1 | D#6:2 F#6:2 | B5:4''', bass='hold', drums='half', arp='wave', arpup=12, pad=1, duty=.5)
    s.section(cb, B, bass='drive', drums='iron2', arp='up', arpup=12, pad=1, third=1, high=1)
    s.section(['Em', 'D', 'C', 'B7'], 'E6:.5 B5:.5 G5:.5 B5:.5 E6:.5 G6:.5 F#6:.5 E6:.5 | D6:.5 A5:.5 F#5:.5 A5:.5 D6:.5 F#6:.5 E6:.5 D6:.5 | C6:.5 G5:.5 E5:.5 G5:.5 C6:.5 E6:.5 D6:.5 C6:.5 | B5:1 D#6:1 F#6:1 A6:1', bass='eight', drums='rush', arp='gate', arpup=12, third=1)
    s.echo('lead', .75, .4, .2)
    s.echo('arp', .75, .5, .3)
    s.mix(dict(lead=.39, harm=.17, arp=.15, bass=.42, sub=.28, pad=.14, drum=.5, hat=.09, metal=.14), path)


def jackpot(path):
    """the last show of the night: brass, a kick line, and a stake that keeps rising by a step"""
    A = '''C6:1 Ab5:.5 F5:.5 C6:1 Db6:.5 C6:.5 | Bb5:1 G5:.5 E5:.5 Bb5:1 C6:.5 Bb5:.5 | Ab5:.5 C6:.5 F6:1 Eb6:.5 Db6:.5 C6:1 | Db6:.5 C6:.5 Bb5:.5 Ab5:.5 G5:1 E5:1
C6:1 Ab5:.5 F5:.5 C6:1 F6:1 | G6:1 E6:.5 C6:.5 Bb5:1 G5:1 | Ab6:1 F6:.5 Db6:.5 G6:1 E6:1 | F6:2 C6:1 F5:1'''
    ca = ['Fm', 'C7', 'Fm', 'C7', 'Fm', 'C7', 'Db/C7', 'Fm']
    B = '''Ab5:.5 C6:.5 Eb6:1 Ab6:1 G6:.5 F6:.5 | Eb6:1 C6:1 Ab5:2 | Db6:.5 F6:.5 Ab6:1 F6:1 Db6:1 | Eb6:1.5 D6:.5 Eb6:2 | Ab5:.5 C6:.5 Eb6:1 Ab6:1 Bb6:1 | C7:1 Ab6:1 F6:2 | Bb5:1 Db6:1 F6:1 Ab6:1 | G6:2 E6:2'''
    cb = ['Ab', 'Ab', 'Db', 'Eb7', 'Ab', 'Fm', 'Bbm', 'C7']
    K = [0, 0, 12, 0, 7, 0, 12, 7]
    s = Song(160, 64)
    s.section(['Fm', 'Fm', 'Db', 'C7'], 'F5:.5 r:.5 F5:.5 r:.5 Ab5:1 G5:1 | F5:.5 r:.5 F5:.5 r:.5 C6:1 Ab5:1 | Db6:1 C6:1 Bb5:1 Ab5:1 | G5:2 E5:2', bass='riff', riff=K, drums='iron', arp='gate', pad=1, duty=.5)
    s.section(ca, A, bass='riff', riff=K, drums='iron2', arp='gate', pad=1, third=1, duty=.5)
    s.section(cb, B, bass='drive', drums='rush', arp='up', arpup=12, pad=1, third=1, high=1)
    s.section(['Fm', 'Gb', 'Fm', 'Gb', 'Ab', 'A', 'Bb', 'C7'], '''F5:.5 Ab5:.5 C6:.5 F6:.5 r:2 | Gb5:.5 Bb5:.5 Db6:.5 Gb6:.5 r:2 | F5:.5 Ab5:.5 C6:.5 F6:.5 C6:1 Ab5:1 | Gb5:.5 Bb5:.5 Db6:.5 Gb6:.5 Db6:1 Bb5:1 | Ab5:.5 C6:.5 Eb6:1 Ab6:2 | A5:.5 C#6:.5 E6:1 A6:2 | Bb5:.5 D6:.5 F6:1 Bb6:2 | C6:.5 E6:.5 G6:1 Bb6:1 G6:1''', bass='riff', riff=[0, None, 0, 0, 12, None, 0, 12], drums='iron', arp='wave', arpup=12, pad=1, third=1)
    s.section(ca, A, bass='drive', drums='iron2', arp='fall', arpup=12, pad=1, third=1, high=1)
    s.section(['Bbm', 'Eb7', 'Ab', 'Db', 'Bbm', 'C7', 'Fm', 'C7'], '''F6:2 Db6:1 Bb5:1 | G6:2 Eb6:1 Bb5:1 | C6:1 Eb6:1 Ab6:2 | F6:3 r:1 | Db6:1 F6:1 Bb6:2 | G6:1 E6:1 C6:2 | Ab5:1 C6:1 F6:2 | E6:2 G6:2''', bass='hold', drums='half', arp='wave', arpup=12, pad=1, duty=.5)
    # the same line a step higher: the stake is raised
    s.section(['F#m', 'C#7', 'F#m', 'C#7', 'F#m', 'C#7', 'D/C#7', 'F#m'], '''C#6:1 A5:.5 F#5:.5 C#6:1 D6:.5 C#6:.5 | B5:1 G#5:.5 F5:.5 B5:1 C#6:.5 B5:.5 | A5:.5 C#6:.5 F#6:1 E6:.5 D6:.5 C#6:1 | D6:.5 C#6:.5 B5:.5 A5:.5 G#5:1 F5:1
C#6:1 A5:.5 F#5:.5 C#6:1 F#6:1 | G#6:1 F6:.5 C#6:.5 B5:1 G#5:1 | A6:1 F#6:.5 D6:.5 G#6:1 F6:1 | F#6:2 C#6:1 F#5:1''', bass='drive', drums='rush', arp='gate', arpup=12, pad=1, third=1, high=1)
    s.section(cb, B, bass='drive', drums='iron2', arp='up', arpup=12, pad=1, third=1, high=1)
    s.section(['Db', 'Eb7', 'Fm', 'C7'], 'F6:1 Ab6:1 F6:1 Db6:1 | G6:1 Bb6:1 G6:1 Eb6:1 | Ab6:1 F6:1 C6:1 F6:1 | E6:1 G6:1 Bb6:2', bass='eight', drums='rush', arp='fall', arpup=12, pad=1, third=1)
    s.echo('lead', .75, .4, .22)
    s.echo('arp', .75, .5, .32)
    s.echo('harm', .75, .4, .2)
    s.mix(dict(lead=.41, harm=.19, arp=.15, bass=.4, sub=.28, pad=.17, drum=.5, hat=.09, metal=.13), path)


def over(path):
    """the last screen: each stage's tune comes past once more, in one key and with a choir behind it"""
    BL = '''D5:.5 r:.25 D5:.25 F5:.5 A5:1 G5:.5 F5:.5 E5:.5 | F5:1.5 D5:.5 Bb4:1 D5:1
E5:.5 r:.25 E5:.25 G5:.5 C6:1 Bb5:.5 A5:.5 G5:.5 | A5:2 E5:1 C5:.5 E5:.5'''
    MZ = '''D5:.5 r:.5 F5:.5 A5:.5 r:.5 G5:.5 F5:.5 E5:.5 | F5:1 D5:.5 A4:1.5 r:1
Bb4:.5 r:.5 D5:.5 F5:.5 r:.5 E5:.5 D5:.5 C5:.5 | C#5:1 E5:.5 A5:1.5 r:1'''
    PL = '''C6:.75 A5:.25 C6:.5 F6:.5 E6:.5 D6:.5 C6:1 | D6:.75 Bb5:.25 D6:.5 G6:.5 F6:.5 D6:.5 Bb5:1
E6:.75 C6:.25 E6:.5 G6:.5 Bb6:1 G6:1 | A6:.75 G6:.25 F6:.5 C6:.5 A5:2'''
    T = '''D5:2 A5:1.5 G5:.5 | F5:2 E5:1 D5:1 | Bb5:2 A5:1 G5:1 | A5:4
D6:2 C6:1 A5:1 | Bb5:1.5 A5:.5 G5:1 F5:1 | E5:1 G5:1 C6:1 Bb5:1 | A5:2 C#6:2'''
    ct = ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'C', 'A7']
    s = Hall(152, 64)
    s.grand(['Dm', 'Bb', 'Gm', 'A7'], timp='x...x...x.x.xxxx', toll=1)
    s.section(['Dm', 'Bb', 'Gm', 'A7'], None, arp='wave', bass='hold', drums='tick')
    s.grand(['Dm', 'Bb', 'C', 'A7'] * 2, None, timp='x.......')
    s.section(['Dm', 'Bb', 'C', 'A7'], BL, bass='drive', drums='four', arp='gate')
    s.section(['Dm', 'Bb', 'C', 'A7'], BL, bass='drive', drums='rush', arp='gate', third=1)
    s.grand(ct, T, timp='x..xx...', toll=4)
    s.section(ct, T, bass='drive', drums='rush', arp='up', third=1)
    s.grand(['Dm', 'Dm', 'Bb', 'A7'] * 2, None, brass=0, timp='')
    s.section(['Dm', 'Dm', 'Bb', 'A7'], MZ, bass='riff', riff=[0, None, 12, 0, None, 7, 0, 10], drums='four', arp='wave', arpup=12)
    s.section(['Dm', 'Dm', 'Bb', 'A7'], MZ, bass='riff', riff=[0, None, 12, 0, None, 7, 0, 10], drums='rush', arp='gate', arpup=12, third=1, high=1)
    s.grand(['F', 'Bb', 'C7', 'F'] * 2, None, timp='x...x...')
    s.section(['F', 'Bb', 'C7', 'F'], PL, bass='riff', riff=[0, 7, 12, 7, 0, 4, 7, 9], drums='four', arp='up', arpup=12)
    s.section(['F', 'Bb', 'C7', 'A7'], PL.replace('A6:.75 G6:.25 F6:.5 C6:.5 A5:2', 'A6:1 G6:1 E6:1 C#6:1'), bass='riff', riff=[0, 7, 12, 7, 0, 4, 7, 9], drums='rush', arp='up', arpup=12, third=1)
    H = 'Bb5:2 D6:2 | C6:2 E6:2 | F6:2 E6:1 D6:1 | A5:4 | Bb5:1 D6:1 G6:2 | F6:1 E6:1 D6:2 | E6:2 G6:2 | A6:2 C#6:2'
    ch = ['Bb', 'C', 'Dm', 'Dm', 'Gm', 'Bb', 'C', 'A7']
    s.grand(ch, H, timp='x.....x.', toll=2)
    s.section(ch, H, bass='hold', drums='half', arp='wave', arpup=12, duty=.5)
    s.grand(ct, T, timp='x..xx.x.', toll=4)
    s.section(ct, T, bass='drive', drums='iron2', arp='gate', arpup=12, third=1, high=1)
    s.grand(ch, H, timp='x..xx.xx', toll=2)
    s.section(ch, H, bass='drive', drums='rush', arp='up', arpup=12, third=1)
    s.section(['Dm', 'Bb', 'Gm', 'A7'], 'D6:.5 A5:.5 F5:.5 A5:.5 D6:1 F6:1 | Bb5:.5 F5:.5 D5:.5 F5:.5 Bb5:1 D6:1 | G5:.5 Bb5:.5 D6:.5 G6:.5 F6:1 D6:1 | E6:1 C#6:1 A5:2', bass='drive', drums='rush', arp='fall', arpup=12, third=1)
    s.echo('lead', .75, .45, .24)
    s.echo('arp', .75, .5, .35)
    for k in ('choir', 'brass', 'toll', 'timp'):
        s.echo(k, 1, .5, .3)
    s.mix(dict(lead=.32, harm=.14, arp=.13, bass=.33, sub=.25, drum=.42, hat=.08, metal=.08, choir=.3, brass=.27, timp=.26, toll=.13), path)


def zero(path):
    """nine, eight, seven: a scale that runs down through everything, until the last round lifts it a semitone"""
    A = '''G5:1.5 C6:.5 Eb6:1 D6:1 | C6:1.5 Bb5:.5 G5:2 | Ab5:1.5 C6:.5 F6:1 Eb6:1 | D6:2 B5:1 G5:1
C6:1.5 Eb6:.5 G6:1 F6:1 | Eb6:1 D6:1 C6:2 | Ab5:1 C6:1 Eb6:1 D6:1 | B5:2 D6:2'''
    ca = ['Cm', 'Eb', 'Fm', 'G7', 'Cm', 'Ab', 'Fm', 'G7']
    B = '''C6:2 Eb6:1 Ab6:1 | G6:1.5 F6:.5 D6:2 | Eb6:1 G6:1 C7:1.5 Bb6:.5 | G6:3 Eb6:1
Ab6:2 G6:1 F6:1 | D6:1 F6:1 Bb6:2 | G6:1 F6:1 D6:1 B5:1 | G6:4'''
    cb = ['Ab', 'Bb', 'Cm', 'Eb', 'Ab', 'Bb', 'G', 'G7']
    # the count: ten steps down, begun again each time a little higher
    N = '''Eb6:.5 D6:.5 C6:.5 Bb5:.5 Ab5:.5 G5:.5 F5:.5 Eb5:.5 | D5:.5 C5:.5 r:1 G5:.5 r:.5 G5:.5 r:.5
F6:.5 Eb6:.5 Db6:.5 C6:.5 Bb5:.5 Ab5:.5 G5:.5 F5:.5 | E5:.5 Db5:.5 r:1 Ab5:.5 r:.5 Ab5:.5 r:.5
G6:.5 F6:.5 Eb6:.5 D6:.5 C6:.5 B5:.5 Ab5:.5 G5:.5 | F5:.5 Eb5:.5 r:1 B5:.5 r:.5 D6:.5 r:.5'''
    cn = ['Cm', 'Cm', 'Db', 'Db', 'G7', 'G7']
    C = 'F5:2 Ab5:1 C6:1 | Eb6:3 D6:1 | Db6:2 F6:1 Ab6:1 | G6:4 | Ab5:2 C6:1 F6:1 | Eb6:2 G6:2 | F6:1 Eb6:1 Db6:1 F6:1 | D6:2 B5:2'
    cc = ['Fm', 'Cm', 'Db', 'Eb', 'Fm', 'Cm', 'Db', 'G7']
    s = Hall(160, 74)
    s.grand(['Cm', 'Ab', 'Db', 'G7'], 'C5:2 G5:2 | Ab5:2 Eb5:2 | F5:2 Ab5:2 | G5:4', timp='x...x...x.x.xxxx', toll=1)
    s.section(['Cm', 'Ab', 'Db', 'G7'], None, bass='hold', drums='tick', arp='fall')
    s.grand(ca, A, timp='x..xx...', toll=4)
    s.section(ca, A, bass='drive', drums='rush', arp='gate', duty=.5)
    s.grand(cn, None, brass=0, timp='x.xxx.xx')
    s.section(cn, N, bass='riff', riff=[0, 0, 12, 0, 0, 12, 0, 7], drums='iron2', third=1, fill=False)
    s.grand(cb, B, timp='x...x.x.', toll=2)
    s.section(cb, B, bass='drive', drums='rush', arp='up', arpup=12, third=1)
    s.grand(cc, C, timp='x.......', toll=2)
    s.section(cc, C, bass='hold', drums='half', arp='wave', arpup=12, duty=.5)
    s.grand(ca, A, timp='x..xx.x.', toll=4)
    s.section(ca, A, bass='drive', drums='iron2', arp='gate', arpup=12, third=1, high=1)
    s.grand(cn, N, choir=1, timp='xxx.xxx.')
    s.section(cn, N, bass='riff', riff=[0, 0, 12, 0, 0, 12, 0, 7], drums='iron2', arp='fall', arpup=12, third=1, high=1)
    # the last round
    s.grand(steps(cb, 1), B, up=1, timp='x..xx.xx', toll=2)
    s.section(steps(cb, 1), B, up=1, bass='drive', drums='rush', arp='up', arpup=12, third=1)
    s.grand(steps(ca, 1), A, up=1, timp='x.xxx.xx', toll=2)
    s.section(steps(ca, 1), A, up=1, bass='drive', drums='iron2', arp='wave', arpup=12, third=1, high=1, duty=.5)
    s.grand(['A', 'B', 'Cm', 'Ab', 'Fm', 'G7'], 'E6:2 C#6:2 | F#6:2 D#6:2 | G6:3 Eb6:1 | Ab6:2 Eb6:2 | F6:1 Ab6:1 C7:2 | B6:2 G6:2', timp='x...x...x.x.x.xx', toll=1)
    s.section(['A', 'B', 'Cm', 'Ab', 'Fm', 'G7'], 'E6:2 C#6:2 | F#6:2 D#6:2 | G6:3 Eb6:1 | Ab6:2 Eb6:2 | F6:1 Ab6:1 C7:2 | B6:2 G6:2', bass='eight', drums='four', arp='up', arpup=12)
    s.echo('lead', .75, .4, .22)
    s.echo('arp', .75, .5, .32)
    for k in ('choir', 'brass', 'toll', 'timp'):
        s.echo(k, 1, .5, .32)
    s.mix(dict(lead=.3, harm=.14, arp=.11, bass=.34, sub=.26, drum=.44, hat=.08, metal=.11, choir=.36, brass=.32, timp=.28, toll=.16), path)


if __name__ == '__main__':
    {'blocks': blocks, 'press': press, 'tetra': tetra, 'maze': maze, 'lock': bolt, 'laby': laby, 'palace': palace, 'chrome': bumper, 'jackpot': jackpot, 'over': over, 'zero': zero}[sys.argv[1]](sys.argv[2])
