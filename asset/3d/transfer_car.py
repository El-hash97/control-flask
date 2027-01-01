# Model transfer car Pouring -> cooling tunnel untuk popup animasi (src/anim-tcar.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/transfer_car.py -- --out asset/3d [--sheet]
# Keluaran: transfer-car.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan pouring.py: X = arah pouring line, -Y = sisi operator, Z = atas, z=0 = dasar drag di rel line.
# Terlihat di video ("transfercar pouring to cooling tunnel.mp4"): closed mould dengan pouring cup menyala naik dari kolong di
# atas deck kereta (rail + empat locating post berkepala bulat, blok valve hidrolik di depan), sampai rail deck sejajar rail
# cooling line; lalu batang pusher hidrolik setinggi parting line mendorong flask dari deck, tegak lurus arah jalan kereta.
# Walkway grating di atas kolong. Dari pengguna (2026-12-13): flask didorong pusher ke transfer car, turun ke kolong, bergeser,
# naik, lalu didorong ke cooling area; pusher pouring line ada di hulu line (mendorong deretan satu pitch); cooling tunnel
# sejajar pouring line dengan arah aliran berlawanan (U-turn).
# Pengguna 2026-12-14 dan 2027-01-01, sama dengan Pabrik 3D (asset/3d/pabrik-mesin.sculta, foto atas-transfecar-a): puller di ujung pouring
# line menarik mould ke deck; pouring line 0,5 m lebih rendah dari cooling line; cage berjaring di atas transfer car di ujung pouring line
# (tray thermocouple, pyrometer, tiang kontrol, papan suhu); puller dan pusher tertutup plat kuning, celahnya ditutup jaring; samping flask
# tertutup pelat bercelah nomor; pouring cup di kiri bawah dilihat operator pouring line (+Y), juga begitu di video.
# Disimpulkan/diperkirakan: deck diangkat scissor lift di atas carriage beroda di rail dasar kolong; semua ukuran dan waktu.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from line import *  # noqa: E402,F403  flask, rel + rol, roda drag, pasir cope/drag (sama dengan stasiun sebelumnya)

# ---------- parameter (mm)
FLOOR = -700
PITCH = 1600                            # pouring line dan cooling tunnel: closed mould hampir bersentuhan
YP = 1300                               # pouring line di y = +YP, cooling line di y = -YP; kereta menyeberang 2 * YP
DROP = 1450                             # deck turun dari cooling line: atas flask di bawah walkway grating
TURUN = 500                             # pouring line lebih rendah dari cooling line (= TURUN_AB di src/pabrik3d.mjs): rel langsung di lantai
DECK_B = -260                           # dasar deck di bawah dasar flask (rail deck = rail line)
H_MIN = 150                             # jarak carriage-deck saat scissor terlipat
CT = -DROP + DECK_B - H_MIN             # atas carriage (tetap)
ARM, ARM_X = 1700, -820                 # panjang lengan scissor, sendi tetap di carriage dan di deck
PIN_D = 45                              # sendi di bawah deck / di atas carriage
PUSH_Z = 300                            # sumbu pusher = parting line (video)
PLATE_X = -800                          # muka pelat pusher saat mundur: 20 mm di depan flens flask (x = -780)
PIT_X, PIT_Y = 950, 2000                # lubang kolong
PIT_Z = CT - 200 - 80                   # atas lantai kolong (rel 80 mm, roda r 110 dari sumbu di CT - 90)
DUCT = [(1600, FLOOR), (1600, 2500), (1680, 2800), (1900, 3020), (2300, 3100)]  # duct cooling tunnel: (jarak dari tengah line, tinggi)
CAGE_X0, CAGE_X1 = -960, 900              # cage: di luar deck (x = -880..880)
WALK = YP - 700                         # walkway grating |y| < WALK di atas kolong
MELT_TOP = 2 * FLASK_H - 16
FLIP = Matrix.Translation(Vector((0, 0, 2 * FLASK_H)) * MM) @ Matrix.Rotation(math.pi, 4, "Y")


def flip_onto(src, dst):
    for b, mat in PARTS.pop(src):
        b.transform(FLIP)
        put(dst, mat, b)


def flipped(bm):
    bm.transform(FLIP)
    return bm


def moved(src, dst, dx=0, dy=0, dz=0):
    for b, mat in PARTS.pop(src):
        b.transform(Matrix.Translation(Vector((dx, dy, dz)) * MM))
        put(dst, mat, b)


# ---------- closed mould sesudah dituang (= pouring.py): drag beroda, cope terbalik, core, logam di cavity, pouring cup menyala
M = "mould"
flask_half(M)
cope_half("tmp")
flip_onto("tmp", M)
put(M, "sand", drag_up())
put("tmp", "sand", cope_up())
bush_ring("tmp", False)
flip_onto("tmp", M)
core_z0 = FLASK_H - DRAG_D + 5
core = fuse(box(-300, 300, -190, 170, core_z0, FLASK_H + 50, 6), *[cyl(x, -10, core_z0 - 48, 48, 60, seg=24) for x in BORES])
put(M, "core_sand", core.copy())
guide_pins(M)
drag_wheels()
cx = -CUP_X
put("melt", "lamp_melt", cut(fuse(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, DRAG_D), flipped(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D)),
                                  flipped(pocket(0, 0, 0, 0, RUNNER_Z, FLASK_H, 3, runner())),
                                  flipped(sprue(cx, CUP_D - 10, FLASK_H - RUNNER_Z - CUP_D + 20)), flipped(cup(cx, 0, -1))),
                             core, box(-600, 600, -600, 600, MELT_TOP, 2 * FLASK_H + 100)))

for n in (M, "melt"):  # cup di kiri bawah dilihat operator pouring line (+Y): (+400, +260)
    for b, _ in PARTS[n]:
        b.transform(Matrix.Rotation(math.pi, 4, "Z"))

# ---------- transfer car: deck (origin = dasar flask di atasnya), scissor, carriage (origin = atas carriage)
rollers("deck", -880, 880, FLOOR, ())
put("deck", "yellow", box(-880, 880, -680, 680, DECK_B, -200, 4))
put("deck", "steel", *[turn([(40, -200), (40, 40), (30, 62), (1, 72)], (x, y, 0), seg=20) for x in (-830, 830) for y in (-620, 620)])  # locating post
put("deck", "dark", box(ARM_X - 60, ARM_X + 60, -470, 470, DECK_B - 50, DECK_B, 3),                    # sendi lengan scissor tetap
    *[box(-700, 900, s * 485, s * 505, DECK_B - 40, DECK_B, 2) for s in (-1, 1)])                    # lintasan rol lengan
put("deck", "cast", box(880, 940, -260, 0, -250, -110, 6))                                               # blok valve hidrolik (video)
C = "carriage"
put(C, "yellow", box(-900, 900, -650, 650, -60, 0, 4))
put(C, "dark", box(ARM_X - 60, ARM_X + 60, -470, 470, 0, 50, 3), *[box(-700, 900, s * 485, s * 505, 0, 40, 2) for s in (-1, 1)])
for x in (-560, 560):
    for y in (-450, 450):
        put(C, "steel", turn([(125, -45), (125, -35), (110, -35), (110, 30)], (x, y, -90), axis="x", seg=32))  # roda, flens di luar kepala rel
        put(C, "dark", cbox(x, y, -60, 140, 120, 60, 3))
put(C, "cast", box(-250, 250, -220, 220, -210, -60, 8), cyl(250, 0, -135, 60, 120, "x", 24))              # gear motor jalan
for n, ys in (("arm_a", (-440, 440)), ("arm_b", (-370, 370))):  # lengan scissor: origin = sendi tetap, memanjang ke +X
    for y in ys:
        put(n, "orange", box(0, ARM, y - 16, y + 16, -38, 38, 6))
        put(n, "steel", cyl(0, y - 30, 0, 30, 60, "y", 20), cyl(ARM, y - 30, 0, 30, 60, "y", 20))
    put(n, "steel", cyl(ARM / 2, ys[0] - 20, 0, 22, ys[1] - ys[0] + 40, "y", 16))                        # pena silang

# ---------- pusher cooling dan puller pouring: tabung hidrolik di lantai sisi -X, batang + pelat (node rod/rod_p, origin = posisi mundur)
def px(pts, x0, x1):  # penampang [(y, z), ...] ditarik di sumbu X
    k = len(pts)
    return solid([(x, y, z) for x in (x0, x1) for y, z in pts], [tuple(range(k)), tuple(range(k, 2 * k)), *[(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]])


def jaring(n, o, u, v, w, h, a=100, b=62, t=3):  # expanded metal kuning: kawat miring dua arah di bidang o + [0, w] u + [0, h] v
    o, u, v = Vector(o), Vector(u), Vector(v)
    for flip in (0, 1):
        for k in range(-math.ceil(h / b), math.ceil(w / a)):
            s0, s1 = max(0, k * a), min(w, k * a + h * a / b)
            if s1 - s0 < 12:
                continue
            p, q = [o + u * s + v * ((h - c) if flip else c) for s in (s0, s1) for c in [(s - k * a) * b / a]]
            m = u.cross(v) * t
            e = (q - p).normalized().cross(u.cross(v)) * t
            put(n, "yellow", solid([c + i * m + j * e for c in (p, q) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
                                   [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]))


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
TOPI = [(-420, 300), (-260, 500), (260, 500), (420, 300)]                                                # penampang atas cover


def pusher(S, rod, y, dz):  # dz = dasar flask di line itu
    z, fl = PUSH_Z + dz, FLOOR - dz  # fl = lantai terhadap dasar flask
    put(rod, "chrome", cyl(-2560, y, z, 45, 1720, "x", 24))
    put(rod, "steel", box(PLATE_X - 40, PLATE_X, y - 160, y + 160, z - 70, z + 70, 6))
    put(rod, "rubber", box(PLATE_X - 2, PLATE_X, y - 140, y + 140, z - 55, z + 55))
    put(S, "cast", cut(cyl(-2640, y, z, 95, 1760, "x", 32, 6), cyl(-2600, y, z, 52, 1760, "x", 24)))
    put(S, "steel", cut(cyl(-900, y, z, 120, 40, "x", 32, 3), cyl(-910, y, z, 52, 60, "x", 24)))          # kepala silinder
    for x in (-2450, -1150):
        put(S, "cream", box(x - 60, x + 60, y - 140, y + 140, FLOOR, z - 95, 4), cbox(x, y, FLOOR + 10, 260, 380, 20, 4))
    put(S, "dark", cyl(-2700, y + 120, z - 40, 14, 200, "x", 12), cyl(-1100, y + 120, z - 40, 14, 200, "x", 12))  # selang

    def at(pts):
        return [(y + a, dz + b) for a, b in pts]

    def b(x0, x1, y0, y1, h0, h1):
        return box(x0, x1, y + y0, y + y1, dz + h0, dz + h1)
    # cover plat kuning: atap bersisi miring, ujung luar, pelat sisi luar, jendela berjaring, muka dalam berlubang untuk terowongan
    put(S, "yellow", px(at([(-420, 200), *TOPI, (420, 200), (405, 200), (405, 295), (253, 485), (-253, 485), (-405, 295), (-405, 200)]), -2750, -1560),
        px(at([(-420, fl), *TOPI, (420, fl)]), -2765, -2750),
        px(at([(-420, fl), *TOPI, (420, fl), (210, fl), (210, 450), (-210, 450), (-210, fl)]), -1560, -1545))
    for s in (-1, 1):
        put(S, "yellow", b(-2750, -2150, s * 405, s * 420, fl, 200), b(-1600, -1560, s * 395, s * 425, fl, 200), b(-2150, -1600, s * 405, s * 420, fl, -150))
        jaring(S, (-2150, y + s * 412, dz - 150), X, Z, 550, 350)
        # terowongan jaring di sekeliling ram, dari cover sampai tepi kolong
        put(S, "yellow", b(-1545, -935, s * 200, s * 220, 440, 460), b(-1545, -950, s * 200, s * 220, fl, fl + 25), *[b(x, x + 20, s * 203, s * 217, fl + 25, 440) for x in (-1260, -970)])
        jaring(S, (-1545, y + s * 210, dz + fl), X, Z, 600, 450 - fl)
    put(S, "yellow", *[b(x, x + 20, -200, 200, 443, 457) for x in (-1260, -970)])
    jaring(S, (-1545, y - 205, dz + 450), X, Y, 600, 410)


pusher("s_pusher", "rod", -YP, 0)
pusher("s_puller", "rod_p", YP, -TURUN)
for s in (-1, 1):  # Cooling tanpa cage: layar jaring di kiri kanan ram di tepi kolong
    y0, y1 = sorted((-YP + s * 220, -YP + s * 700))
    put("s_pusher", "yellow", box(-980, -950, y0, y0 + 25, FLOOR, 500), box(-980, -950, y1 - 25, y1, FLOOR, 500), box(-975, -955, y0 + 25, y1 - 25, 475, 498), box(-975, -955, y0 + 25, y1 - 25, FLOOR, FLOOR + 25))
    jaring("s_pusher", (-965, y0, FLOOR), Y, Z, y1 - y0, 490 - FLOOR)

# ---------- cage kuning di atas transfer car di ujung pouring line (foto atas-transfecar-a): terbuka ke line (+X)
S = "s_cage"


def b(x0, x1, y0, y1, h0, h1, r=3):  # y dari tengah pouring line (+ = operator), h dari dasar flask
    return box(x0, x1, YP + y0, YP + y1, h0 - TURUN, h1 - TURUN, r)


fl = FLOOR + TURUN
for s in (-1, 1):
    put(S, "yellow", b(CAGE_X0, CAGE_X1, s * 700, s * 760, 540, 600), *[b(x, x + 60, s * 700, s * 760, fl, 540) for x in (CAGE_X0, CAGE_X1 - 60)], b(CAGE_X0, CAGE_X0 + 60, s * 700, s * 760, 600, 780))
    jaring(S, (CAGE_X0, YP + s * 730, FLOOR), X, Z, CAGE_X1 - CAGE_X0, 740)                               # sisi
    jaring(S, (CAGE_X0 + 30, YP + (220 if s > 0 else -700), FLOOR), Y, Z, 480, 920)                      # muka di sekeliling puller
jaring(S, (CAGE_X0 + 30, YP - 220, 460 - TURUN), Y, Z, 440, 260)
put(S, "yellow", b(CAGE_X0, CAGE_X0 + 60, -700, 700, 720, 780), b(CAGE_X1 - 50, CAGE_X1, -760, 760, 616, 630))
jaring(S, (CAGE_X0, YP - 740, 623 - TURUN), X, Y, CAGE_X1 - CAGE_X0, 1480)                               # atap
put(S, "yellow", b(-50, 750, 760, 775, -100, 450), b(CAGE_X0, CAGE_X1, 1060, 1100, 100, 150), *[b(x, x + 40, 1060, 1100, fl, 100) for x in (CAGE_X0, CAGE_X1 - 40)])
put(S, "dark", b(-940, -660, 120, 600, 785, 800), *[b(-940, -660, y, y + 20, 800, 860) for y in (110, 590)], *[cyl(-760, YP + y, 800 - TURUN, 20, 200) for y in (280, 400)])   # tray thermocouple
put(S, "yellow", *[b(-900, -660, y, y + 20, 760, 785) for y in (130, 570)])
put(S, "cream", *[cyl(-760, YP + y, 1000 - TURUN, 32, 260) for y in (280, 400)])                         # selongsong thermocouple
put(S, "green", *[cyl(x, YP + 520, 800 - TURUN, 9, 250, seg=12) for x in (-900, -840)])
put(S, "bronze", *[cyl(x, YP + 520, 800 - TURUN, 9, 250, seg=12) for x in (-780, -720)])
put(S, "yellow", b(-920, -860, -320, -260, 780, 1150), b(-920, -680, -310, -270, 1100, 1140))            # dudukan pyrometer
put(S, "steel", b(-820, -660, -400, -180, 1180, 1360, 8))
put(S, "red", b(-780, -660, -360, -200, 1140, 1180))
put(S, "screen", b(-810, -670, -180, -172, 1240, 1320, 0))
put(S, "dark", cyl(-1350, YP - 420, FLOOR, 35, 2400), b(-1500, -1200, -500, -380, 1100, 1420, 8))         # tiang kontrol: klakson, lampu, panel
put(S, "cream", b(-1500, -1220, -380, -260, 620, 980, 8), b(-1860, -1540, -460, -320, 1100, 1420, 8), b(-1950, -1000, -400, -385, 1520, 2140))
put(S, "screen", b(-1420, -1300, -260, -252, 840, 930, 0))
put(S, "green", cyl(-1435, YP - 260, 715 - TURUN, 15, 10, "y", 16), cyl(-1695, YP - 320, 1255 - TURUN, 15, 10, "y", 16))
put(S, "red", cyl(-1420, YP - 380, 1260 - TURUN, 60, 110, "y", 28))
put(S, "steel", cyl(-1270, YP - 380, 1260 - TURUN, 60, 90, "y", 28), cyl(-1120, YP + 330, FLOOR, 90, 250, seg=28))

# ---------- bagian diam
floor = prism(rrect(5700, 6100, 60, cy=-350), FLOOR - 70, FLOOR)
put("s_floor", "floor", cut(floor, box(-PIT_X, PIT_X, -PIT_Y, PIT_Y, FLOOR - 100, FLOOR + 10)))
put("s_floor", "yellow", *[box(-PIT_X - 60, PIT_X + 60, s * (PIT_Y + 20), s * (PIT_Y + 60), FLOOR, FLOOR + 3) for s in (-1, 1)],
    *[box(s * (PIT_X + 20), s * (PIT_X + 60), -PIT_Y - 20, PIT_Y + 20, FLOOR, FLOOR + 3) for s in (-1, 1)])
W = 150
put("s_pit", "floor", cut(box(-PIT_X - W, PIT_X + W, -PIT_Y - W, PIT_Y + W, PIT_Z - 100, FLOOR - 70), box(-PIT_X, PIT_X, -PIT_Y, PIT_Y, PIT_Z, FLOOR)))
put("s_pit", "steel", *[box(x - 25, x + 25, -PIT_Y + 20, PIT_Y - 20, PIT_Z, PIT_Z + 80, 3) for x in (-560, 560)])  # rel kolong
put("s_pit", "dark", *[box(x - 100, x + 100, s * (PIT_Y - 40), s * PIT_Y, PIT_Z, PIT_Z + 180, 6) for x in (-560, 560) for s in (-1, 1)])  # buffer stop
G = "s_grate"  # walkway grating di atas kolong, antara pouring line dan cooling line
put(G, "white", *[box(-PIT_X, PIT_X, s * (WALK - 40), s * WALK, FLOOR - 40, FLOOR, 2) for s in (-1, 1)],
    *[box(x - 20, x + 20, -WALK, WALK, FLOOR - 40, FLOOR) for x in (-PIT_X + 20, PIT_X - 20)],
    *[box(-PIT_X + 40, PIT_X - 40, y - 4, y + 4, FLOOR - 32, FLOOR) for y in range(-WALK + 60, WALK - 40, 60)])
put(G, "white", *[box(-PIT_X, PIT_X, y - 30, y + 30, FLOOR - 120, FLOOR - 40, 2) for y in (-WALK + 30, 0, WALK - 30)])  # balok penyangga
for n, s in (("s_rollP", 1), ("s_rollC", -1)):  # pouring line (+Y) dan cooling line (-Y), mulai di ujung kolong
    rollers("tmp", 900, 2650, FLOOR, (1300, 2400) if s < 0 else ())  # pouring line: rel langsung di lantai
    moved("tmp", n, dy=s * YP, dz=-TURUN if s > 0 else 0)
SLIT = (-300, 300, 0, 272, 305)         # celah nomor per flask, sama dengan pouring.py
for x0, x1 in ((PITCH - 690, PITCH + SLIT[0]), (PITCH + SLIT[1], 2 * PITCH + SLIT[0] - 250)):  # penutup samping pouring line sisi operator, mulai di cage
    put("s_rollP", "plate", box(x0, x1, YP + 545, YP + 565, FLOOR, 555 - TURUN))
put("s_rollP", "plate", box(PITCH + SLIT[0], PITCH + SLIT[1], YP + 545, YP + 565, FLOOR, SLIT[2] - TURUN), box(PITCH + SLIT[0], PITCH + SLIT[1], YP + 545, YP + 565, SLIT[3] - TURUN, SLIT[4] - TURUN))
S = "s_tunnel"  # cooling tunnel (foto cooling-area dan coling-area-samping): portal di tepi kolong, lalu cover per flask di kedua sisi dan lid di atasnya
MATS["marun"] = ((.342, .025, .030), 0, .5)
TUN_X, TUN_X1 = 1040, 2650              # cover mulai di belakang portal


def t(x0, x1, y0, y1, h0, h1, r=0):  # y dari tengah cooling line (+ = sisi pouring line)
    return box(x0, x1, -YP + y0, -YP + y1, h0, h1, r)


put(S, "dark", t(970, 1040, -880, 880, 760, 1000, 4), t(990, 1040, -840, 840, 1001, 1080, 3), *[t(970, 1040, min(s * 800, s * 880), max(s * 800, s * 880), FLOOR, 759) for s in (-1, 1)],
    cyl(920, -YP - 700, 710, 18, 1400, "y", 12), *[t(880, 969, min(s * 640, s * 700), max(s * 640, s * 700), 670, 760) for s in (-1, 1)],  # poros lengan pengarah
    cyl(1005, -YP + 980, FLOOR, 30, 2150, seg=16))                                                         # tiang beacon
put(S, "steel", *[cyl(955, -YP + y, 880, 22, 15, "x", 6) for y in (-750, -250, 250, 750)])                # baut portal
for s, m in ((-1, "steel"), (1, "red")):  # lengan pengarah beroller di atas mould, satu merah
    put(S, m, t(490, 960, min(s * 560, s * 600), max(s * 560, s * 600), 640, 740, 4), cyl(510, -YP + min(s * 500, s * 560), 680, 45, 59, "y", 20))
put(S, "red", cyl(1005, -YP + 980, 1470, 70, 210, seg=24, b=12))
put(S, "steel", cyl(1005, -YP + 980, 1451, 78, 18, seg=24))
put(S, "marun", t(1130, 1370, -1360, -1120, FLOOR, 1050, 4))
put(S, "cream", t(2250, TUN_X1, -1900, -1520, FLOOR, 1200, 6))
put(S, "plate", tube([(1780, -YP - a, h) for a, h in DUCT], 290, 24))                                     # duct ke dinding
for s in (-1, 1):
    def k(x0, x1, a, b, h0, h1, r=0):
        return t(max(x0, TUN_X), min(x1, TUN_X1), min(s * a, s * b), max(s * a, s * b), h0, h1, r)
    put(S, "plate", k(TUN_X, TUN_X1, 800, 820, -440, 990))                                                # panel samping
    put(S, "dark", k(TUN_X, TUN_X1, 760, 860, 991, 1050), k(TUN_X, TUN_X1, 821, 850, 210, 270), *[k(x, x + 50, 821, 855, FLOOR, 990) for x in (1652, 2450)])
    put(S, "yellow", k(TUN_X, TUN_X1, 800, 825, -680, -460), k(1870, 2330, 821, 840, -330, 90, 3))        # pelat bawah dan hatch
    put(S, "black", *[k(x, x + 20, 821, 870, 420, 620) for x in (1560, 1740, 2360, 2540)], k(1960, 1980, 841, 870, -200, -20))  # gagang pintu dan hatch
for x0, x1 in ((TUN_X + 5, 1593), (1607, 2393), (2407, TUN_X1)):  # lid bergagang, dua per flask
    put(S, "steel", t(x0, x1, -840, 840, 1060, 1100, 3))
    if x1 - x0 > 400:
        for y in (-600, 600):
            x = (x0 + x1) / 2
            put(S, "steel", t(x - 110, x + 110, y - 10, y + 10, 1150, 1170), *[t(x + a - 10, x + a + 10, y - 10, y + 10, 1100, 1151) for a in (-100, 100)])

halves("mould", "melt", "wheel_bkt", "deck", "carriage", "s_pit", "s_grate", "s_floor", front=[(.3, -4000), (4000, -4000), (4000, 4000), (.3, 4000)])
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")


def car_at(y, lift):  # deck dan carriage kereta di y, lift 0 = atas, 1 = bawah (scissor tidak dicek: di dalam kereta)
    z = -DROP * lift
    return [tree("deck", 0, y, z), tree("carriage", 0, y, CT + 1)]  # roda carriage 1 mm di atas rel kolong


def mould_at(x, y, z):
    return [tree("mould", x, y, z + 1), gear_tree(x, z + 1, y)]


def vs(lab, A, B):
    for i, p in enumerate(A):
        for j, q in enumerate(B):
            clear(f"{lab} [{i},{j}]", p, q)


rod0, rodp0, LA = tree("rod"), tree("rod_p"), TURUN / DROP  # LA = lift di tinggi pouring line
for x in range(0, PITCH + 1, 100):  # mould ditarik puller dari pouring line ke deck, dan dari deck ke cooling line didorong pelat
    vs(f"masuk deck x={x}", mould_at(x, YP, -TURUN), [static, rod0, tree("rod_p", x), *car_at(YP, LA)])
    vs(f"puller x={x}", [tree("rod_p", x)], [static, *car_at(YP, LA)])
    vs(f"ke cooling x={x}", mould_at(x, -YP, 0), [static, *car_at(-YP, 0)])
    vs(f"pelat x={x}", [tree("rod", x)], [static, *car_at(-YP, 0)])
for k in range(0, 21):  # turun di sisi pouring (dari tinggi pouring line), naik di sisi cooling (dengan dan tanpa mould)
    for y, a in ((YP, LA), (-YP, 0)):
        q = a + (1 - a) * k / 20
        vs(f"lift y={y} {k}/20", [*mould_at(0, y, -DROP * q), *car_at(y, q)], [static, rod0, rodp0])
for y in range(-YP, YP + 1, 100):  # kereta di kolong, di bawah walkway grating
    vs(f"kolong y={y}", [*mould_at(0, y, -DROP), *car_at(y, 1)], [static])
assert not hits, "tabrakan:\n" + "\n".join(hits)
assert 2 * FLASK_H - DROP < FLOOR - 40 - 50, "atas flask tidak di bawah grating"
for h in (H_MIN, H_MIN + DROP):  # scissor: lengan cukup panjang, tidak lurus tegak
    assert 0 < h - 2 * PIN_D < ARM * 0.95, f"scissor {h}"

objs, tris = make_objects()
objs["mould"]["data"] = json.dumps({"drop": DROP}, separators=(",", ":"))
export_glb(f"{OUT}/transfer-car.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga; atas carriage {CT}, lantai kolong {PIT_Z}")

if "--sheet" in argv:
    th = math.asin((H_MIN + DROP - TURUN - 2 * PIN_D) / ARM)
    sheet(objs, (), [("mould", PITCH, YP, -TURUN), ("mould", 0, YP, -TURUN), ("mould", PITCH, -YP, 0), ("mould", 0, 0, -DROP),
                     ("melt", 0, YP, -TURUN), ("deck", 0, YP, -TURUN), ("carriage", 0, YP, CT), ("deck", 0, 0, -DROP), ("carriage", 0, 0, CT),
                     ("arm_a", ARM_X, YP, CT + PIN_D, -th), ("arm_b", ARM_X, YP, DECK_B - PIN_D - TURUN, th), ("rod", 0, 0, 0), ("rod_p", 0, 0, 0)],
          scale=6.4, center_z=-.5)
