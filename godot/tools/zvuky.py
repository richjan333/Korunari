#!/usr/bin/env python3
"""Syntetické zvuky Korunářů: vše vzniká výpočtem (žádné nahrávky), výstup 16bit mono WAV v assets/sound/.

  python3 tools/zvuky.py            vygeneruje všechny zvuky a vypíše měření
  python3 tools/zvuky.py --mereni   jen změří hotové soubory

Smyčky jsou přesně periodické: šum se tvaruje ve frekvenční oblasti (kruhová konvoluce) a události
přetékající přes konec pokračují na začátku, takže šev neexistuje.
"""
import sys
import wave
import zlib
from pathlib import Path

import numpy as np

SR = 32000
OUT = Path(__file__).resolve().parent.parent / "assets" / "sound"
LOOPS = ["vitr_den", "vitr_noc", "cvrcci", "dest", "dest_strecha", "potok", "ohen", "pila", "kladivo"]

rng = np.random.default_rng(0)


# ------------------------------------------------------------------ stavební prvky

def times(n):
    return np.arange(n) / SR


def samples(sec):
    return int(round(sec * SR))


def band(freqs, lo, hi, order=2):
    """Plynulá pásmová propust jako násobič spektra."""
    f = np.maximum(freqs, 1e-3)
    return 1.0 / np.sqrt(1.0 + (lo / f) ** (2 * order)) / np.sqrt(1.0 + (f / hi) ** (2 * order))


def noise(n, lo=20, hi=15000, tilt=0.0, order=2):
    """Periodický filtrovaný šum s RMS 1; tilt = sklon 1/f^tilt (0 bílý, 0.5 růžový, 1 hnědý)."""
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    spec *= band(f, lo, hi, order) / np.maximum(f, 20.0) ** tilt
    x = np.fft.irfft(spec, n)
    return x / (np.sqrt(np.mean(x * x)) + 1e-12)


def filt(x, lo=20, hi=15000, order=2):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) * band(f, lo, hi, order), len(x))


def wobble(n, cycles, depth=1.0):
    """Pomalá náhodná obálka 0..1, periodická (celé počty cyklů na délku)."""
    t = np.arange(n) / n
    x = sum(rng.uniform(0.4, 1.0) * np.sin(2 * np.pi * (c * t + rng.random())) for c in cycles)
    x = (x - x.min()) / (x.max() - x.min() + 1e-12)
    return 1.0 - depth + depth * x


def add(buf, at, snip, amp=1.0, wrap=True):
    """Přičte úryvek od času at (s); ve smyčce přetéká na začátek."""
    i = samples(at)
    if wrap:
        np.add.at(buf, (i + np.arange(len(snip))) % len(buf), snip * amp)
    else:
        m = min(len(snip), len(buf) - i)
        if m > 0:
            buf[i:i + m] += snip[:m] * amp


def env(n, attack=0.002, decay=0.05):
    t = times(n)
    return np.minimum(1.0, t / max(attack, 1e-5)) * np.exp(-t / decay)


def grain(dur, lo, hi, decay=None, attack=0.0005):
    n = max(8, samples(dur))
    x = noise(max(n, 256), lo, hi)[:n]
    return x * env(n, attack, decay or dur / 4) * fade(n)


def fade(n, ms=3.0):
    k = min(n // 2, samples(ms / 1000))
    out = np.ones(n)
    if k > 0:
        out[:k] *= np.linspace(0, 1, k)
        out[-k:] *= np.linspace(1, 0, k)
    return out


def modal(dur, modes, attack=0.0008):
    """Součet tlumených sinusovek: modes = [(frekvence, útlum s, síla)]."""
    n = samples(dur)
    t = times(n)
    out = np.zeros(n)
    for f, d, a in modes:
        out += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 0.3)) * np.exp(-t / d)
    return out * np.minimum(1.0, t / attack) * fade(n, 4)


def sweep(dur, f0, f1, vibrato=0.0, vib_rate=30.0):
    n = samples(dur)
    t = times(n)
    f = np.geomspace(f0, f1, n) * (1 + vibrato * np.sin(2 * np.pi * vib_rate * t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def voice(dur, f0, f1, formants, jitter=0.0, breath=0.1):
    """Hlas: řada hlasivkových pulsů s kolísavou výškou prohnaná formanty."""
    n = samples(dur)
    src = np.zeros(n)
    pos = 0.0
    while pos < n - 1:
        k = pos / n
        f = (f0 + (f1 - f0) * k) * (1 + rng.uniform(-jitter, jitter))
        src[int(pos)] += rng.uniform(1 - jitter, 1.0)
        pos += SR / max(f, 12.0)
    src += breath * rng.standard_normal(n) * 0.25
    f = np.fft.rfftfreq(n * 2, 1 / SR)
    shape = sum(a / (1.0 + ((f - fc) / bw) ** 2) for fc, bw, a in formants)
    out = np.fft.irfft(np.fft.rfft(src, n * 2) * shape * band(f, 70, 6000), n * 2)[:n]
    return out / (np.max(np.abs(out)) + 1e-12)


# ------------------------------------------------------------------ smyčky

def vitr_den():
    n = samples(16)
    body = noise(n, 90, 700, 0.5) * wobble(n, [2, 3, 5], 0.65)
    leaves = noise(n, 2200, 8000, 0.3) * wobble(n, [3, 7, 11], 0.9) ** 2
    flutter = wobble(n, [61, 97, 143], 0.5)
    return body + 0.33 * leaves * flutter


def vitr_noc():
    n = samples(18)
    deep = noise(n, 45, 260, 0.7) * wobble(n, [1, 3, 4], 0.6)
    howl = noise(n, 240, 340, 0.0, 6) * wobble(n, [2, 5], 1.0) ** 3
    air = noise(n, 900, 3000, 0.6) * wobble(n, [2, 3, 7], 0.8) ** 2
    return deep + 0.22 * howl + 0.1 * air


def cvrcci():
    n = samples(12)
    out = np.zeros(n)
    for _ in range(6):
        f = rng.uniform(3800, 4900)
        period = 12 / int(rng.integers(14, 26))  # celý počet cvrknutí na smyčku
        amp = rng.uniform(0.15, 1.0) ** 1.5
        offset = rng.uniform(0, period)
        pulses = int(rng.integers(3, 5))
        pn = samples(0.016)
        t = times(pn)
        pulse = (np.sin(2 * np.pi * f * t) + 0.12 * np.sin(4 * np.pi * f * t)) * np.sin(np.pi * t / t[-1]) ** 2
        for k in range(int(round(12 / period))):
            if rng.random() < 0.12:
                continue
            for p in range(pulses):
                add(out, offset + k * period + p * 0.026, pulse, amp * (0.7 if p == 0 else 1.0))
    return out + 0.02 * noise(n, 3000, 7000)


def dest():
    n = samples(10)
    out = 0.5 * noise(n, 900, 9000, 0.35) * wobble(n, [3, 7, 13], 0.25)
    kinds = [grain(0.004, 2500, 11000) for _ in range(24)] + [grain(0.009, 900, 4000) for _ in range(12)]
    for _ in range(3800):
        add(out, rng.uniform(0, 10), kinds[rng.integers(len(kinds))], rng.uniform(0, 1) ** 3 * 2.2)
    return out


def dest_strecha():
    n = samples(10)
    out = 0.35 * noise(n, 120, 1100, 0.6)
    drops = [modal(0.09, [(f, 0.018, 1.0), (f * 1.74, 0.01, 0.5)]) + np.pad(grain(0.006, 400, 3000), (0, samples(0.09) - samples(0.006))) * 0.4
             for f in rng.uniform(150, 420, 20)]
    for _ in range(420):
        add(out, rng.uniform(0, 10), drops[rng.integers(len(drops))], rng.uniform(0.05, 1) ** 2)
    return out


def potok():
    n = samples(12)
    out = 0.16 * noise(n, 350, 2600, 0.4) * wobble(n, [5, 11, 23], 0.5)
    for _ in range(1300):  # bubliny: krátké tóny, jejichž výška stoupá
        f = 2 ** rng.uniform(np.log2(380), np.log2(1900))
        dur = rng.uniform(0.018, 0.07)
        b = sweep(dur, f, f * rng.uniform(1.15, 1.7))
        b *= env(len(b), 0.004, dur / 3) * fade(len(b))
        add(out, rng.uniform(0, 12), b, rng.uniform(0.05, 1) ** 2 * 0.55 * (600 / f) ** 0.5)
    return out


def ohen():
    n = samples(11)
    roar = 0.22 * noise(n, 60, 380, 0.6) * wobble(n, [13, 29, 47], 0.55)
    hiss = 0.035 * noise(n, 2500, 9000, 0.2) * wobble(n, [5, 17, 31], 0.9)
    out = roar + hiss
    ticks = [grain(rng.uniform(0.002, 0.008), 1200, 10000) for _ in range(30)]
    for _ in range(190):  # praskání ve shlucích
        at = rng.uniform(0, 11)
        for k in range(int(rng.integers(1, 5))):
            add(out, at + k * rng.uniform(0.006, 0.03), ticks[rng.integers(len(ticks))], rng.uniform(0.05, 1) ** 2.5 * 1.5)
    for _ in range(14):  # prasknutí polena
        pop = modal(0.06, [(rng.uniform(350, 900), 0.008, 1.0), (rng.uniform(1300, 2600), 0.005, 0.7)])
        add(out, rng.uniform(0, 11), pop, rng.uniform(0.5, 1.2))
        add(out, rng.uniform(0, 11), grain(0.012, 500, 7000), rng.uniform(0.6, 1.4))
    return out


def pila():
    n = samples(1.4)
    out = np.zeros(n)
    for at, dur, teeth, amp in [(0.02, 0.6, 118, 1.0), (0.72, 0.62, 92, 0.65)]:
        m = samples(dur)
        t = times(m)
        speed = np.sin(np.pi * t / dur)
        phase = np.cumsum(teeth * (0.45 + 0.55 * speed)) / SR
        bite = (phase % 1.0) ** 0.4 * (1.0 - (phase % 1.0)) ** 2
        x = noise(m, 700, 4500) * bite * 3 + 0.35 * noise(m, 250, 600) * bite * 3
        x += 0.1 * np.sin(2 * np.pi * 1870 * t) * bite
        add(out, at, x * speed ** 0.7, amp)
    return out


def _hammer_hit():
    ring = modal(0.22, [(2350, 0.035, 0.35), (3870, 0.02, 0.18)])
    wood = modal(0.22, [(160, 0.045, 1.0), (395, 0.028, 0.6), (870, 0.014, 0.35)])
    click = np.zeros(len(ring))
    add(click, 0, grain(0.008, 1500, 9000), 0.35, wrap=False)
    return ring + wood + click


def kladivo():
    out = np.zeros(samples(1.2))
    add(out, 0.05, _hammer_hit(), 1.0)
    add(out, 0.62, _hammer_hit(), 0.75)
    return out


# ------------------------------------------------------------------ jednorázové zvuky

def krok_listi():
    out = np.zeros(samples(0.28))
    for part, amp in [(0.01, 1.0), (rng.uniform(0.07, 0.11), 0.65)]:
        for _ in range(45):
            add(out, part + rng.exponential(0.022), grain(rng.uniform(0.002, 0.009), rng.uniform(900, 2500), 9000), amp * rng.uniform(0.05, 0.6), wrap=False)
        add(out, part, grain(0.05, 70, 300, 0.014, 0.004), amp * 0.5, wrap=False)
    return out * fade(len(out), 8)


def _plank(f0):
    return modal(0.2, [(f0, 0.035, 1.0), (f0 * 2.31, 0.022, 0.5), (f0 * 3.9, 0.012, 0.28), (f0 * 6.2, 0.007, 0.14)], 0.002)


def krok_prkno():
    out = np.zeros(samples(0.26))
    f = rng.uniform(105, 165)
    add(out, 0.005, _plank(f), 1.0, wrap=False)
    add(out, 0.005, grain(0.012, 600, 5000), 0.18, wrap=False)
    add(out, rng.uniform(0.07, 0.1), _plank(f * 1.22)[:samples(0.14)] * fade(samples(0.14), 10), 0.4, wrap=False)
    return out


def _creak(dur, f0, f1, res):
    """Vrzání: trhaný pohyb dřeva nebo lana (pulsy s kolísavou frekvencí přes rezonance)."""
    x = voice(dur, f0, f1, [(r, r * 0.08, 1.0) for r in res], 0.25, 0.0)
    return x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 1.5


def krok_lavka():
    out = np.zeros(samples(0.42))
    add(out, 0.005, _plank(rng.uniform(85, 120)), 1.0, wrap=False)
    add(out, 0.05, _creak(rng.uniform(0.22, 0.34), rng.uniform(55, 90), rng.uniform(90, 140), [rng.uniform(500, 700), rng.uniform(1100, 1600)]), 0.32, wrap=False)
    return out


def sek():
    out = np.zeros(samples(0.4))
    f = rng.uniform(190, 240)
    add(out, 0.004, modal(0.35, [(f, 0.06, 1.0), (f * 2.4, 0.04, 0.7), (f * 4.1, 0.022, 0.4), (f * 7.3, 0.01, 0.2)]), 1.0, wrap=False)
    add(out, 0.0, grain(0.014, 1200, 10000), 0.6, wrap=False)
    for _ in range(25):
        add(out, 0.01 + rng.exponential(0.035), grain(0.004, 1800, 9000), rng.uniform(0.03, 0.22), wrap=False)
    return out


def sber():
    out = np.zeros(samples(0.32))
    for _ in range(35):
        add(out, rng.uniform(0.0, 0.16), grain(0.006, 1200, 7000), rng.uniform(0.02, 0.25), wrap=False)
    add(out, 0.13, modal(0.14, [(rng.uniform(380, 520), 0.022, 1.0), (rng.uniform(950, 1200), 0.012, 0.5)]), 0.7, wrap=False)
    return out * fade(len(out), 6)


def jidlo():
    out = np.zeros(samples(1.1))
    for k, at in enumerate([0.03, 0.38, 0.72]):
        for _ in range(38):
            add(out, at + rng.uniform(0, 0.13), grain(rng.uniform(0.003, 0.012), 500, 4500), rng.uniform(0.03, 0.5) * (1 - 0.2 * k), wrap=False)
        add(out, at + 0.15, voice(0.1, 130, 105, [(320, 120, 1.0), (900, 200, 0.2)], 0.03, 0.4) * np.sin(np.pi * np.linspace(0, 1, samples(0.1))), 0.14, wrap=False)
    return out


def zebrik():
    out = np.zeros(samples(0.5))
    add(out, 0.01, _plank(rng.uniform(190, 230)), 0.8, wrap=False)
    add(out, 0.08, _creak(0.3, 70, 130, [640, 1450]), 0.4, wrap=False)
    return out


def kousnuti():
    out = np.zeros(samples(0.35))
    add(out, 0.0, grain(0.025, 1500, 8000, 0.006), 0.9, wrap=False)
    add(out, 0.03, grain(0.022, 900, 6000, 0.006), 0.7, wrap=False)
    add(out, 0.02, modal(0.2, [(95, 0.05, 1.0), (180, 0.025, 0.5)]), 1.0, wrap=False)
    for _ in range(30):
        add(out, 0.05 + rng.exponential(0.04), grain(0.008, 250, 1800), rng.uniform(0.05, 0.4), wrap=False)
    return out


def zraneni():
    out = np.zeros(samples(0.42))
    add(out, 0.0, modal(0.18, [(70, 0.05, 1.0), (140, 0.03, 0.5)]), 0.9, wrap=False)
    v = voice(0.28, 150, 95, [(620, 90, 1.0), (1080, 130, 0.55), (2500, 250, 0.15)], 0.04, 0.5)
    add(out, 0.04, v * env(len(v), 0.02, 0.12) * fade(len(v), 20), 0.9, wrap=False)
    return out


def chrceni():
    dur = rng.uniform(0.9, 1.4)
    v = voice(dur, rng.uniform(38, 55), rng.uniform(26, 44), [(rng.uniform(380, 520), 110, 1.0), (rng.uniform(850, 1100), 160, 0.6), (2300, 400, 0.15)], 0.35, 0.9)
    n = len(v)
    gurgle = 0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(rng.uniform(7, 13) + 3 * np.sin(2 * np.pi * 1.7 * times(n))) / SR)
    breath = 0.18 * noise(n, 300, 2200, 0.4)
    return (v * gurgle + breath * gurgle) * np.sin(np.pi * np.linspace(0, 1, n)) ** 0.8


def krysa():
    out = np.zeros(samples(0.6))
    at = 0.01
    for _ in range(int(rng.integers(2, 5))):
        dur = rng.uniform(0.035, 0.09)
        f = rng.uniform(3200, 5200)
        s = sweep(dur, f, f * rng.uniform(0.7, 1.35), 0.07, rng.uniform(40, 90))
        s = s + 0.3 * np.sin(2 * np.arcsin(np.clip(s, -1, 1)))
        add(out, at, s * np.sin(np.pi * np.linspace(0, 1, len(s))) ** 0.7, rng.uniform(0.5, 1.0), wrap=False)
        at += dur + rng.uniform(0.015, 0.07)
    for _ in range(40):  # drápky v listí
        add(out, rng.uniform(0, 0.55), grain(0.003, 2500, 10000), rng.uniform(0.02, 0.28), wrap=False)
    return out


def sova():
    out = np.zeros(samples(2.2))
    f = rng.uniform(340, 410)
    for at, dur, amp in [(0.05, 0.42, 0.75), (0.68, 0.2, 0.5), (0.95, 0.75, 1.0)]:
        n = samples(dur)
        tone = sweep(dur, f * 1.03, f * 0.95, 0.012, 11)
        tone += 0.12 * sweep(dur, f * 2.06, f * 1.9, 0.012, 11)
        tone += 0.07 * noise(n, f * 0.8, f * 1.3, 0, 4)
        add(out, at, tone * np.sin(np.pi * np.linspace(0, 1, n)) ** 0.9, amp, wrap=False)
    for k, echo in enumerate([0.09, 0.17, 0.29]):  # ozvěna lesa
        out[samples(echo):] += filt(out, 100, 900)[:-samples(echo)] * 0.16 / (k + 1)
    return out * fade(len(out), 20)


def ptak(kind):
    out = np.zeros(samples(1.5))
    at = 0.03
    base = [3400, 2600, 4300, 3000][kind]
    count = [5, 3, 9, 4][kind]
    for i in range(count):
        dur = [0.07, 0.17, 0.035, 0.11][kind] * rng.uniform(0.8, 1.25)
        f = base * rng.uniform(0.85, 1.15)
        ratio = [0.75, 1.3, 1.05, 0.8 if i % 2 else 1.25][kind]
        s = sweep(dur, f, f * ratio, 0.03 if kind != 2 else 0.01, 45)
        s += 0.15 * sweep(dur, 2 * f, 2 * f * ratio)
        add(out, at, s * np.sin(np.pi * np.linspace(0, 1, len(s))) ** 1.4, rng.uniform(0.6, 1.0), wrap=False)
        at += dur + [0.06, 0.16, 0.025, 0.09][kind] * rng.uniform(0.8, 1.4)
    for k, echo in enumerate([0.11, 0.23]):
        out[samples(echo):] += out[:-samples(echo)] * 0.12 / (k + 1)
    return out * fade(len(out), 10)


def poplach():
    out = np.zeros(samples(2.2))
    cans = []
    for _ in range(5):
        f = rng.uniform(700, 1500)
        cans.append(modal(0.4, [(f, 0.08, 1.0), (f * 1.59, 0.06, 0.8), (f * 2.65, 0.04, 0.55), (f * 3.9, 0.025, 0.35), (f * 5.4, 0.015, 0.2)]))
    at = 0.0
    while at < 1.7:
        add(out, at, cans[rng.integers(len(cans))], rng.uniform(0.25, 1.0) * np.exp(-at / 1.4), wrap=False)
        add(out, at, grain(0.006, 2000, 10000), 0.25, wrap=False)
        at += rng.uniform(0.025, 0.13)
    return out * fade(len(out), 10)


def hotovo():
    out = np.zeros(samples(1.4))
    add(out, 0.01, _plank(210), 1.0, wrap=False)
    add(out, 0.17, _plank(265), 0.9, wrap=False)
    for at, f in [(0.34, 523.25), (0.52, 783.99)]:
        add(out, at, modal(0.85, [(f, 0.32, 1.0), (f * 2.0, 0.12, 0.18), (f * 3.01, 0.06, 0.08)], 0.008), 0.45, wrap=False)
    return out


def klik():
    return modal(0.07, [(620, 0.012, 1.0), (1480, 0.007, 0.5), (2900, 0.004, 0.2)], 0.001)


def smrt():
    n = samples(3.0)
    t = times(n)
    out = sum(a * sweep(3.0, f, f * 0.72) for f, a in [(110, 1.0), (111.3, 0.8), (164.8, 0.4), (55, 0.7)])
    out += 0.4 * noise(n, 80, 500, 0.7) * np.exp(-t / 0.9)
    return out * np.minimum(1, t / 0.08) * np.exp(-t / 1.1) * fade(n, 30)


def ton_struna():
    """Drnknutí na strunu, A3 = 220 Hz."""
    n = samples(3.2)
    t = times(n)
    out = np.zeros(n)
    for k in range(1, 14):
        a = np.sin(np.pi * k * 0.22) / k ** 1.4
        out += a * np.sin(2 * np.pi * 220 * k * (1 + 0.0003 * k * k) * t) * np.exp(-t / (1.1 / k ** 0.75))
    add(out, 0, grain(0.01, 800, 5000), 0.05, wrap=False)
    return out * np.minimum(1, t / 0.004) * fade(n, 20)


def ton_zvon():
    """Měkký zvonivý tón (kalimba), A4 = 440 Hz."""
    return modal(3.6, [(440, 1.0, 1.0), (441.2, 0.9, 0.5), (1188, 0.22, 0.16), (2376, 0.08, 0.05)], 0.012)


def ton_hluk():
    """Temný táhlý tón, A1 = 55 Hz s harmonickými."""
    n = samples(5.0)
    t = times(n)
    out = np.zeros(n)
    for f, a in [(55, 1.0), (55.4, 0.8), (110.2, 0.55), (164.6, 0.22), (220.9, 0.14), (330, 0.06)]:
        out += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6))
    out += 0.25 * noise(n, 60, 300, 0.5)
    return out * np.minimum(1, t / 1.6) * np.minimum(1, (5.0 - t) / 2.2)


def buben():
    n = samples(0.9)
    out = sweep(0.9, 92, 48) * env(n, 0.004, 0.22)
    add(out, 0, grain(0.03, 80, 900, 0.01), 0.3, wrap=False)
    return out * fade(n, 10)


# ------------------------------------------------------------------ výstup a měření

# jméno → (funkce, cílová hlasitost v dBFS: smyčky celkové RMS, ostatní RMS nejhlasitějších 100 ms)
SOUNDS = {
    "vitr_den": (vitr_den, -24), "vitr_noc": (vitr_noc, -24), "cvrcci": (cvrcci, -28), "dest": (dest, -21),
    "dest_strecha": (dest_strecha, -23), "potok": (potok, -22), "ohen": (ohen, -22), "pila": (pila, -20), "kladivo": (kladivo, -22),
    **{f"krok_listi_{i}": (krok_listi, -19) for i in range(1, 5)},
    **{f"krok_prkno_{i}": (krok_prkno, -17) for i in range(1, 5)},
    **{f"krok_lavka_{i}": (krok_lavka, -18) for i in range(1, 5)},
    **{f"sek_{i}": (sek, -15) for i in range(1, 4)},
    **{f"sber_{i}": (sber, -19) for i in range(1, 3)},
    "jidlo": (jidlo, -19), "zebrik": (zebrik, -18), "kousnuti": (kousnuti, -13), "zraneni": (zraneni, -14),
    **{f"chrceni_{i}": (chrceni, -17) for i in range(1, 4)},
    **{f"krysa_{i}": (krysa, -19) for i in range(1, 4)},
    **{f"sova_{i}": (sova, -20) for i in range(1, 3)},
    **{f"ptak_{i}": (lambda k=i: ptak(k - 1), -22) for i in range(1, 5)},
    "poplach": (poplach, -15), "hotovo": (hotovo, -17), "klik": (klik, -20), "smrt": (smrt, -15),
    "ton_struna": (ton_struna, -18), "ton_zvon": (ton_zvon, -19), "ton_hluk": (ton_hluk, -20), "buben": (buben, -15),
}
PEAK = 10 ** (-1.5 / 20)


def level(x, loop):
    if loop:
        return np.sqrt(np.mean(x * x))
    w = min(len(x), samples(0.1))
    c = np.concatenate([[0.0], np.cumsum(x * x)])
    return np.sqrt(np.max(c[w:] - c[:-w]) / w)


def master(x, target, loop):
    x = x - np.mean(x)
    x *= 10 ** (target / 20) / (level(x, loop) + 1e-12)
    # měkký omezovač: pod kolenem beze změny, špičky se plynule stlačí pod PEAK
    knee = PEAK * 0.6
    over = np.abs(x) > knee
    x[over] = np.sign(x[over]) * (knee + (PEAK - knee) * np.tanh((np.abs(x[over]) - knee) / (PEAK - knee)))
    return x


def write(name, x):
    data = np.round(x * 32767).astype("<i2")
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def measure():
    total = 0
    bad = []
    print(f"{'zvuk':14} {'s':>6} {'RMS':>6} {'špička':>6} {'těžiště Hz':>10} {'<250':>5} {'>4k':>5} {'šev':>5}")
    for name in SOUNDS:
        path = OUT / f"{name}.wav"
        total += path.stat().st_size
        with wave.open(str(path)) as w:
            x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(float) / 32768
        power = np.abs(np.fft.rfft(x)) ** 2
        f = np.fft.rfftfreq(len(x), 1 / SR)
        centroid = np.sum(f * power) / np.sum(power)
        low = np.sum(power[f < 250]) / np.sum(power)
        high = np.sum(power[f > 4000]) / np.sum(power)
        peak = 20 * np.log10(np.max(np.abs(x)) + 1e-12)
        rms = 20 * np.log10(np.sqrt(np.mean(x * x)) + 1e-12)
        seam = ""
        if name in LOOPS:  # skok přes šev vůči běžnému kroku mezi vzorky (99,5. percentil)
            ratio = abs(x[0] - x[-1]) / (np.percentile(np.abs(np.diff(x)), 99.5) + 1e-9)
            seam = f"{ratio:.2f}"
            if ratio > 1.0:
                bad.append(name + ": šev")
        if peak > -1.0:
            bad.append(name + ": přebuzení")
        print(f"{name:14} {len(x) / SR:6.2f} {rms:6.1f} {peak:6.1f} {centroid:10.0f} {low:5.2f} {high:5.2f} {seam:>5}")
    print(f"celkem {total / 1e6:.1f} MB, souborů {len(SOUNDS)}; problémy: {bad or 'žádné'}")
    return not bad


def main():
    global rng
    if "--mereni" not in sys.argv:
        OUT.mkdir(parents=True, exist_ok=True)
        for name, (make, target) in SOUNDS.items():
            rng = np.random.default_rng(zlib.crc32(name.encode()))  # stejné jméno = stejný zvuk
            write(name, master(make(), target, name in LOOPS))
    return 0 if measure() else 1


if __name__ == "__main__":
    sys.exit(main())
