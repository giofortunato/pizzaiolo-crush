"""Genera gli effetti sonori del gioco in assets/sounds/*.wav.

Sono sintetizzati da zero (nessun file di terze parti). Per cambiarli
modifica le funzioni qui sotto e rilancia:

    python3 scripts/make-sounds.py
"""
import math
import os
import random
import struct
import wave

RATE = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')


def env(i, n, attack=0.005, release=0.6):
    """Inviluppo: attacco rapido, coda che sfuma."""
    t = i / RATE
    a = min(1.0, t / attack) if attack else 1.0
    rel_start = n * (1 - release)
    r = 1.0 if i < rel_start else max(0.0, 1 - (i - rel_start) / (n - rel_start))
    return a * r


def tone(dur, f0, f1=None, wave_fn=math.sin, vol=0.5, attack=0.005, release=0.6, vibrato=0.0):
    n = int(dur * RATE)
    f1 = f0 if f1 is None else f1
    out, ph = [], 0.0
    for i in range(n):
        k = i / n
        f = f0 * (f1 / f0) ** k  # glissando esponenziale
        if vibrato:
            f *= 1 + vibrato * math.sin(2 * math.pi * 7 * i / RATE)
        ph += 2 * math.pi * f / RATE
        out.append(wave_fn(ph) * vol * env(i, n, attack, release))
    return out


def soft_square(ph):
    s = math.sin(ph)
    return math.tanh(3 * s) * 0.8


def noise(dur, vol=0.5, release=0.9, lowpass=0.15):
    n = int(dur * RATE)
    out, y = [], 0.0
    rnd = random.Random(42)
    for i in range(n):
        k = i / n
        a = lowpass + (1 - k) * 0.25  # il filtro si chiude: "fuuu" che si spegne
        y += a * (rnd.uniform(-1, 1) - y)
        out.append(y * vol * 2.2 * env(i, n, 0.02, release))
    return out


def seq(*parts, gap=0.0):
    out = []
    for p in parts:
        out += p + [0.0] * int(gap * RATE)
    return out


def mix(a, b):
    n = max(len(a), len(b))
    return [(a[i] if i < len(a) else 0) + (b[i] if i < len(b) else 0) for i in range(n)]


def note(name):
    names = {'C': -9, 'D': -7, 'E': -5, 'F': -4, 'G': -2, 'A': 0, 'B': 2}
    return 440 * 2 ** ((names[name[0]] + 12 * (int(name[1]) - 4)) / 12)


def save(name, samples):
    os.makedirs(OUT, exist_ok=True)
    peak = max(1e-9, max(abs(s) for s in samples))
    gain = min(1.0, 0.9 / peak)
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, s * gain)) * 32767)) for s in samples))


def pop(f):
    return tone(0.09, f * 1.6, f, vol=0.6, release=0.8)


def blast(dur, dark, tail, seed, vol=1.0):
    """Un'esplosione. L'altoparlante di un telefono sotto i 400 Hz quasi non suona: qui il colpo basso è spinto fino a distorcere,
    così nascono le note medie, e il rombo si ferma a `dark` Hz invece di scendere ancora. `tail`: quanto dura, in secondi."""
    n = int(dur * RATE)
    out, mid, low, bass, ph = [], 0.0, 0.0, 0.0, 0.0
    rnd = random.Random(seed)
    for i in range(n):
        t = i / RATE
        x = rnd.uniform(-1, 1)
        a = 1 - math.exp(-2 * math.pi * (dark + 3200 * math.exp(-t / 0.13)) / RATE)
        mid += a * (x - mid)
        low += a * (mid - low)
        bass += 0.06 * (low - bass)
        roar = 5 * (low - bass) * math.exp(-t / tail)
        ph += 2 * math.pi * (52 + 170 * math.exp(-t / 0.05)) / RATE
        thump = math.tanh(5 * math.sin(ph)) * math.exp(-t / 0.13)
        crack = x * math.exp(-t / 0.01)
        out.append(vol * math.tanh(1.7 * (roar + 0.55 * thump + 0.8 * crack)) * min(1.0, (n - i) / (0.12 * RATE)))
    return out


def later(sec, samples):
    return [0.0] * int(sec * RATE) + samples


def fireworks():
    """Il gran finale: un'esplosione grande e tre più piccole che la inseguono."""
    out = blast(1.3, 380, 0.34, 7)
    for sec, more in ((0.13, blast(0.6, 600, 0.16, 11, 0.5)), (0.27, blast(0.7, 520, 0.18, 23, 0.55)), (0.46, blast(0.7, 700, 0.17, 5, 0.4))):
        out = mix(out, later(sec, more))
    return [0.72 * math.tanh(1.2 * x) for x in out]


def clink(f, vol=0.4):
    """Porcellana: tre note che non vanno d'accordo, le più alte si spengono prima."""
    n = int(0.3 * RATE)
    parts = ((1, 1, 0.07), (1.67, 0.6, 0.045), (2.74, 0.35, 0.025))
    return [vol * min(1.0, i / 20) * (1 - i / n) * sum(a * math.exp(-i / RATE / d) * math.sin(2 * math.pi * f * k * i / RATE) for k, a, d in parts)
            for i in range(n)]


def curve(points, k):
    """Il valore al tempo k (0-1) di una linea spezzata: [(tempo, valore), ...]."""
    for (k0, v0), (k1, v1) in zip(points, points[1:]):
        if k <= k1:
            return v0 + (v1 - v0) * (k - k0) / (k1 - k0)
    return points[-1][1]


def voice(dur, pitch, mouth, loud, vol=0.5, roll=0.0):
    """Un verso: una nota ricca (`pitch`, in Hz) che passa da una bocca che cambia forma (`mouth`: le due risonanze che fanno
    la vocale, in Hz). `loud` è il volume. Tutti sono curve nel tempo. `roll`: quante volte al secondo vibra, come nelle fusa."""
    n, ph, out = int(dur * RATE), 0.0, []
    for i in range(n):
        k = i / n
        f = curve(pitch, k)
        ph += 2 * math.pi * f / RATE
        f1, f2 = curve([(t, a) for t, a, _ in mouth], k), curve([(t, b) for t, _, b in mouth], k)
        s = 0.0
        for h in range(1, int(min(6000, RATE / 2) / f) + 1):
            x = h * f
            gain = 1 / (1 + ((x - f1) / 170) ** 2) + 0.6 / (1 + ((x - f2) / 260) ** 2) + 0.04
            s += gain / h ** 0.5 * math.sin(h * ph)
        if roll:
            s *= 0.55 + 0.45 * math.sin(2 * math.pi * roll * i / RATE)
        out.append(s * vol * curve(loud, k))
    return out


def jingle():
    run = seq(*(tone(0.085, note(n), vol=0.28, release=0.5) for n in ('C5', 'E5', 'G5', 'C6', 'E6')))
    fan = seq(
        tone(0.13, note('G5'), wave_fn=soft_square, vol=0.28, release=0.3),
        tone(0.13, note('A5'), wave_fn=soft_square, vol=0.28, release=0.3),
        tone(0.13, note('B5'), wave_fn=soft_square, vol=0.28, release=0.3),
        tone(1.0, note('C6'), wave_fn=soft_square, vol=0.3, release=0.65, vibrato=0.012),
        gap=0.02)
    chord = mix(mix(tone(1.0, note('C4'), vol=0.22, release=0.7), tone(1.0, note('E4'), vol=0.16, release=0.7)),
                tone(1.0, note('G4'), vol=0.16, release=0.7))
    lead = seq(run, fan, gap=0.06)
    return mix(lead, [0.0] * (len(lead) - len(chord)) + chord)


SOUNDS = {
    # scambio di due ingredienti
    'swap': lambda: tone(0.08, 320, 640, vol=0.25, release=0.7),
    # mossa non valida
    'bad': lambda: seq(tone(0.07, 220, 200, soft_square, 0.3), tone(0.1, 170, 150, soft_square, 0.3), gap=0.03),
    # match: più alto a ogni combo
    'pop1': lambda: pop(520),
    'pop2': lambda: pop(620),
    'pop3': lambda: pop(740),
    'pop4': lambda: pop(880),
    # nasce una tessera speciale
    'special': lambda: seq(*(tone(0.07, note(n), vol=0.35, release=0.5) for n in ('C6', 'E6', 'G6', 'C7'))),
    # Forno / Pala in azione
    'fire': lambda: mix(noise(0.45, 0.5), tone(0.45, 180, 70, vol=0.25, release=0.8)),
    # scoppia una Bomba
    'boom': lambda: blast(0.8, 420, 0.24, 7, 0.55),
    # le mosse avanzate scoppiano tutte insieme
    'finale': fireworks,
    # il caffè arriva al cliente: la tazzina sul piattino
    'cup': lambda: mix(clink(1850), [0.0] * int(0.09 * RATE) + clink(2280, 0.3)),
    # il gatto si muove nel sonno: "mrr?"
    'purr': lambda: voice(0.3, [(0, 300), (0.6, 360), (1, 520)], [(0, 500, 1500), (1, 700, 1900)], [(0, 0), (0.15, 1), (0.7, 0.9), (1, 0)], 0.35, roll=27),
    # il gatto se ne va: "miao"
    'meow': lambda: voice(0.62, [(0, 520), (0.25, 760), (0.5, 720), (1, 430)], [(0, 420, 2700), (0.2, 500, 2900), (0.5, 1150, 1900), (1, 620, 1150)],
                          [(0, 0), (0.08, 0.35), (0.25, 0.9), (0.55, 1), (1, 0)], 0.4),
    # il nonno brontola
    'nonno': lambda: seq(tone(0.16, 150, 120, soft_square, 0.35, vibrato=0.06), tone(0.22, 135, 95, soft_square, 0.35, vibrato=0.06), gap=0.04),
    # pizza servita: scaletta veloce, tre note di fanfara e accordo finale
    'win': jingle,
    # cliente se ne va
    'lose': lambda: seq(*(tone(d, note(n), wave_fn=soft_square, vol=0.3, release=0.5, vibrato=v) for n, d, v in
                          (('G4', 0.18, 0), ('F4', 0.18, 0), ('D4', 0.18, 0), ('B3', 0.45, 0.02)))),
}

if __name__ == '__main__':
    for name, make in SOUNDS.items():
        save(name, make())
        print('ok', name)
