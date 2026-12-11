# Model stasiun S/Cutter (sand cutter) untuk popup animasi (src/anim-scutter.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/s_cutter.py -- --out asset/3d [--sheet]
# Keluaran: s-cutter.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan mould_mc.py: X = arah line (flask datang dari +X), -Y = sisi operator, Z = atas, z=0 = dasar flask.
# Stasiun ini belum punya foto atau video. Cara kerja dari pengguna: sand cutter, cope dan drag sama-sama dipotong.
# Perkiraan: pasir sesudah squeeze menonjol EXCESS mm di atas bibir flask (bekas kaki squeeze ada di lapisan itu).
# Pisau datar selebar flask turun sampai 1 mm di atas bibir, lalu kereta menyapu dari belakang ke depan (-Y);
# pasir lebih terdorong jatuh dari tepi depan flask ke talang, lalu ke bak. Semua ukuran dan waktu = perkiraan.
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
CUP_X, CUP_R0, CUP_R1, CUP_D = -430, 50, 24, 60  # cawan tuang (pouring_cup.py)
RUNNER_Z, SPRUE_R = 40, 24              # saluran dan sprue (drill.py)
EXCESS = 18                             # pasir lebih di atas bibir flask, lebih tinggi dari bekas kaki terdalam
CUT_Z = FLASK_H + 1                     # muka bawah pisau saat memotong
LIFT = 150                              # pisau terangkat saat kereta kembali dan saat flask lewat
BY0, BY1 = 460, -470                    # posisi Y pisau: mulai di belakang pasir, selesai lewat tepi depan
BLADE_X, BLADE_T, BLADE_H = 520, 12, 100
POST_X, POST_Y, POST_Z = 900, 820, 960  # tiang portal; balok samping searah Y di atasnya
CYL_X, CYL_Z0, CYL_Z1, ROD_L = 420, 600, 1000, 165
PROF_X = 79                             # bidang profil skema 2D: tengah kolom bekas kaki
BIN_X, SENSOR_X, PANEL_X = 0, 700, 1300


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


# ---------- pasir: rongga di muka bawah (Mould M/C), cawan + sprue di cope (Pouring cup, Drill), pasir lebih di atas bibir
def sand(z0, z1):
    return prism(rrect(IN_X - 2 * SAND_TOL, IN_Y - 2 * SAND_TOL, IN_R - SAND_TOL), z0, z1)


def pocket(x0, x1, y0, y1, depth, d=8):  # rongga dari muka bawah
    return loft([(-2, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]), (depth, [(x0 + d, y0 + d), (x1 - d, y0 + d), (x1 - d, y1 - d), (x0 + d, y1 - d)])])


TOP = FLASK_H + EXCESS
stamp = join(*[box(x - FOOT_X / 2, x + FOOT_X / 2, y - FOOT_Y / 2, y + FOOT_Y / 2, TOP - FOOT_D[i][j], TOP + 10)
               for i, x in enumerate((i - (FOOT_NX - 1) / 2) * FOOT_PX for i in range(FOOT_NX))
               for j, y in enumerate((j - (FOOT_NY - 1) / 2) * FOOT_PY for j in range(FOOT_NY))])
cup = turn([(CUP_R1, FLASK_H - CUP_D), (CUP_R0, FLASK_H), (CUP_R0, TOP + 20)], (CUP_X, 0, 0), seg=36)
sprue = cyl(CUP_X, 0, RUNNER_Z - 10, SPRUE_R, FLASK_H - CUP_D - RUNNER_Z + 20, seg=32)
bores = [-192 + 128 * i for i in range(4)]
put("sand_cope", "sand", cut(sand(0, CUT_Z), pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D), pocket(-455, -CAV_X + 10, -32, 32, RUNNER_Z, 3), cup, sprue))
put("sand_drag", "sand", cut(sand(0, CUT_Z), fuse(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, DRAG_D), *[turn([(60, DRAG_D - 2), (54, DRAG_D + 50)], (x, -10, 0), seg=28) for x in bores])))
# pasir lebih = yang dibuang pisau; animasi memotongnya dengan bidang yang ikut pisau
put("skin_cope", "sand", cut(sand(CUT_Z, TOP), stamp, cup))
put("skin_drag", "sand", cut(sand(CUT_Z, TOP), stamp))

# ---------- pisau (origin = muka bawah pisau di tengah; dipasang animasi di y=by, z=CUT_Z+lift)
edge = [(-BLADE_X, -BLADE_T / 2), (BLADE_X, -BLADE_T / 2), (BLADE_X, BLADE_T / 2), (-BLADE_X, BLADE_T / 2)]
put("blade", "chrome", loft([(0, [(x, y if y > 0 else y + 4) for x, y in edge]), (6, edge), (BLADE_H, edge)]))  # mata miring ke depan
put("blade", "dark", box(-BLADE_X - 20, BLADE_X + 20, -22, 22, BLADE_H, BLADE_H + 40, 3))
bolts("blade", [(x, -BLADE_T / 2 - 4, 60) for x in range(-450, 451, 150)], 8, 8, "y")
put("blade", "chrome", *[cyl(x, 0, BLADE_H + 40, 18, ROD_L, seg=20) for x in (-CYL_X, CYL_X)])
# kereta: balok lintang di atas, dudukan roda di rel balok samping, dua silinder angkat (berongga: batang pisau masuk ke dalamnya)
P = "carriage"
put(P, "cream", box(-POST_X - 10, POST_X + 10, -60, 60, CYL_Z1, CYL_Z1 + 110, 8))
put(P, "dark", *[box(s * POST_X - 45, s * POST_X + 45, -85, 85, POST_Z + 15, CYL_Z1 + 1, 4) for s in (-1, 1)])
put(P, "steel", *[cut(cyl(x, 0, CYL_Z0, 40, CYL_Z1 - CYL_Z0 + 1, seg=24, b=3), cyl(x, 0, CYL_Z0 - 10, 21, 300, seg=20)) for x in (-CYL_X, CYL_X)])
put(P, "blue", cbox(0, 0, CYL_Z1 + 150, 260, 140, 80, 6))  # motor kereta

# sinar sensor flask (menyala bila ada flask di stasiun)
put("beam", "red", cyl(SENSOR_X, -790, 150, 4, 280, "y", 12))

# ---------- bagian diam (urutan muncul di pembuka: anim-scutter.mjs)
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
        x, y = sx * POST_X, sy * POST_Y
        put(S, "cream", box(x - 70, x + 70, y - 70, y + 70, FLOOR, POST_Z - 80, 6), cbox(x, y, FLOOR + 12, 240, 240, 24, 4))
        bolts(S, [(x + a * 90, y + b * 90, FLOOR + 24) for a in (-1, 1) for b in (-1, 1)], 14, 16)
S = "s_beam"  # balok samping searah Y + rel kereta di atasnya
for s in (-1, 1):
    put(S, "cream", box(s * POST_X - 70, s * POST_X + 70, -POST_Y - 70, POST_Y + 70, POST_Z - 80, POST_Z, 6))
    put(S, "chrome", box(s * POST_X - 20, s * POST_X + 20, -POST_Y, POST_Y, POST_Z, POST_Z + 14, 2))
S = "s_chute"  # talang miring di depan flask, ke bak
slope = [(330, -545), (-560, -1000)]
put(S, "steel", loft([(z - 80, [(-560, y + 20), (560, y + 20), (560, y), (-560, y)]) for z, y in slope]))
put(S, "steel", *[loft([(z, [(x0, y + 20), (x0 + 15, y + 20), (x0 + 15, y - 60), (x0, y - 60)]) for z, y in slope]) for x0 in (-575, 560)])
put(S, "dark", *[box(x - 20, x + 20, -880, -840, FLOOR, -260, 3) for x in (-500, 500)])  # kaki talang
S = "s_bin"
put(S, "blue", cut(box(BIN_X - 620, BIN_X + 620, -1300, -880, FLOOR, -620, 8), box(BIN_X - 600, BIN_X + 600, -1280, -900, FLOOR + 20, -600)))
put(S, "sand", box(BIN_X - 598, BIN_X + 598, -1278, -902, FLOOR + 20, -760))
S = "s_sensor"
put(S, "cream", cyl(SENSOR_X, -800, FLOOR, 30, -FLOOR + 100, seg=16), cbox(SENSOR_X, -800, FLOOR + 8, 180, 180, 16, 3))
put(S, "dark", cbox(SENSOR_X, -800, 120, 80, 60, 70, 4))
S = "s_panel"
put(S, "cream", cyl(PANEL_X, -1250, FLOOR, 45, 1200, b=3), cbox(PANEL_X, -1250, FLOOR + 10, 330, 330, 20, 4), box(PANEL_X - 270, PANEL_X + 270, -1340, -1170, 170, 720, 12))
put(S, "screen", box(PANEL_X - 215, PANEL_X + 95, -1350, -1339, 430, 660, 2))
for i, m in enumerate(("green", "yellow", "black", "black")):
    put(S, m, cyl(PANEL_X - 200 + i * 86, -1360, 320, 21, 22, "y", 20))
put(S, "red", turn([(24, 0), (44, 4), (44, 22), (38, 32)], (PANEL_X + 190, -1380, 550), "y", 28))
S = "s_mast"
put(S, "steel", cyl(POST_X, -POST_Y - 100, POST_Z - 80, 12, 210, seg=12), box(POST_X - 20, POST_X + 20, -POST_Y - 110, -POST_Y - 69, POST_Z - 120, POST_Z - 80))
put(S, "dark", cyl(POST_X, -POST_Y - 100, POST_Z + 347, 38, 14))
for i, m in enumerate(("lamp_g", "lamp_y", "lamp_r")):
    put(f"lamp{i}", m, cyl(POST_X, -POST_Y - 100, POST_Z + 131 + i * 72, 36, 68, b=4))

halves("half", "sand_cope", "sand_drag", "skin_cope", "skin_drag", "wheel")
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")


def wheels(x):
    return [tree("wheel", x + a, b, 1 - WHEEL_R) for a in (-WHEEL_X, WHEEL_X) for b in (-RAIL_Y, RAIL_Y)]  # roda menapak rel: diuji dengan celah 1 mm


def rig(y, lift):  # pisau + kereta di posisi y, pisau setinggi lift di atas CUT_Z
    return tree("blade", 0, y, CUT_Z + lift), tree("carriage", 0, y, 0)


for x in range(-2 * PITCH, 2 * PITCH + 1, 125):  # flask (dengan pasir lebih) lewat di bawah pisau yang terangkat
    f, k = tree("half", x), tree("skin_cope", x)
    clear(f"flask x={x} vs rangka", f, static)
    for i, w in enumerate(wheels(x)):
        clear(f"roda{i} x={x} vs rangka", w, static)
    for o in rig(BY0, LIFT):
        clear(f"flask x={x} vs pisau diam", f, o)
        clear(f"pasir lebih x={x} vs pisau diam", k, o)
flask, body_sand = tree("half"), tree("sand_cope", 0, 0, -0.5)  # pasir sisa diuji 0,5 mm lebih rendah: muka bawah pisau tepat di muka atasnya
for y in range(BY1, BY0 + 1, 10):  # kereta menyapu (pisau turun) dan kembali (pisau naik)
    for lift in (0, LIFT):
        for o in rig(y, lift):
            clear(f"kereta y={y} lift={lift} vs rangka", o, static)
            clear(f"kereta y={y} lift={lift} vs flask", o, flask)
    clear(f"pisau y={y} vs pasir sisa", rig(y, 0)[0], body_sand)
for lift in range(0, LIFT + 1, 10):  # pisau turun di belakang pasir: bebas
    clear(f"pisau turun lift={lift} vs pasir lebih", rig(BY0, lift)[0], tree("skin_cope"))
    for o in rig(BY0, lift):
        clear(f"pisau turun lift={lift} vs rangka", o, static)
assert not hits, "tabrakan:\n" + "\n".join(hits)
assert TOP - max(map(max, FOOT_D)) > CUT_Z and BY0 - BLADE_T / 2 > IN_Y / 2 and BY1 + BLADE_T / 2 < -IN_Y / 2, "pisau tidak menyapu seluruh pasir lebih"


# ---------- profil penampang x=PROF_X untuk skema 2D (dilihat dari +X: s = -y, depan di kanan): muka atas dan bawah pasir
def ray(bm, s, down=True):
    h = BVHTree.FromBMesh(bm).ray_cast(Vector((PROF_X * MM, -s * MM + 1e-5, 2 if down else -1)), Vector((0, 0, -1 if down else 1)))[0]
    return round(h.z / MM) if h else None


def profile(bm, down=True):
    prof = [(s, ray(bm, s, down)) for s in range(-398, 399, 2)]
    return [p for i, p in enumerate(prof) if i in (0, len(prof) - 1) or prof[i - 1][1] != p[1] or prof[i + 1][1] != p[1]]


objs, tris = make_objects()
B = {k: PARTS[k][0][0] for k in ("skin_cope", "skin_drag", "sand_cope", "sand_drag")}
objs["half"]["data"] = json.dumps({"cope": [profile(B["skin_cope"]), profile(B["sand_cope"], False)], "drag": [profile(B["skin_drag"]), profile(B["sand_drag"], False)]}, separators=(",", ":"))
export_glb(f"{OUT}/s-cutter.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga")

if "--sheet" in argv:
    sheet(objs, ("lamp0", "lamp1", "lamp2", "beam"),
          [("half", 0, 0, 0), ("sand_cope", 0, 0, 0), ("skin_cope", 0, 0, 0), ("half", PITCH, 0, 0), ("sand_drag", PITCH, 0, 0), ("skin_drag", PITCH, 0, 0),
           ("half", -PITCH, 0, 0), ("sand_cope", -PITCH, 0, 0), ("blade", 0, 0, CUT_Z), ("carriage", 0, 0, 0)]
          + [("wheel", x + a, b, -WHEEL_R) for x in (-PITCH, 0, PITCH) for a in (-WHEEL_X, WHEEL_X) for b in (-RAIL_Y, RAIL_Y)],
          scale=5.6, center_z=.2)
