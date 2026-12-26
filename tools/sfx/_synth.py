"""Plain tones and noise: what a description stands for. cast.py compares recordings with them, and only the Christmas clips
(recipes.py, DRAWN) are still played by them."""
import numpy as np
from engine import SR, Layer, filt, fade, rng, env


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


