"""python3 -I tools/music/loop.py <dir of originals> <out dir> [name ...]
Cuts a seamless loop out of each track in tracks.tsv (name, file, from, to, credit): looks for two moments that sound alike, joins
them on the beat, and brings every track to the same loudness."""
import os, re, subprocess, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = sys.argv[1:3]
SR, HOP, LUFS = 44100, 2048, -16.0


def read(p):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ar', str(SR), '-ac', '2', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).reshape(-1, 2).astype(np.float64)


def views(m):
    n = (len(m) - 4096) // HOP
    f = np.fft.rfftfreq(4096, 1 / SR)
    e = np.geomspace(60, 9000, 61)
    j = np.searchsorted(f, e)
    w = np.hanning(4096)
    V = np.zeros((n, 60))
    for i in range(n):
        X = np.abs(np.fft.rfft(m[i * HOP:i * HOP + 4096] * w))
        c = np.concatenate([[0], np.cumsum(X)])
        V[i] = np.log1p(np.maximum(0, c[j[1:]] - c[j[:-1]]) / np.maximum(1, j[1:] - j[:-1]))
    V -= V.mean(1, keepdims=True)
    return V / (np.linalg.norm(V, axis=1, keepdims=True) + 1e-9)


def one(row):
    name, file, lo, hi = row[:4]
    x = read(f'{SRC}/{file}')
    lo, hi = float(lo), min(float(hi), len(x) / SR - .5)
    m = x.mean(1)
    V = views(m)
    fps = SR / HOP
    C = int(5 * fps)                                        # five seconds either side have to agree
    best = (-1,)
    for a in range(int(lo * fps), int((lo + max(14, (hi - lo) * .3)) * fps)):
        A = V[a:a + C]
        lo_b, hi_b = a + int(max(45, (hi - lo) * .6) * fps), int(hi * fps) - C
        for b in range(lo_b, min(hi_b, len(V) - C)):
            s = (A[::6] * V[b:b + C][::6]).sum() / len(A[::6])
            s += .04 * (b - a) / fps / (hi - lo)            # a longer loop repeats less
            if s > best[0]:
                best = (s, a, b)
    s, a, b = best
    a *= HOP
    b *= HOP
    w = int(.6 * SR)
    r = int(.09 * SR)                                       # then line the two up to the sample
    A = m[a:a + w]
    B = m[b - r:b + w + r]
    c = np.correlate(B, A, 'valid')
    n = np.sqrt(np.convolve(B ** 2, np.ones(w), 'valid')) + 1e-9
    b += int(np.argmax(c / n)) - r
    y = x[a:b].copy()
    f = min(int(.12 * SR), a)
    if f:
        t = np.linspace(0, np.pi / 2, f)[:, None]
        y[-f:] = y[-f:] * np.cos(t) + x[a - f:a] * np.sin(t)
    y = np.clip(y, -4, 4).astype(np.float32)
    raw = y.tobytes()
    pre = ['ffmpeg', '-v', 'info', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-']
    e = subprocess.run([*pre, '-af', 'ebur128', '-f', 'null', '-'], input=raw, capture_output=True).stderr.decode()
    was = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1])
    subprocess.run([*pre, '-af', f'volume={LUFS - was:.2f}dB,alimiter=limit=.93:level=false', '-c:a', 'libmp3lame', '-b:a', '112k', '-y', f'{OUT}/{name}.mp3'], input=raw, capture_output=True, check=True)
    return f'{name:15s} {a / SR:6.1f}-{b / SR:6.1f}s = {len(y) / SR:6.1f}s  alike {s:.2f}  was {was} LUFS'


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    rows = [l.rstrip('\n').split('\t') for l in open(f'{HERE}/tracks.tsv') if l.strip() and l[0] != '#']
    rows = [r for r in rows if len(sys.argv) < 4 or r[0] in sys.argv[3:]]
    with ProcessPoolExecutor(3) as ex:
        for t in ex.map(one, rows):
            print(t, flush=True)
