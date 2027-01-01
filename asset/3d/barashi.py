# Model Barashi (shakeout) untuk popup animasi (src/anim-barashi.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/barashi.py -- --out asset/3d [--sheet]
# Keluaran: barashi.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Letak disamakan dengan Pabrik 3D (pengguna 2027-01-01): titik (x, z) di barashi_* pabrik-mesin.sculta (origin = slot K05) menjadi
# X = PX - x, Y = PY + z di sini, jadi dari sisi operator (-Y) tampak sama dengan Pabrik 3D dari depan: line atas di depan, punch
# C-frame di kiri, kolom flask datang dari belakang kanan, line atas maju ke kanan (+X). Z = atas, z=0 = dasar drag di rel.
# Belum ada foto/video Barashi. Dari pengguna (2026-12-13): pasir + casting dikeluarkan dengan punch-out dari atas (pelat hidrolik
# menekan blok pasir turun keluar dari flask ke vibrating grid); sesudah itu cope kosong dipisah dari drag, lalu keduanya kembali
# terpisah ke Mould M/C. Dari spec: Barashi sesudah Cooling Area, pemisahan di posisi 43 (asumsi spec).
# Disimpulkan/diperkirakan: grid di lantai membawa casting ke kiri, gantry dengan lifter berkait yang memindahkan flask kosong ke
# line atas lalu memisahkan cope di sana, short roller dan cross chain yang turun-naik di bawah flask; semua ukuran dan waktu.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from line import *  # noqa: E402,F403  flask, rel + rol, roda drag, pasir cope/drag (sama dengan stasiun sebelumnya)

# ---------- parameter (mm)
FLOOR = -700
PX, PY = -500, 800                      # punch = slot K05
KX, KY, K_PITCH = 1150, 0, 1270         # kolom flask: slot K04 dan jarak antar flask (ke +Y)
TX, TY = -70, -1590                     # slot T11 di line atas; PITCH = line.py, maju ke +X
PLATE0 = 1200                           # dasar pelat punch saat mundur: lifter lewat di bawahnya
G_TOP = FLOOR + 70                      # muka atas grating; blok pasir didorong sampai ke sini
STROKE = PLATE0 - 2 * FLASK_H - G_TOP - 1  # dasar blok 1 mm di atas grating
CAST_DROP = 170                         # casting turun ke grid saat pasir rontok (dasar cavity di 170 mm dari dasar pasir)
CAST_OUT = 2500                         # casting dibawa grid ke kiri (-X) sampai keluar gambar
LIFT_FLASK, LIFT_COPE, LIFT_PARK = 250, 450, 430  # lifter: flask diangkat, cope dipisah (kait di FLASK_H lebih tinggi), parkir
PAD_OPEN = 90                           # kait terbuka
CHAIN_DN, CHAIN_UP = -140, 20           # muka atas cross chain saat turun (di bawah roda drag) dan saat membawa flask
CHAINS = (PX - 580, PX + 580, KX - 580, KX + 580)
MELT_TOP = 2 * FLASK_H - 16
FLIP = Matrix.Translation(Vector((0, 0, 2 * FLASK_H)) * MM) @ Matrix.Rotation(math.pi, 4, "Y")


def flipped(bm):
    bm.transform(FLIP)
    return bm


def moved_bm(bm, dx, dy):
    bm.transform(Matrix.Translation(Vector((dx, dy, 0)) * MM))
    return bm


def moved(src, dst, dx=0, dy=0, dz=0):
    for b, mat in PARTS.pop(src):
        b.transform(Matrix.Translation(Vector((dx, dy, dz)) * MM))
        put(dst, mat, b)


# ---------- flask: drag beroda + pin pemandu, cope terbalik (node terpisah: cope diangkat di lifter)
flask_half("drag")
guide_pins("drag")
cope_half("tmp")
bush_ring("tmp", False)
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

# ---------- punch-out: C-frame dua tiang di kiri + silinder tegak; node rod = pelat + batang (di tempat, posisi mundur)
S = "s_punch"
put(S, "cream", *[box(PX - 1350, PX - 1150, PY + s * 610 - 90, PY + s * 610 + 90, FLOOR, 2350, 4) for s in (-1, 1)],
    *[cbox(PX - 1250, PY + s * 610, FLOOR + 10, 360, 300, 20, 4) for s in (-1, 1)],
    box(PX - 1350, PX - 1150, PY - 700, PY + 700, 2350, 2600, 4),
    cut(box(PX - 1150, PX + 200, PY - 160, PY + 160, 2350, 2600, 4), cyl(PX, PY, 2340, 70, 270, seg=24)))
put(S, "cast", cut(cyl(PX, PY, 2600, 150, 1130, seg=32, b=6), cyl(PX, PY, 2590, 64, 1120, seg=24)), cyl(PX, PY, 3720, 165, 40, seg=32, b=4),
    cut(cyl(PX, PY, 2200, 130, 150, seg=32, b=4), cyl(PX, PY, 2190, 64, 170, seg=24)))
put(S, "dark", cyl(PX - 150, PY, 2700, 14, 900, seg=12), cyl(PX - 300, PY, 3600, 14, 200, "x", 12))   # selang hidrolik
put("rod", "steel", box(PX - 480, PX + 480, PY - 380, PY + 380, PLATE0, PLATE0 + 50, 4), box(PX - 200, PX + 200, PY - 200, PY + 200, PLATE0 + 50, PLATE0 + 110, 6))
put("rod", "chrome", cyl(PX, PY, PLATE0 + 110, 60, 2370, seg=24))

# ---------- vibrating grid di lantai (bergetar): pasir lolos ke pan, casting dibawa ke kiri
GX0, GX1 = -2600, PX + 700
put("grid", "dark", box(GX0, GX1, PY - 425, PY + 425, FLOOR + 8, FLOOR + 20))
put("grid", "steel", *[box(GX0, GX1, PY + s * 415 - 10, PY + s * 415 + 10, FLOOR + 21, G_TOP + 30) for s in (-1, 1)],
    *[box(GX0 + 20, GX1 - 20, PY + y - 18, PY + y + 18, FLOOR + 21, G_TOP) for y in range(-300, 301, 100)])
put("s_floor", "floor", moved_bm(prism(rrect(5300, 4750, 60), FLOOR - 70, FLOOR), 0, -325))

# ---------- K05: rel di atas empat kaki, terputus di cross chain
for s in (-1, 1):
    y, cuts = PY + s * 465, [PX - 860, *[v for c in CHAINS[:2] for v in (c - 45, c + 45)], PX + 1030]
    put("s_rail", "steel", *[box(a, b, y - 20, y + 20, -200, RAIL_TOP, 2) for a, b in zip(cuts[::2], cuts[1::2])],
        box(PX - 860, PX + 1030, y - 20, y + 20, -290, -215, 2))
    put("s_rail", "cream", *[box(PX + x - 50, PX + x + 50, y - 35, y + 35, FLOOR, -291, 3) for x in (-800, 970)],
        *[box(a + 10, a + 50, y - 20, y + 20, -214, -201) for a in cuts[::2]])

# ---------- jalur masuk: short roller di K04 (sampai di samping punch) dan K03, cross chain lewat di sela roller
R = "s_row"
for yc, x0, x1, yb in ((KY, PX - 560, KX + 780, 200), (KY + K_PITCH, KX - 560, KX + 780, 306)):  # yb: di K04 menjauh dari roda flask di K05
    xs = [x for x in range(x0, x1, 145) if all(abs(x - c) > 90 for c in CHAINS) and all(abs(x - PX - w) > 118 for w in (-WHEEL_X, WHEEL_X))]  # sela untuk cross chain dan roda
    for y0, y1 in ((yc - 380, yc - 306), (yc + yb, yc + yb + 74)):
        put(R, "steel", *[cyl(x, y0, -52, 50, y1 - y0, "y", 20) for x in xs])
        put(R, "cream", *[box(x - 22, x + 22, y, y + 12, -260, -30, 2) for x in xs for y in (y0 - 13, y1 + 1)],
            box(x0 - 40, x1, y0 - 14, y1 + 14, -340, -261, 3), *[box(x - 40, x + 40, y0 - 10, y1 + 10, FLOOR, -341, 3) for x in (x0 + 60, x1 - 60)])
# node chain: empat strand dark di atas dua batang; origin = muka atas di z 0
for c, ys in zip(CHAINS, ((-470, 1340), (-470, 1340), (-470, 1900), (-470, 1900))):
    put("chain", "dark", box(c - 20, c + 20, -520, ys[1] + 50, -60, 0, 4))
    put("chain", "chrome", *[cyl(c, y, -540, 16, 480, seg=14) for y in ys])
    put("s_row", "cast", *[cut(cyl(c, y, FLOOR, 34, 340, seg=20), cyl(c, y, FLOOR + 5, 20, 400, seg=16)) for y in ys])

# ---------- line atas: rol cope + rel drag, maju ke +X
rollers("tmp", -950, 2650, FLOOR, (-800, 900, 2450))
moved("tmp", "s_line", dy=TY)

# ---------- gantry: dua balok searah Y, bridge (Y), hoist (X di bridge), lifter + kait (X, Y, Z; origin = tengah flask, dasar flask)
G = "s_gantry"
for x in (PX - 950, PX + 3050):
    put(G, "orange", box(x - 50, x + 50, PY - 3250, PY + 830, 1800, 1900, 4))
    for y in (PY - 3200, PY + 780):
        put(G, "orange", box(x - 50, x + 50, y - 50, y + 50, FLOOR, 1800, 4), cbox(x, y, FLOOR + 10, 190, 200, 20, 4))
put("bridge", "yellow", *[box(PX - 1100, 2640, y0, y1, 1901, 2000, 4) for y0, y1 in ((-570, -500), (-720, -650))],
    *[cbox(x, -610, 1950, 90, 80, 80, 3) for x in (PX - 950, PX + 3050)])
put("hoist", "cast", cut(box(-380, 380, -730, -490, 2005, 2165, 8), *[cyl(x, -610, 1990, 38, 200, seg=20) for x in (-300, 300)]), box(-150, 150, -700, -520, 2166, 2300, 8))
put("lifter", "yellow", box(-680, 680, -640, -560, 680, 740, 3), *[box(s * 640 - 40, s * 640 + 40, -559, 640, 680, 740, 3) for s in (-1, 1)])
put("lifter", "chrome", *[cyl(x, -610, 740, 32, 1500, seg=20) for x in (-300, 300)])
for n, s in (("pad_n", -1), ("pad_p", 1)):  # kait sisi -Y / +Y di bawah flens atas (268), origin = tertutup
    put(n, "yellow", *[fuse(box(k * 630 - 30, k * 630 + 30, s * 530 - 20, s * 530 + 20, 216, 675, 2), box(k * 619 - 19, k * 619 + 19, s * 480 - 40, s * 480 + 45, 216, 266, 2)) for k in (-1, 1)])

halves("drag", "cope", "sand", "cast", "wheel_bkt", front=STEP_FRONT)
halves("rod", "grid", "s_rail", front=[(x + PX, y + PY) for x, y in STEP_FRONT])
check_census()

# ---------- jarak bebas sepanjang lintasan
static = [tree("s_")]


def lifter_at(x, y, z, grip):
    o = (1 - grip) * PAD_OPEN
    return [tree("lifter", x, y, z), tree("pad_n", x, y - o, z), tree("pad_p", x, y + o, z), tree("hoist", x, y), tree("bridge", 0, y)]


def drag_at(x, y, z=0):
    return [tree("drag", x, y, z + 1), gear_tree(x, z + 1, y)]


def flask_at(x, y, z=0, full=True):
    return [*drag_at(x, y, z), tree("cope", x, y, z + 1)] + ([tree("sand", x, y, z + 1)] if full else [])


def vs(lab, A, B):
    for i, p in enumerate(A):
        for j, q in enumerate(B):
            clear(f"{lab} [{i},{j}]", p, q)


rod0, grid, down, up = tree("rod"), tree("grid"), tree("chain", 0, 0, CHAIN_DN), tree("chain", 0, 0, CHAIN_UP)
park, N = lifter_at(TX, TY, LIFT_PARK, 0), 12
vs("diam", [down, rod0, grid, *park], static)
vs("chain naik", [up], [*static, grid])
for k in range(N + 1):
    f = k / N
    k3 = flask_at(KX, KY + K_PITCH)
    vs(f"K04 ke samping punch {k}", flask_at(KX + (PX - KX) * f, KY), [*static, down, rod0, grid, *k3, *park])
    vs(f"ke bawah punch {k}", flask_at(PX, KY + (PY - KY) * f, CHAIN_UP), [*static, rod0, grid, *flask_at(KX, KY + K_PITCH * (1 - f), CHAIN_UP)])
    z = -STROKE * f  # punch: pelat turun, blok pasir keluar lewat dasar drag
    vs(f"pelat {k}", [tree("rod", 0, 0, z)], [*static, *flask_at(PX, PY, 0, False)])
    push = max(0, 2 * FLASK_H - (PLATE0 + z))
    vs(f"blok {k}", [tree("sand", PX, PY, 1 - push), tree("cast", PX, PY, 1 - push)], [*static, down, grid, *flask_at(PX, PY, 0, False)])
    vs(f"casting {k}", [tree("cast", PX - CAST_OUT * f, PY, G_TOP + 1 - CAST_DROP)], [*static, down])
    k4, d1 = flask_at(KX, KY), drag_at(TX + PITCH, TY)
    vs(f"lifter ke punch {k}", lifter_at(PX, TY + (PY - TY) * f, LIFT_PARK, 0), [*static, rod0, *k4, *d1, *flask_at(PX, PY, 0, False)])
    vs(f"lifter turun {k}", lifter_at(PX, PY, LIFT_PARK * (1 - f), 0), [*static, rod0, down, *flask_at(PX, PY, 0, False)])
    vs(f"kait menutup {k}", lifter_at(PX, PY, 0, f), flask_at(PX, PY, 0, False))
    vs(f"flask naik {k}", [*flask_at(PX, PY, LIFT_FLASK * f, False), *lifter_at(PX, PY, LIFT_FLASK * f, 1)], [*static, rod0, down])
    vs(f"flask ke line atas {k}", [*flask_at(PX, PY + (TY - PY) * f, LIFT_FLASK, False), *lifter_at(PX, PY + (TY - PY) * f, LIFT_FLASK, 1)], [*static, rod0, down, *k4, *d1])
    x = PX + (TX - PX) * f
    vs(f"flask ke T11 {k}", [*flask_at(x, TY, LIFT_FLASK, False), *lifter_at(x, TY, LIFT_FLASK, 1)], [*static, *k4, *d1])
    vs(f"flask turun {k}", [*flask_at(TX, TY, LIFT_FLASK * f, False), *lifter_at(TX, TY, LIFT_FLASK * f, 1)], [*static, *k4, *d1])
    vs(f"kait ke cope {k}", lifter_at(TX, TY, FLASK_H * f, 0), flask_at(TX, TY, 0, False))
    vs(f"kait menutup di cope {k}", lifter_at(TX, TY, FLASK_H, f), flask_at(TX, TY, 0, False))
    z = FLASK_H + (LIFT_COPE - FLASK_H) * f
    vs(f"cope naik {k}", [tree("cope", TX, TY, z - FLASK_H + 1), *lifter_at(TX, TY, z, 1)], [*static, *k4, *drag_at(TX, TY)])
    x = TX + PITCH * f
    vs(f"cope maju {k}", [tree("cope", x, TY, LIFT_COPE - FLASK_H + 1), *lifter_at(x, TY, LIFT_COPE, 1)], [*static, *k4, *drag_at(TX, TY), *drag_at(x + PITCH, TY)])
    vs(f"cope turun {k}", [tree("cope", x := TX + PITCH, TY, LIFT_COPE * (1 - f) - FLASK_H + 1), *lifter_at(x, TY, LIFT_COPE * (1 - f), 1)], [*static, *k4, *drag_at(TX, TY)])
    vs(f"kait lepas {k}", lifter_at(TX + PITCH, TY, LIFT_PARK * f, 0), [*static, tree("cope", TX + PITCH, TY, 1 - FLASK_H), *drag_at(TX, TY)])
    vs(f"line atas maju {k}", [*drag_at(TX + PITCH * f, TY), tree("cope", TX + PITCH * (1 + f), TY, 1 - FLASK_H)], [*static, *lifter_at(TX + PITCH * (1 - f), TY, LIFT_PARK, 0)])
assert not hits, "tabrakan:\n" + "\n".join(hits)

objs, tris = make_objects()
objs["sand"]["data"] = json.dumps({"stroke": STROKE}, separators=(",", ":"))
export_glb(f"{OUT}/barashi.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga")

if "--sheet" in argv:
    sheet(objs, ("rod", "grid"), [(n, x, y, z) for x, y, z, L in ((KX, KY, 0, ("drag", "cope", "sand")), (PX, PY, 0, ("drag", "cope")), (TX, TY, LIFT_COPE - FLASK_H, ("cope",)),
                                                                   (TX, TY, 0, ("drag",)), (TX, TY, LIFT_COPE, ("lifter", "pad_n", "pad_p")), (TX, TY, 0, ("hoist",)), (0, TY, 0, ("bridge",)),
                                                                   (PX - 900, PY, G_TOP - CAST_DROP, ("cast",)), (0, 0, CHAIN_DN, ("chain",))) for n in L], scale=7.4, center_z=.9)
