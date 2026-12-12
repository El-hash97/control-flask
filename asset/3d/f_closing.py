# Model F/Closing untuk popup animasi (src/anim-fclosing.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/f_closing.py -- --out asset/3d [--sheet]
# Keluaran: f-closing.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan mould_mc.py: X = arah line (flask datang dari +X), -Y = sisi operator, Z = atas, z=0 = dasar flask di rol.
# Sumber bentuk: video "f closing" (flask tertutup, bush bulat di tengah dinding panjang, muka atas berpetak bekas kaki,
# keluar di atas rol), foto "cs jig" (inti di drag), "vc input" (rongga menghadap ke atas di line).
# Cara kerja dari pengguna: cope datang dulu, dijepit di bush, diangkat, lalu diturunkan ke drag. Koreksi 2026-12-12: cope sudah
# dibalik di C/S Jig (rongga di bawah), jadi di sini tidak dibalik. Model pasir cope tetap digambar rongga di atas; animasi memutarnya 180°.
# Ukuran dan arah transfer car = perkiraan, bukan gambar teknik.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bentuk import *  # noqa: E402,F403
import line  # noqa: E402  rel + rol pendek + roda drag (hanya drag beroda, pengguna 2026-12-12)

# ---------- parameter (mm)
IN_X, IN_Y, IN_R = 1000, 800, 60        # lubang dalam flask (sama dengan Mould M/C)
FLASK_H = 300
TOP_X, TOP_Y = 1560, 1000
PITCH = 1750
FLOOR = -700
ROLL_R, ROLL_P = 50, 250                 # rol line: jari-jari, jarak (letak kiri-kanan: line.py)
BUSH_Z, BUSH_Y = 150, 520               # sumbu bush (tengah kedalaman) dan muka bos bush
JAW = 80                                # langkah pin penjepit masuk ke bush
LIFT_UP, CLOSE = 450, 300               # lengan: tinggi menunggu drag (di atas pin pemandu), tinggi saat cope duduk di drag
PIN_X = 710                             # pin pemandu di flens ujung drag
CAR_AWAY = 2100                         # transfer car: jarak ke belakang mesin
SAND_TOL = 2
FOOT_NX, FOOT_NY, FOOT_PX, FOOT_PY, FOOT_X, FOOT_Y = 6, 4, 158, 190, 150, 182  # bekas kaki squeeze (mould_mc.py)
FOOT_D = [[6 + (i * 7 + j * 5) % 4 * 3 for j in range(FOOT_NY)] for i in range(FOOT_NX)]
CAV_X, CAV_Y0, CAV_Y1 = 340, -230, 210  # rongga produk (simetris di X supaya cope yang dibalik tepat di atas drag)
DRAG_D, COPE_D = 130, 100               # dalam rongga drag dan cope
PANEL_X = 1300


# ---------- setengah flask: cope dan drag bentuknya sama; terbuka atas-bawah. Hanya drag beroda (di rel), cope di rol pendek
def opening(z0, z1, grow=0):
    return prism(rrect(IN_X + grow, IN_Y + grow, IN_R + grow / 2), z0, z1)


body = fuse(prism(rrect(IN_X + 60, IN_Y + 60, IN_R + 30), 0, FLASK_H - 3),
            box(-650, 650, -TOP_Y / 2, TOP_Y / 2, 268, FLASK_H - 3),
            box(-TOP_X / 2, -640, -TOP_Y / 2, TOP_Y / 2, 252, 282), box(640, TOP_X / 2, -TOP_Y / 2, TOP_Y / 2, 252, 282),
            box(-600, 600, -TOP_Y / 2, TOP_Y / 2, 1, 26))
put("half", "steel", cut(body, opening(-50, 400), join(*[cyl(x, 0, 100, 27, 400) for x in (-PIN_X, PIN_X)])))
put("half", "chrome", cut(prism(rrect(IN_X + 34, IN_Y + 110, 85), FLASK_H - 4, FLASK_H - 1), opening(0, 400, 1)))  # muka pisah; cope-drag tertutup bercelah 2 mm
for s in (-1, 1):  # dinding samping bercat putih dengan jendela lonjong; bos bush bulat di tengah (video)
    slots = []
    for x in (-395, 395):
        slot = prism(rrect(230, 92, 44, 5), -60, 60)
        slot.transform(Matrix.Translation(Vector((x, s * 460, 145)) * MM) @ AXIS["y"])
        slots.append(slot)
    put("half", "white", cut(box(-585, 585, s * 452, s * 468, 25, 269), join(*slots)))
    boss, hole = (-BUSH_Y, -BUSH_Y - 10) if s < 0 else (468, 476)  # bos 52 mm, lubang bush 44 mm dari mukanya
    put("half", "steel", cut(cyl(0, boss, BUSH_Z, 70, BUSH_Y - 468, "y", 28, 4), cyl(0, hole, BUSH_Z, 26, 54, "y", 20)))
    bolts("half", [(x, -BUSH_Y - 8 if s < 0 else BUSH_Y, BUSH_Z) for x in (-46, 46)], 8, 8, "y")
    put("half", "steel", *[cbox(s * 572, y, 139, 90, 14, 228) for y in (-330, -120, 120, 330)])
# pin pemandu di flens ujung drag, masuk ke lubang flens cope saat ditutup
put("pins", "chrome", *[turn([(25, 254), (25, 356), (18, 380)], (x, 0, 0), seg=20) for x in (-PIN_X, PIN_X)])
put("pins", "steel", *[cyl(x, 0, 226, 40, 26, seg=20) for x in (-PIN_X, PIN_X)])


# ---------- pasir: rongga menghadap ke atas di line; bekas kaki squeeze di muka bawah
def sand(z0, z1):
    return prism(rrect(IN_X - 2 * SAND_TOL, IN_Y - 2 * SAND_TOL, IN_R - SAND_TOL), z0, z1)


def pocket(x0, x1, y0, y1, depth, d=8):  # rongga dari muka atas (z=FLASK_H), sisi miring d
    return loft([(FLASK_H - depth, [(x0 + d, y0 + d), (x1 - d, y0 + d), (x1 - d, y1 - d), (x0 + d, y1 - d)]), (FLASK_H + 2, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])])


foot_xy = [((i - (FOOT_NX - 1) / 2) * FOOT_PX, (j - (FOOT_NY - 1) / 2) * FOOT_PY, FOOT_D[i][j]) for i in range(FOOT_NX) for j in range(FOOT_NY)]
stamp = join(*[box(x - FOOT_X / 2, x + FOOT_X / 2, y - FOOT_Y / 2, y + FOOT_Y / 2, -10, d) for x, y, d in foot_xy])
bores = [-192 + 128 * i for i in range(4)]
cav_drag = fuse(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, DRAG_D), *[turn([(54, FLASK_H - DRAG_D - 50), (60, FLASK_H - DRAG_D + 2)], (x, -10, 0), seg=28) for x in bores])
put("sand_drag", "sand", cut(sand(0, FLASK_H), cav_drag, stamp))
# cope: rongga lebih dangkal, saluran turun (sprue) tembus ke muka bekas kaki, dan saluran ke rongga
sprue = cyl(-430, 0, -20, 24, FLASK_H + 40, seg=20)
put("sand_cope", "sand", cut(sand(0, FLASK_H), pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D), pocket(-455, -CAV_X + 10, -32, 32, 40, 3), sprue, stamp))
# inti (C/S Jig) duduk di rongga drag, menonjol ke rongga cope
core_z0 = FLASK_H - DRAG_D + 5
put("core", "core_sand", fuse(box(-300, 300, -190, 170, core_z0, FLASK_H + 50, 6), *[cyl(x, -10, core_z0 - 48, 48, 60, seg=24) for x in bores]))

# ---------- lengan angkat (sisi operator; sisi belakang dicerminkan animasi). Posisi lengan = 0: sumbu bush di z=BUSH_Z
L = "lift"
put(L, "cream", box(-420, 420, -780, -740, -230, 470, 6))           # pelat luncur
put(L, "dark", *[box(sx * 420, sx * 486, -800, -720, -210, 450, 4) for sx in (-1, 1)])  # sepatu luncur di kolom
put(L, "chrome", cyl(0, -760, 470, 40, 900, seg=20))                 # batang silinder angkat
put(L, "orange", cyl(0, -860, BUSH_Z, 118, 80, "y", 32, 6))           # rumah bantalan dudukan penjepit di luar pelat
bolts(L, [(x, -872, BUSH_Z + z) for x, z in ((-80, 0), (80, 0), (0, -80), (0, 80))], 10, 12, "y")
# dudukan penjepit: sumbu di origin (dipasang animasi di tinggi bush); tidak berputar lagi
put("spin", "steel", cyl(0, -740, 0, 160, 28, "y", 36, 4))
put("spin", "orange", cyl(0, -712, 0, 55, 82, "y", 24, 4))
bolts("spin", [(130 * math.cos(a), -712, 130 * math.sin(a)) for a in [i * math.pi / 3 for i in range(6)]], 9, 8, "y")
put("spin", "dark", box(-40, 40, -712, -650, 55, 85, 3))             # penahan selang
put("jaw", "chrome", cyl(0, -700, 0, 28, 85, "y", 20), turn([(22, -615), (22, -575), (16, -565)], axis="y", seg=20))

# ---------- transfer car (digambar di x=0, dipasang animasi di x=-PITCH; bergerak ke +Y)
C = "car"
put(C, "yellow", box(-760, 760, -560, 560, -330, -201, 8))
for s in (-1, 1):  # rel untuk roda drag + rol pendek, sama dengan line
    y0, y1 = (line.ROLL_Y0, line.ROLL_Y1) if s > 0 else (-line.ROLL_Y1, -line.ROLL_Y0)
    line.rail(C, -760, 760, s)
    put(C, "dark", box(-760, 760, s * 416, s * 428, -150, -20, 3), box(-760, 760, s * 280, s * 305, -150, -20, 3),
        *[box(x - 30, x + 30, s * 280, s * 428, -200, -151, 3) for x in (-640, 0, 640)])
    put(C, "steel", *[cyl(x, y0, -ROLL_R - 2, ROLL_R, y1 - y0, "y", 20) for x in range(-625, 626, ROLL_P)])
put(C, "dark", *[turn([(66, -30), (70, -26), (70, 26), (66, 30)], (sx * 600, sy * 380, -558), "x", 28) for sx in (-1, 1) for sy in (-1, 1)])
put(C, "cast", *[cbox(sx * 600, sy * 380, -420, 90, 200, 180, 4) for sx in (-1, 1) for sy in (-1, 1)])
put(C, "black", *[box(x - 60, x + 60, -563, -559, -300, -150) for x in range(-600, 601, 240)])

# ---------- bagian diam (urutan muncul di pembuka: anim-fclosing.mjs)
put("s_floor", "floor", prism(rrect(5300, 3300, 60), FLOOR - 70, FLOOR))
put("s_floor", "yellow", *[box(-2500, 2500, y - 22, y + 22, FLOOR, FLOOR + 3) for y in (-1480, 1480)], *[box(x - 22, x + 22, -1457, 1457, FLOOR, FLOOR + 3) for x in (-2500, 2500)])
S = "s_roll"
line.rollers(S, -900, 2650, FLOOR, (-800, -50, 700, 1450, 2200))  # rol line + rel dari ujung kanan sampai stasiun
S = "s_xrail"
for sx in (-1, 1):  # rel lintang transfer car
    x = -PITCH + sx * 600
    put(S, "steel", box(x - 24, x + 24, -900, 1640, FLOOR + 40, FLOOR + 70), box(x - 45, x + 45, -900, 1640, FLOOR, FLOOR + 40))
    put(S, "orange", box(x - 30, x + 30, -960, -900, FLOOR, FLOOR + 110, 4))
S = "s_post"
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * 560, sy * 900
        put(S, "cream", box(x - 70, x + 70, y - 70, y + 70, FLOOR, 2000, 6), cbox(x, y, FLOOR + 12, 240, 240, 24, 4))
        bolts(S, [(x + a * 90, y + b * 90, FLOOR + 24) for a in (-1, 1) for b in (-1, 1)], 14, 16)
S = "s_beam"
for s in (-1, 1):
    put(S, "cream", box(-700, 700, s * 830, s * 970, 2000, 2180, 8), box(s * 490, s * 630, -970, 970, 2000, 2180, 8))
    put(S, "dark", box(-650, 650, s * 828, s * 832, 2080, 2100))  # alur di balok (video)
    put(S, "steel", box(-220, 220, s * 690, s * 830, 2150, 2190, 4))
S = "s_cyl"
for s in (-1, 1):  # silinder angkat lengan, menggantung di balok atas
    put(S, "steel", cut(cyl(0, s * 760, 1250, 70, 900, b=4), cyl(0, s * 760, 1200, 43, 900)))
    put(S, "dark", cbox(0, s * 760, 2120, 200, 160, 60, 4))
S = "s_guard"
for x in range(-2550, -949, 400):  # pagar pipa kuning di sisi operator, depan transfer car (video)
    put(S, "yellow", cyl(x, -1100, FLOOR, 22, 1100, seg=12))
for z in (-150, 300):
    put(S, "yellow", cyl(-2570, -1100, z, 21, 1640, "x", 12))
S = "s_hyd"
put(S, "cast", box(1300, 2150, 950, 1450, FLOOR + 60, FLOOR + 640, 12))
put(S, "dark", box(1270, 2180, 930, 1470, FLOOR, FLOOR + 60, 6))
put(S, "blue", cyl(1420, 1200, FLOOR + 380, 110, 320, "x", 28, 8))
put(S, "red", *[turn([(48, 0), (70, 28), (70, 380), (38, 430), (20, 450)], (x, 1360, FLOOR + 640), seg=24) for x in (1500, 1700, 1900)])
S = "s_hose"
for s in (-1, 1):
    put(S, "steel", tube([(1500 + s * 60, 1200, FLOOR + 640), (1100, 1050 + s * 30, -150), (700 + s * 40, 990, 100), (700 + s * 40, 990, 1900),
                          (640 + s * 40, 900, 2215), (560 + s * 40, s * 700, 2215), (150, s * 760, 2165)], 16))  # naik di kolom kanan-belakang, lalu menyusur balok
S = "s_panel"
put(S, "cream", cyl(PANEL_X, -1250, FLOOR, 45, 900, b=3), cbox(PANEL_X, -1250, FLOOR + 10, 330, 330, 20, 4), box(PANEL_X - 270, PANEL_X + 270, -1340, -1170, 170, 720, 12))
put(S, "screen", box(PANEL_X - 215, PANEL_X + 95, -1350, -1339, 430, 660, 2))
for i, m in enumerate(("green", "yellow", "black", "black")):
    put(S, m, cyl(PANEL_X - 200 + i * 86, -1360, 320, 21, 22, "y", 20))
put(S, "red", turn([(24, 0), (44, 4), (44, 22), (38, 32)], (PANEL_X + 190, -1380, 550), "y", 28))
S = "s_mast"
put(S, "steel", cyl(560, -900, 2180, 12, 130, seg=12))
put(S, "dark", cyl(560, -900, 2527, 38, 14))
for i, m in enumerate(("lamp_g", "lamp_y", "lamp_r")):
    put(f"lamp{i}", m, cyl(560, -900, 2311 + i * 72, 36, 68, b=4))

line.drag_wheels()
halves("half", "sand_drag", "sand_cope", "core", "pins", "wheel_bkt")
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")


def flask(n, dx=0, dy=0, dz=0, r=0):  # r = putaran cope pada sumbu bush
    return tree(n, dx, dy, dz, r, (0, 0, BUSH_Z))


for x in range(-PITCH, 2 * PITCH + 1, 125):  # cope/drag berjalan di rol, sampai ke atas transfer car
    clear(f"flask x={x} vs rangka", flask("half", x), static)
    clear(f"pin x={x} vs rangka", flask("pins", x), static)
    clear(f"roda drag x={x} vs rangka", line.gear_tree(x, 1), static)  # di rel, diuji 1 mm di atasnya
for y in range(0, CAR_AWAY + 1, 150):  # transfer car membawa flask tertutup
    clear(f"car y={y} vs rangka", tree("car", -PITCH, y), static)
    for n, dz, r in (("half", 0, 0), ("half", CLOSE, math.pi), ("pins", 0, 0)):
        clear(f"{n} di car y={y} vs rangka", flask(n, -PITCH, y, dz, r), static)
    clear(f"roda drag di car y={y} vs rangka", line.gear_tree(-PITCH, 1, y), static)
    clear(f"roda drag di car y={y} vs car", line.gear_tree(-PITCH, 1, y), tree("car", -PITCH, y))
drag0, pins0, cope_closed = flask("half"), flask("pins"), flask("half", 0, 0, CLOSE, math.pi)
for z in range(0, LIFT_UP + 1, 50):  # lengan naik-turun, penjepit terbuka dan tertutup
    for n, dy in (("lift", 0), ("spin", 0), ("jaw", 0), ("jaw", JAW)):
        clear(f"{n} z={z} dy={dy} vs rangka", tree(n, 0, dy, z + (0 if n == "lift" else BUSH_Z)), static)
    if z <= CLOSE:  # lengan kosong turun lagi di samping flask tertutup
        for n in ("jaw", "spin"):
            for lab, o in (("drag", drag0), ("cope", cope_closed)):
                clear(f"{n} terbuka z={z} vs {lab}", tree(n, 0, 0, z + BUSH_Z), o)
clear("penjepit masuk bush", tree("jaw", 0, JAW, BUSH_Z), drag0)
for z in range(1, LIFT_UP + 1, 50):  # cope terbalik (dari C/S Jig) diangkat: tidak menyentuh rangka atau lengan
    cope = flask("half", 0, 0, z, math.pi)
    for lab, o in (("rangka", static), ("pelat lengan", tree("lift", dz=z)), ("dudukan", tree("spin", dz=z + BUSH_Z))):
        clear(f"cope z={z} vs {lab}", cope, o)
cope_up = flask("half", 0, 0, LIFT_UP, math.pi)
for x in range(0, PITCH + 1, 125):  # drag masuk di bawah cope yang menunggu
    clear(f"drag x={x} vs cope atas", flask("half", x), cope_up)
    clear(f"pin x={x} vs cope atas", flask("pins", x), cope_up)
for z in range(LIFT_UP, CLOSE - 1, -25):  # cope turun ke drag, pin masuk lubang flens
    c = flask("half", 0, 0, z, math.pi)
    clear(f"cope z={z} vs drag", c, drag0)
    clear(f"cope z={z} vs pin", c, pins0)
clear("inti vs pasir drag", flask("core"), flask("sand_drag"))
clear("inti vs pasir cope tertutup", flask("core"), flask("sand_cope", 0, 0, CLOSE, math.pi))
assert not hits, "tabrakan:\n" + "\n".join(hits)
assert LIFT_UP > 380 + 30, "cope menunggu terlalu rendah: drag dan pin pemandu tidak bisa lewat"


# ---------- profil penampang y=0 untuk skema 2D: muka atas pasir drag/cope (cope digambar rongga di atas), bawah dan atas inti
def ray(bm, x, down=True):
    h = BVHTree.FromBMesh(bm).ray_cast(Vector((x * MM + 1e-5, 1e-5, 2 if down else -1)), Vector((0, 0, -1 if down else 1)))[0]
    return round(h.z / MM) if h else None


def profile(bm):
    prof = [(x, ray(bm, x)) for x in range(-498, 499, 2)]
    return [p for i, p in enumerate(prof) if i in (0, len(prof) - 1) or prof[i - 1][1] != p[1] or prof[i + 1][1] != p[1]]


core_bm = PARTS["core"][0][0]
core = [(x, ray(core_bm, x, False), ray(core_bm, x)) for x in range(-310, 311, 2)]
core = [c for i, c in enumerate(core) if c[1] is not None and (i in (0, len(core) - 1) or core[i - 1][1:] != c[1:] or core[i + 1][1:] != c[1:])]

objs, tris = make_objects()
objs["half"]["data"] = json.dumps({"drag": profile(PARTS["sand_drag"][0][0]), "cope": profile(PARTS["sand_cope"][0][0]), "core": core, "feet": foot_xy}, separators=(",", ":"))
export_glb(f"{OUT}/f-closing.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga, inti {len(core)} titik")

if "--sheet" in argv:
    sheet(objs, ("lamp0", "lamp1", "lamp2"),
          [("half", PITCH, 0, 0), ("sand_cope", PITCH, 0, 0), ("half", 0, 0, 0), ("sand_drag", 0, 0, 0), ("core", 0, 0, 0), ("pins", 0, 0, 0),
           ("half", 0, 0, LIFT_UP + 2 * BUSH_Z, math.pi), ("sand_cope", 0, 0, LIFT_UP + 2 * BUSH_Z, math.pi),
           ("lift", 0, 0, LIFT_UP), ("spin", 0, 0, LIFT_UP + BUSH_Z), ("jaw", 0, JAW, LIFT_UP + BUSH_Z),
           ("car", -PITCH, 0, 0), ("half", -PITCH, 0, 0), ("sand_drag", -PITCH, 0, 0), ("half", -PITCH, 0, CLOSE + 2 * BUSH_Z, math.pi)],
          scale=6.2, center_z=.75)
