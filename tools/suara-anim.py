"""Suara video animasi mesin: efek tiap gerak mesin saja, tanpa musik latar.
Semua detik dibaca dari asset/3d/<mesin>-timeline.json (node tools/timeline-anim.mjs), jadi tidak bisa meleset dari gambar.

    python ~/.claude/skills/teardown/run_sfx.py tools/suara-anim.py --out suara.wav [--timeline asset/3d/f-closing-timeline.json]

Mesin suara: sfx/ di skill teardown (Python standar, 48 kHz). -18 LUFS: target lebih keras membuat hantaman pecah karena efeknya jarang.
"""

import os
import tempfile

from sfx.score_kit import airy, hiss, motor, puff, rattle, rumble, thud
from sfx.synth import click, whoosh

TIMELINE = "../asset/3d/mould-mc-timeline.json"
OUT = os.path.join(tempfile.gettempdir(), "mould-mc-suara.wav")
TARGET_LUFS = -18.0
SEED = 7


def score(mix, tl):
    # pembuka: bagian mendarat satu per satu, lalu warna menyapu kanan ke kiri
    for i, t in enumerate(tl["assemble"]):
        mix.put(t, thud(150, 0.025, 0.18), 0.03, pan=0.5 - i / 20)
        mix.put(t, click(2600, 0.02), 0.012, pan=0.5 - i / 20)
    a, b = tl["paint"]
    mix.put(a, whoosh(b - a + 0.3, 500, 3200, peak=0.75), 0.03)

    # kamera dan penampang
    for t in tl["camera"]:
        mix.put(t - 0.1, airy(1.2, 700, 1500, 0.6), 0.018)
    for t in tl["sectionOn"]:
        mix.put(t, click(1800, 0.04), 0.05)
    for t in tl["sectionOff"]:
        mix.put(t, click(1200, 0.04), 0.04)

    # mesin: satu bunyi per kejadian; daftarnya sama dengan suara popup (cues di src/anim3d.mjs, src/anim-fclosing.mjs, src/anim-pouringcup.mjs, src/anim-drill.mjs, src/anim-scutter.mjs, src/anim-vcheck.mjs)
    sound = {
        "rail": lambda t, d: (mix.put(t, rumble(d, lambda u: 55, 1.0), 0.02), mix.put(t, rattle(d, rate=7, f=800, seed=1), 0.012)),  # roda/rol
        "ram": lambda t, d: mix.put(t, motor(d, f0=110, grit_hz=500, wobble=8), 0.01),  # hidrolik
        "clamp": lambda t, d: mix.put(t, thud(70, 0.06, 0.35), 0.05),
        "louvre": lambda t, d: (mix.put(t, thud(260, 0.02, 0.15), 0.035), mix.put(t, click(900, 0.03), 0.025)),
        "sand": lambda t, d: (mix.put(t, hiss(d, fc=1800), 0.02), mix.put(t, rattle(d, rate=40, f=2400, seed=2), 0.01)),
        "cart": lambda t, d: mix.put(t, motor(d, f0=110, grit_hz=1400, wobble=17), 0.014),  # kereta, putaran lengan
        "stop": lambda t, d: mix.put(t, thud(90, 0.04, 0.3), 0.03),
        "squeeze": lambda t, d: mix.put(t, thud(55, 0.08, 0.45), 0.07),  # hantaman berat
        "release": lambda t, d: mix.put(t, puff(1.0), 0.03),  # udara dilepas
        "pour": lambda t, d: (mix.put(t, hiss(d, fc=700), 0.03), mix.put(t, rumble(d, lambda u: 40, 1.0), 0.015), mix.put(t, rattle(d, rate=25, f=1500, seed=3), 0.008)),  # logam cair
    }
    for c in tl["cues"]:
        sound[c["k"]](c["t"], c["d"])

    # penutup: bagian terangkat pergi
    mix.put(tl["outro"][0], whoosh(1.2, 3000, 400, peak=0.3), 0.03)
