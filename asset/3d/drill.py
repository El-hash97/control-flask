# Model stasiun Drill untuk popup animasi (src/anim-drill.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/drill.py -- --out asset/3d [--sheet]
# Keluaran: drill.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan mould_mc.py: X = arah line (flask datang dari +X), -Y = sisi operator, Z = atas, z=0 = dasar flask di rol.
# Stasiun ini belum punya foto atau video. Cara kerja dari pengguna: bor turun dari atas dan membuat lubang sprue di cope,
# dari dasar cawan tuang (dibuat di Pouring cup) tembus ke saluran di muka bawah; drag (rongga sudah di atas) hanya lewat.
# Sesudah dibor cope dibalik 180° (koreksi pengguna 2026-12-12) supaya rongganya di atas. Pembalik dua piringan menjepit bos
# bush di tengah dinding (seperti F/Closing), satu pitch sesudah bor karena flask yang diputar akan menyapu spindel.
# Rangka, spindel, selubung hisap, dan bak sama dengan pouring_cup.py. Semua ukuran, langkah, dan waktu = perkiraan.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from line import *  # noqa: E402,F403  flask di rol, pasir drag berongga di atas

# ---------- parameter (mm)
FLOOR = -1000
FOOT_NX, FOOT_NY, FOOT_PX, FOOT_PY, FOOT_X, FOOT_Y = 6, 4, 158, 190, 150, 182  # bekas kaki squeeze (mould_mc.py)
FOOT_D = [[6 + (i * 7 + j * 5) % 4 * 3 for j in range(FOOT_NY)] for i in range(FOOT_NX)]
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
FLIP_X = -PITCH                         # pembalik satu pitch sesudah bor
PIV, LIFT = 150, 700                    # sumbu balik di sumbu bush (BUSH_Z); angkat sebelum membalik (flask menyapu rol bila kurang)
JAW_Y, JAW = 530, 80                    # muka bantalan penjepit tertutup (di luar kepala baut bos) dan langkah bukanya
COL_X, COL_Y, COL_Z = 560, 820, 2150    # tiang pembalik
DISC_R, DISC_Y = 300, 640


flask_half()


# ---------- pasir cope seperti keluar dari Mould M/C: rongga di muka bawah, bekas kaki squeeze di muka atas, cawan dari Pouring cup
def pocket_down(x0, x1, y0, y1, depth, d=8):  # rongga dari muka bawah
    return loft([(-2, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]), (depth, [(x0 + d, y0 + d), (x1 - d, y0 + d), (x1 - d, y1 - d), (x0 + d, y1 - d)])])


foot_xy = [((i - (FOOT_NX - 1) / 2) * FOOT_PX, (j - (FOOT_NY - 1) / 2) * FOOT_PY, FOOT_D[i][j]) for i in range(FOOT_NX) for j in range(FOOT_NY)]


def stamp():
    return join(*[box(x - FOOT_X / 2, x + FOOT_X / 2, y - FOOT_Y / 2, y + FOOT_Y / 2, FLASK_H - d, FLASK_H + 10) for x, y, d in foot_xy])


def cope(drilled):  # cope sebelum/sesudah dibor; yang sebelum hanya untuk profil skema 2D
    holes = [pocket_down(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D), pocket_down(-455, -CAV_X + 10, -32, 32, RUNNER_Z, 3), stamp(),
             turn([(CUP_R1, FLASK_H - CUP_D), (CUP_R0, FLASK_H), (CUP_R0, FLASK_H + 20)], (CUP_X, 0, 0), seg=36)]
    return cut(sand(0, FLASK_H), *holes, *([cyl(CUP_X, 0, RUNNER_Z - 10, SPRUE_R, FLASK_H - CUP_D - RUNNER_Z + 20, seg=32)] if drilled else []))


put("sand_drag", "sand", drag_up())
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

# ---------- pembalik (digambar di x=0, dipasang animasi di x=FLIP_X). slide = pelat naik-turun di tiang (z = angkat);
# spin = piringan + rumah penjepit, origin di sumbu balik (z = PIV + angkat); jaw0/jaw1 = bantalan depan/belakang, tertutup
for s in (-1, 1):
    y0, y1 = sorted((s * 700, s * 740))
    put("slide", "cream", box(-480, 480, y0, y1, PIV - 260, PIV + 260, 6))
    put("slide", "dark", *[box(a, b, *sorted((s * 700, s * 758)), PIV - 220, PIV + 220, 3) for a, b in ((-630, -490), (490, 630))])  # sepatu pemandu di muka tiang
    put("slide", "orange", cyl(0, 680 if s > 0 else -700, PIV, 120, 20, "y", 32, 4))  # rumah bantalan sumbu
    put("slide", "chrome", cyl(0, s * 720, PIV + 260, 28, 900, seg=20))  # batang silinder angkat
    bolts("slide", [(x, 740 if s > 0 else -750, z) for x in (-400, 400) for z in (PIV - 200, PIV + 200)], 10, 10, "y")
    put("spin", "steel", cyl(0, DISC_Y if s > 0 else -DISC_Y - 40, 0, DISC_R, 40, "y", 48, 4))
    a0, a1 = sorted((s * 625, s * 640))
    put("spin", "dark", box(-DISC_R + 30, DISC_R - 30, a0, a1, -45, 45, 3), box(-45, 45, a0, a1, 45, DISC_R - 30, 3), box(-45, 45, a0, a1, -DISC_R + 30, -45, 3))  # lengan silang: tanda putaran
    put("spin", "orange", cyl(0, 590 if s > 0 else -625, 0, 60, 35, "y", 28, 3))  # rumah silinder penjepit
    bolts("spin", [(DISC_R * .78 * math.cos(a), DISC_Y + 40 if s > 0 else -DISC_Y - 50, DISC_R * .78 * math.sin(a)) for a in (.4, 2, 3.5, 5.1)], 12, 10, "y")
    J = "jaw1" if s > 0 else "jaw0"
    put(J, "rubber", cyl(0, JAW_Y if s > 0 else -JAW_Y - 20, 0, 45, 20, "y", 28))
    put(J, "chrome", cyl(0, JAW_Y + 20 if s > 0 else -JAW_Y - 119, 0, 22, 99, "y", 16))

# sinar sensor cope/drag (menyala bila ada flask di stasiun)
put("beam", "red", cyl(400, -790, 150, 4, 280, "y", 12))

# ---------- bagian diam (urutan muncul di pembuka: anim-drill.mjs)
put("s_floor", "floor", prism(rrect(5300, 3300, 60), FLOOR - 70, FLOOR))
put("s_floor", "yellow", *[box(-2500, 2500, y - 22, y + 22, FLOOR, FLOOR + 3) for y in (-1480, 1480)], *[box(x - 22, x + 22, -1457, 1457, FLOOR, FLOOR + 3) for x in (-2500, 2500)])
rollers("s_roll", -2600, 2600, FLOOR, (-2450, -1300, -150, 1100, 2450))
S = "s_rpost"  # empat tiang pembalik + balok atas searah X
for s in (-1, 1):
    for sx in (-1, 1):
        x, y = FLIP_X + sx * COL_X, s * COL_Y
        put(S, "cream", box(x - 70, x + 70, y - 60, y + 60, FLOOR, COL_Z, 6), cbox(x, y, FLOOR + 12, 240, 220, 24, 4))
        bolts(S, [(x + a * 90, y + b * 80, FLOOR + 24) for a in (-1, 1) for b in (-1, 1)], 14, 16)
    put(S, "cream", box(FLIP_X - COL_X - 70, FLIP_X + COL_X + 70, s * COL_Y - 60, s * COL_Y + 60, COL_Z, COL_Z + 100, 6))
S = "s_rcyl"  # silinder angkat pembalik tergantung di balok atas
for s in (-1, 1):
    put(S, "orange", cut(cyl(FLIP_X, s * 720, 1200, 50, COL_Z - 1250, seg=24, b=3), cyl(FLIP_X, s * 720, 1190, 34, COL_Z - 1250, seg=20)))
    put(S, "dark", box(FLIP_X - 90, FLIP_X + 90, *sorted((s * 662, s * 762)), COL_Z - 50, COL_Z, 3))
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

drag_wheels()
halves("half", "sand_cope", "sand_drag", "plug", "cutter", "spindle", "wheel_bkt")
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")


def spin_at(lift):
    return tree("spindle", CUP_X, 0, HOME - lift), tree("cutter", CUP_X, 0, HOME - lift)


def at(n, x=0, L=0, a=0, w=(0, 0, 0)):  # bagian di letak lokal w, diputar a pada sumbu Y lewat (0, PIV), lalu digeser (x, angkat L)
    return tree(n, w[0] + x, w[1], w[2] + L, a, (-w[0], -w[1], PIV - w[2]))


def rig(L=0, a=0, jaw=0):  # pembalik di FLIP_X; jaw 1 = tertutup
    o = (1 - jaw) * JAW
    return [tree("slide", FLIP_X, 0, L), at("spin", FLIP_X, L, a, (0, 0, PIV)), at("jaw0", FLIP_X, L, a, (0, -o, PIV)), at("jaw1", FLIP_X, L, a, (0, o, PIV))]


def vs(lab, A, B):
    for i, p in enumerate(A):
        for j, q in enumerate(B):
            clear(f"{lab} [{i},{j}]", p, q)


flip, rest = math.pi, rig()
for x in range(-2 * PITCH, 2 * PITCH + 1, 125):  # flask lewat di rol (diuji 1 mm di atasnya), juga cope yang sudah dibalik
    for a in ((0, flip) if x <= FLIP_X else (0,)):
        vs(f"flask x={x} a={a:.2f}", [at("half", x, 1, a)], [static, *rest, *spin_at(0)])
for x in range(-2 * PITCH, 2 * PITCH + 1, 125):  # roda drag di rel (diuji 1 mm di atasnya)
    for o in (static, *rest, *spin_at(0)):
        clear(f"roda drag x={x} vs diam", gear_tree(x, 1), o)
cope0 = tree("half")
for lift in range(0, LIFT_CUT + 1, 10):  # spindel turun sampai sprue tembus
    for o in spin_at(lift):
        clear(f"spindel lift={lift} vs rangka", o, static)
        clear(f"spindel lift={lift} vs flask", o, cope0)
    if lift <= LIFT_APP:
        clear(f"bor lift={lift} vs pasir cope", spin_at(lift)[1], tree("sand_cope"))
clear("bor penuh vs sprue", spin_at(LIFT_CUT)[1], tree("sand_cope"))
clear("selubung penuh vs pasir cope", spin_at(LIFT_CUT)[0], tree("sand_cope"))
flipping = lambda L=0, a=0, x=FLIP_X: [at("half", x, L, a), at("sand_cope", x, L, a)]
vs("penjepit tertutup", rig(0, 0, 1)[2:], flipping())
for L in range(0, LIFT + 1, 50):  # angkat sambil menjepit
    vs(f"angkat L={L}", flipping(max(L, 1)) + rig(L, 0, 1), [static])
for k in range(25):  # balik di atas, di antara drag di bawah bor dan cope terbalik sebelumnya
    a = flip * k / 24
    vs(f"balik {k}/24", flipping(LIFT, a) + rig(LIFT, a, 1), [static, *spin_at(0)])
    vs(f"balik {k}/24 tetangga", flipping(LIFT, a), [at("half", FLIP_X + PITCH, 1), at("half", FLIP_X - PITCH, 1, flip)])
for L in [*range(LIFT, 0, -50), 1]:  # turun terbalik sampai di rol
    vs(f"turun L={L}", flipping(L, flip) + rig(L, flip, 1), [static])
for k in range(25):  # penjepit terbuka, piringan kosong berputar kembali
    vs(f"kembali {k}/24", rig(0, flip * (1 - k / 24), 0), [static, *flipping(0, flip)])
assert not hits, "tabrakan:\n" + "\n".join(hits)
assert PIV == BUSH_Z and PIV + LIFT - math.hypot(TOP_X / 2, PIV) > 0, "sumbu balik bukan sumbu bush / cope menyapu rol saat dibalik"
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
          + [("slide", FLIP_X, 0, LIFT), ("spin", FLIP_X, 0, PIV + LIFT), ("jaw0", FLIP_X, 0, PIV + LIFT), ("jaw1", FLIP_X, 0, PIV + LIFT)],
          scale=5.6, center_z=.2)
