# Model stasiun Drill untuk popup animasi (src/anim-drill.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/drill.py -- --out asset/3d [--sheet]
# Keluaran: drill.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan mould_mc.py: X = arah line (flask datang dari +X), -Y = sisi operator, Z = atas, z=0 = dasar flask.
# Stasiun ini belum punya foto atau video. Cara kerja dari pengguna: bor turun dari atas dan membuat lubang sprue di cope,
# dari dasar cawan tuang (dibuat di Pouring cup) tembus ke saluran di muka bawah; drag hanya lewat.
# Rangka, spindel, selubung hisap, dan bak sama dengan pouring_cup.py; flask dan pasir seperti keluar Mould M/C.
# Semua ukuran, langkah bor, dan waktu = perkiraan, bukan gambar teknik.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bentuk import *  # noqa: E402,F403

# ---------- parameter (mm)
IN_X, IN_Y, IN_R = 1000, 800, 60        # lubang dalam flask (sama dengan Mould M/C)
FLASK_H = 300
TOP_X, TOP_Y = 1560, 1000
PITCH = 1750
WHEEL_R, WHEEL_X, RAIL_Y = 60, 480, 465
RAIL_TOP = -2 * WHEEL_R
FLOOR = -1000
SAND_TOL = 2
FOOT_NX, FOOT_NY, FOOT_PX, FOOT_PY, FOOT_X, FOOT_Y = 6, 4, 158, 190, 150, 182  # bekas kaki squeeze (mould_mc.py)
FOOT_D = [[6 + (i * 7 + j * 5) % 4 * 3 for j in range(FOOT_NY)] for i in range(FOOT_NX)]
CAV_X, CAV_Y0, CAV_Y1 = 340, -230, 210  # rongga produk (f_closing.py)
DRAG_D, COPE_D = 130, 100
CUP_X, CUP_R0, CUP_R1, CUP_D = -430, 50, 24, 60  # cawan tuang dari Pouring cup (pouring_cup.py)
RUNNER_Z = 40                           # atap saluran di muka bawah cope
SPRUE_R, BIT_R, BIT_L = 24, 23.5, 290   # lubang sprue Ø48 (= sprue di f_closing.py), mata bor, panjang mata bor
HOME = 520                              # ujung bor saat diam, di atas flask yang lewat
LIFT_APP, LIFT_CUT = 265, 490           # langkah turun: cepat sampai 15 mm di atas dasar cawan, lalu makan sampai tembus saluran
SKIRT_R, SKIRT_Z = 90, 300              # selubung hisap di atas mata bor
BEAM_Z = 1700                           # dasar palang atas
COL_Y = 290                             # muka kolom luncur spindel (sisi belakang)
DUCT_X = CUP_X - 210                    # pipa hisap tegak, di samping bor supaya penampang dari depan bebas
BIN_X = -500
PANEL_X = 1300


# ---------- setengah flask beroda (mould_mc.py), terbuka atas-bawah
def opening(z0, z1, grow=0):
    return prism(rrect(IN_X + grow, IN_Y + grow, IN_R + grow / 2), z0, z1)


body = fuse(prism(rrect(IN_X + 60, IN_Y + 60, IN_R + 30), 0, FLASK_H - 3),
            box(-650, 650, -TOP_Y / 2, TOP_Y / 2, 268, FLASK_H - 3),
            box(-TOP_X / 2, -640, -TOP_Y / 2, TOP_Y / 2, 252, 282), box(640, TOP_X / 2, -TOP_Y / 2, TOP_Y / 2, 252, 282),
            box(-600, 600, -TOP_Y / 2, TOP_Y / 2, 1, 26))
put("half", "steel", cut(body, opening(-50, 400), join(cyl(-575, 0, 100, 27, 400), cyl(-710, 0, 100, 30, 400), cyl(710, 0, 100, 27, 400)), cyl(545, 0, 100, 27, 400)))
put("half", "chrome", cut(prism(rrect(IN_X + 34, IN_Y + 110, 85), FLASK_H - 4, FLASK_H), opening(0, 400, 1)))
put("half", "steel", *[cut(cyl(x, 0, z, 46, 22, b=3), cyl(x, 0, z - 9, 27, 60)) for x, z in ((-575, 296), (710, 281))])
for s in (-1, 1):
    slots = []
    for x in (-395, 395):
        slot = prism(rrect(230, 92, 44, 5), -60, 60)
        slot.transform(Matrix.Translation(Vector((x, s * 460, 145)) * MM) @ AXIS["y"])
        slots.append(slot)
    put("half", "white", cut(box(-585, 585, s * 452, s * 468, 25, 269), join(*slots)))
    put("half", "steel", cbox(0, s * 478, 145, 130, 34, 150, 4), cbox(0, s * 490, 145, 74, 18, 70, 3))
    bolts("half", [(x, 494 if s > 0 else -502, z) for x in (-50, 50) for z in (92, 198)], 8, 8, "y")
    put("half", "dark", *[cbox(x, s * 494, -42, 96, 12, 88, 3) for x in (-WHEEL_X, WHEEL_X)])
    put("half", "steel", *[cbox(s * 572, y, 139, 90, 14, 228) for y in (-330, -120, 120, 330)])
put("wheel", "steel", turn([(56, -20), (WHEEL_R, -16), (WHEEL_R, 16), (56, 20)], axis="y", seg=36), turn([(68, 21), (72, 24), (72, 28), (68, 31)], axis="y", seg=36))
put("wheel", "dark", turn([(22, -24), (22, 33)], axis="y"))
bolts("wheel", [(38 * math.cos(a), -25, 38 * math.sin(a)) for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2)], 8, 8, "y")


# ---------- pasir seperti keluar dari Mould M/C: rongga di muka bawah, bekas kaki squeeze di muka atas, cawan dari Pouring cup
def sand(z0, z1):
    return prism(rrect(IN_X - 2 * SAND_TOL, IN_Y - 2 * SAND_TOL, IN_R - SAND_TOL), z0, z1)


def pocket(x0, x1, y0, y1, depth, d=8):  # rongga dari muka bawah
    return loft([(-2, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]), (depth, [(x0 + d, y0 + d), (x1 - d, y0 + d), (x1 - d, y1 - d), (x0 + d, y1 - d)])])


foot_xy = [((i - (FOOT_NX - 1) / 2) * FOOT_PX, (j - (FOOT_NY - 1) / 2) * FOOT_PY, FOOT_D[i][j]) for i in range(FOOT_NX) for j in range(FOOT_NY)]


def stamp():
    return join(*[box(x - FOOT_X / 2, x + FOOT_X / 2, y - FOOT_Y / 2, y + FOOT_Y / 2, FLASK_H - d, FLASK_H + 10) for x, y, d in foot_xy])


def cope(drilled):  # cope sebelum/sesudah dibor; yang sebelum hanya untuk profil skema 2D
    holes = [pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D), pocket(-455, -CAV_X + 10, -32, 32, RUNNER_Z, 3), stamp(),
             turn([(CUP_R1, FLASK_H - CUP_D), (CUP_R0, FLASK_H), (CUP_R0, FLASK_H + 20)], (CUP_X, 0, 0), seg=36)]
    return cut(sand(0, FLASK_H), *holes, *([cyl(CUP_X, 0, RUNNER_Z - 10, SPRUE_R, FLASK_H - CUP_D - RUNNER_Z + 20, seg=32)] if drilled else []))


bores = [-192 + 128 * i for i in range(4)]
put("sand_drag", "sand", cut(sand(0, FLASK_H), fuse(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, DRAG_D), *[turn([(60, DRAG_D - 2), (54, DRAG_D + 50)], (x, -10, 0), seg=28) for x in bores]), stamp()))
put("sand_cope", "sand", cope(True))
# sumbat = isi sprue yang belum dibor; animasi memendekkannya dari atas (skala tinggi) lalu menyembunyikannya
put("plug", "sand", cyl(CUP_X, 0, RUNNER_Z, SPRUE_R + 0.5, FLASK_H - CUP_D - RUNNER_Z, seg=32))

# ---------- mata bor (origin = ujung bor di sumbu; dipasang animasi di x=CUP_X, z=HOME-lift; berputar pada sumbu Z)
put("cutter", "chrome", turn([(0.5, 0), (BIT_R, 14), (BIT_R, BIT_L)], seg=32))
put("cutter", "dark", *[box(-1.5, 1.5, -BIT_R - 0.3, BIT_R + 0.3, z, z + 8) for z in range(40, BIT_L - 20, 36)])  # alur ulir (tanda)
put("cutter", "dark", cyl(0, 0, BIT_L, 40, 80, seg=24, b=3))  # cekam
put("cutter", "orange", *[cbox(46 * math.cos(a), 46 * math.sin(a), BIT_L + 40, 12, 12, 30, 2) for a in (0, 2 * math.pi / 3, 4 * math.pi / 3)])  # tanda putaran
# spindel: selubung hisap, hidung, rumah bantalan, motor, kereta luncur ke kolom belakang, dan pipa ke saluran tegak
P = "spindle"
Z = BIT_L + 80  # dasar hidung spindel
put(P, "steel", cut(cyl(0, 0, SKIRT_Z, SKIRT_R, 100, seg=32), cyl(0, 0, SKIRT_Z - 10, SKIRT_R - 8, 105, seg=32)))
put(P, "steel", cut(cyl(0, 0, SKIRT_Z + 100, SKIRT_R, 10, seg=32), cyl(0, 0, SKIRT_Z + 90, 54, 30, seg=24)))
put(P, "steel", cyl(0, 0, Z, 55, 100, seg=28, b=3))
put(P, "cast", cyl(0, 0, Z + 100, 75, 260, seg=32, b=4))
put(P, "blue", cyl(0, 0, Z + 360, 95, 240, seg=32, b=6))
put(P, "dark", box(-90, 90, 70, COL_Y - 50, Z + 410, Z + 570, 4), box(-110, 110, COL_Y - 50, COL_Y - 6, Z + 430, Z + 570, 4))
put(P, "steel", box(DUCT_X - CUP_X + 38, -SKIRT_R + 4, -22, 22, SKIRT_Z + 35, SKIRT_Z + 75, 3))

# sinar sensor cope/drag (menyala bila ada flask di stasiun)
put("beam", "red", cyl(400, -790, 150, 4, 280, "y", 12))

# ---------- bagian diam (urutan muncul di pembuka: anim-drill.mjs)
put("s_floor", "floor", prism(rrect(5300, 3300, 60), FLOOR - 70, FLOOR))
put("s_floor", "yellow", *[box(-2500, 2500, y - 22, y + 22, FLOOR, FLOOR + 3) for y in (-1480, 1480)], *[box(x - 22, x + 22, -1457, 1457, FLOOR, FLOOR + 3) for x in (-2500, 2500)])
S = "s_rail"
for s in (-1, 1):  # rel flask + penyangga (mould_mc.py)
    y = s * RAIL_Y
    put(S, "steel", box(-2600, 2600, y - 20, y + 20, RAIL_TOP - 22, RAIL_TOP), box(-2600, 2600, y - 9, y + 9, -186, RAIL_TOP - 21), box(-2600, 2600, y - 32, y + 32, -200, -185))
    put(S, "cream", box(-2600, 2600, s * 440, s * 520, -290, -201, 6))
    for x in (-2450, -1600, -1080, 1080, 1600, 2450):
        put(S, "cream", box(x - 45, x + 45, s * 435, s * 525, FLOOR, -291, 4), cbox(x, s * 480, FLOOR + 8, 170, 150, 14))
S = "s_post"
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * 900, sy * 800
        put(S, "cream", box(x - 70, x + 70, y - 70, y + 70, FLOOR, BEAM_Z + 150, 6), cbox(x, y, FLOOR + 12, 240, 240, 24, 4))
        bolts(S, [(x + a * 90, y + b * 90, FLOOR + 24) for a in (-1, 1) for b in (-1, 1)], 14, 16)
S = "s_beam"
for s in (-1, 1):
    put(S, "cream", box(-970, 970, s * 730, s * 870, BEAM_Z, BEAM_Z + 150, 8))
put(S, "cream", box(CUP_X - 90, CUP_X + 90, -730, 730, BEAM_Z, BEAM_Z + 130, 8))  # palang spindel
S = "s_col"  # kolom luncur spindel menggantung dari palang, di belakang sumbu bor
put(S, "cream", box(CUP_X - 85, CUP_X + 85, COL_Y, COL_Y + 110, 780, BEAM_Z, 6))
put(S, "chrome", *[box(x - 14, x + 14, COL_Y - 4, COL_Y, 800, BEAM_Z - 20) for x in (CUP_X - 55, CUP_X + 55)])
put(S, "steel", cyl(CUP_X, COL_Y + 160, BEAM_Z - 400, 40, 400, seg=20))  # silinder angkat
S = "s_duct"  # pipa hisap tegak (kerah spindel meluncur di sepanjangnya), lalu ke bak serpihan di depan
put(S, "steel", cyl(DUCT_X, 0, 330, 36, BEAM_Z - 390, seg=20), tube([(DUCT_X, 0, BEAM_Z - 60), (DUCT_X, -500, BEAM_Z - 60), (DUCT_X, -1000, BEAM_Z - 60), (DUCT_X, -1000, 400), (DUCT_X, -1000, -600)], 36, 16))
S = "s_bin"
put(S, "blue", cut(box(BIN_X - 260, BIN_X + 260, -1300, -880, FLOOR, -620, 8), box(BIN_X - 240, BIN_X + 240, -1280, -900, FLOOR + 20, -600)))
put(S, "sand", box(BIN_X - 238, BIN_X + 238, -1278, -902, FLOOR + 20, -720))
S = "s_sensor"
put(S, "cream", cyl(400, -800, FLOOR, 30, -FLOOR + 100, seg=16), cbox(400, -800, FLOOR + 8, 180, 180, 16, 3))
put(S, "dark", cbox(400, -800, 120, 80, 60, 70, 4))
S = "s_panel"
put(S, "cream", cyl(PANEL_X, -1250, FLOOR, 45, 1200, b=3), cbox(PANEL_X, -1250, FLOOR + 10, 330, 330, 20, 4), box(PANEL_X - 270, PANEL_X + 270, -1340, -1170, 170, 720, 12))
put(S, "screen", box(PANEL_X - 215, PANEL_X + 95, -1350, -1339, 430, 660, 2))
for i, m in enumerate(("green", "yellow", "black", "black")):
    put(S, m, cyl(PANEL_X - 200 + i * 86, -1360, 320, 21, 22, "y", 20))
put(S, "red", turn([(24, 0), (44, 4), (44, 22), (38, 32)], (PANEL_X + 190, -1380, 550), "y", 28))
S = "s_mast"
put(S, "steel", cyl(900, -800, BEAM_Z + 150, 12, 130, seg=12))
put(S, "dark", cyl(900, -800, BEAM_Z + 497, 38, 14))
for i, m in enumerate(("lamp_g", "lamp_y", "lamp_r")):
    put(f"lamp{i}", m, cyl(900, -800, BEAM_Z + 281 + i * 72, 36, 68, b=4))

halves("half", "sand_cope", "sand_drag", "plug", "cutter", "spindle", "wheel")
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")


def wheels(x):
    return [tree("wheel", x + a, b, 1 - WHEEL_R) for a in (-WHEEL_X, WHEEL_X) for b in (-RAIL_Y, RAIL_Y)]  # roda menapak rel: diuji dengan celah 1 mm


def spin_at(lift):
    return tree("spindle", CUP_X, 0, HOME - lift), tree("cutter", CUP_X, 0, HOME - lift)


for x in range(-2 * PITCH, 2 * PITCH + 1, 125):  # flask lewat: tidak menyentuh rangka atau spindel yang diam di atas
    f = tree("half", x)
    clear(f"flask x={x} vs rangka", f, static)
    for i, w in enumerate(wheels(x)):
        clear(f"roda{i} x={x} vs rangka", w, static)
    for o in spin_at(0):
        clear(f"flask x={x} vs spindel diam", f, o)
cope0 = tree("half")
for lift in range(0, LIFT_CUT + 1, 10):  # spindel turun sampai sprue tembus
    for o in spin_at(lift):
        clear(f"spindel lift={lift} vs rangka", o, static)
        clear(f"spindel lift={lift} vs flask", o, cope0)
    if lift <= LIFT_APP:
        clear(f"bor lift={lift} vs pasir cope", spin_at(lift)[1], tree("sand_cope"))
clear("bor penuh vs sprue", spin_at(LIFT_CUT)[1], tree("sand_cope"))
clear("selubung penuh vs pasir cope", spin_at(LIFT_CUT)[0], tree("sand_cope"))
assert not hits, "tabrakan:\n" + "\n".join(hits)
assert HOME - LIFT_APP == FLASK_H - CUP_D + 15 and HOME - LIFT_CUT < RUNNER_Z, "langkah bor tidak cocok dengan cawan dan saluran"


# ---------- profil penampang y=0 untuk skema 2D (cope sebelum dibor; sprue digambar animasi): muka atas dan muka bawah pasir
def ray(bm, x, down=True):
    h = BVHTree.FromBMesh(bm).ray_cast(Vector((x * MM + 1e-5, 1e-5, 2 if down else -1)), Vector((0, 0, -1 if down else 1)))[0]
    return round(h.z / MM) if h else None


def profile(bm, down=True):
    prof = [(x, ray(bm, x, down)) for x in range(-498, 499, 2)]
    return [p for i, p in enumerate(prof) if i in (0, len(prof) - 1) or prof[i - 1][1] != p[1] or prof[i + 1][1] != p[1]]


objs, tris = make_objects()
cope_bm, drag_bm = cope(False), PARTS["sand_drag"][0][0]
objs["half"]["data"] = json.dumps({"cope": [profile(cope_bm), profile(cope_bm, False)], "drag": [profile(drag_bm), profile(drag_bm, False)]}, separators=(",", ":"))
export_glb(f"{OUT}/drill.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga")

if "--sheet" in argv:
    sheet(objs, ("lamp0", "lamp1", "lamp2", "beam"),
          [("half", 0, 0, 0), ("sand_cope", 0, 0, 0), ("half", PITCH, 0, 0), ("sand_drag", PITCH, 0, 0), ("half", -PITCH, 0, 0), ("sand_cope", -PITCH, 0, 0),
           ("spindle", CUP_X, 0, HOME - LIFT_APP), ("cutter", CUP_X, 0, HOME - LIFT_APP)]
          + [("wheel", x + a, b, -WHEEL_R) for x in (-PITCH, 0, PITCH) for a in (-WHEEL_X, WHEEL_X) for b in (-RAIL_Y, RAIL_Y)],
          scale=5.6, center_z=.2)
