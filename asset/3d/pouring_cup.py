# Model stasiun Pouring cup untuk popup animasi (src/anim-pouringcup.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/pouring_cup.py -- --out asset/3d [--sheet]
# Keluaran: pouring-cup.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan mould_mc.py: X = arah line (flask datang dari +X), -Y = sisi operator, Z = atas, z=0 = dasar flask di rol.
# Stasiun ini belum punya foto atau video. Cara kerja dari pengguna: pisau kerucut berputar turun dari atas dan mengeruk
# cawan tuang di muka atas cope; drag hanya lewat. Flask datang langsung dari Mould M/C di atas rol (tanpa roda): cope rongga
# di muka bawah, bekas kaki squeeze di muka atas (cawan dikeruk di sini); drag rongga di atas (koreksi pengguna 2026-12-12).
# Koreksi pengguna 2026-12-12 (foto cope): pouring cup KOTAK di pojok sisi operator, ujung depan; dibuat box cutter (pisau
# kotak berdinding tipis) yang ditekan turun tanpa berputar, lalu naik membawa blok pasirnya; blok dihisap suction hood.
# Semua ukuran, kolom spindel, selubung hisap, saluran serpihan, dan sensor = perkiraan, bukan gambar teknik.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from line import *  # noqa: E402,F403  flask di rol, pasir drag berongga di atas

# ---------- parameter (mm)
FLOOR = -1000
HOME = 500                              # ujung pisau saat diam, di atas flask yang lewat
LIFT_APP, LIFT_CUT = 185, 260           # langkah turun spindel: cepat sampai 15 mm di atas pasir, lalu makan pelan sedalam CUP_D
SKIRT_R = 90                            # selubung hisap
BEAM_Z = 1400                           # dasar palang atas
COL_Y = 290                             # muka kolom luncur spindel (sisi belakang)
DUCT_X = CUP_X - 210                    # pipa hisap tegak, di samping pisau supaya penampang dari depan bebas
BIN_X = -500
PANEL_X = 1300


flask_half()


# ---------- pasir cope seperti keluar dari Mould M/C: rongga di muka bawah, bekas kaki squeeze di muka atas
feet = stamp()  # bekas kaki squeeze di muka atas (line.py)
put("sand_drag", "sand", drag_up())
# cope dengan cawan tuang jadi; sumbat = blok pasir di dalam cutter (animasi mengangkatnya bersama cutter, lalu menyembunyikannya)
put("sand_cope", "sand", cut(sand(0, FLASK_H), pocket_down(rect(-CAV_X, CAV_X, CAV_Y0, CAV_Y1), COPE_D), pocket_down(runner(-1), RUNNER_Z, 3), feet, cup(CUP_X, FLASK_H)))
bush_ring("sand_cope")
put("plug", "sand", cut(loft([(FLASK_H - CUP_D - 0.5, inset(cup_rect(CUP_B), -0.5)), (FLASK_H, inset(cup_rect(CUP_A), -0.5))]), feet))


# ---------- box cutter (origin = ujung bawah pisau di sumbu; dipasang animasi di x=CUP_X, y=CUP_Y, z=HOME-lift; tidak berputar)
def blade(z, g=0):  # penampang luar pisau di ketinggian z (lokal), digeser g ke dalam; 1 mm di dalam dinding cawan
    f = (z - 1) / CUP_D
    u, v = [b - 1 + (a - b) * f - g for a, b in zip(CUP_A, CUP_B)]
    return rect(-u, u, -v, v)


put("cutter", "chrome", cut(loft([(1, blade(1)), (CUP_D + 1, blade(CUP_D + 1))]), loft([(-1, blade(-1, 4)), (CUP_D - 5, blade(CUP_D - 5, 4))])))
put("cutter", "steel", cyl(0, 0, CUP_D + 1, 22, 71, seg=20))
put("cutter", "dark", cyl(0, 0, 132, 40, 30, seg=24, b=3))
# spindel: selubung hisap, hidung, rumah bantalan, motor, kereta luncur ke kolom belakang, dan pipa ke saluran tegak
P = "spindle"
put(P, "steel", cut(cyl(0, 0, 70, SKIRT_R, 100, seg=32), cyl(0, 0, 60, SKIRT_R - 8, 105, seg=32)))
put(P, "steel", cut(cyl(0, 0, 170, SKIRT_R, 10, seg=32), cyl(0, 0, 160, 54, 30, seg=24)))
put(P, "steel", cyl(0, 0, 162, 55, 100, seg=28, b=3))
put(P, "cast", cyl(0, 0, 262, 75, 260, seg=32, b=4))
put(P, "blue", cyl(0, 0, 522, 95, 240, seg=32, b=6))
put(P, "dark", box(-90, 90, 70, COL_Y - 50, 580, 740, 4), box(-110, 110, COL_Y - 50, COL_Y - 6, 600, 740, 4))
put(P, "steel", box(DUCT_X - CUP_X + 38, -SKIRT_R + 4, -22, 22, 105, 145, 3))

# sinar sensor cope/drag (menyala bila ada flask di stasiun)
put("beam", "red", cyl(400, -790, 150, 4, 280, "y", 12))

# ---------- bagian diam (urutan muncul di pembuka: anim-pouringcup.mjs)
put("s_floor", "floor", prism(rrect(5300, 3300, 60), FLOOR - 70, FLOOR))
put("s_floor", "yellow", *[box(-2500, 2500, y - 22, y + 22, FLOOR, FLOOR + 3) for y in (-1480, 1480)], *[box(x - 22, x + 22, -1457, 1457, FLOOR, FLOOR + 3) for x in (-2500, 2500)])
rollers("s_roll", -2600, 2600, FLOOR, (-2450, -1300, -150, 1100, 2450))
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
S = "s_col"  # kolom luncur spindel menggantung dari palang, di belakang sumbu pisau
put(S, "cream", box(CUP_X - 85, CUP_X + 85, CUP_Y + COL_Y, CUP_Y + COL_Y + 110, 700, BEAM_Z, 6))
put(S, "chrome", *[box(x - 14, x + 14, CUP_Y + COL_Y - 4, CUP_Y + COL_Y, 720, BEAM_Z - 20) for x in (CUP_X - 55, CUP_X + 55)])
put(S, "steel", cyl(CUP_X, CUP_Y + COL_Y + 160, BEAM_Z - 330, 40, 330, seg=20))  # silinder angkat
S = "s_duct"  # pipa hisap tegak (kerah spindel meluncur di sepanjangnya), lalu ke bak serpihan di depan
put(S, "steel", cyl(DUCT_X, CUP_Y, 330, 36, BEAM_Z - 390, seg=20), tube([(DUCT_X, CUP_Y, BEAM_Z - 60), (DUCT_X, -650, BEAM_Z - 60), (DUCT_X, -1000, BEAM_Z - 60), (DUCT_X, -1000, 400), (DUCT_X, -1000, -600)], 36, 16))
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
halves("half", "sand_cope", "sand_drag", "plug", "wheel_bkt", front=CUP_FRONT)
halves("cutter", "spindle")  # dibuat di sumbunya sendiri: bidang lokal y=0.3 = bidang cawan
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")


def spin_at(lift):
    return tree("spindle", CUP_X, CUP_Y, HOME - lift), tree("cutter", CUP_X, CUP_Y, HOME - lift)


for x in range(-2 * PITCH, 2 * PITCH + 1, 125):  # flask lewat: tidak menyentuh rangka atau spindel yang diam di atas
    f = tree("half", x, 0, 1)  # di atas rol, diuji dengan celah 1 mm
    clear(f"flask x={x} vs rangka", f, static)
    for o in spin_at(0):
        clear(f"flask x={x} vs spindel diam", f, o)
for x in range(-2 * PITCH, 2 * PITCH + 1, 125):  # roda drag di rel (diuji 1 mm di atasnya)
    for o in (static, *spin_at(0)):
        clear(f"roda drag x={x} vs diam", gear_tree(x, 1), o)
cope0 = tree("half")
for lift in range(0, LIFT_CUT + 1, 10):  # spindel turun sampai cawan penuh
    for o in spin_at(lift):
        clear(f"spindel lift={lift} vs rangka", o, static)
        clear(f"spindel lift={lift} vs flask", o, cope0)
    if lift <= LIFT_APP:
        clear(f"pisau lift={lift} vs pasir cope", spin_at(lift)[1], tree("sand_cope"))
clear("pisau penuh vs cawan", spin_at(LIFT_CUT)[1], tree("sand_cope"))
clear("selubung penuh vs pasir cope", spin_at(LIFT_CUT)[0], tree("sand_cope"))
assert not hits, "tabrakan:\n" + "\n".join(hits)
assert HOME - LIFT_CUT == FLASK_H - CUP_D and HOME - LIFT_APP > FLASK_H, "langkah spindel tidak cocok dengan dalam cawan"


# ---------- profil penampang y=0 untuk skema 2D: muka atas (sinar turun) dan muka bawah (sinar naik) pasir
def ray(bm, x, down=True):  # gabungan PROF_YS: rongga terdalam; None = tembus
    t = BVHTree.FromBMesh(bm)
    hs = [t.ray_cast(Vector((x * MM + 1e-5, y * MM + 1e-5, 2 if down else -1)), Vector((0, 0, -1 if down else 1)))[0] for y in PROF_YS]
    return None if None in hs else round((min if down else max)(h.z for h in hs) / MM)


def profile(bm, down=True):
    prof = [(x, ray(bm, x, down)) for x in range(-498, 499, 2)]
    return [p for i, p in enumerate(prof) if i in (0, len(prof) - 1) or prof[i - 1][1] != p[1] or prof[i + 1][1] != p[1]]


objs, tris = make_objects()
cope_bm, drag_bm = PARTS["sand_cope"][0][0], PARTS["sand_drag"][0][0]
objs["half"]["data"] = json.dumps({"cope": [profile(cope_bm), profile(cope_bm, False)], "drag": [profile(drag_bm), profile(drag_bm, False)]}, separators=(",", ":"))
export_glb(f"{OUT}/pouring-cup.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga")

if "--sheet" in argv:
    sheet(objs, ("lamp0", "lamp1", "lamp2", "beam"),
          [("half", 0, 0, 0), ("sand_cope", 0, 0, 0), ("half", PITCH, 0, 0), ("sand_drag", PITCH, 0, 0), ("half", -PITCH, 0, 0), ("sand_cope", -PITCH, 0, 0),
           ("spindle", CUP_X, CUP_Y, HOME - LIFT_APP), ("cutter", CUP_X, CUP_Y, HOME - LIFT_APP)],
          scale=5.6, center_z=.2)
