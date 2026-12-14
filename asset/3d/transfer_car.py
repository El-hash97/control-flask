# Model transfer car Pouring -> cooling tunnel untuk popup animasi (src/anim-tcar.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/transfer_car.py -- --out asset/3d [--sheet]
# Keluaran: transfer-car.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan pouring.py: X = arah pouring line, -Y = sisi operator, Z = atas, z=0 = dasar drag di rel line.
# Terlihat di video ("transfercar pouring to cooling tunnel.mp4"): closed mould dengan pouring cup menyala naik dari kolong di
# atas deck kereta (rail + empat locating post berkepala bulat, blok valve hidrolik di depan), sampai rail deck sejajar rail
# cooling line; lalu batang pusher hidrolik setinggi parting line mendorong flask dari deck, tegak lurus arah jalan kereta.
# Walkway grating di atas kolong. Dari pengguna (2026-12-13): flask didorong pusher ke transfer car, turun ke kolong, bergeser,
# naik, lalu didorong ke cooling area; pusher pouring line ada di hulu line (mendorong deretan satu pitch); cooling tunnel
# sejajar pouring line dengan arah aliran berlawanan (U-turn).
# Disimpulkan/diperkirakan: deck diangkat scissor lift di atas carriage beroda di rail dasar kolong; semua ukuran dan waktu.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from line import *  # noqa: E402,F403  flask, rel + rol, roda drag, pasir cope/drag (sama dengan stasiun sebelumnya)

# ---------- parameter (mm)
FLOOR = -700
PITCH = 1600                            # pouring line dan cooling tunnel: closed mould hampir bersentuhan
YP = 1300                               # pouring line di y = +YP, cooling line di y = -YP; kereta menyeberang 2 * YP
DROP = 1450                             # deck turun: atas flask di bawah walkway grating
DECK_B = -260                           # dasar deck di bawah dasar flask (rail deck = rail line)
H_MIN = 150                             # jarak carriage-deck saat scissor terlipat
CT = -DROP + DECK_B - H_MIN             # atas carriage (tetap)
ARM, ARM_X = 1700, -820                 # panjang lengan scissor, sendi tetap di carriage dan di deck
PIN_D = 45                              # sendi di bawah deck / di atas carriage
PUSH_Z = 300                            # sumbu pusher = parting line (video)
PLATE_X = -800                          # muka pelat pusher saat mundur: 20 mm di depan flens flask (x = -780)
PIT_X, PIT_Y = 950, 2000                # lubang kolong
PIT_Z = CT - 200 - 80                   # atas lantai kolong (rel 80 mm, roda r 110 dari sumbu di CT - 90)
WALK = YP - 700                         # walkway grating |y| < WALK di atas kolong
MELT_TOP = 2 * FLASK_H - 16
FLIP = Matrix.Translation(Vector((0, 0, 2 * FLASK_H)) * MM) @ Matrix.Rotation(math.pi, 4, "Y")


def flip_onto(src, dst):
    for b, mat in PARTS.pop(src):
        b.transform(FLIP)
        put(dst, mat, b)


def flipped(bm):
    bm.transform(FLIP)
    return bm


def moved(src, dst, dx=0, dy=0, dz=0):
    for b, mat in PARTS.pop(src):
        b.transform(Matrix.Translation(Vector((dx, dy, dz)) * MM))
        put(dst, mat, b)


# ---------- closed mould sesudah dituang (= pouring.py): drag beroda, cope terbalik, core, logam di cavity, pouring cup menyala
M = "mould"
flask_half(M)
cope_half("tmp")
flip_onto("tmp", M)
put(M, "sand", drag_up())
put("tmp", "sand", cope_up())
bush_ring("tmp", False)
flip_onto("tmp", M)
core_z0 = FLASK_H - DRAG_D + 5
core = fuse(box(-300, 300, -190, 170, core_z0, FLASK_H + 50, 6), *[cyl(x, -10, core_z0 - 48, 48, 60, seg=24) for x in BORES])
put(M, "core_sand", core.copy())
guide_pins(M)
drag_wheels()
cx = -CUP_X
put("melt", "lamp_melt", cut(fuse(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, DRAG_D), flipped(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D)),
                                  flipped(pocket(0, 0, 0, 0, RUNNER_Z, FLASK_H, 3, runner())),
                                  flipped(sprue(cx, CUP_D - 10, FLASK_H - RUNNER_Z - CUP_D + 20)), flipped(cup(cx, 0, -1))),
                             core, box(-600, 600, -600, 600, MELT_TOP, 2 * FLASK_H + 100)))

# ---------- transfer car: deck (origin = dasar flask di atasnya), scissor, carriage (origin = atas carriage)
rollers("deck", -880, 880, FLOOR, ())
put("deck", "yellow", box(-880, 880, -680, 680, DECK_B, -200, 4))
put("deck", "steel", *[turn([(40, -200), (40, 40), (30, 62), (1, 72)], (x, y, 0), seg=20) for x in (-830, 830) for y in (-620, 620)])  # locating post
put("deck", "dark", box(ARM_X - 60, ARM_X + 60, -470, 470, DECK_B - 50, DECK_B, 3),                    # sendi lengan scissor tetap
    *[box(-700, 900, s * 485, s * 505, DECK_B - 40, DECK_B, 2) for s in (-1, 1)])                    # lintasan rol lengan
put("deck", "cast", box(880, 940, -260, 0, -250, -110, 6))                                               # blok valve hidrolik (video)
C = "carriage"
put(C, "yellow", box(-900, 900, -650, 650, -60, 0, 4))
put(C, "dark", box(ARM_X - 60, ARM_X + 60, -470, 470, 0, 50, 3), *[box(-700, 900, s * 485, s * 505, 0, 40, 2) for s in (-1, 1)])
for x in (-560, 560):
    for y in (-450, 450):
        put(C, "steel", turn([(125, -45), (125, -35), (110, -35), (110, 30)], (x, y, -90), axis="x", seg=32))  # roda, flens di luar kepala rel
        put(C, "dark", cbox(x, y, -60, 140, 120, 60, 3))
put(C, "cast", box(-250, 250, -220, 220, -210, -60, 8), cyl(250, 0, -135, 60, 120, "x", 24))              # gear motor jalan
for n, ys in (("arm_a", (-440, 440)), ("arm_b", (-370, 370))):  # lengan scissor: origin = sendi tetap, memanjang ke +X
    for y in ys:
        put(n, "orange", box(0, ARM, y - 16, y + 16, -38, 38, 6))
        put(n, "steel", cyl(0, y - 30, 0, 30, 60, "y", 20), cyl(ARM, y - 30, 0, 30, 60, "y", 20))
    put(n, "steel", cyl(ARM / 2, ys[0] - 20, 0, 22, ys[1] - ys[0] + 40, "y", 16))                        # pena silang

# ---------- pusher cooling (y = -YP) dan puller pouring (y = +YP, cermin pusher): tabung hidrolik di lantai sisi -X, batang +
# pelat (node rod / pull, origin = posisi mundur). Pelat puller bermagnet: menjulur di atas deck kosong, menempel di ujung flask,
# lalu mundur menarik mould dari pouring line ke deck (pengguna 2026-12-14: seperti pusher cooling, tetapi kebalikannya).
for rod, S, y, face in (("rod", "s_pusher", -YP, "rubber"), ("pull", "s_puller", YP, "dark")):
    put(rod, "chrome", cyl(-2560, y, PUSH_Z, 45, 1720, "x", 24))
    put(rod, "steel", box(PLATE_X - 40, PLATE_X, y - 160, y + 160, PUSH_Z - 70, PUSH_Z + 70, 6))
    put(rod, face, box(PLATE_X - 2, PLATE_X, y - 140, y + 140, PUSH_Z - 55, PUSH_Z + 55))
    put(S, "cast", cut(cyl(-2640, y, PUSH_Z, 95, 1760, "x", 32, 6), cyl(-2600, y, PUSH_Z, 52, 1760, "x", 24)))
    put(S, "steel", cut(cyl(-900, y, PUSH_Z, 120, 40, "x", 32, 3), cyl(-910, y, PUSH_Z, 52, 60, "x", 24)))  # kepala silinder
    for x in (-2450, -1150):
        put(S, "cream", box(x - 60, x + 60, y - 140, y + 140, FLOOR, PUSH_Z - 95, 4), cbox(x, y, FLOOR + 10, 260, 380, 20, 4))
    put(S, "dark", cyl(-2700, y + 120, PUSH_Z - 40, 14, 200, "x", 12), cyl(-1100, y + 120, PUSH_Z - 40, 14, 200, "x", 12))  # selang

# ---------- bagian diam
floor = prism(rrect(5300, 5400, 60), FLOOR - 70, FLOOR)
put("s_floor", "floor", cut(floor, box(-PIT_X, PIT_X, -PIT_Y, PIT_Y, FLOOR - 100, FLOOR + 10)))
put("s_floor", "yellow", *[box(-PIT_X - 60, PIT_X + 60, s * (PIT_Y + 20), s * (PIT_Y + 60), FLOOR, FLOOR + 3) for s in (-1, 1)],
    *[box(s * (PIT_X + 20), s * (PIT_X + 60), -PIT_Y - 20, PIT_Y + 20, FLOOR, FLOOR + 3) for s in (-1, 1)])
W = 150
put("s_pit", "floor", cut(box(-PIT_X - W, PIT_X + W, -PIT_Y - W, PIT_Y + W, PIT_Z - 100, FLOOR - 70), box(-PIT_X, PIT_X, -PIT_Y, PIT_Y, PIT_Z, FLOOR)))
put("s_pit", "steel", *[box(x - 25, x + 25, -PIT_Y + 20, PIT_Y - 20, PIT_Z, PIT_Z + 80, 3) for x in (-560, 560)])  # rel kolong
put("s_pit", "dark", *[box(x - 100, x + 100, s * (PIT_Y - 40), s * PIT_Y, PIT_Z, PIT_Z + 180, 6) for x in (-560, 560) for s in (-1, 1)])  # buffer stop
G = "s_grate"  # walkway grating di atas kolong, antara pouring line dan cooling line
put(G, "white", *[box(-PIT_X, PIT_X, s * (WALK - 40), s * WALK, FLOOR - 40, FLOOR, 2) for s in (-1, 1)],
    *[box(x - 20, x + 20, -WALK, WALK, FLOOR - 40, FLOOR) for x in (-PIT_X + 20, PIT_X - 20)],
    *[box(-PIT_X + 40, PIT_X - 40, y - 4, y + 4, FLOOR - 32, FLOOR) for y in range(-WALK + 60, WALK - 40, 60)])
put(G, "white", *[box(-PIT_X, PIT_X, y - 30, y + 30, FLOOR - 120, FLOOR - 40, 2) for y in (-WALK + 30, 0, WALK - 30)])  # balok penyangga
for n, s in (("s_rollP", 1), ("s_rollC", -1)):  # pouring line (+Y) dan cooling line (-Y), mulai di ujung kolong
    rollers("tmp", 900, 2650, FLOOR, (1300, 2400))
    moved("tmp", n, dy=s * YP)
S = "s_tunnel"  # cooling tunnel: hood baja di atas cooling line mulai x = TUN_X; sisi operator hanya tiang (isi tunnel terlihat)
TUN_X = 1200
put(S, "dark", box(TUN_X, 2650, -YP + 730, -YP + 790, FLOOR, 1050), box(TUN_X, 2650, -YP - 790, -YP + 790, 1050, 1110, 4),
    box(TUN_X, 2650, -YP - 790, -YP - 730, 860, 1050))
put(S, "steel", box(TUN_X - 40, TUN_X + 40, -YP - 820, -YP + 820, 1050, 1150, 4),
    *[box(x - 40, x + 40, -YP - 800, -YP - 720, FLOOR, 1050) for x in (TUN_X, 1925, 2610)])
put(S, "dark", cyl(2100, -YP, 1110, 160, 600, seg=32), cyl(2100, -YP, 1710, 220, 40, seg=32))           # cerobong hisap panas

halves("mould", "melt", "wheel_bkt", "deck", "carriage", "s_pit", "s_grate", "s_floor", front=[(.3, -4000), (4000, -4000), (4000, 4000), (.3, 4000)])
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")


def car_at(y, lift):  # deck dan carriage kereta di y, lift 0 = atas, 1 = bawah (scissor tidak dicek: di dalam kereta)
    z = -DROP * lift
    return [tree("deck", 0, y, z), tree("carriage", 0, y, CT + 1)]  # roda carriage 1 mm di atas rel kolong


def mould_at(x, y, z):
    return [tree("mould", x, y, z + 1), gear_tree(x, z + 1, y)]


def vs(lab, A, B):
    for i, p in enumerate(A):
        for j, q in enumerate(B):
            clear(f"{lab} [{i},{j}]", p, q)


rod0 = [tree("rod"), tree("pull")]
for x in range(0, PITCH + 1, 100):  # mould dari pouring line ke deck ditarik pelat puller (atas), dari deck ke cooling line didorong pelat
    vs(f"masuk deck x={x}", mould_at(x, YP, 0), [static, tree("rod"), tree("pull", x), *car_at(YP, 0)])
    vs(f"puller x={x}", [tree("pull", x)], [static, *car_at(YP, 0)])
    vs(f"ke cooling x={x}", mould_at(x, -YP, 0), [static, *car_at(-YP, 0)])
    vs(f"pelat x={x}", [tree("rod", x)], [static, *car_at(-YP, 0)])
for k in range(0, 21):  # turun di sisi pouring, naik di sisi cooling (dengan dan tanpa mould)
    for y in (YP, -YP):
        z = -DROP * k / 20
        vs(f"lift y={y} {k}/20", [*mould_at(0, y, z), *car_at(y, k / 20)], [static, *rod0])
for y in range(-YP, YP + 1, 100):  # kereta di kolong, di bawah walkway grating
    vs(f"kolong y={y}", [*mould_at(0, y, -DROP), *car_at(y, 1)], [static])
assert not hits, "tabrakan:\n" + "\n".join(hits)
assert 2 * FLASK_H - DROP < FLOOR - 40 - 50, "atas flask tidak di bawah grating"
for h in (H_MIN, H_MIN + DROP):  # scissor: lengan cukup panjang, tidak lurus tegak
    assert 0 < h - 2 * PIN_D < ARM * 0.95, f"scissor {h}"

objs, tris = make_objects()
objs["mould"]["data"] = json.dumps({"drop": DROP}, separators=(",", ":"))
export_glb(f"{OUT}/transfer-car.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga; atas carriage {CT}, lantai kolong {PIT_Z}")

if "--sheet" in argv:
    th = math.asin((H_MIN + DROP - 2 * PIN_D) / ARM)
    sheet(objs, (), [("mould", PITCH, YP, 0), ("mould", 0, YP, 0), ("mould", PITCH, -YP, 0), ("mould", 0, 0, -DROP),
                     ("melt", 0, YP, 0), ("deck", 0, YP, 0), ("carriage", 0, YP, CT), ("deck", 0, 0, -DROP), ("carriage", 0, 0, CT),
                     ("arm_a", ARM_X, YP, CT + PIN_D, -th), ("arm_b", ARM_X, YP, DECK_B - PIN_D, th), ("rod", 0, 0, 0), ("pull", 0, 0, 0)],
          scale=6.4, center_z=-.5)
