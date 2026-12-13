# Model Barashi (shakeout) untuk popup animasi (src/anim-barashi.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/barashi.py -- --out asset/3d [--sheet]
# Keluaran: barashi.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan pouring.py: X = arah line (mould maju ke -X), -Y = sisi operator, Z = atas, z=0 = dasar drag di rel.
# Belum ada foto/video Barashi. Dari pengguna (2026-12-13): pasir + casting dikeluarkan dengan punch-out dari atas (pelat hidrolik
# menekan blok pasir turun keluar dari flask ke vibrating grid); sesudah itu cope kosong dipisah dari drag, lalu keduanya kembali
# terpisah ke Mould M/C. Dari spec: Barashi sesudah Cooling Area, pemisahan di posisi 43 (asumsi spec).
# Disimpulkan/diperkirakan: vibrating grid di atas kolong yang meloloskan pasir dan membawa casting ke sisi operator; cope lifter
# gantry dengan pad penjepit di dinding panjang cope; cope return conveyor sejajar di sisi belakang; semua ukuran dan waktu.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from line import *  # noqa: E402,F403  flask, rel + rol, roda drag, pasir cope/drag (sama dengan stasiun sebelumnya)

# ---------- parameter (mm)
FLOOR = -700
PITCH = 1600
PLATE0 = 680                            # dasar pelat punch saat mundur (80 mm di atas pasir cope)
STROKE = 700                            # pelat turun sampai 20 mm di bawah dasar flask: blok pasir lepas dari drag
G_TOP = FLOOR - 1                       # muka atas vibrating grid; blok pasir jatuh ke sini
CAST_DROP = 170                         # casting turun ke grid saat pasir rontok (dasar cavity di 170 mm dari dasar pasir)
CAST_OUT = 2000                         # casting dibawa grid ke sisi operator (-Y)
LIFT_X = -PITCH                         # cope lifter satu pitch sesudah punch
GRIP_Z, LIFT_Z = 300, 700               # dasar cope saat dijepit (di atas drag) dan saat diangkat
YC = 1400                               # cope return conveyor (sisi belakang, +Y)
PAD_IN, PAD_OPEN = 470, 90              # muka pad saat menjepit dinding cope (dinding di 468) dan buka-nya
PAD_X = 200
PIT_X, PIT_Y0, PIT_Y1, PIT_Z = 750, -2400, 600, -1700
MELT_TOP = 2 * FLASK_H - 16
FLIP = Matrix.Translation(Vector((0, 0, 2 * FLASK_H)) * MM) @ Matrix.Rotation(math.pi, 4, "Y")


def flipped(bm):
    bm.transform(FLIP)
    return bm


def moved(src, dst, dx=0, dy=0, dz=0):
    for b, mat in PARTS.pop(src):
        b.transform(Matrix.Translation(Vector((dx, dy, dz)) * MM))
        put(dst, mat, b)


# ---------- flask: drag beroda + pin pemandu, cope terbalik (node terpisah: cope diangkat di lifter)
flask_half("drag")
put("drag", "chrome", *[turn([(25, 254), (25, 356), (18, 380)], (x, 0, 0), seg=20) for x in (-PIN_X, PIN_X)])
put("drag", "steel", *[cyl(x, 0, 226, 40, 26, seg=20) for x in (-PIN_X, PIN_X)])
flask_half("tmp")
for b, mat in PARTS.pop("tmp"):
    put("cope", mat, flipped(b))
drag_wheels()

# blok pasir sesudah cooling tunnel (= pouring.py) dan casting di dalamnya
core_z0 = FLASK_H - DRAG_D + 5
core = fuse(box(-300, 300, -190, 170, core_z0, FLASK_H + 50, 6), *[cyl(x, -10, core_z0 - 48, 48, 60, seg=24) for x in BORES])
put("sand", "sand", drag_up(), flipped(cope_up()))
put("sand", "core_sand", core.copy())
cx = -CUP_X
put("cast", "cast", cut(fuse(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, DRAG_D), flipped(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D)),
                             flipped(pocket(0, 0, 0, 0, RUNNER_Z, FLASK_H, 3, runner())),
                             flipped(sprue(cx, CUP_D - 10, FLASK_H - RUNNER_Z - CUP_D + 20)), flipped(cup(cx, 0, -1))),
                        core, box(-600, 600, -600, 600, MELT_TOP, 2 * FLASK_H + 100)))

# ---------- punch-out: portal + silinder tegak; node rod = pelat + batang (origin = posisi mundur)
S = "s_punch"
put(S, "cream", box(-220, 220, 760, 980, FLOOR, 1700, 4), cbox(0, 870, FLOOR + 10, 520, 360, 20, 4),  # tiang di belakang: sisi operator = grid
    cut(box(-150, 150, -250, 980, 1500, 1700, 4), cyl(0, 0, 1490, 70, 220, seg=24)), box(-30, 30, 200, 760, 900, 1500, 3))
put(S, "cast", cut(cyl(0, 0, 1700, 150, 900, seg=32, b=6), cyl(0, 0, 1690, 64, 890, seg=24)), cyl(0, 0, 2590, 165, 40, seg=32, b=4))
put(S, "dark", cyl(150, 0, 1800, 14, 700, seg=12), cyl(150, 0, 2500, 14, 200, "x", 12))   # selang hidrolik
put("rod", "steel", box(-480, 480, -380, 380, PLATE0, PLATE0 + 50, 4), box(-200, 200, -200, 200, PLATE0 + 50, PLATE0 + 110, 6))
put("rod", "chrome", cyl(0, 0, PLATE0 + 110, 60, 1690, seg=24))

# ---------- vibrating grid di atas kolong (node grid bergetar), pasir lolos ke kolong, casting dibawa ke sisi operator
put("grid", "dark", *[box(s * 700, s * 750, PIT_Y0 + 20, PIT_Y1 - 20, G_TOP - 100, G_TOP, 3) for s in (-1, 1)],
    *[box(-700, 700, y - 30, y + 30, G_TOP - 100, G_TOP - 60, 2) for y in range(PIT_Y0 + 120, PIT_Y1 - 60, 600)])
put("grid", "steel", *[box(x - 12, x + 12, PIT_Y0 + 20, PIT_Y1 - 20, G_TOP - 60, G_TOP) for x in range(-660, 661, 80)])
W = 150
put("s_pit", "floor", cut(box(-PIT_X - W, PIT_X + W, PIT_Y0 - W, PIT_Y1 + W, PIT_Z - 100, FLOOR - 70),
                          box(-PIT_X, PIT_X, PIT_Y0, PIT_Y1, PIT_Z, FLOOR)))
put("s_pit", "rubber", *[cbox(s * 725, y, G_TOP - 130, 40, 160, 60, 4) for s in (-1, 1) for y in (PIT_Y0 + 300, 0, PIT_Y1 - 200)])  # pegas
put("s_pit", "cast", cbox(-PIT_X - 60, -1200, G_TOP - 70, 120, 300, 160, 6))                 # vibrator motor
put("s_pit", "sand", box(-PIT_X, PIT_X, PIT_Y0, PIT_Y1, PIT_Z, PIT_Z + 250))                 # pasir yang lolos di dasar kolong
floor = prism(rrect(5300, 5600, 60), FLOOR - 70, FLOOR)
put("s_floor", "floor", cut(floor, box(-PIT_X, PIT_X, PIT_Y0, PIT_Y1, FLOOR - 100, FLOOR + 10)))
put("s_floor", "yellow", *[box(-PIT_X - 60, PIT_X + 60, y, y + 40, FLOOR, FLOOR + 3) for y in (PIT_Y0 - 60, PIT_Y1 + 20)],
    *[box(s * (PIT_X + 20), s * (PIT_X + 60), PIT_Y0 - 20, PIT_Y1 + 20, FLOOR, FLOOR + 3) for s in (-1, 1)])

# ---------- line: rol + rel terputus di atas kolong, hanya rel yang menyeberang; cope return conveyor di +Y
rollers("s_roll", -2650, -560, FLOOR, (-2300, -1000))
rollers("s_roll", 560, 2650, FLOOR, (1000, 2300))
for s in (-1, 1):
    rail("s_roll", -560, 560, s)
rollers("tmp", -2650, -700, FLOOR, (-2300, -1000))
moved("tmp", "s_rollR", dy=YC)

# ---------- cope lifter gantry di x = LIFT_X: balok gantry diam, bridge (bergerak Y), lifter (Y + Z, origin = dasar cope), pad
G = "s_gantry"
for x in (LIFT_X - 800, LIFT_X + 800):
    put(G, "orange", box(x - 60, x + 60, -1000, 2400, 1800, 1900, 4))
    for y in (-1000, 2400):
        put(G, "orange", box(x - 60, x + 60, y - 60, y + 60, FLOOR, 1800, 4), cbox(x, y, FLOOR + 10, 260, 260, 20, 4))
put("bridge", "yellow", box(LIFT_X - 860, LIFT_X + 860, -150, 150, 1900, 2000, 4),
    *[cbox(LIFT_X + x, 0, 1950, 100, 120, 160, 3) for x in (-400, 400)])
put("bridge", "cast", box(LIFT_X - 150, LIFT_X + 150, -120, 120, 2000, 2180, 8))               # hoist
L = "lifter"  # dimodel di posisi jepit: dasar cope di GRIP_Z
put(L, "yellow", *[box(LIFT_X - 620, LIFT_X + 620, s * 600, s * 640, GRIP_Z + 320, GRIP_Z + 380, 3) for s in (-1, 1)],
    *[box(LIFT_X + s * 620 - 40, LIFT_X + s * 620, -600, 600, GRIP_Z + 320, GRIP_Z + 380, 3) for s in (-1, 1)],
    box(LIFT_X - 460, LIFT_X + 460, -40, 40, GRIP_Z + 320, GRIP_Z + 380, 3))
put(L, "chrome", *[cyl(LIFT_X + x, 0, GRIP_Z + 380, 35, 1700, seg=20) for x in (-400, 400)])
for n, s in (("pad_n", -1), ("pad_p", 1)):  # pasang pad sisi -Y / +Y, origin = tertutup
    for x in (-PAD_X, PAD_X):
        put(n, "yellow", box(LIFT_X + x - 40, LIFT_X + x + 40, s * 505, s * 545, GRIP_Z + 40, GRIP_Z + 320, 3))
        put(n, "rubber", box(LIFT_X + x - 70, LIFT_X + x + 70, s * PAD_IN, s * 505, GRIP_Z + 40, GRIP_Z + 260, 3))

halves("drag", "cope", "sand", "cast", "rod", "wheel_bkt", "grid", "s_pit", "s_floor", front=STEP_FRONT)
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")


def lifter_at(gy, gz, grip):  # lifter + pad di (y, dasar cope)
    o = (1 - grip) * PAD_OPEN
    return [tree("lifter", 0, gy, gz - GRIP_Z), tree("pad_n", 0, gy - o, gz - GRIP_Z), tree("pad_p", 0, gy + o, gz - GRIP_Z)]


def flask_at(x, full=True, y=0):
    out = [tree("drag", x, y, 1), gear_tree(x, 1, y), tree("cope", x, y, 1)]
    return out + ([tree("sand", x, y, 1)] if full else [])


def vs(lab, A, B):
    for i, p in enumerate(A):
        for j, q in enumerate(B):
            clear(f"{lab} [{i},{j}]", p, q)


rod0, rest = tree("rod"), lifter_at(0, GRIP_Z, 0)
for x in range(0, PITCH + 1, 100):  # line maju: mould penuh ke punch, flask kosong ke lifter, drag keluar; cope di return conveyor
    vs(f"penuh x={x}", flask_at(x), [static, rod0, *rest])
    vs(f"kosong x={-x}", flask_at(-x, False), [static, rod0, *rest])
    vs(f"drag x={LIFT_X - x}", [tree("drag", LIFT_X - x, 0, 1), gear_tree(LIFT_X - x, 1)], [static, *rest])
    vs(f"cope kembali x={LIFT_X - x}", [tree("cope", LIFT_X - x, YC, -GRIP_Z + 1)], [static])
for k in range(0, 21):  # punch: pelat turun ke flask, blok pasir didorong keluar lewat rel
    z = -STROKE * k / 20
    vs(f"pelat {k}/20", [tree("rod", 0, 0, z)], [static, tree("drag", 0, 0, 1), gear_tree(0, 1), tree("cope", 0, 0, 1)])
    push = max(0, 2 * FLASK_H - (PLATE0 + z))
    vs(f"blok {k}/20", [tree("sand", 0, 0, -push), tree("cast", 0, 0, -push)], [static, tree("drag", 0, 0, 1), gear_tree(0, 1), tree("cope", 0, 0, 1)])
vs("blok di grid", [tree("sand", 0, 0, G_TOP + 1), tree("cast", 0, 0, G_TOP + 1)], [static, tree("grid")])
for y in range(0, CAST_OUT + 1, 200):  # casting dibawa grid ke sisi operator
    vs(f"casting y={-y}", [tree("cast", 0, -y, G_TOP + 1 - CAST_DROP)], [static])
vs("jepit", [tree("cope", LIFT_X, 0, 1)], lifter_at(0, GRIP_Z, 1))
for k in range(0, 21):  # cope di lifter: naik, geser ke return conveyor, turun; lifter kosong kembali
    f = k / 20
    for gy, gz, lab in ((0, GRIP_Z + (LIFT_Z - GRIP_Z) * f, "naik"), (YC * f, LIFT_Z, "geser"), (YC, LIFT_Z * (1 - f), "turun")):
        cope = [tree("cope", LIFT_X, gy, gz - GRIP_Z + 1)]
        vs(f"{lab} {k}/20", cope + lifter_at(gy, gz, 1), [static, tree("drag", LIFT_X, 0, 1), gear_tree(LIFT_X, 1)])
        vs(f"{lab} kosong {k}/20", lifter_at(gy, gz, 0), [static, tree("cope", LIFT_X, YC, -GRIP_Z + 1)])
assert not hits, "tabrakan:\n" + "\n".join(hits)

objs, tris = make_objects()
objs["sand"]["data"] = json.dumps({"stroke": STROKE}, separators=(",", ":"))
export_glb(f"{OUT}/barashi.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga")

if "--sheet" in argv:
    sheet(objs, (), [("drag", PITCH, 0, 0), ("cope", PITCH, 0, 0), ("sand", PITCH, 0, 0), ("drag", 0, 0, 0), ("cope", 0, 0, 0),
                     ("sand", 0, 0, -400), ("cast", 0, -1200, G_TOP + 1 - CAST_DROP), ("drag", LIFT_X, 0, 0), ("cope", LIFT_X, 0, LIFT_Z - GRIP_Z),
                     ("cope", LIFT_X - PITCH / 2, YC, -GRIP_Z), ("rod", 0, 0, -300), ("grid", 0, 0, 0), ("bridge", 0, 0, 0),
                     ("lifter", 0, 0, LIFT_Z - GRIP_Z), ("pad_n", 0, 0, LIFT_Z - GRIP_Z), ("pad_p", 0, 0, LIFT_Z - GRIP_Z)],
          scale=6.4, center_z=0)
