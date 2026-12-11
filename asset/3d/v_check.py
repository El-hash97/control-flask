# Model stasiun V/Check (pembalik + pemeriksaan rongga) untuk popup animasi (src/anim-vcheck.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/v_check.py -- --out asset/3d [--sheet]
# Keluaran: v-check.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan mould_mc.py: X = arah line (flask datang dari +X), -Y = sisi operator, Z = atas, z=0 = dasar flask.
# Terlihat di foto V/Check (folder asset/ lokal: "vc input.jpg", IMG_20261203_131515, IMG_20261203_131543): rongga menghadap
# ke atas, kap hisap gelap berlampu di belakang flask, air gun di selang gantung, baki hijau berisi alat perapi di depan.
# Dari pengguna: flask dibalik di awal V/Check; pemeriksaan digambar tanpa orang (air gun dan alat saja).
# Perkiraan: pembalik berupa dua piringan di sumbu Y (seperti F/Closing) yang menjepit bos tengah dinding panjang, mengangkat,
# membalik 180°, lalu menurunkan flask dengan bibir atasnya di rel; pemeriksaan satu pitch sesudahnya. Roda flask ikut terbalik
# ke atas: flask di model ini beroda (Mould M/C), di F/Closing berjalan di rol tanpa roda. Semua ukuran dan waktu = perkiraan.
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
CAV_X, CAV_Y0, CAV_Y1 = 340, -230, 210  # rongga produk (f_closing.py)
DRAG_D, COPE_D = 130, 100
CUP_X, CUP_R0, CUP_R1, CUP_D = -430, 50, 24, 60  # cawan tuang (pouring_cup.py)
RUNNER_Z, SPRUE_R = 40, 24              # saluran dan sprue (drill.py)
CUT_Z = FLASK_H + 1                     # muka pasir sesudah S/Cutter
PIV, LIFT, DOWN = 150, 560, RAIL_TOP    # sumbu balik setinggi bos dinding; angkat; turun sampai bibir atas flask di rel
JAW_Y, JAW = 501, 80                    # muka bantalan penjepit tertutup (bos dinding di 499) dan langkah bukanya
COL_X, COL_Y, COL_Z = 560, 820, 1950    # tiang pembalik
DISC_R, DISC_Y = 300, 640
INSPECT_X = -PITCH                      # pemeriksaan satu pitch sesudah pembalik
HOOD_X, HOOD_Y0, HOOD_Y1, HOOD_Z0, HOOD_Z1 = 650, 560, 1250, 380, 1450
BAL_Y, BAL_Z = 470, 1440                # balancer: ujung atas selang air gun
GUN_TOP = 310                           # ujung nozzle (origin air gun) ke sambungan selang
GUN = [(300, 300, 700), (-300, -150, 240), (300, -150, 240), (300, 80, 240), (-300, 80, 240), (300, 300, 700)]  # lintasan ujung nozzle, relatif posisi periksa
TRAY_Y0, TRAY_Y1, TRAY_Z = -720, -560, 200
SENSOR_X, PANEL_X, MAST_Z = 700, 1300, 1400
PROF_Y = 60                             # bidang profil skema 2D (tampak depan): lewat rongga, di samping sprue


# ---------- setengah flask beroda (s_cutter.py)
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


# ---------- pasir sesudah S/Cutter: rongga di muka bawah (dibalik ke atas di stasiun ini), cawan + sprue di cope
def sand(z0, z1):
    return prism(rrect(IN_X - 2 * SAND_TOL, IN_Y - 2 * SAND_TOL, IN_R - SAND_TOL), z0, z1)


def pocket(x0, x1, y0, y1, depth, d=8):  # rongga dari muka bawah
    return loft([(-2, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]), (depth, [(x0 + d, y0 + d), (x1 - d, y0 + d), (x1 - d, y1 - d), (x0 + d, y1 - d)])])


cup = turn([(CUP_R1, FLASK_H - CUP_D), (CUP_R0, FLASK_H), (CUP_R0, CUT_Z + 20)], (CUP_X, 0, 0), seg=36)
sprue = cyl(CUP_X, 0, RUNNER_Z - 10, SPRUE_R, FLASK_H - CUP_D - RUNNER_Z + 20, seg=32)
bores = [-192 + 128 * i for i in range(4)]
put("sand_cope", "sand", cut(sand(0, CUT_Z), pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D), pocket(-455, -CAV_X + 10, -32, 32, RUNNER_Z, 3), cup, sprue))
put("sand_drag", "sand", cut(sand(0, CUT_Z), fuse(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, DRAG_D), *[turn([(60, DRAG_D - 2), (54, DRAG_D + 50)], (x, -10, 0), seg=28) for x in bores])))

# ---------- pembalik. slide = pelat naik-turun di tiang (dipasang animasi di z = angkat);
# spin = piringan + rumah penjepit, origin di sumbu balik (z = PIV + angkat); jaw0/jaw1 = bantalan depan/belakang, tertutup
for s in (-1, 1):
    y0, y1 = sorted((s * 700, s * 740))
    put("slide", "cream", box(-480, 480, y0, y1, PIV - 260, PIV + 260, 6))
    put("slide", "dark", *[box(a, b, *sorted((s * 700, s * 758)), PIV - 220, PIV + 220, 3) for a, b in ((-630, -490), (490, 630))])  # sepatu pemandu di muka tiang
    put("slide", "orange", cyl(0, 680 if s > 0 else -700, PIV, 120, 20, "y", 32, 4))  # rumah bantalan sumbu
    put("slide", "chrome", cyl(0, s * 720, PIV + 260, 28, 1000, seg=20))  # batang silinder angkat
    bolts("slide", [(x, 740 if s > 0 else -750, z) for x in (-400, 400) for z in (PIV - 200, PIV + 200)], 10, 10, "y")
    put("spin", "steel", cyl(0, DISC_Y if s > 0 else -DISC_Y - 40, 0, DISC_R, 40, "y", 48, 4))
    a0, a1 = sorted((s * 625, s * 640))
    put("spin", "dark", box(-DISC_R + 30, DISC_R - 30, a0, a1, -45, 45, 3), box(-45, 45, a0, a1, 45, DISC_R - 30, 3), box(-45, 45, a0, a1, -DISC_R + 30, -45, 3))  # lengan silang: tanda putaran
    put("spin", "orange", cyl(0, 590 if s > 0 else -625, 0, 60, 35, "y", 28, 3))  # rumah silinder penjepit
    bolts("spin", [(DISC_R * .78 * math.cos(a), DISC_Y + 40 if s > 0 else -DISC_Y - 50, DISC_R * .78 * math.sin(a)) for a in (.4, 2, 3.5, 5.1)], 12, 10, "y")
    J = "jaw1" if s > 0 else "jaw0"
    put(J, "rubber", cyl(0, JAW_Y if s > 0 else -JAW_Y - 20, 0, 45, 20, "y", 28))
    put(J, "chrome", cyl(0, JAW_Y + 20 if s > 0 else -620, 0, 22, 99, "y", 16))

# sinar sensor flask (menyala bila ada flask di pembalik)
put("beam", "red", cyl(SENSOR_X, -790, 150, 4, 280, "y", 12))

# air gun (origin = ujung nozzle; selang dari sambungan di atas ke balancer) dan selang (panjang 1 m, diregang animasi)
put("gun", "chrome", cyl(0, 0, 0, 5, 150, seg=12), cyl(0, 0, 270, 10, GUN_TOP - 270, seg=12))
put("gun", "dark", cyl(0, 0, 150, 17, 120, seg=16))
put("gun", "blue", box(17, 50, -13, 13, 160, 262, 5))
put("hose", "steel", cyl(0, 0, 0, 8, 1000, seg=10))

# ---------- bagian diam (urutan muncul di pembuka: anim-vcheck.mjs)
put("s_floor", "floor", prism(rrect(5300, 3300, 60), FLOOR - 70, FLOOR))
put("s_floor", "yellow", *[box(-2500, 2500, y - 22, y + 22, FLOOR, FLOOR + 3) for y in (-1480, 1480)], *[box(x - 22, x + 22, -1457, 1457, FLOOR, FLOOR + 3) for x in (-2500, 2500)])
S = "s_rail"
for s in (-1, 1):  # rel flask + penyangga (mould_mc.py)
    y = s * RAIL_Y
    put(S, "steel", box(-2600, 2600, y - 20, y + 20, RAIL_TOP - 22, RAIL_TOP), box(-2600, 2600, y - 9, y + 9, -186, RAIL_TOP - 21), box(-2600, 2600, y - 32, y + 32, -200, -185))
    put(S, "cream", box(-2600, 2600, s * 440, s * 520, -290, -201, 6))
    for x in (-2450, -1600, -1080, 1080, 1600, 2450):
        put(S, "cream", box(x - 45, x + 45, s * 435, s * 525, FLOOR, -291, 4), cbox(x, s * 480, FLOOR + 8, 170, 150, 14))
S = "s_post"  # empat tiang pembalik + balok atas searah X
for s in (-1, 1):
    for sx in (-1, 1):
        x, y = sx * COL_X, s * COL_Y
        put(S, "cream", box(x - 70, x + 70, y - 60, y + 60, FLOOR, COL_Z, 6), cbox(x, y, FLOOR + 12, 240, 220, 24, 4))
        bolts(S, [(x + a * 90, y + b * 80, FLOOR + 24) for a in (-1, 1) for b in (-1, 1)], 14, 16)
    put(S, "cream", box(-COL_X - 70, COL_X + 70, s * COL_Y - 60, s * COL_Y + 60, COL_Z, COL_Z + 100, 6))
S = "s_cyl"  # silinder angkat tergantung di balok atas
for s in (-1, 1):
    put(S, "orange", cut(cyl(0, s * 720, 1100, 50, 900, seg=24, b=3), cyl(0, s * 720, 1090, 34, 900, seg=20)))
    put(S, "dark", box(-90, 90, *sorted((s * 662, s * 762)), 2000, 2050, 3))
X0 = INSPECT_X
S = "s_hood"  # kap hisap gelap di belakang posisi periksa, terbuka ke depan dan ke bawah
put(S, "dark", cut(box(X0 - HOOD_X, X0 + HOOD_X, HOOD_Y0, HOOD_Y1, HOOD_Z0, HOOD_Z1, 6), box(X0 - HOOD_X + 25, X0 + HOOD_X - 25, HOOD_Y0 - 30, HOOD_Y1 - 25, HOOD_Z0 - 30, HOOD_Z1 - 25)))
put(S, "dark", cyl(X0, 950, HOOD_Z1, 180, 700, seg=32, b=4))
put(S, "steel", *[box(x - 30, x + 30, y - 30, y + 30, FLOOR, HOOD_Z0, 3) for x in (X0 - HOOD_X + 30, X0 + HOOD_X - 30) for y in (HOOD_Y0 + 30, HOOD_Y1 - 30)])
put(S, "steel", box(X0 - 25, X0 + 25, HOOD_Y0, HOOD_Y0 + 40, HOOD_Z1, BAL_Z + 160), box(X0 - 25, X0 + 25, BAL_Y, HOOD_Y0, BAL_Z + 130, BAL_Z + 160))  # lengan balancer
put(S, "yellow", cyl(X0, BAL_Y, BAL_Z, 55, 130, seg=24, b=6))  # balancer
put("hoodlamp", "lamp_w", box(X0 - 350, X0 + 350, 700, 1000, HOOD_Z1 - 45, HOOD_Z1 - 25))  # lampu di langit-langit kap
S = "s_tray"  # baki hijau berisi alat perapi di depan posisi periksa
put(S, "green", cut(box(X0 - 520, X0 + 520, TRAY_Y0, TRAY_Y1, TRAY_Z - 30, TRAY_Z, 4), box(X0 - 500, X0 + 500, TRAY_Y0 + 20, TRAY_Y1 - 20, TRAY_Z - 18, TRAY_Z + 5)))
put(S, "chrome", *[prism([(x - 14, TRAY_Y0 + 30), (x + 14, TRAY_Y0 + 30), (x + 14, TRAY_Y1 - 55), (x, TRAY_Y1 - 30), (x - 14, TRAY_Y1 - 55)], TRAY_Z - 18, TRAY_Z - 8)
                   for x in range(X0 - 450, X0 + 451, 100)])
put(S, "cream", box(X0 - 480, X0 + 480, TRAY_Y0 + 10, TRAY_Y1 - 10, TRAY_Z - 70, TRAY_Z - 30, 4), *[box(x - 30, x + 30, -670, -610, FLOOR, TRAY_Z - 70, 3) for x in (X0 - 420, X0 + 420)])
S = "s_sensor"
put(S, "cream", cyl(SENSOR_X, -800, FLOOR, 30, -FLOOR + 100, seg=16), cbox(SENSOR_X, -800, FLOOR + 8, 180, 180, 16, 3))
put(S, "dark", cbox(SENSOR_X, -800, 120, 80, 60, 70, 4))
S = "s_panel"
put(S, "cream", cyl(PANEL_X, -1250, FLOOR, 45, 1200, b=3), cbox(PANEL_X, -1250, FLOOR + 10, 330, 330, 20, 4), box(PANEL_X - 270, PANEL_X + 270, -1340, -1170, 170, 720, 12))
put(S, "screen", box(PANEL_X - 215, PANEL_X + 95, -1350, -1339, 430, 660, 2))
for i, m in enumerate(("green", "yellow", "black", "black")):
    put(S, m, cyl(PANEL_X - 200 + i * 86, -1360, 320, 21, 22, "y", 20))
put(S, "red", turn([(24, 0), (44, 4), (44, 22), (38, 32)], (PANEL_X + 190, -1380, 550), "y", 28))
S = "s_mast"  # menara lampu di tiang depan kanan
put(S, "steel", cyl(COL_X, -COL_Y - 100, MAST_Z, 12, 210, seg=12), box(COL_X - 20, COL_X + 20, -COL_Y - 110, -COL_Y - 59, MAST_Z - 40, MAST_Z))
put(S, "dark", cyl(COL_X, -COL_Y - 100, MAST_Z + 347, 38, 14))
for i, m in enumerate(("lamp_g", "lamp_y", "lamp_r")):
    put(f"lamp{i}", m, cyl(COL_X, -COL_Y - 100, MAST_Z + 131 + i * 72, 36, 68, b=4))

halves("half", "sand_cope", "sand_drag", "wheel")
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")
WHEELS = [(a, b, -WHEEL_R) for a in (-WHEEL_X, WHEEL_X) for b in (-RAIL_Y, RAIL_Y)]


def at(n, x=0, L=0, a=0, w=(0, 0, 0)):  # bagian di letak lokal w, diputar a pada sumbu Y lewat (0, PIV), lalu digeser (x, angkat L)
    return tree(n, w[0] + x, w[1], w[2] + L, a, (-w[0], -w[1], PIV - w[2]))


def flask(x, L=0, a=0):
    return [at("half", x, L, a), at("sand_cope", x, L, a)] + [at("wheel", x, L, a, w) for w in WHEELS]


def rig(L=0, a=0, jaw=0):  # jaw 1 = tertutup
    o = (1 - jaw) * JAW
    return [tree("slide", 0, 0, L), at("spin", 0, L, a, (0, 0, PIV)), at("jaw0", 0, L, a, (0, -o, PIV)), at("jaw1", 0, L, a, (0, o, PIV))]


def vs(lab, A, B):
    for i, p in enumerate(A):
        for j, q in enumerate(B):
            clear(f"{lab} [{i},{j}]", p, q)


def gun(g):
    return tree("gun", X0 + g[0], g[1], g[2])


rest, park, flip = rig(), gun(GUN[0]), math.pi
for x in range(0, 2 * PITCH + 1, 125):  # flask masuk (roda di rel: diuji 1 mm di atasnya) melewati pembalik yang terbuka
    vs(f"masuk x={x}", flask(x, 1), [static, *rest])
for x in range(-2 * PITCH, 1, 125):  # flask terbalik (bibir di rel: diuji 1 mm di atasnya) keluar lewat kap, baki, dan air gun parkir
    vs(f"keluar x={x}", flask(x, DOWN + 1, flip), [static, *rest, park])
vs("penjepit tertutup", rig(0, 0, 1)[2:], flask(0))
for L in range(0, LIFT + 1, 40):  # angkat
    vs(f"angkat L={L}", flask(0, max(L, 1)) + rig(L, 0, 1), [static])
for k in range(25):  # balik di atas, di antara flask tetangga
    a = flip * k / 24
    vs(f"balik {k}/24", flask(0, LIFT, a) + rig(LIFT, a, 1), [static])
    vs(f"balik {k}/24 tetangga", flask(0, LIFT, a), flask(PITCH, 1) + flask(-PITCH, DOWN + 1, flip))
for L in [*range(LIFT, DOWN + 1, -40), DOWN + 1]:  # turun terbalik sampai bibir di rel
    vs(f"turun L={L}", flask(0, L, flip) + rig(L, flip, 1), [static])
landed = flask(0, DOWN, flip)
for k in range(25):  # penjepit terbuka, piringan berputar kembali di bawah
    vs(f"kembali {k}/24", rig(DOWN, flip * (1 - k / 24), 0), [static, *landed])
for L in range(DOWN, 1, 20):
    vs(f"naik L={L}", rig(L, 0, 0), [static, *landed])
inspected = [at("half", X0, DOWN, flip), at("sand_cope", X0, DOWN, flip), at("sand_drag", X0, DOWN, flip)]
for p, q in zip(GUN, GUN[1:]):  # air gun menyapu rongga flask yang sudah dibalik
    for k in range(21):
        vs(f"air gun {p}->{q} {k}/20", [gun([p[i] + (q[i] - p[i]) * k / 20 for i in range(3)])], [static, *inspected])
assert not hits, "tabrakan:\n" + "\n".join(hits)
assert PIV + LIFT - math.hypot(TOP_X / 2, PIV) > RAIL_TOP and 2 * PIV + DOWN - FLASK_H == RAIL_TOP, "flask menyapu rel saat dibalik / bibir tidak di rel"


# ---------- profil penampang y=PROF_Y untuk skema 2D (tampak depan, x ke kanan): muka bawah pasir (rongga) dilihat dari bawah
def profile(bm):
    t = BVHTree.FromBMesh(bm)
    ray = lambda x: round(h.z / MM) if (h := t.ray_cast(Vector((x * MM + 1e-5, PROF_Y * MM, -1)), Vector((0, 0, 1)))[0]) else None
    prof = [(x, ray(x)) for x in range(-496, 497, 2)]
    return [p for i, p in enumerate(prof) if i in (0, len(prof) - 1) or prof[i - 1][1] != p[1] or prof[i + 1][1] != p[1]]


objs, tris = make_objects()
objs["half"]["data"] = json.dumps({k: profile(PARTS[f"sand_{k}"][0][0]) for k in ("cope", "drag")}, separators=(",", ":"))
export_glb(f"{OUT}/v-check.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga")

if "--sheet" in argv:
    sheet(objs, ("lamp0", "lamp1", "lamp2", "beam", "hoodlamp"),
          [("half", PITCH, 0, 0), ("sand_cope", PITCH, 0, 0), ("half", 0, 0, LIFT), ("sand_drag", 0, 0, LIFT),
           ("half", X0, 0, 2 * PIV + DOWN, flip), ("sand_cope", X0, 0, 2 * PIV + DOWN, flip),
           ("slide", 0, 0, LIFT), ("spin", 0, 0, PIV + LIFT), ("jaw0", 0, 0, PIV + LIFT), ("jaw1", 0, 0, PIV + LIFT),
           ("gun", X0 - 300, -150, 240), ("hose", X0 - 300, -150, 240 + GUN_TOP)]
          + [("wheel", PITCH + a, b, -WHEEL_R) for a in (-WHEEL_X, WHEEL_X) for b in (-RAIL_Y, RAIL_Y)],
          scale=5.6, center_z=.4)
