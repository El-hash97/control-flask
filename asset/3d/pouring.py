# Model stasiun Pouring (pouring line) untuk popup animasi (src/anim-pouring.mjs). Target: Blender 5.2 LTS, Python 3.13.
#   blender --background --factory-startup --python-exit-code 1 --python asset/3d/pouring.py -- --out asset/3d [--sheet]
# Keluaran: pouring.glb (meter, Y-up) dan, dengan --sheet, sheet0..5.png (6 tampak).
#
# Sumbu sama dengan mould_mc.py: X = arah line (mould datang dari +X), -Y = sisi operator, Z = atas, z=0 = dasar drag di rel.
# Terlihat di foto ("pouring1 (1..4).jpg", IMG_20261201_075242 di folder asset/ lokal): closed mould berderet rapat di pouring
# line, hood berjaring di sisi belakang; ladle bertutup dengan spout, digantung bail di hook chain hoist, dimiringkan dengan
# handwheel di gearbox sisi operator; pouring cup menyala sesudah dituang. Dari pengguna (2026-12-12): logam cair dituang ke
# pouring cup dengan ladle yang bergantung di hoist; stasiun tanpa orang. Closed mould = F/Closing (cope dibalik duduk di drag).
# Koreksi pengguna 2026-12-12 (foto pouring operator): ladle tergantung di SAMPING flask (di lorong operator), tidak di
# atasnya, dan sejajar tinggi mould; tutup ladle hanya setengah belakang; handwheel di belakang ladle, sumbunya searah line.
# Koreksi berikutnya (foto cope): pouring cup kotak di pojok sisi operator (line.py CUP_Y), jadi spout pendek cukup menjangkaunya.
# Koreksi berikutnya lagi: handwheel langsung di gearbox pada lengan bail yang berlawanan (-X), tanpa lengan ke samping; ladle
# terbuka di atas, tutupnya hanya setengah belakang (badan ladle berongga, bukan pejal).
# Pengguna 2027-01-01, sama dengan Pabrik 3D (asset/3d/pabrik-mesin.sculta): flask rendah (rel di lantai), samping flask tertutup pelat
# bercelah nomor, bail baja, dan pendant hoist duduk di dudukan di kanan handwheel (dilihat operator yang menghadap handwheel), tidak menggantung.
# Penyederhanaan: line maju satu pitch per mould dan ladle tetap di satu tempat (di lapangan ladle digeser di monorail).
# Ukuran, sudut, dan waktu = perkiraan.
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from line import *  # noqa: E402,F403  flask, rel + rol, roda drag, pasir cope/drag (sama dengan stasiun sebelumnya)

# ---------- parameter (mm)
FLOOR = -200                            # = -AB_Y di src/pabrik3d.mjs: dasar flask 0,2 m di atas lantai, rel langsung di lantai
PLATE_TOP, PLATE_Y = 555, 545           # penutup samping: lebih tinggi menyentuh ladle yang miring; muka dalam 17 mm di luar baut bos bush
SLIT = (-300, 300, 0, 272, 305)         # celah nomor per flask: x0, x1, dasar celah drag, lalu bilah z0..z1 di bawah celah cope (terbuka ke atas)
PITCH = 1600                            # pouring line: closed mould hampir bersentuhan (foto)
X_L = CUP_X                             # ladle sebaris dengan pouring cup mould di stasiun
Y_T, Z_T, DROP = -808, 1208, 400        # sumbu trunnion di lorong operator (badan ladle di luar flask); hoist menurunkannya DROP
TILT_PRE, TILT = 25, 40                 # ladle dimiringkan di atas (belum menuang), lalu dimiringkan penuh sesudah turun (°)
LIP = (0, 489, 270)                     # bibir spout di bingkai ladle (origin = sumbu trunnion)
HW = (-690, 0, 200)                     # pusat handwheel di bingkai bail, di luar lengan -X; sumbunya X (searah line)
RATIO = 12                              # putaran handwheel per putaran trunnion (worm gear)
CABLE_Z = 1120                          # kabel pendant bertemu ujung palang (bingkai bail)
HOOK_TOP, HOIST_Z, BEAM_Z = 1420, 3000, 3300   # ujung atas hook (bingkai bail), dasar badan hoist, dasar I-beam monorail
MELT_TOP = 2 * FLASK_H - 16             # logam cair penuh: 16 mm di bawah bibir pouring cup
MELT_BOT = FLASK_H - DRAG_D             # dasar cavity drag: logam naik dari sini
RUNNER_TOP = FLASK_H + RUNNER_Z         # dasar sprue = atas runner di cope tertutup


FLIP = Matrix.Translation(Vector((0, 0, 2 * FLASK_H)) * MM) @ Matrix.Rotation(math.pi, 4, "Y")  # cope: 180° pada sumbu Y, duduk di drag


def flip_onto(src, dst):  # x -> -x, z -> 2*FLASK_H - z, seperti F/Closing
    for b, mat in PARTS.pop(src):
        b.transform(FLIP)
        put(dst, mat, b)


def flipped(bm):
    bm.transform(FLIP)
    return bm


def yz_prism(pts, x0, x1):  # prisma dengan profil (y, z) memanjang searah X
    bm = loft([(x0, pts), (x1, pts)])
    bm.transform(Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    return bm


# ---------- closed mould (= F/Closing sesudah ditutup): drag beroda di rel, cope terbalik di atasnya, core di antaranya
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

# logam cair = rongga yang sama dengan pasir (line.py drag_up/cope_up): cavity drag + cope di sekeliling core, runner, sprue,
# pouring cup; dirakit dari bentuk rongganya, bukan pasir dikurangi pasir (muka cope dan drag berimpit di bidang pisah)
cx = -CUP_X
put("melt", "lamp_melt", cut(fuse(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, DRAG_D), flipped(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D)),
                                  flipped(pocket(0, 0, 0, 0, RUNNER_Z, FLASK_H, 3, runner())),
                                  flipped(sprue(cx, CUP_D - 10, FLASK_H - RUNNER_Z - CUP_D + 20)), flipped(cup(cx, 0, -1))),
                             core, box(-600, 600, -600, 600, MELT_TOP, 2 * FLASK_H + 100)))
put("stream", "lamp_melt", cyl(0, 0, -1000, 16, 1000, seg=16))  # aliran dari bibir spout ke bawah, panjang 1 m (diregang animasi)

# ---------- ladle (origin = sumbu trunnion, spout ke +Y): badan berlapis refraktori, tutup bundar, spout, pena trunnion
L = "ladle"
put(L, "ladle", turn([(1, -560), (290, -560), (340, 250), (352, 254), (352, 300), (300, 300), (250, -480), (1, -480)], seg=48))  # berongga
put(L, "lamp_melt", cyl(0, 0, 150, 280, 4, seg=48))                                     # muka molten iron di dalam ladle
put(L, "ladle", cut(cyl(0, 0, 300, 358, 28, seg=48, b=4), box(-400, 400, 3, 400, 290, 340)))  # tutup setengah belakang (3 mm: tidak lewat titik silinder)
put(L, "ladle", cut(yz_prism([(250, 140), (500, 240), (500, 300), (250, 300)], -80, 80),       # spout beralur
                    yz_prism([(200, 250), (520, 262), (520, 320), (200, 320)], -52, 52)))
put(L, "dark", turn([(330, -70), (346, -60), (346, 60), (330, 70)], seg=48))             # sabuk trunnion
put(L, "dark", cyl(300, 0, 0, 50, 140, "x", 24), cyl(-440, 0, 0, 50, 140, "x", 24))      # pena trunnion
put(L, "steel", box(-150, 150, -194, -166, 370, 386, 3), *[box(x - 10, x + 10, -194, -166, 326, 372) for x in (-140, 140)])  # pegangan tutup

# bail + hook + gearbox (tidak ikut miring); handwheel = node sendiri, berputar pada sumbunya
B = "bail"
put(B, "steel", box(442, 482, -60, 60, -90, 1000, 4), box(-482, -442, -60, 60, -90, 1000, 4))           # lengan
put(B, "steel", box(-540, 540, -70, 70, 950, 1060, 6))                                                 # palang atas
put(B, "steel", cut(cyl(-18, 0, 1110, 55, 36, "x", 28), cyl(-30, 0, 1110, 32, 60, "x", 20)))           # mata hook
put(B, "dark", cyl(482, 0, 0, 72, 38, "x", 28, 3), cyl(-520, 0, 0, 72, 38, "x", 28, 3))                 # rumah bantalan trunnion
put(B, "cast", box(-600, -482, -120, 120, -140, 300, 8))                                                # gearbox worm gear langsung di lengan -X
put(B, "chrome", cyl(HW[0], HW[1], HW[2], 22, -600 - HW[0], "x", 16))                                   # poros handwheel
put(B, "steel", tube([(0, 0, HOOK_TOP), (0, 0, 1210), (-40, 0, 1135), (0, 0, 1092), (42, 0, 1130), (48, 0, 1180)], 13, 12))  # hook
put(B, "steel", cyl(0, 0, HOOK_TOP - 10, 34, 60, seg=20))                                               # blok hook
# pendant di dudukan pada gearbox, tombol menghadap operator; kabelnya lewat ujung palang, berbalut kain tahan panas sampai pendant
put(B, "cast", box(-550, -535, -490, -115, 210, 270), box(-550, -535, -490, -370, 180, 420, 2), box(-645, -549, -490, -370, 180, 195, 2),
    box(-645, -549, -380, -370, 194, 300), box(-645, -549, -490, -480, 194, 300), box(-645, -635, -481, -379, 194, 235))
put(B, "orange", box(-630, -555, -475, -385, 198, 500, 6))
put(B, "black", *[box(-642, -629, -448, -412, z, z + 30, 3) for z in (250, 305, 360, 415)])
put(B, "cream", tube([(-420, 30, CABLE_Z), (-500, -30, CABLE_Z), (-570, -100, 1000), (-585, -250, 800), (-593, -400, 640), (-593, -430, 490)], 24, 12))
put("kabel", "black", tube([(-180, 0, 30), (-195, 60, -350), (-240, 120, -800), (-220, 130, -1080), (-320, 100, -1100), (-420, 30, -1000)], 20, 10))  # hoist ke palang, 1 m (diregang)
H = "hwheel"
put(H, "steel", cut(cyl(-14, 0, 0, 270, 28, "x", 56), cyl(-20, 0, 0, 250, 40, "x", 56)), cyl(-20, 0, 0, 45, 40, "x", 20))
for a in (0, 60, 120):
    sp = box(-12, 12, -252, 252, -8, 8)
    sp.transform(Matrix.Rotation(math.radians(a), 4, "X"))
    put(H, "steel", sp)
put(H, "black", cyl(-94, 0, 260, 16, 80, "x", 16))                                                      # kenop, ke luar
put("chain", "steel", cyl(0, 0, -1000, 14, 1000, seg=12))                                               # rantai hoist, 1 m (diregang)

# ---------- bagian diam (urutan muncul di pembuka: anim-pouring.mjs)
put("s_floor", "floor", prism(rrect(5300, 3300, 60), FLOOR - 70, FLOOR))
put("s_floor", "yellow", *[box(-2500, 2500, y - 22, y + 22, FLOOR, FLOOR + 3) for y in (-1480, 1480)], *[box(x - 22, x + 22, -1457, 1457, FLOOR, FLOOR + 3) for x in (-2500, 2500)])
rollers("s_roll", -2600, 2600, FLOOR, ())  # tanpa kaki: rel di lantai


def side_plate(n, x):  # penutup samping satu flask di sisi operator, bercelah di nomor drag (bawah) dan cope (atas), dengan pintu kecil
    a, b, z0, z1, z2 = SLIT
    Y0, Y1 = -PLATE_Y - 20, -PLATE_Y
    put(n, "plate", fuse(box(x - 790, x + a, Y0, Y1, FLOOR, PLATE_TOP), box(x + b, x + 790, Y0, Y1, FLOOR, PLATE_TOP),
                         box(x + a - 10, x + b + 10, Y0, Y1, FLOOR, z0), box(x + a - 10, x + b + 10, Y0, Y1, z1, z2)))
    put(n, "plate", box(x + 350, x + 710, Y0 - 12, Y0, 120, 420, 3))
    put(n, "steel", box(x + 660, x + 690, Y0 - 35, Y0 - 11, 220, 320, 4), *[box(x + 370, x + 410, Y0 - 22, Y0 - 11, z, z + 40) for z in (150, 350)])


side_plate("s_side0", 0)  # node sendiri: disembunyikan di adegan penampang
for x in (-PITCH, PITCH):
    side_plate("s_side", x)
put("s_side", "plate", *[box(min(s * 2410, s * 2600), max(s * 2410, s * 2600), -PLATE_Y - 20, -PLATE_Y, FLOOR, PLATE_TOP) for s in (-1, 1)])
S = "s_hood"  # hood exhaust berjaring di sisi belakang line, miring ke arah operator (foto)
A0, B0, N0 = Vector((390, 1000)), Vector((1300, 2350)), Vector((-1350, 910)).normalized() * 40
put(S, "dark", yz_prism([tuple(A0), tuple(B0), tuple(B0 + N0), tuple(A0 + N0)], -2650, 2650))
put(S, "dark", box(-2650, 2650, 1270, 1500, 2350, 2400), box(-2650, 2650, 1460, 1500, 300, 2350))
put(S, "dark", box(-2650, 2650, 380, 400, 760, 1010))                                                  # rok depan
put(S, "steel", *[box(x - 6, x + 6, 366, 380, 770, 1000) for x in range(-2600, 2601, 100)])            # jaring
put(S, "steel", cyl(-2650, 330, 1060, 30, 5300, "x", 16))                                               # pipa depan
S = "s_mono"  # I-beam monorail di atas sisi operator, digantung dari atas; tidak ada tiang di line (pengguna 2026-12-31), bentuk hanger perkiraan
put(S, "steel", box(-2650, 2650, Y_T - 90, Y_T + 90, BEAM_Z, BEAM_Z + 20), box(-2650, 2650, Y_T - 8, Y_T + 8, BEAM_Z + 20, BEAM_Z + 180),
    box(-2650, 2650, Y_T - 90, Y_T + 90, BEAM_Z + 180, BEAM_Z + 200))
for x in (-2450, 2450):
    put(S, "steel", box(x - 90, x + 90, Y_T - 110, Y_T + 110, BEAM_Z + 200, BEAM_Z + 224, 3), *[cyl(x, Y_T + y, BEAM_Z + 224, 14, 300, seg=16) for y in (-70, 70)])  # hanger
S = "s_hoist"  # chain hoist listrik di trolley monorail
put(S, "yellow", box(X_L - 230, X_L + 230, Y_T - 170, Y_T + 170, HOIST_Z, HOIST_Z + 240, 10),
    cyl(X_L + 230, Y_T, HOIST_Z + 120, 110, 190, "x", 32, 6), cyl(X_L - 290, Y_T, HOIST_Z + 120, 100, 60, "x", 32, 6))
put(S, "dark", box(X_L - 200, X_L + 200, Y_T + 95, Y_T + 110, HOIST_Z + 240, BEAM_Z + 120, 3), box(X_L - 200, X_L + 200, Y_T - 110, Y_T - 95, HOIST_Z + 240, BEAM_Z + 120, 3))
put(S, "dark", *[cyl(x, Y_T + y, BEAM_Z + 60, 40, 50, "y", 20) for x in (X_L - 120, X_L + 120) for y in (30, -80)])  # roda trolley di flens
put(S, "dark", cbox(X_L, Y_T, HOIST_Z - 20, 90, 90, 40, 4))                                              # pemandu rantai

halves("mould", "melt", "wheel_bkt", front=STEP_FRONT)  # bertangga: lewat cawan + sprue, runner, lalu cavity
check_census()

# ---------- jarak bebas sepanjang lintasan
static = tree("s_")


def placed(n, m):  # node n dipindah matriks m (bingkai mm)
    bms = []
    for b, _ in PARTS[n]:
        c = b.copy()
        c.transform(m)
        bms.append(c)
    bm = join(*bms)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    return BVHTree.FromBMesh(bm, epsilon=0)


def at(tilt=0, drop=0):  # bingkai bail dan ladle di stasiun
    o = Matrix.Translation(Vector((X_L, Y_T, Z_T - drop)) * MM)
    return o, o @ Matrix.Rotation(math.radians(-tilt), 4, "X")


def rig(tilt=0, drop=0):
    o, t = at(tilt, drop)
    return [placed("ladle", t), placed("bail", o), placed("hwheel", o @ Matrix.Translation(Vector(HW) * MM))]


def vs(lab, A, B):
    for i, p in enumerate(A):
        for j, q in enumerate(B):
            clear(f"{lab} [{i},{j}]", p, q)


up = rig()
for x in range(-2 * PITCH, 2 * PITCH + 1, 100):  # mould di rel (diuji 1 mm di atasnya) lewat di bawah ladle yang tegak di atas
    vs(f"mould x={x}", [tree("mould", x, 0, 1), gear_tree(x, 1)], [static, *up])
here = [tree("mould", x) for x in (-PITCH, 0, PITCH)]
for k in range(0, 21):  # miring di atas, turun, miring penuh; kembali dengan jalan yang sama
    vs(f"miring atas {k}/20", rig(TILT_PRE * k / 20), [static, *here])
    vs(f"turun {k}/20", rig(TILT_PRE, DROP * k / 20), [static, *here])
    vs(f"miring tuang {k}/20", rig(TILT_PRE + (TILT - TILT_PRE) * k / 20, DROP), [static, *here])
for k in range(0, 26):  # ladle tidak menabrak bail dan gearbox selama miring
    o, t = at(TILT * k / 25)
    clear(f"ladle vs bail {k}/25", placed("ladle", t), placed("bail", o))
assert not hits, "tabrakan:\n" + "\n".join(hits)

# bibir spout saat menuang tepat di atas pouring cup, dan aliran jatuh ke dalamnya
lip = at(TILT, DROP)[1] @ (Vector(LIP) * MM) / MM
assert abs(lip.x - CUP_X) < 1 and abs(lip.y - CUP_Y) < 3 and 60 < lip.z - 2 * FLASK_H < 160, f"bibir spout {lip}"
lip_pre = at(TILT_PRE, DROP)[1] @ (Vector(LIP) * MM) / MM
assert lip_pre.z > lip.z + 60, "ladle sudah menuang sebelum dimiringkan penuh"
for k in range(0, 21):  # badan ladle (tanpa spout) di samping flask: bagian yang lebih rendah dari bibir flask + 100 ada di luar |y| 520
    for tl, d in ((TILT_PRE, DROP * k / 20), (TILT_PRE + (TILT - TILT_PRE) * k / 20, DROP)):
        t = at(tl, d)[1]
        for y, z in ((290, -560), (340, 250), (352, 254), (352, 300)):
            w = t @ (Vector((0, y, z)) * MM) / MM
            assert w.y < -520 or w.z > 2 * FLASK_H + 100, f"badan ladle di atas flask {w}"
print(f"bibir spout {lip.x:.0f}, {lip.y:.0f}, {lip.z:.0f}; sebelum miring penuh z {lip_pre.z:.0f}")


# ---------- skema 2D: gabungan potongan di PROF_YS (tampak depan) sebagai persegi [x0, x1, z0, z1]
def strips(bm, x0=-500, x1=500, step=2):
    bm = bm.copy()
    bmesh.ops.triangulate(bm, faces=bm.faces)
    t = BVHTree.FromBMesh(bm)

    def spans(x):
        out = []
        for y in PROF_YS:
            z, hit = -1.0, []
            while (h := t.ray_cast(Vector((x * MM + 1e-5, (y + 1) * MM, z)), Vector((0, 0, 1)))[0]):
                hit.append(round(h.z / MM))
                z = h.z + 1e-5
            out += zip(hit[0::2], hit[1::2])
        merged = []
        for a, b in sorted(out):
            if merged and a <= merged[-1][1]:
                merged[-1] = (merged[-1][0], max(b, merged[-1][1]))
            else:
                merged.append((a, b))
        return tuple(merged)
    out, run = [], None
    for x in [*range(x0, x1 + 1, step), None]:
        s = spans(x) if x is not None else None
        if run and s != run[1]:
            out += [[run[0] - step // 2, (x if x is not None else x1 + step) - step // 2, a, b] for a, b in run[1]]
            run = None
        if s and not run:
            run = (x, s)
    return out


objs, tris = make_objects()
objs["mould"]["data"] = json.dumps({"melt": strips(PARTS["melt"][0][0]), "core": strips(core)}, separators=(",", ":"))
export_glb(f"{OUT}/pouring.glb")
print(f"census ok: {sum(map(len, PARTS.values()))} solid, {len(PARTS)} node, {tris} segitiga")

if "--sheet" in argv:
    sheet(objs, (), [("mould", 0, 0, 0), ("mould", PITCH, 0, 0), ("mould", -PITCH, 0, 0), ("melt", -PITCH, 0, 0),
                     ("ladle", X_L, Y_T, Z_T), ("bail", X_L, Y_T, Z_T), ("hwheel", X_L + HW[0], Y_T + HW[1], Z_T + HW[2]),
                     ("chain", X_L, Y_T, HOIST_Z), ("kabel", X_L, Y_T, HOIST_Z)], scale=6.2, center_z=1.3)
