# Model stasiun V/Check (pemeriksaan rongga) untuk popup animasi (src/anim-vcheck.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/v_check.py -- --out asset/3d [--sheet]
# Keluaran: v-check.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan mould_mc.py: X = arah line (flask datang dari +X), -Y = sisi operator, Z = atas, z=0 = dasar flask di rol.
# Terlihat di foto V/Check (folder asset/ lokal: "vc input.jpg", IMG_20261203_131515, IMG_20261203_131543): rongga menghadap
# ke atas, kap hisap gelap berlampu di belakang flask, air gun di selang gantung, baki hijau berisi alat perapi di depan.
# Dari pengguna: tidak ada pembalikan di V/Check (drag sejak Mould M/C dan cope sesudah Drill sudah berongga di atas);
# pemeriksaan digambar tanpa orang (air gun dan alat saja). Ukuran dan waktu = perkiraan.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from line import *  # noqa: E402,F403  flask di rol, pasir berongga di atas (dipakai juga drill.py, s_cutter.py, pouring_cup.py)

# ---------- parameter (mm)
FLOOR = -700
CUT_Z = FLASK_H + 1                     # muka pasir sesudah S/Cutter
HOOD_X, HOOD_Y0, HOOD_Y1, HOOD_Z0, HOOD_Z1 = 650, 560, 1250, 380, 1450
BAL_Y, BAL_Z = 470, 1440                # balancer: ujung atas selang air gun
GUN_TOP = 310                           # ujung nozzle (origin air gun) ke sambungan selang
GUN = [(300, 300, 700), (-300, -150, 240), (300, -150, 240), (300, 80, 240), (-300, 80, 240), (300, 300, 700)]  # lintasan ujung nozzle, relatif posisi periksa
TRAY_Y0, TRAY_Y1, TRAY_Z = -720, -560, 200
SENSOR_X, PANEL_X = 700, 1300
PROF_Y = 60                             # bidang profil skema 2D (tampak depan): lewat rongga, di samping sprue

flask_half()
cope_half()
put("sand_cope", "sand", cope_up(CUT_Z))
bush_ring("sand_cope", False)
put("sand_drag", "sand", drag_up(CUT_Z))

# sinar sensor flask (menyala bila ada flask di posisi periksa)
put("beam", "red", cyl(SENSOR_X, -790, 150, 4, 280, "y", 12))

# air gun (origin = ujung nozzle; selang dari sambungan di atas ke balancer) dan selang (panjang 1 m, diregang animasi)
put("gun", "chrome", cyl(0, 0, 0, 5, 150, seg=12), cyl(0, 0, 270, 10, GUN_TOP - 270, seg=12))
put("gun", "dark", cyl(0, 0, 150, 17, 120, seg=16))
put("gun", "blue", box(17, 50, -13, 13, 160, 262, 5))
put("hose", "steel", cyl(0, 0, 0, 8, 1000, seg=10))

# ---------- bagian diam (urutan muncul di pembuka: anim-vcheck.mjs)
put("s_floor", "floor", prism(rrect(5300, 3300, 60), FLOOR - 70, FLOOR))
put("s_floor", "yellow", *[box(-2500, 2500, y - 22, y + 22, FLOOR, FLOOR + 3) for y in (-1480, 1480)], *[box(x - 22, x + 22, -1457, 1457, FLOOR, FLOOR + 3) for x in (-2500, 2500)])
rollers("s_roll", -2600, 2600, FLOOR, (-2200, -1000, 1000, 2200))
X0 = 0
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
S = "s_mast"  # menara lampu di kaki kap depan kanan
MX, MY = HOOD_X - 30, HOOD_Y0 + 30
put(S, "steel", cyl(MX, MY, HOOD_Z1, 12, 130, seg=12))
put(S, "dark", cyl(MX, MY, HOOD_Z1 + 476, 38, 14))
for i, m in enumerate(("lamp_g", "lamp_y", "lamp_r")):
    put(f"lamp{i}", m, cyl(MX, MY, HOOD_Z1 + 260 + i * 72, 36, 68, b=4))

drag_wheels()
halves("half", "cope_half", "sand_cope", "sand_drag", "wheel_bkt")
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")


def flask(x):
    return [tree("half", x), tree("cope_half", x), tree("sand_cope", x), tree("sand_drag", x)]


def gun(g):
    return tree("gun", X0 + g[0], g[1], g[2])


park = gun(GUN[0])
for x in range(-2 * PITCH, 2 * PITCH + 1, 125):  # flask berjalan di rol (diuji 1 mm di atasnya) melewati kap, baki, dan air gun parkir
    for n in ("half", "cope_half", "sand_cope", "sand_drag"):
        clear(f"{n} x={x} vs rangka", tree(n, x, 0, 1), static)
        clear(f"{n} x={x} vs air gun parkir", tree(n, x), park)
for x in range(-2 * PITCH, 2 * PITCH + 1, 125):  # roda drag di rel (diuji 1 mm di atasnya)
    for o in (static, park):
        clear(f"roda drag x={x} vs diam", gear_tree(x, 1), o)
inspected = flask(X0)
for p, q in zip(GUN, GUN[1:]):  # air gun menyapu rongga
    for k in range(21):
        g = gun([p[i] + (q[i] - p[i]) * k / 20 for i in range(3)])
        for i, o in enumerate([static, *inspected]):
            clear(f"air gun {p}->{q} {k}/20 [{i}]", g, o)
assert not hits, "tabrakan:\n" + "\n".join(hits)


# ---------- profil penampang y=PROF_Y untuk skema 2D (tampak depan, x ke kanan): muka atas pasir (rongga) dilihat dari atas
def profile(bm):
    t = BVHTree.FromBMesh(bm)
    ray = lambda x: round(h.z / MM) if (h := t.ray_cast(Vector((x * MM + 1e-5, PROF_Y * MM, 2)), Vector((0, 0, -1)))[0]) else None
    prof = [(x, ray(x)) for x in range(-496, 497, 2)]
    return [p for i, p in enumerate(prof) if i in (0, len(prof) - 1) or prof[i - 1][1] != p[1] or prof[i + 1][1] != p[1]]


objs, tris = make_objects()
objs["half"]["data"] = json.dumps({k: profile(PARTS[f"sand_{k}"][0][0]) for k in ("cope", "drag")}, separators=(",", ":"))
export_glb(f"{OUT}/v-check.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga")

if "--sheet" in argv:
    sheet(objs, ("lamp0", "lamp1", "lamp2", "beam", "hoodlamp"),
          [("cope_half", PITCH, 0, 0), ("sand_cope", PITCH, 0, 0), ("half", 0, 0, 0), ("sand_drag", 0, 0, 0),
           ("cope_half", -PITCH, 0, 0), ("sand_cope", -PITCH, 0, 0), ("gun", X0 - 300, -150, 240), ("hose", X0 - 300, -150, 240 + GUN_TOP)],
          scale=5.6, center_z=.4)
