# Model stasiun S/Cutter (sand cutter) untuk popup animasi (src/anim-scutter.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/s_cutter.py -- --out asset/3d [--sheet]
# Keluaran: s-cutter.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan mould_mc.py: X = arah line (flask datang dari +X), -Y = sisi operator, Z = atas, z=0 = dasar flask di rol.
# Stasiun ini belum punya foto atau video. Cara kerja dari pengguna: sand cutter, cope dan drag sama-sama dipotong di muka
# atasnya = muka rongga (koreksi 2026-12-12: cope sudah dibalik di Drill, drag rongga di atas sejak Mould M/C, flask di rol).
# Perkiraan: pasir menonjol EXCESS mm di atas bibir flask, rongga menembus lapisan itu.
# Pisau datar selebar flask turun sampai 1 mm di atas bibir, lalu kereta menyapu dari belakang ke depan (-Y);
# pasir lebih terdorong jatuh dari tepi depan flask ke talang, lalu ke bak. Semua ukuran dan waktu = perkiraan.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from line import *  # noqa: E402,F403  flask di rol, pasir berongga di atas

# ---------- parameter (mm)
FLOOR = -1000
EXCESS = 18                             # pasir lebih di atas bibir flask, lebih tinggi dari bekas kaki terdalam
CUT_Z = FLASK_H + 1                     # muka bawah pisau saat memotong
LIFT = 150                              # pisau terangkat saat kereta kembali dan saat flask lewat
BY0, BY1 = 460, -470                    # posisi Y pisau: mulai di belakang pasir, selesai lewat tepi depan
BLADE_X, BLADE_T, BLADE_H = 520, 12, 100
POST_X, POST_Y, POST_Z = 900, 820, 960  # tiang portal; balok samping searah Y di atasnya
CYL_X, CYL_Z0, CYL_Z1, ROD_L = 420, 600, 1000, 165
PROF_X = 79                             # bidang profil skema 2D: lewat rongga
BIN_X, SENSOR_X, PANEL_X = 0, 700, 1300


flask_half()
cope_half()

# ---------- pasir: rongga di muka atas (cope sesudah dibalik di Drill, cawan + sprue di muka bawah), pasir lebih di atas bibir
TOP = FLASK_H + EXCESS
put("sand_cope", "sand", cope_up(CUT_Z))
bush_ring("sand_cope", False)
put("sand_drag", "sand", drag_up(CUT_Z))
# pasir lebih = yang dibuang pisau; animasi memotongnya dengan bidang yang ikut pisau
put("skin_cope", "sand", cut(sand(CUT_Z, TOP), pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D, TOP), pocket(0, 0, 0, 0, RUNNER_Z, TOP, 3, runner())))
put("skin_drag", "sand", cut(sand(CUT_Z, TOP), pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, DRAG_D, TOP)))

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
rollers("s_roll", -2600, 2600, FLOOR, (-2450, -1250, 0, 1250, 2450))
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

drag_wheels()
halves("half", "cope_half", "sand_cope", "sand_drag", "skin_cope", "skin_drag", "wheel_bkt")
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")


def rig(y, lift):  # pisau + kereta di posisi y, pisau setinggi lift di atas CUT_Z
    return tree("blade", 0, y, CUT_Z + lift), tree("carriage", 0, y, 0)


for x in range(-2 * PITCH, 2 * PITCH + 1, 125):  # flask (dengan pasir lebih) lewat di bawah pisau yang terangkat
    fs, k = (tree("half", x, 0, 1), tree("cope_half", x, 0, 1)), tree("skin_cope", x, 0, 1)  # di atas rol, diuji dengan celah 1 mm
    for f in fs:
        clear(f"flask x={x} vs rangka", f, static)
    for o in rig(BY0, LIFT):
        for f in fs:
            clear(f"flask x={x} vs pisau diam", f, o)
        clear(f"pasir lebih x={x} vs pisau diam", k, o)
for x in range(-2 * PITCH, 2 * PITCH + 1, 125):  # roda drag di rel (diuji 1 mm di atasnya)
    for o in (static, *rig(BY0, LIFT)):
        clear(f"roda drag x={x} vs diam", gear_tree(x, 1), o)
flasks, body_sand = (tree("half"), tree("cope_half")), tree("sand_cope", 0, 0, -0.5)  # pasir sisa diuji 0,5 mm lebih rendah: muka bawah pisau tepat di muka atasnya
for y in range(BY1, BY0 + 1, 10):  # kereta menyapu (pisau turun) dan kembali (pisau naik)
    for lift in (0, LIFT):
        for o in rig(y, lift):
            clear(f"kereta y={y} lift={lift} vs rangka", o, static)
            for f in flasks:
                clear(f"kereta y={y} lift={lift} vs flask", o, f)
    clear(f"pisau y={y} vs pasir sisa", rig(y, 0)[0], body_sand)
for lift in range(0, LIFT + 1, 10):  # pisau turun di belakang pasir: bebas
    clear(f"pisau turun lift={lift} vs pasir lebih", rig(BY0, lift)[0], tree("skin_cope"))
    for o in rig(BY0, lift):
        clear(f"pisau turun lift={lift} vs rangka", o, static)
assert not hits, "tabrakan:\n" + "\n".join(hits)
assert TOP > CUT_Z and BY0 - BLADE_T / 2 > IN_Y / 2 and BY1 + BLADE_T / 2 < -IN_Y / 2, "pisau tidak menyapu seluruh pasir lebih"


# ---------- profil penampang x=PROF_X untuk skema 2D (dilihat dari +X: s = -y, depan di kanan):
# muka atas pasir lebih (None di rongga), muka atas dan muka bawah pasir yang tersisa
def ray(bm, s, down=True):
    h = BVHTree.FromBMesh(bm).ray_cast(Vector((PROF_X * MM, -s * MM + 1e-5, 2 if down else -1)), Vector((0, 0, -1 if down else 1)))[0]
    return round(h.z / MM) if h else None


def profile(bm, down=True):
    prof = [(s, ray(bm, s, down)) for s in range(-398, 399, 2)]
    return [p for i, p in enumerate(prof) if i in (0, len(prof) - 1) or prof[i - 1][1] != p[1] or prof[i + 1][1] != p[1]]


objs, tris = make_objects()
B = {k: PARTS[k][0][0] for k in ("skin_cope", "skin_drag", "sand_cope", "sand_drag")}
objs["half"]["data"] = json.dumps({k: [profile(B[f"skin_{k}"]), profile(B[f"sand_{k}"]), profile(B[f"sand_{k}"], False)] for k in ("cope", "drag")}, separators=(",", ":"))
export_glb(f"{OUT}/s-cutter.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga")

if "--sheet" in argv:
    sheet(objs, ("lamp0", "lamp1", "lamp2", "beam"),
          [("cope_half", 0, 0, 0), ("sand_cope", 0, 0, 0), ("skin_cope", 0, 0, 0), ("half", PITCH, 0, 0), ("sand_drag", PITCH, 0, 0), ("skin_drag", PITCH, 0, 0),
           ("cope_half", -PITCH, 0, 0), ("sand_cope", -PITCH, 0, 0), ("blade", 0, 0, CUT_Z), ("carriage", 0, 0, 0)],
          scale=5.6, center_z=.2)
