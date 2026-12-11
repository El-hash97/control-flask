"""Suara video Mould M/C: musik lo-fi pelan seperti video referensi, ditambah aksen kecil pada tiap gerak mesin.
Semua detik dibaca dari asset/3d/mould-mc-timeline.json (node tools/timeline-anim.mjs), jadi tidak bisa meleset dari gambar.

    python ~/.claude/skills/teardown/run_sfx.py tools/suara-anim.py --out suara.wav

Mesin suara: sfx/ di skill teardown (Python standar, 48 kHz, master -14 LUFS).
"""

import os
import tempfile

from sfx.score_kit import airy, bed, chords, hiss, hz, motor, puff, rattle, rumble, thud
from sfx.synth import click, whoosh

TIMELINE = "../asset/3d/mould-mc-timeline.json"
OUT = os.path.join(tempfile.gettempdir(), "mould-mc-suara.wav")
TARGET_LUFS = -14.0
SEED = 7
FX = 10  # keras efek mesin terhadap musik (efek ±10 dB di bawah musik)

# satu kunci (A minor) untuk semua bunyi bernada: akor, motif, dengung motor 110 Hz
CHORDS = chords("Am9:A2 E3 G3 B3 C4/A1", "Fmaj7:F2 C3 E3 A3/F1", "Cmaj7:C3 E3 G3 B3/C2", "G6:G2 D3 E3 B3/G1")
MOTIF = [(0.5, hz("E5")), (1.5, hz("C5")), (2.5, hz("B4"))]


def score(mix, tl):
    dur = tl["duration"]
    left, right, low, drums = bed(dur, 96, CHORDS, MOTIF, kicks=(0, 2.5), snares=(1, 3), hats=8, swing=0.0, keys_vel=0.7, keys_lp=3600)
    mix.put_stereo(0, left, right, 0.09)
    mix.put(0, low, 0.06)
    mix.put(0, drums, 0.045)

    # pembuka: bagian mendarat satu per satu, lalu warna menyapu kanan ke kiri
    for i, t in enumerate(tl["assemble"]):
        mix.put(t, thud(150, 0.025, 0.18), FX * 0.03, pan=0.5 - i / 20)
        mix.put(t, click(2600, 0.02), FX * 0.012, pan=0.5 - i / 20)
    a, b = tl["paint"]
    mix.put(a, whoosh(b - a + 0.3, 500, 3200, peak=0.75), FX * 0.03)

    # kamera dan penampang
    for t in tl["camera"]:
        mix.put(t - 0.1, airy(1.2, 700, 1500, 0.6), FX * 0.018)
    for t in tl["sectionOn"]:
        mix.put(t, click(1800, 0.04), FX * 0.05)
    for t in tl["sectionOff"]:
        mix.put(t, click(1200, 0.04), FX * 0.04)

    # mesin
    for m in tl["index"]:  # flask beroda di rel
        d = m["end"] - m["start"]
        mix.put(m["start"], rumble(d, lambda t: 55, 1.0), FX * 0.02)
        mix.put(m["start"], rattle(d, rate=7, f=800, seed=1), FX * 0.012)
    for m in tl["table"]:  # ram hidrolik
        d = m["end"] - m["start"]
        mix.put(m["start"], motor(d, f0=110, grit_hz=500, wobble=8), FX * 0.01)
        if m["up"]:
            mix.put(m["end"], thud(70, 0.06, 0.35), FX * 0.05)
    for m in tl["louvre"]:  # bilah louvre membuka/menutup
        mix.put(m["start"], thud(260, 0.02, 0.15), FX * 0.035)
        mix.put(m["start"], click(900, 0.03), FX * 0.025)
    for t0, t1 in tl["pour"]:  # pasir jatuh
        mix.put(t0, hiss(t1 - t0, fc=1800), FX * 0.02)
        mix.put(t0, rattle(t1 - t0, rate=40, f=2400, seed=2), FX * 0.01)
    for m in tl["cart"]:  # kereta hopper + squeeze head
        d = m["end"] - m["start"]
        mix.put(m["start"], motor(d, f0=110, grit_hz=1400, wobble=17), FX * 0.014)
        mix.put(m["end"], thud(90, 0.04, 0.3), FX * 0.03)
    for m in tl["feet"]:  # 24 kaki: hantaman saat pasir padat, desis saat dilepas
        if m["up"]:
            mix.put(m["end"], thud(55, 0.08, 0.45), FX * 0.07)
        else:
            mix.put(m["start"], puff(1.0), FX * 0.03)

    # penutup: bagian terangkat pergi
    mix.put(tl["outro"][0], whoosh(1.2, 3000, 400, peak=0.3), FX * 0.03)
