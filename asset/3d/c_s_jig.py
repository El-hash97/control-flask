# Model stasiun C/S Jig (core setting) untuk popup animasi (src/anim-csjig.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/c_s_jig.py -- --out asset/3d [--sheet]
# Keluaran: c-s-jig.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan mould_mc.py: X = arah line (flask datang dari +X), -Y = sisi operator, Z = atas, z=0 = dasar flask di rol.
# Terlihat di foto ("cs jig.jpg", "cs jig2.jpg" di folder asset/ lokal): paket inti blok mesin dirakit di jig berkaki yang bisa
# dimiringkan dengan tuas berkenop hitam, pagar pipa kuning di depan jig, rangka kuning berjaring di belakangnya.
# Dari pengguna (2026-12-12): penjepit di rangka kuning (setter) mengangkat paket inti dari jig yang sudah datar, menggesernya ke
# atas drag di line, lalu menurunkannya ke rongga. Cope dibalik 180° di sini (kedua kalinya, sesudah Drill) supaya rongganya di
# bawah untuk F/Closing; pembalik = pembalik Drill, satu pitch sesudah posisi setter. Hanya drag beroda.
# Inti = inti di f_closing.py (bentuk sama). Jaring rangka tidak digambar. Semua ukuran, langkah, dan waktu = perkiraan.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from line import *  # noqa: E402,F403  flask, rol + rel, roda drag, pasir berongga di atas

# ---------- parameter (mm)
FLOOR = -700
CUT_Z = FLASK_H + 1                     # muka pasir sesudah S/Cutter
JIG_Y = 1150                            # inti di jig: y = -JIG_Y, tinggi dudukan sama dengan di drag (z acuan inti = 0)
HINGE_Y, HINGE_Z, TILT = -1390, 70, 15  # sumbu engsel jig (tepi depan, di bawah pelat) dan sudut miring saat inti dirakit (°)
SET_Z = 2150                            # muka atas balok rangka setter
LS = 350                                # angkat penjepit setter dari dudukan inti
FINGER = 40                             # langkah buka jari penjepit (searah X)
POST_X, POST_Y0, POST_Y1 = 900, -1560, 800
FLIP_X = -PITCH                         # pembalik cope satu pitch sesudah setter (sama dengan drill.py)
PIV, LIFT = 150, 700
JAW_Y, JAW = 530, 80
RCOL_X, RCOL_Y, RCOL_Z = 560, 820, 2150
DISC_R, DISC_Y = 300, 640
SENSOR_X, PANEL_X = 700, 1300
PROF_X = -64                            # bidang skema 2D (tampak dari ujung line): lewat satu dudukan inti

flask_half()
cope_half()
put("sand_cope", "sand", cope_up(CUT_Z))
bush_ring("sand_cope", False)
put("sand_drag", "sand", drag_up(CUT_Z))
# paket inti (= f_closing.py): origin = acuan dudukan; di drag dasar badan 5 mm di atas dasar rongga, dudukan masuk lubang
core_z0 = FLASK_H - DRAG_D + 5
put("core", "core_sand", fuse(box(-300, 300, -190, 170, core_z0, FLASK_H + 50, 6), *[cyl(x, -10, core_z0 - 48, 48, 60, seg=24) for x in BORES]))
drag_wheels()

# ---------- jig (digambar di tempatnya, datar; animasi memiringkannya pada engsel). Inti duduk di jig setinggi di drag
J, Y = "jig", -JIG_Y
put(J, "steel", cut(box(-420, 420, Y - 220, Y + 220, 95, 124, 4), *[cyl(x, Y - 10, 100, 54, 40, seg=24) for x in BORES]))  # pelat dasar berlubang dudukan
put(J, "cast", *[box(sx * 330, sx * 380, Y - 200, Y + 180, 124, 250, 4) for sx in (-1, 1)])        # dinding ujung (di bawah jari setter)
put(J, "steel", *[box(-300, 300, y0, y1, 124, 170, 3) for y0, y1 in ((Y - 220, Y - 196), (Y + 176, Y + 200))])  # penahan samping
put(J, "dark", *[cut(box(*sorted((sx * 380, sx * 420)), HINGE_Y - 30, HINGE_Y + 30, HINGE_Z - 20, 124, 3), cyl(-500, HINGE_Y, HINGE_Z, 13, 1000, "x", 16)) for sx in (-1, 1)])  # lengan engsel
put(J, "chrome", cyl(420, Y + 100, 110, 14, 140, "x", 16), tube([(560, Y + 100, 110), (600, Y - 60, 130), (600, -1520, 150)], 14, 12))  # tuas
put(J, "black", turn([(0.5, -40), (30, -30), (32, 0), (30, 30), (0.5, 40)], (600, -1560, 150), "y", 20))  # kenop tuas
S = "s_jig"  # kaki jig, engsel, pagar pipa kuning di depan
put(S, "cast", box(-360, 360, Y - 180, Y + 170, FLOOR, 40, 8), cbox(0, Y, FLOOR + 10, 860, 560, 20, 4))
put(S, "dark", *[box(*sorted((sx * 330, sx * 375)), HINGE_Y - 45, HINGE_Y + 45, 40, 88, 3) for sx in (-1, 1)])
put(S, "chrome", cyl(-440, HINGE_Y, HINGE_Z, 12, 880, "x", 16))   # pena engsel
put(S, "yellow", tube([(-520, -1480, FLOOR), (-520, -1480, 420), (-480, -1500, 520), (380, -1500, 520), (420, -1480, 420), (420, -1480, FLOOR)], 24, 12))
put(S, "yellow", tube([(-520, -1480, FLOOR + 400), (-520, -1000, FLOOR + 400), (-520, -1000, FLOOR)], 20, 10))

# ---------- setter: kereta di balok rangka (digambar di y=0, bergerak ke -Y sampai di atas jig); penjepit (origin = acuan
# dudukan inti, digambar di atas drag) naik-turun di batang silinder; jari menjepit ujung inti searah X (digambar tertutup)
C = "carriage"
put(C, "yellow", box(-970, 970, -160, 140, SET_Z + 9, SET_Z + 49, 4))
put(C, "dark", *[box(*sorted((sx * 990, sx * 1010)), -140, 120, SET_Z - 60, SET_Z + 49, 3) for sx in (-1, 1)])  # sepatu luncur di luar balok
put(C, "orange", cut(cyl(0, -10, 1350, 60, SET_Z - 1310, seg=28, b=3), cyl(0, -10, 1340, 40, SET_Z - 1300, seg=20)))
put(C, "dark", box(-90, 90, -100, 80, SET_Z - 40, SET_Z + 9, 3))
G = "grip"
put(G, "steel", box(-380, 380, -110, 90, 360, 390, 4), box(-60, 60, -70, 50, 390, 430, 3))
put(G, "chrome", cyl(0, -10, 430, 30, 960, seg=20))
put(G, "dark", *[box(sx * 300, sx * 400, -100, 80, 380, 400, 3) for sx in (-1, 1)])  # pemandu jari
for k, sx in enumerate((-1, 1)):
    put(f"finger{k}", "steel", box(*sorted((sx * 300.5, sx * 318.5)), -100, 80, 318, 360, 2))
    put(f"finger{k}", "rubber", box(*sorted((sx * 300.5, sx * 303)), -90, 70, 322, 348))
    put(f"finger{k}", "orange", box(*sorted((sx * 318.5, sx * 348)), -40, 20, 330, 360, 3))  # silinder jari

# ---------- pembalik cope (= drill.py; digambar di x=0, dipasang animasi di x=FLIP_X)
for s in (-1, 1):
    y0, y1 = sorted((s * 700, s * 740))
    put("slide", "cream", box(-480, 480, y0, y1, PIV - 260, PIV + 260, 6))
    put("slide", "dark", *[box(a, b, *sorted((s * 700, s * 758)), PIV - 220, PIV + 220, 3) for a, b in ((-630, -490), (490, 630))])
    put("slide", "orange", cyl(0, 680 if s > 0 else -700, PIV, 120, 20, "y", 32, 4))
    put("slide", "chrome", cyl(0, s * 720, PIV + 260, 28, 900, seg=20))
    bolts("slide", [(x, 740 if s > 0 else -750, z) for x in (-400, 400) for z in (PIV - 200, PIV + 200)], 10, 10, "y")
    put("spin", "steel", cyl(0, DISC_Y if s > 0 else -DISC_Y - 40, 0, DISC_R, 40, "y", 48, 4))
    a0, a1 = sorted((s * 625, s * 640))
    put("spin", "dark", box(-DISC_R + 30, DISC_R - 30, a0, a1, -45, 45, 3), box(-45, 45, a0, a1, 45, DISC_R - 30, 3), box(-45, 45, a0, a1, -DISC_R + 30, -45, 3))
    put("spin", "orange", cyl(0, 590 if s > 0 else -625, 0, 60, 35, "y", 28, 3))
    bolts("spin", [(DISC_R * .78 * math.cos(a), DISC_Y + 40 if s > 0 else -DISC_Y - 50, DISC_R * .78 * math.sin(a)) for a in (.4, 2, 3.5, 5.1)], 12, 10, "y")
    J = "jaw1" if s > 0 else "jaw0"
    put(J, "rubber", cyl(0, JAW_Y if s > 0 else -JAW_Y - 20, 0, 45, 20, "y", 28))
    put(J, "chrome", cyl(0, JAW_Y + 20 if s > 0 else -JAW_Y - 119, 0, 22, 99, "y", 16))

put("beam", "red", cyl(SENSOR_X, -790, 150, 4, 280, "y", 12))

# ---------- bagian diam (urutan muncul di pembuka: anim-csjig.mjs)
put("s_floor", "floor", prism(rrect(5300, 3300, 60), FLOOR - 70, FLOOR))
put("s_floor", "yellow", *[box(-2500, 2500, y - 22, y + 22, FLOOR, FLOOR + 3) for y in (-1480, 1480)], *[box(x - 22, x + 22, -1457, 1457, FLOOR, FLOOR + 3) for x in (-2500, 2500)])
rollers("s_roll", -2600, 2600, FLOOR, (-2450, -1300, -150, 1100, 2450))
S = "s_frame"  # rangka setter kuning: empat tiang, dua balok searah Y (lintasan kereta), dua balok ujung
for sx in (-1, 1):
    x = sx * POST_X
    for y in (POST_Y0, POST_Y1):
        put(S, "yellow", box(x - 60, x + 60, y - 60, y + 60, FLOOR, SET_Z, 4), cbox(x, y, FLOOR + 12, 220, 220, 24, 4))
        bolts(S, [(x + a * 80, y + b * 80, FLOOR + 24) for a in (-1, 1) for b in (-1, 1)], 12, 14)
    put(S, "yellow", box(x - 50, x + 50, POST_Y0 - 60, POST_Y1 + 60, SET_Z - 120, SET_Z, 4))
    put(S, "chrome", box(x - 20, x + 20, POST_Y0, POST_Y1, SET_Z, SET_Z + 8))  # rel kereta
for y in (POST_Y0, POST_Y1):
    put(S, "yellow", box(-POST_X - 60, POST_X + 60, y - 50, y + 50, SET_Z - 220, SET_Z - 120, 4))
S = "s_rpost"  # empat tiang pembalik + balok atas searah X
for s in (-1, 1):
    for sx in (-1, 1):
        x, y = FLIP_X + sx * RCOL_X, s * RCOL_Y
        put(S, "cream", box(x - 70, x + 70, y - 60, y + 60, FLOOR, RCOL_Z, 6), cbox(x, y, FLOOR + 12, 240, 220, 24, 4))
        bolts(S, [(x + a * 90, y + b * 80, FLOOR + 24) for a in (-1, 1) for b in (-1, 1)], 14, 16)
    put(S, "cream", box(FLIP_X - RCOL_X - 70, FLIP_X + RCOL_X + 70, s * RCOL_Y - 60, s * RCOL_Y + 60, RCOL_Z, RCOL_Z + 100, 6))
S = "s_rcyl"
for s in (-1, 1):
    put(S, "orange", cut(cyl(FLIP_X, s * 720, 1200, 50, RCOL_Z - 1250, seg=24, b=3), cyl(FLIP_X, s * 720, 1190, 34, RCOL_Z - 1250, seg=20)))
    put(S, "dark", box(FLIP_X - 90, FLIP_X + 90, *sorted((s * 662, s * 762)), RCOL_Z - 50, RCOL_Z, 3))
S = "s_sensor"
put(S, "cream", cyl(SENSOR_X, -800, FLOOR, 30, -FLOOR + 100, seg=16), cbox(SENSOR_X, -800, FLOOR + 8, 180, 180, 16, 3))
put(S, "dark", cbox(SENSOR_X, -800, 120, 80, 60, 70, 4))
S = "s_panel"
put(S, "cream", cyl(PANEL_X, -1250, FLOOR, 45, 1200, b=3), cbox(PANEL_X, -1250, FLOOR + 10, 330, 330, 20, 4), box(PANEL_X - 270, PANEL_X + 270, -1340, -1170, 170, 720, 12))
put(S, "screen", box(PANEL_X - 215, PANEL_X + 95, -1350, -1339, 430, 660, 2))
for i, m in enumerate(("green", "yellow", "black", "black")):
    put(S, m, cyl(PANEL_X - 200 + i * 86, -1360, 320, 21, 22, "y", 20))
put(S, "red", turn([(24, 0), (44, 4), (44, 22), (38, 32)], (PANEL_X + 190, -1380, 550), "y", 28))
S = "s_mast"  # menara lampu di atas tiang rangka depan kanan
put(S, "steel", cyl(POST_X, POST_Y0, SET_Z, 12, 130, seg=12))
put(S, "dark", cyl(POST_X, POST_Y0, SET_Z + 476, 38, 14))
for i, m in enumerate(("lamp_g", "lamp_y", "lamp_r")):
    put(f"lamp{i}", m, cyl(POST_X, POST_Y0, SET_Z + 260 + i * 72, 36, 68, b=4))

halves("half", "cope_half", "sand_cope", "sand_drag", "core", "wheel_bkt", "grip", "finger0", "finger1")  # jig jauh dari bidang potong: tanpa belahan
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")
flip = math.pi


def at(n, x=0, L=0, a=0, w=(0, 0, 0)):  # bagian di letak lokal w, diputar a pada sumbu Y lewat (0, PIV), lalu digeser (x, angkat L)
    return tree(n, w[0] + x, w[1], w[2] + L, a, (-w[0], -w[1], PIV - w[2]))


def rig(L=0, a=0, jaw=0):  # pembalik di FLIP_X; jaw 1 = tertutup
    o = (1 - jaw) * JAW
    return [tree("slide", FLIP_X, 0, L), at("spin", FLIP_X, L, a, (0, 0, PIV)), at("jaw0", FLIP_X, L, a, (0, -o, PIV)), at("jaw1", FLIP_X, L, a, (0, o, PIV))]


def setter(y, z, grip=1, core=True):  # penjepit di (y, z) dari acuan dudukan; grip 1 = jari tertutup
    o = (1 - grip) * FINGER
    return [tree("grip", 0, y, z), tree("finger0", -o, y, z), tree("finger1", o, y, z), *([tree("core", 0, y, z)] if core else [])]


def jig_tilted(deg):  # jig (dengan inti) dimiringkan pada engsel; tree() hanya memutar pada sumbu Y, jadi diputar sendiri di sini
    m = Matrix.Translation(Vector((0, HINGE_Y, HINGE_Z)) * MM) @ Matrix.Rotation(math.radians(deg), 4, "X") @ Matrix.Translation(-Vector((0, HINGE_Y, HINGE_Z)) * MM)
    bms = []
    for n, dy in (("jig", 0), ("core", -JIG_Y)):
        for b, _ in PARTS[n]:
            c = b.copy()
            c.transform(m @ Matrix.Translation(Vector((0, dy, 0)) * MM))
            bms.append(c)
    bm = join(*bms)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    return BVHTree.FromBMesh(bm, epsilon=0)


def vs(lab, A, B):
    for i, p in enumerate(A):
        for j, q in enumerate(B):
            clear(f"{lab} [{i},{j}]", p, q)


wait_line, park_jig = setter(0, LS), setter(-JIG_Y, LS, 0, False)
for x in range(-2 * PITCH, 2 * PITCH + 1, 125):  # flask lewat di rol (diuji 1 mm di atasnya) di bawah inti yang menunggu; cope terbalik sesudah FLIP_X
    for a in ((0, flip) if x <= FLIP_X else (0,)):
        vs(f"flask x={x} a={a:.2f}", [at(n, x, 1, a) for n in ("half", "cope_half", "sand_cope", "sand_drag")], [static, *wait_line, *park_jig, *rig()])
    vs(f"roda drag x={x}", [gear_tree(x, 1)], [static, *wait_line, *rig()])
    vs(f"inti di drag x={x}", [tree("core", x)], [static, *wait_line, *rig()])
for d in range(0, TILT + 1, 3):  # jig miring dengan inti
    clear(f"jig {d}° vs rangka", jig_tilted(d), static)
jig0 = jig_tilted(0)
for z in range(LS, -1, -25):  # penjepit terbuka turun ke inti di jig, menjepit, lalu naik
    vs(f"jig: penjepit terbuka z={z}", setter(-JIG_Y, z, 0, False), [static, jig0])
    vs(f"jig: penjepit + inti z={z}", setter(-JIG_Y, z)[:3], [static])
    vs(f"jig: inti z={z}", [tree("core", 0, -JIG_Y, z)], [static, tree("jig")])
for y in range(-JIG_Y, 1, 50):  # kereta + penjepit membawa inti di atas flask di stasiun
    vs(f"bawa y={y}", [tree("carriage", 0, y), *setter(y, LS)], [static, *[at(n, 0, 0) for n in ("half", "cope_half", "sand_cope", "sand_drag")]])
    vs(f"kembali y={y}", [tree("carriage", 0, y), *setter(y, LS, 0, False)], [static])
drag_here = [tree(n) for n in ("half", "sand_drag")] + [gear_tree()]
for z in range(LS, -1, -10):  # inti turun ke rongga drag, jari lepas, penjepit naik
    vs(f"line: penjepit + inti z={z}", setter(0, z), [static, *drag_here])
    vs(f"line: penjepit terbuka z={z}", setter(0, z, 0, False), [static, *drag_here, tree("core")])
flipping = lambda L=0, a=0, x=FLIP_X: [at("cope_half", x, L, a), at("sand_cope", x, L, a)]
vs("penjepit pembalik tertutup", rig(0, 0, 1)[2:], flipping())
for L in range(0, LIFT + 1, 50):
    vs(f"angkat L={L}", flipping(max(L, 1)) + rig(L, 0, 1), [static])
neighbours = [at("cope_half", FLIP_X - PITCH, 1, flip), at("half", 0, 1), tree("core"), *setter(0, LS, 0, False)]
for k in range(25):  # balik di atas, di antara drag berinti di bawah setter dan cope terbalik sebelumnya
    a = flip * k / 24
    vs(f"balik {k}/24", flipping(LIFT, a) + rig(LIFT, a, 1), [static, *neighbours])
for L in [*range(LIFT, 0, -50), 1]:
    vs(f"turun L={L}", flipping(L, flip) + rig(L, flip, 1), [static])
for k in range(25):
    vs(f"kembali {k}/24", rig(0, flip * (1 - k / 24), 0), [static, *flipping(0, flip)])
assert not hits, "tabrakan:\n" + "\n".join(hits)
assert PIV == BUSH_Z and PIV + LIFT - math.hypot(TOP_X / 2, PIV) > 0


# ---------- profil penampang x=PROF_X untuk skema 2D (tampak dari ujung line, y ke kanan): pasir dan inti
def ray(bm, y, down=True):
    h = BVHTree.FromBMesh(bm).ray_cast(Vector((PROF_X * MM, y * MM + 1e-5, 2 if down else -1)), Vector((0, 0, -1 if down else 1)))[0]
    return round(h.z / MM) if h else None


def profile(bm, y0, y1, down=True):
    prof = [(y, ray(bm, y, down)) for y in range(y0, y1 + 1, 2)]
    prof = [p for p in prof if p[1] is not None]
    return [p for i, p in enumerate(prof) if i in (0, len(prof) - 1) or prof[i - 1][1] != p[1] or prof[i + 1][1] != p[1]]


objs, tris = make_objects()
core_bm = PARTS["core"][0][0]
objs["half"]["data"] = json.dumps({"cope": profile(PARTS["sand_cope"][0][0], -396, 396), "drag": profile(PARTS["sand_drag"][0][0], -396, 396),
                                   "core": [profile(core_bm, -200, 180), profile(core_bm, -200, 180, False)]}, separators=(",", ":"))
export_glb(f"{OUT}/c-s-jig.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga")

if "--sheet" in argv:
    sheet(objs, ("lamp0", "lamp1", "lamp2", "beam", "jig", "carriage"),
          [("cope_half", PITCH, 0, 0), ("sand_cope", PITCH, 0, 0), ("half", 0, 0, 0), ("sand_drag", 0, 0, 0), ("core", 0, 0, 0),
           ("grip", 0, 0, LS), ("finger0", 0, 0, LS), ("finger1", 0, 0, LS), ("core", 0, -JIG_Y, 0),
           ("slide", FLIP_X, 0, 0), ("spin", FLIP_X, 0, PIV), ("jaw0", FLIP_X, 0, PIV), ("jaw1", FLIP_X, 0, PIV)],
          scale=5.6, center_z=.4)
