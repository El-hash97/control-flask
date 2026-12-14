# Model Mould M/C untuk popup animasi (src/anim3d.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/mould_mc.py -- --out asset/3d [--sheet]
# Keluaran: mould-mc.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Semua angka di bawah dalam mm dan dikali MM saat vertex dibuat (1 unit Blender = 1 meter).
# Sumbu: X = arah line (flask masuk dari +X, keluar ke -X), -Y = sisi operator, Z = atas, z=0 = dasar flask di rel.
# Sumber bentuk: foto "moulding mc", "flask isi", IMG_20261203_131515, dan video VID_20261203_131020 (satu kereta berisi
# hopper + squeeze head, flask ditekan naik dari bawah). Ukuran = perkiraan dari foto, bukan gambar teknik.
# Dari pengguna (2026-12-12): cope = pola di meja (rongga di muka bawah); drag = pola di squeeze head, rongga di muka atas.
# Pelat pola drag (perkiraan) digantung di bawah kaki squeeze; meja tanpa pola di siklus drag.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bentuk import *  # noqa: E402,F403  bentuk dasar, material, census, ekspor (dipakai juga f_closing.py)
import line  # noqa: E402  roda drag, rol pendek, rongga drag: sama dengan stasiun line atas

# ---------- parameter (mm)
IN_X, IN_Y, IN_R = 1000, 800, 60        # lubang dalam flask
FLASK_H = 300
TOP_X, TOP_Y = 1560, 1000               # pelat atas flask
WHEEL_R, WHEEL_X, RAIL_Y = 60, 480, 465
RAIL_TOP = -2 * WHEEL_R
FLOOR = -1000
PITCH = 1750                            # jarak antar flask = langkah kereta
PLATE_X, PLATE_Y = 1100, 850            # pelat pola
TABLE_LOW, TABLE_HIGH = -260, 300       # langkah meja; 0 = pelat pola menyentuh dasar flask
FRAME_REST, FRAME_H = 60, 200           # celah flask-frame saat diam; tinggi filling frame
FOOT_NX, FOOT_NY, FOOT_PX, FOOT_PY = 6, 4, 158, 190
FOOT_X, FOOT_Y, FOOT_Z, BOLT_Z = 150, 182, 600, 12
BLADES, BLADE_P, BLADE_Z = 8, 125, 690  # louvre hopper
PANEL_X = 1100                          # panel operator, di depan kolom kanan supaya tidak menutupi flask
GUIDE_X, GUIDE_Y = 700, 580             # batang pemandu filling frame
SAND_TOL = 2                            # celah pasir-dinding
FOOT_D = [[6 + (i * 7 + j * 5) % 4 * 3 for j in range(FOOT_NY)] for i in range(FOOT_NX)]  # dalam tekan tiap kaki
ROLL_IN = 605                           # rol cope terdalam (x), 5 mm dari tepi meja tekan
PLATE_T, DRAG_UP = 20, 150              # pelat pola drag di bawah kaki: tebal, langkah turun saat squeeze (diam = terangkat)

# ---------- flask: setengah flask terbuka atas-bawah, beroda (foto flask kosong + flask isi)
def opening(z0, z1, grow=0):
    return prism(rrect(IN_X + grow, IN_Y + grow, IN_R + grow / 2), z0, z1)


body = fuse(prism(rrect(IN_X + 60, IN_Y + 60, IN_R + 30), 0, FLASK_H - 3),
            box(-650, 650, -TOP_Y / 2, TOP_Y / 2, 268, FLASK_H - 3),
            box(-TOP_X / 2, -640, -TOP_Y / 2, TOP_Y / 2, 252, 282), box(640, TOP_X / 2, -TOP_Y / 2, TOP_Y / 2, 252, 282),
            box(-600, 600, -TOP_Y / 2, TOP_Y / 2, 1, 26))
# lubang pin tembus = line.py (foto pengguna 2026-12-14): -X 52 mm, +X 44 mm, rata; cincin bush hanya di cope (node "bush")
put("flask", "steel", cut(body, opening(-50, 400), join(cyl(-line.PIN_X, 0, -50, line.PIN_R, 400), cyl(line.PIN_X, 0, -50, line.HOLE_R, 400))))
# bibir yang dibubut mengilap di sekeliling lubang
put("flask", "chrome", cut(prism(rrect(IN_X + 34, IN_Y + 110, 85), FLASK_H - 4, FLASK_H), opening(0, 400, 1)))
line.bush_ring("bush")  # cope di Mould M/C: muka belakang di atas
for s in (-1, 1):  # dinding samping bercat putih, jendela lonjong, blok klem tengah
    slots = []
    for x in (-395, 395):
        slot = prism(rrect(230, 92, 44, 5), -60, 60)
        slot.transform(Matrix.Translation(Vector((x, s * 460, 145)) * MM) @ AXIS["y"])
        slots.append(slot)
    put("flask", "white", cut(box(-585, 585, s * 452, s * 468, 25, 269), join(*slots)))
    put("flask", "steel", cbox(0, s * 478, 145, 130, 34, 150, 4), cbox(0, s * 490, 145, 74, 18, 70, 3))
    bolts("flask", [(x, 494 if s > 0 else -502, z) for x in (-50, 50) for z in (92, 198)], 8, 8, "y")
    put("flask", "steel", *[cbox(s * 572, y, 139, 90, 14, 228) for y in (-330, -120, 120, 330)])
# roda + dudukan: hanya drag yang beroda (pengguna, 2026-12-12); node "wheel" berputar, "wheel_bkt" ikut flask drag
assert (WHEEL_R, WHEEL_X, RAIL_Y) == (line.WHEEL_R, line.WHEEL_X, line.RAIL_Y)
assert (FOOT_NX, FOOT_NY, FOOT_PX, FOOT_PY, FOOT_X, FOOT_Y, FOOT_D) == (line.FOOT_NX, line.FOOT_NY, line.FOOT_PX, line.FOOT_PY, line.FOOT_X, line.FOOT_Y, line.FOOT_D)  # bekas kaki di cope = line.py
line.drag_wheels()

# ---------- filling frame (posisi diam: FRAME_REST di atas flask)
F0 = FLASK_H + FRAME_REST
put("frame", "cast", cut(prism(rrect(IN_X + 100, IN_Y + 110, IN_R + 40), F0, F0 + FRAME_H), opening(0, 900)))  # ujung X 550: bebas 5 mm dari cincin bush cope
put("frame", "chrome", cut(prism(rrect(IN_X + 70, IN_Y + 70, IN_R + 30), F0 + FRAME_H - 1, F0 + FRAME_H + 4), opening(0, 900, 1)))
for s in (-1, 1):
    arm = cut(box(-790, 790, s * 520, s * 645, F0 + 35, F0 + 78), join(*[cyl(x, s * GUIDE_Y, 0, 34, 900) for x in (-GUIDE_X, GUIDE_X)]))
    put("frame", "steel", arm, *[cbox(x, s * 492, F0 + 70, 46, 100, 110, 4) for x in (-400, -135, 135, 400)])
    for x in (-GUIDE_X, GUIDE_X):
        put("frame", "orange", cut(turn([(58, F0 - 30), (62, F0 - 26), (62, F0 + 120), (54, F0 + 128)], (x, s * GUIDE_Y, 0), seg=28), cyl(x, s * GUIDE_Y, 0, 27, 900)))
        bolts("frame", [(x + dx, s * GUIDE_Y, F0 + 77) for dx in (-78, 78)], 9, 9)

# ---------- meja tekan + pelat pola (z=0 = muka pelat pola)
put("table", "steel", cut(box(-PLATE_X / 2, PLATE_X / 2, -PLATE_Y / 2, PLATE_Y / 2, -30, 0, 2), join(*[cyl(x, y, -12, 13, 40) for x in (-525, 525) for y in (-390, 390)])))
put("table", "orange", box(-540, 540, -412, 412, -100, -31, 6))
put("table", "cast", box(-500, 500, -400, 400, -180, -101, 10))
bolts("table", [(x, -422, -66) for x in (-440, -150, 150, 440)], 12, 12, "y")
put("table", "chrome", cyl(0, 0, -800, 140, 621, seg=40), *[cyl(x, y, -760, 28, 581) for x in (-400, 400) for y in (-300, 300)])


# pola: blok mesin 4 silinder (foto IMG_20261203_131515), sisi miring supaya bisa dicabut
def taper(x0, x1, y0, y1, z1, d=8):
    return loft([(-2, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]), (z1, [(x0 + d, y0 + d), (x1 - d, y0 + d), (x1 - d, y1 - d), (x0 + d, y1 - d)])])


pat = [taper(-320, 230, -235, 120, 118), taper(-300, 210, 105, 215, 78), taper(-345, 250, -255, 150, 34, 4)]
for x in [-236 + 128 * i for i in range(4)]:
    pat += [turn([(60, 60), (56, 146), (50, 152)], (x, 1, 0), seg=28), turn([(30, 100), (27, 172)], (x, 1, 0), seg=20),
            taper(x - 40, x + 40, 130, 190, 112, 6), taper(x - 22, x + 22, -228, -205, 136, 4)]
pat += [turn([(64, 0), (68, 4), (68, 506), (64, 510)], (-300, -140, 104), "x", 28)]
pat += [turn([(80, 0), (80, 22)], (-306 + 128 * i, -140, 104), "x", 28) for i in range(5)]
pat += [taper(330, 392, -170, 200, 88), *[taper(222, 345, y - 24, y + 24, 44, 5) for y in (-120, 0, 120)], turn([(46, -2), (40, 130)], (361, -232, 0)), taper(335, 387, -240, -150, 60, 5)]
pattern = fuse(pat[0], *pat[1:])
pegs = [(x, y) for x in (-440, -200, 60, 300, 440) for y in (-345, 345)] + [(-450, 0), (455, 60)]
put("pattern", "bronze", pattern)
put("pattern", "chrome", *[turn([(13, -1), (9, 34), (6, 38)], (x, y, 0), seg=12) for x, y in pegs])


# ---------- pasir
def sand(z0, z1):
    return prism(rrect(IN_X - 2 * SAND_TOL, IN_Y - 2 * SAND_TOL, IN_R - SAND_TOL), z0, z1)


foot_xy = [((i - (FOOT_NX - 1) / 2) * FOOT_PX, (j - (FOOT_NY - 1) / 2) * FOOT_PY, FOOT_D[i][j]) for i in range(FOOT_NX) for j in range(FOOT_NY)]
bolt_xy = [(sx * 48, sy * 64) for sx in (-1, 1) for sy in (-1, 1)]
stamp = join(*[box(x - FOOT_X / 2, x + FOOT_X / 2, y - FOOT_Y / 2, y + FOOT_Y / 2, FLASK_H - d, 400) for x, y, d in foot_xy])
dents = join(*[cyl(x + bx, y + by, FLASK_H - d - BOLT_Z, 11, 60 + d, seg=10) for x, y, d in foot_xy for bx, by in bolt_xy])
pegholes = join(*[turn([(13, -5), (9, 34), (6, 38)], (x, y, 0), seg=12) for x, y in pegs])
put("sand_mould", "sand", cut(sand(0, FLASK_H), pattern, pegholes, stamp, dents))
put("sand_loose", "sand", sand(0, 1000))  # tinggi 1 m, diskalakan animasi ke tinggi isi
put("hopper_sand", "sand", box(-505, 505, -405, 405, 0, 1000))

# drag: rongga + lubang baut di muka atas, dibentuk pelat pola di squeeze head (bentuk sama dengan stasiun line atas: line.py)
drag_pat = line.fuse(line.pocket(-line.CAV_X, line.CAV_X, line.CAV_Y0, line.CAV_Y1, line.DRAG_D),
                     *[line.turn([(54, FLASK_H - line.DRAG_D - 50), (60, FLASK_H - line.DRAG_D + 2)], (x, -10, 0), seg=28) for x in line.BORES])
put("sand_drag", "sand", cut(sand(0, FLASK_H), drag_pat))
drag_pat.transform(Matrix.Translation(Vector((0, 0, FOOT_Z - FLASK_H)) * MM))  # muka pelat = FOOT_Z (= muka kaki)
put("pattern_top", "steel", prism(rrect(IN_X - 30, IN_Y - 30, IN_R - 15), FOOT_Z, FOOT_Z + PLATE_T))
put("pattern_top", "bronze", drag_pat)

# ---------- kereta: hopper di x=0, squeeze head di x=+PITCH
for s in (-1, 1):
    put("carriage", "cream", box(-640, 2390, s * 592, s * 648, 1180, 1264, 5))
    for x in (-560, 560, 1190, 2310):
        put("carriage", "dark", turn([(44, 0), (48, 4), (48, 40), (44, 44)], (x, s * 692 - 22, 1193), "y", 24))
        put("carriage", "steel", turn([(16, 0), (16, 60)], (x, s * 670 - 30, 1193), "y", 14), cbox(x, s * 655, 1193, 84, 16, 84, 3))
put("carriage", "cream", *[box(x - 28, x + 28, -592, 592, 1190, 1250, 4) for x in (-600, 600, 1150, 2350)])
put("carriage", "chrome", cyl(650, 735, 1330, 20, 1775, "x"))
put("carriage", "orange", box(610, 660, 630, 762, 1262, 1362, 5))
# hopper: dinding, jendela isi, rok putih, rusuk, pegas sudut
window = box(-330, 330, -600, -300, 860, 1300)
put("hopper", "cast", cut(box(-530, 530, -430, 430, 712, 1430), box(-512, 512, -412, 412, 600, 1600), window))
put("hopper", "yellow", cut(box(-362, 362, -438, -429, 828, 1332, 2), window))
bolts("hopper", [(x, -445, z) for x in (-346, 0, 346) for z in (844, 1316)] + [(x, -445, 1080) for x in (-346, 346)], 7, 8, "y")
put("hopper", "glass", box(-332, 332, -428, -422, 858, 1302))
put("hopper", "white", cut(prism(rrect(IN_X + 76, IN_Y + 76, 70), 618, 712), prism(rrect(IN_X + 40, IN_Y + 40, 55), 500, 800)))
put("hopper", "steel", *[box(x - 9, x + 9, s * 429, s * 468, 730, 1420) for x in (-480, -400, 400, 480) for s in (-1, 1)],
    *[cbox(s * 545, y, 1080, 30, 18, 680) for s in (-1, 1) for y in (-260, 0, 260)])
for x in (-570, 570):
    for y in (-470, 470):
        put("hopper", "steel", cbox(x, y, 905, 90, 90, 14, 3), cbox(x, y, 725, 90, 90, 14, 3), cyl(x, y, 732, 9, 166))
        put("hopper", "yellow", tube([(x + 24 * math.cos(a * math.pi / 3), y + 24 * math.sin(a * math.pi / 3), 742 + a * 4) for a in range(0, 38, 2)], 5, 6))
# satu bilah louvre (poros di origin, sumbu Y) + tuas
put("blade", "steel", solid([(x, y, z) for y in (-402, 402) for x, z in ((-60, -2), (0, -7), (60, -2), (60, 2), (0, 7), (-60, 2))],
                            [(0, 1, 2, 3, 4, 5), (6, 7, 8, 9, 10, 11)] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)]))
put("blade", "chrome", cyl(0, -452, 0, 9, 904, "y", 12))
put("blade", "orange", box(-12, 12, -456, -444, -8, 62, 2))
# squeeze head (digambar di x=0, dipasang di x=PITCH oleh animasi)
put("head", "cast", box(-560, 560, -440, 440, 1080, 1300, 10), box(-590, 590, -300, 300, 1301, 1452, 10))
put("head", "steel", *[turn([(36, 0), (40, 4), (40, 40)], (x, y, 1039), seg=20) for x, y, _ in foot_xy], *[cbox(s * 570, y, 1215, 34, 120, 90, 4) for s in (-1, 1) for y in (-370, 370)])
put("head", "orange", box(-470, 470, -462, -441, 1130, 1240, 4))
for i in range(6):
    x = -395 + i * 158
    put("head", "chrome", cyl(x, -490, 1185, 17, 30, "y", 6))
    put("head", "blue", tube([(x, -488, 1185), (x, -545, 1230), (x + 20, -540, 1370), (x * .8, -400, 1430), (x * .7, -290, 1420)], 11))
bolts("head", [(x, y, 1299) for x in (-520, -260, 0, 260, 520) for y in (-400, 400)], 15, 14)
# satu kaki squeeze (muka bawah di z=FOOT_Z, pusat kaki di origin XY)
put("foot", "steel", box(-FOOT_X / 2, FOOT_X / 2, -FOOT_Y / 2, FOOT_Y / 2, FOOT_Z, FOOT_Z + 26, 2))
put("foot", "cream", box(-68, 68, -84, 84, FOOT_Z + 27, 770, 5))
put("foot", "dark", turn([(44, 770), (36, 792)], seg=20))
put("foot", "chrome", cyl(0, 0, 792, 22, 450, seg=20))
bolts("foot", [(x, y, FOOT_Z - BOLT_Z) for x, y in bolt_xy], 10, BOLT_Z + 1)

# ---------- bagian diam: lantai, pondasi, rel, portal, jalur kereta
# tiap kelompok s_* jadi node sendiri: di awal animasi mesin dirakit kelompok demi kelompok (daftar urutannya di anim3d.mjs)
S = "s_floor"
posts4 = [(x, y) for x in (-400, 400) for y in (-300, 300)]
pit = join(cyl(0, 0, -1200, 146, 600), *[cyl(x, y, -1200, 31, 600) for x, y in posts4])  # ruang ram dan batang meja
put(S, "floor", cut(prism(rrect(5300, 3300, 60), FLOOR - 70, FLOOR), pit))
put(S, "yellow", *[box(-2500, 2500, y - 22, y + 22, FLOOR, FLOOR + 3) for y in (-1480, 1480)], *[box(x - 22, x + 22, -1457, 1457, FLOOR, FLOOR + 3) for x in (-2500, 2500)])
S = "s_base"
put(S, "cast", cut(box(-780, 780, -720, 720, FLOOR, -760, 12), pit))


def sleeve(x, y, r0, r1, z1):
    return cut(turn([(r1, -762), (r1, z1 - 8), (r1 - 8, z1)], (x, y, 0), seg=36), cyl(x, y, -900, r0, 900))


put(S, "steel", sleeve(0, 0, 146, 205, -462), *[sleeve(x, y, 31, 52, -470) for x, y in posts4])
S = "s_rail"
for s in (-1, 1):  # rel flask + penyangga
    y = s * RAIL_Y
    put(S, "steel", box(-2600, 2600, y - 20, y + 20, RAIL_TOP - 22, RAIL_TOP), box(-2600, 2600, y - 9, y + 9, -186, RAIL_TOP - 21), box(-2600, 2600, y - 32, y + 32, -200, -185))
    put(S, "cream", box(-2600, 2600, s * 440, s * 520, -290, -201, 6))
    for x in (-2450, -1600, -1080, 1080, 1600, 2450):
        put(S, "cream", box(x - 45, x + 45, s * 435, s * 525, FLOOR, -291, 4), cbox(x, s * 480, FLOOR + 8, 170, 150, 14))
    # rol pendek untuk cope (tanpa roda) di antara rel; terputus di meja tekan: rol terdalam menyangga flens dasar (|x| 555..600)
    y0, y1 = (line.ROLL_Y0, line.ROLL_Y1) if s > 0 else (-line.ROLL_Y1, -line.ROLL_Y0)
    put("s_roll", "steel", *[cyl(sx * x, y0, -line.ROLL_R - 2, line.ROLL_R, y1 - y0, "y", 20) for x in (ROLL_IN, *range(ROLL_IN + 250, 2600, 250)) for sx in (-1, 1)])
    for sx in (-1, 1):
        x0, x1 = sorted((sx * (ROLL_IN - 45), sx * 2600))
        put("s_roll", "cream", box(x0, x1, s * 416, s * 428, -150, -20, 3), box(x0, x1, s * 280, s * 305, -150, -20, 3),
            *[box(sx * x - 30, sx * x + 30, s * 280, s * 440, -290, -151, 3) for x in (ROLL_IN + 125, 1340, 2450)])
S = "s_post"
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y, gx, gy = sx * 880, sy * 850, sx * GUIDE_X, sy * GUIDE_Y
        put(S, "cream", box(x - 85, x + 85, y - 75, y + 75, FLOOR, 1720, 8), cbox(x, y, FLOOR + 14, 280, 250, 26, 4))
        bolts(S, [(x + a * 112, y + b * 98, FLOOR + 26) for a in (-1, 1) for b in (-1, 1)], 16, 18)
        put("s_guide", "chrome", cyl(gx, gy, -190, 24, 990))  # batang pemandu filling frame
        put("s_guide", "dark", cbox(gx, gy, -215, 110, 104, 130, 5), box(gx, x, gy + sy * 20, gy + sy * 80, -265, -165, 4), box(x - sx * 40, x + sx * 40, gy + sy * 40, y, -266, -166, 4))
        put("s_track", "cream", cbox(sx * 2420, sy * 760, 45, 100, 100, 2090, 5), cbox(sx * 2420, sy * 760, FLOOR + 8, 200, 180, 14))
S = "s_track"
for s in (-1, 1):  # jalur kereta
    put(S, "cream", box(-2480, 2480, s * 664, s * 800, 1040, 1120, 6))
    put(S, "steel", box(-2480, 2480, s * 692 - 20, s * 692 + 20, 1119, 1144))
    put(S, "orange", *[box(x - 14, x + 14, s * 692 - 26, s * 692 + 26, 1144, 1200, 4) for x in (-2460, 2460)])
S = "s_roof"
put(S, "cream", box(-1000, 1000, -960, 960, 1720, 1950, 14))
put(S, "steel", *[box(x - 130, x + 130, y - 110, y + 110, 1462, 1721, 6) for x in (-330, 330) for y in (-160, 160)])  # penahan head
S = "s_guard"
# atap: pagar kuning, blok katup, akumulator, dan pipa pembagi ke head
for x, y in [(x, y) for x in (-950, -320, 320, 950) for y in (-910, 910)] + [(x, y) for x in (-950, 950) for y in (-300, 300)]:
    put(S, "yellow", cyl(x, y, 1949, 17, 420, seg=12))
for z in (2160, 2368):
    put(S, "yellow", *[cyl(-967, y, z, 16, 1934, "x", 12) for y in (-910, 910)], *[cyl(x, -927, z, 15, 1854, "y", 12) for x in (-950, 950)])
S = "s_valve"
put(S, "cast", box(-260, 260, 60, 320, 1949, 2110, 8))
put(S, "orange", *[box(x - 34, x + 34, 100, 280, 2109, 2200, 5) for x in (-190, -95, 0, 95, 190)])
put(S, "red", *[turn([(60, 0), (84, 40), (84, 300), (46, 350), (24, 372)], (x, 560, 1949), seg=24) for x in (-160, 60)])
put(S, "steel", tube([(1000, 900, 1835), (1030, 700, 1990), (800, 420, 2010), (500, 200, 2010), (250, 190, 2010)], 22), tube([(-260, 190, 2030), (-480, 190, 2030), (-560, 60, 2010), (-560, -200, 1960), (-560, -220, 1900)], 18),
    tube([(-160, 560, 2010), (-160, 440, 2020), (-160, 318, 2040)], 14), tube([(60, 560, 2010), (60, 440, 2020), (60, 318, 2040)], 14))
put(S, "dark", *[box(-900, 900, y - 10, y + 10, 1949, 1957) for y in range(-760, -60, 60)])
bolts(S, [(x, y, 1949) for x in (-880, 880) for y in (-850, -650, 650, 850)], 20, 20)
S = "s_sign"
put(S, "black", box(-795, 795, -952, -925, 1150, 1245))  # papan garis bahaya di atas jendela (foto moulding mc)
for x in range(-790, 660, 180):
    put(S, "yellow", solid([(x + dx, y, z) for y in (-956, -951) for dx, z in ((0, 1152), (80, 1152), (130, 1243), (50, 1243))],
                           [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]))
S = "s_cyl"
put(S, "steel", cut(cyl(690, 735, 1330, 34, 1770, "x", b=4), cyl(600, 735, 1330, 22, 1835, "x")))  # silinder geser kereta
put(S, "dark", *[cut(box(x0, x1, 690, 795, z0, 1385, 5), cyl(600, 735, 1330, 30, 1900, "x")) for x0, x1, z0 in ((712, 805, 1275), (2368, 2436, 1119))])
S = "s_pipe"
for z, m, r in ((-400, "steel", 15), (-450, "steel", 13), (-500, "blue", 11)):  # pipa di bawah jendela (foto moulding mc)
    put(S, m, tube([(-800, -900, z), (-300, -905, z - 8), (300, -905, z + 6), (800, -945, z), (1250, -900, z - 60), (1500, -600, -700), (1560, 880, -700)], r))
put(S, "dark", *[cbox(x, -900, -450, 34, 60, 170, 4) for x in (-620, 0, 620)], box(-800, 800, -880, -868, -560, -340))
# bunker pasir + ban di atas posisi hopper kiri
bx = -PITCH
S = "s_bunker"
put(S, "cream", cut(loft([(1520, rrect(700, 520, 20, 2, bx)), (1800, rrect(900, 760, 20, 2, bx)), (2080, rrect(900, 760, 20, 2, bx))]),
                    loft([(1500, rrect(670, 490, 14, 2, bx)), (1801, rrect(876, 736, 14, 2, bx)), (2200, rrect(876, 736, 14, 2, bx))])))
for sy in (-1, 1):
    put(S, "cream", box(bx - 535, bx - 465, sy * 840 - 35, sy * 840 + 35, FLOOR, 2080, 4), box(bx + 465, bx + 535, sy * 765, sy * 835, 1119, 2080, 4),
        box(bx - 535, bx + 535, sy * 765, sy * 875, 2079, 2150, 4), *[box(bx + dx - 25, bx + dx + 25, sy * 370, sy * 830, 2020, 2081) for dx in (-400, 400)])
    put("s_belt", "yellow", box(bx - 110, bx + 420, sy * 300 - 14, sy * 300 + 14, 2230, 2330, 3))
    put("s_belt", "cream", box(bx + 290, bx + 370, sy * 280, sy * 330, 2149, 2235))
S = "s_belt"
put(S, "cream", box(bx + 290, bx + 370, -845, 845, 2110, 2149.5))
put(S, "rubber", box(bx - 90, bx + 400, -270, 270, 2240, 2310, 30))
put(S, "steel", cyl(bx - 40, -325, 2277, 24, 650, "y"), cyl(bx + 350, -325, 2277, 24, 650, "y"))
# unit hidrolik di kanan belakang
S = "s_hyd"
put(S, "cast", box(1280, 2140, 900, 1400, FLOOR + 60, -520, 14))
put(S, "dark", box(1250, 2170, 880, 1420, FLOOR, FLOOR + 60, 6), *[cyl(1420 + i * 48, 1150, -320, 128, 24, "x") for i in range(6)])
put(S, "blue", cyl(1400, 1150, -320, 112, 330, "x", 28, 8))
put(S, "steel", cyl(1730, 1150, -320, 60, 120, "x"), box(1380, 1980, 1080, 1220, -520, -432, 5), box(1850, 1980, 1080, 1220, -453, -210, 8))
put(S, "red", *[turn([(50, 0), (72, 30), (72, 400), (40, 450), (22, 470)], (x, 1330, -520), seg=24) for x in (1420, 1600, 1780)])
put("s_hose", "steel", tube([(1915, 1150, -215), (1915, 1150, 300), (1915, 1100, 1500), (1700, 1000, 1830), (1000, 900, 1835)], 22),
    tube([(1975, 1200, -300), (2010, 1200, 200), (1990, 1150, 1600), (1700, 1060, 1900), (1000, 760, 1890)], 16))
# kabinet listrik, panel operator, lampu menara
S = "s_cab"
put(S, "cream", box(-2250, -1350, 1130, 1430, FLOOR + 60, 700, 8))
put(S, "dark", box(-2230, -1370, 1140, 1420, FLOOR, FLOOR + 60), *[box(x - 6, x + 6, 1118, 1131, -250, -90, 2) for x in (-1830, -1770)], box(-1803, -1797, 1126, 1131, FLOOR + 90, 670))
S = "s_panel"
put(S, "cream", cyl(PANEL_X, -1240, FLOOR, 45, 900, b=3), cbox(PANEL_X, -1240, FLOOR + 10, 330, 330, 20, 4), box(PANEL_X - 270, PANEL_X + 270, -1330, -1160, -130, 420, 12))
put(S, "screen", box(PANEL_X - 215, PANEL_X + 95, -1340, -1329, 130, 360, 2))
put(S, "dark", box(PANEL_X - 230, PANEL_X + 110, -1334, -1329, 115, 375))
for i, m in enumerate(("green", "yellow", "black", "black")):
    put(S, m, cyl(PANEL_X - 200 + i * 86, -1350, 20, 21, 22, "y", 20))
put(S, "yellow", cyl(PANEL_X + 190, -1340, 250, 50, 12, "y", 28))
put(S, "red", turn([(24, 0), (44, 4), (44, 22), (38, 32)], (PANEL_X + 190, -1370, 250), "y", 28))
S = "s_mast"
put(S, "steel", cyl(820, -860, 1949, 12, 130, seg=12))
put(S, "dark", cyl(820, -860, 2296, 38, 14))
for i, m in enumerate(("lamp_g", "lamp_y", "lamp_r")):
    put(f"lamp{i}", m, cyl(820, -860, 2080 + i * 72, 36, 68, b=4))
# pintu jendela kuning, engsel kanan (origin node di engsel)
DOOR_AT = (795, -980, 0)
put("door", "yellow", cut(box(-1590, 0, -18, 18, -190, 1140, 5), box(-1500, -90, -60, 60, -100, 1050)))
put("door", "glass", box(-1505, -85, -4, 4, -105, 1055))
put("door", "dark", box(-1572, -1552, -62, -17, 330, 560, 4))
put("door", "steel", *[cyl(-4, -24, z, 13, 120, seg=14) for z in (-60, 900)])
bolts("door", [(x, -24, z) for x in (-1545, -1190, -795, -400, -45) for z in (-145, 1095)], 8, 8, "y")

# ---------- belahan y>CUT_Y untuk adegan penampang
halves("flask", "bush", "wheel_bkt", "frame", "table", "pattern", "sand_mould", "sand_drag", "pattern_top", "sand_loose", "hopper", "hopper_sand", "blade")

check_census()

# ---------- jarak bebas antar bagian bergerak, sepanjang lintasannya
static, frame0 = tree("s_"), tree("frame")
table_low, pattern_low = tree("table", dz=TABLE_LOW), tree("pattern", dz=TABLE_LOW)
for x in range(0, PITCH + 1, 125):
    f, b = tree("flask", x), tree("bush", x)  # flask berjalan: meja rendah, frame diam
    clear(f"roda drag x={x} vs rangka", line.gear_tree(x, 1), static)  # di rel, diuji 1 mm di atasnya
    for lab, o in (("meja", table_low), ("pola", pattern_low), ("frame", frame0), ("rangka", static)):
        clear(f"flask x={x} vs {lab}", f, o)
        clear(f"cincin bush x={x} vs {lab}", b, o)
    for part, dx, dz in (("carriage", 0, 0), ("hopper", 0, 0), ("head", PITCH, 0), ("foot", PITCH, 0), ("pattern_top", PITCH, DRAG_UP)):  # kereta bergeser di atas frame yang diam
        c = tree(part, dx - x, 0, dz)
        clear(f"{part} x={-x} vs rangka", c, static)
        clear(f"{part} x={-x} vs frame", c, frame0)
feet = [tree("foot", x, y, -d) for x, y, d in foot_xy]
head0, carr0 = tree("head"), tree("carriage", -PITCH)
for z in range(TABLE_LOW, TABLE_HIGH + 1, 40):  # meja naik membawa flask lalu frame
    fr = tree("frame", dz=max(0, z - FRAME_REST))
    clear(f"meja z={z} vs rangka", tree("table", dz=z), static)
    clear(f"frame z={z} vs rangka", fr, static)
    clear(f"frame z={z} vs kereta", fr, carr0)
    clear(f"frame z={z} vs head", fr, head0)
    clear(f"frame z={z} vs cincin bush cope", fr, tree("bush", dz=max(0, z)))
    for k, foot in enumerate(feet):
        clear(f"frame z={z} vs kaki {k}", fr, foot)
    u = min(max((z - FRAME_REST) / (TABLE_HIGH - FRAME_REST), 0), 1)  # drag: pelat pola turun bersama naiknya meja (kunci feet = table)
    clear(f"frame z={z} vs pelat pola drag", fr, tree("pattern_top", 0, 0, DRAG_UP * (1 - u)))
assert not hits, "tabrakan:\n" + "\n".join(hits)
pz = max(v.co.z for v in pattern.verts) / MM
assert FOOT_Z + DRAG_UP - line.DRAG_D - 50 > F0 + FRAME_H + 4, "pola drag diam menyentuh frame saat kereta bergeser"
assert pz + TABLE_LOW < -20, pz  # pola bebas dari flask saat meja rendah
fx = [v.co.x for b, _ in PARTS["flask"] for v in b.verts]
assert abs(max(fx) - min(fx) - TOP_X * MM) < 1e-5  # ukurannya sesuai yang diminta
assert BLADE_Z - 60 > F0 + FRAME_H + 4             # louvre terbuka tidak menyentuh frame

# ---------- profil pola di penampang y=0 untuk skema 2D (titik segaris mendatar dibuang)
pt = BVHTree.FromBMesh(pattern)
prof = []
for x in range(-500, 501, 2):
    h = pt.ray_cast(Vector((x * MM + 1e-5, 1e-5, 1)), Vector((0, 0, -1)))[0]
    prof.append((x, max(0, round(h.z / MM)) if h else 0))
keep = [p for i, p in enumerate(prof) if i in (0, len(prof) - 1) or prof[i - 1][1] != p[1] or prof[i + 1][1] != p[1]]


def flat(bm, x0, x1, down):  # profil y=0 dari atas (down) atau bawah, titik segaris mendatar dibuang
    t = BVHTree.FromBMesh(bm)
    pr = [(x, round(h.z / MM)) for x in range(x0, x1 + 1, 2) for h in [t.ray_cast(Vector((x * MM + 1e-5, 1e-5, 3 if down else -1)), Vector((0, 0, -1 if down else 1)))[0]] if h]
    return [p for i, p in enumerate(pr) if i in (0, len(pr) - 1) or pr[i - 1][1] != p[1] or pr[i + 1][1] != p[1]]


drag_top, pat_top = flat(PARTS["sand_drag"][0][0], -498, 498, True), flat(drag_pat, -330, 330, False)

# ---------- objek + ekspor
objs, tris = make_objects()
objs["door"].location = Vector(DOOR_AT) * MM
objs["pattern"]["data"] = json.dumps({"profile": keep, "dragTop": drag_top, "patTop": pat_top, "plateT": PLATE_T, "dragUp": DRAG_UP, "feet": foot_xy, "blades": BLADES, "bladeP": BLADE_P, "bladeZ": BLADE_Z}, separators=(",", ":"))
export_glb(f"{OUT}/mould-mc.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga, profil pola {len(keep)} titik, tinggi pola {pz:.0f} mm")

if "--sheet" in argv:
    sheet(objs, ("frame", "carriage", "hopper", "lamp0", "lamp1", "lamp2"),
          [(n, x + a, b, -WHEEL_R) for x in (-PITCH, 0, PITCH) for n in ("wheel",) for a in (-WHEEL_X, WHEEL_X) for b in (-RAIL_Y, RAIL_Y)]
          + [("flask", x, 0, 0) for x in (-PITCH, 0, PITCH)] + [("sand_mould", -PITCH, 0, 0), ("head", PITCH, 0, 0), ("table", 0, 0, TABLE_LOW), ("pattern", 0, 0, TABLE_LOW)]
          + [("foot", x + PITCH, y, 0) for x, y, _ in foot_xy] + [("blade", (i - (BLADES - 1) / 2) * BLADE_P, 0, BLADE_Z) for i in range(BLADES)])
