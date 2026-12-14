# Flask dan rol di line atas sesudah Mould M/C, dipakai pouring_cup.py, drill.py, s_cutter.py, v_check.py.
# Dari pengguna (2026-12-12): hanya drag yang beroda (semua stasiun), rodanya di rel; cope tanpa roda di atas rol pendek di antara
# rel. Drag tidak pernah dibalik (rongga di atas sejak
# Mould M/C); cope rongga di bawah sampai dibalik di Drill sesudah dibor. Bentuk flask = f_closing.py (bos bush di tengah
# dinding panjang, lubang pin di flens ujung). Sumbu: X = arah line, -Y = sisi operator, Z = atas, z=0 = dasar flask di rol.
from bentuk import *  # noqa: F403

IN_X, IN_Y, IN_R = 1000, 800, 60        # lubang dalam flask
FLASK_H = 300
TOP_X, TOP_Y = 1560, 1000
PITCH = 1750
ROLL_R, ROLL_P = 50, 250                 # rol line (untuk cope): jari-jari, jarak
ROLL_Y0, ROLL_Y1 = 306, 412              # rol pendek di antara rel, di bawah cincin dasar flask (|y| 400..430)
WHEEL_R, WHEEL_X, RAIL_Y = 60, 480, 465  # roda drag dan rel = Mould M/C
RAIL_TOP = -2 * WHEEL_R
BUSH_Z, BUSH_Y = 150, 520               # sumbu bush (tengah kedalaman) dan muka bos bush
PIN_X = 600
# lubang pin tembus di flens atas (foto pengguna 2026-12-14, cope di Mould M/C, cup di kiri bawah = -X, -Y; pusat ±0,6 m
# dikonfirmasi pengguna), ukuran = perkiraan, sama dengan pabrik.sculta: -X lubang 52 mm, +X 44 mm, keduanya rata di flask.
# Cincin bush chrome 90 x 12 mm hanya di cope, di muka belakangnya (muka bercawan), sisi -X: bush_ring().
PIN_R, HOLE_R, RING_R, RING_H = 26, 22, 45, 12
GUIDE_R = 21                             # pin pemandu drag (Pouring, Transfer car, Barashi, F/Closing) masuk lubang 44 mm
SAND_TOL = 2
CAV_X, CAV_Y0, CAV_Y1 = 340, -230, 210  # rongga produk
DRAG_D, COPE_D = 130, 100
# pouring cup kotak di pojok sisi operator, ujung depan (pengguna 2026-12-12, foto cope): cope sebelum dibalik di (CUP_X, CUP_Y),
# sesudah dibalik di x = -CUP_X (muka bawah); y tetap karena cope selalu dibalik pada sumbu Y. Ukuran = perkiraan.
CUP_X, CUP_Y, CUP_D = -400, -260, 60  # pengguna 2026-12-13: cup diperbesar, pusat digeser ke dalam dari pojok
CUP_A, CUP_B = (65, 95), (44, 66)       # setengah lebar (x, y) mulut dan dasar cawan
RUNNER_Z, SPRUE_R = 40, 24
RUN_Y, RUN_W = -150, 32                 # runner L di bidang pisah: dari bawah sprue ke +Y sampai RUN_Y, lalu searah X masuk cavity
CUP_FRONT = plane_front(CUP_Y + 0.3)    # bidang potong 3D lewat sumbu cawan dan sprue (stasiun Pouring cup, Drill)
STEP_FRONT = [(-4000, -4000), (4000, -4000), (4000, RUN_Y + .3), (CUP_X + .3, RUN_Y + .3), (CUP_X + .3, CUP_Y + .3), (-4000, CUP_Y + .3)]  # bertangga (Pouring)
PROF_YS = (CUP_Y, RUN_Y)                # skema 2D: gabungan dua bidang, lewat cawan + sprue dan lewat runner + cavity
BORES = [-192 + 128 * i for i in range(4)]
FOOT_NX, FOOT_NY, FOOT_PX, FOOT_PY, FOOT_X, FOOT_Y = 6, 4, 158, 190, 150, 182  # bekas kaki squeeze cope (mould_mc.py)
FOOT_D = [[6 + (i * 7 + j * 5) % 4 * 3 for j in range(FOOT_NY)] for i in range(FOOT_NX)]
foot_xy = [((i - (FOOT_NX - 1) / 2) * FOOT_PX, (j - (FOOT_NY - 1) / 2) * FOOT_PY, FOOT_D[i][j]) for i in range(FOOT_NX) for j in range(FOOT_NY)]


def flask_half(n="half"):  # setengah flask f_closing.py: terbuka atas-bawah, simetris atas-bawah di sumbu bush
    def opening(z0, z1, grow=0):
        return prism(rrect(IN_X + grow, IN_Y + grow, IN_R + grow / 2), z0, z1)
    body = fuse(prism(rrect(IN_X + 60, IN_Y + 60, IN_R + 30), 0, FLASK_H - 3),
                box(-650, 650, -TOP_Y / 2, TOP_Y / 2, 268, FLASK_H - 3),
                box(-TOP_X / 2, -640, -TOP_Y / 2, TOP_Y / 2, 252, 282), box(640, TOP_X / 2, -TOP_Y / 2, TOP_Y / 2, 252, 282),
                box(-600, 600, -TOP_Y / 2, TOP_Y / 2, 1, 26))
    put(n, "steel", cut(body, opening(-50, 400), join(cyl(-PIN_X, 0, -50, PIN_R, 400), cyl(PIN_X, 0, -50, HOLE_R, 400))))  # tembus, juga pelat dasar
    put(n, "chrome", cut(prism(rrect(IN_X + 34, IN_Y + 110, 85), FLASK_H - 4, FLASK_H - 1), opening(0, 400, 1)))
    for s in (-1, 1):
        slots = []
        for x in (-395, 395):
            slot = prism(rrect(230, 92, 44, 5), -60, 60)
            slot.transform(Matrix.Translation(Vector((x, s * 460, 145)) * MM) @ AXIS["y"])
            slots.append(slot)
        put(n, "white", cut(box(-585, 585, s * 452, s * 468, 25, 269), join(*slots)))
        boss, hole = (-BUSH_Y, -BUSH_Y - 10) if s < 0 else (468, 476)
        put(n, "steel", cut(cyl(0, boss, BUSH_Z, 70, BUSH_Y - 468, "y", 28, 4), cyl(0, hole, BUSH_Z, 26, 54, "y", 20)))
        bolts(n, [(x, -BUSH_Y - 8 if s < 0 else BUSH_Y, BUSH_Z) for x in (-46, 46)], 8, 8, "y")
        put(n, "steel", *[cbox(s * 572, y, 139, 90, 14, 228) for y in (-330, -120, 120, 330)])


FLIP_SELF = Matrix.Translation(Vector((0, 0, 2 * BUSH_Z)) * MM) @ Matrix.Rotation(math.pi, 4, "Y")  # 180° pada sumbu Y lewat sumbu bush


def cope_half(n="cope_half"):  # flask cope sesudah dibalik di Drill (pasir cope_up, rongga di atas): flask_half diputar FLIP_SELF;
    flask_half("_flip")        # dipakai S/Cutter, V/Check, C/S Jig, F/Closing, dan cope di mould tertutup (diputar lagi = flask_half)
    for b, mat in PARTS.pop("_flip"):
        b.transform(FLIP_SELF)
        put(n, mat, b)


def bush_ring(n, back_up=True):  # cincin bush cope di muka belakang: di atas (-X) sebelum dibalik di Drill, sesudahnya di bawah (+X)
    x, z = (-PIN_X, FLASK_H - 3) if back_up else (PIN_X, 3 - RING_H)  # dibalik di sumbu Y lewat BUSH_Z
    put(n, "chrome", cut(cyl(x, 0, z, RING_R, RING_H, seg=32, b=2), cyl(x, 0, z - 10, PIN_R, RING_H + 20)))


def guide_pins(n):  # pin pemandu di flens ujung drag, masuk ke lubang flens cope saat ditutup
    put(n, "chrome", *[turn([(GUIDE_R, 268), (GUIDE_R, 356), (15, 380)], (x, 0, 0), seg=20) for x in (-PIN_X, PIN_X)])
    put(n, "steel", *[cyl(x, 0, 242, 38, 26, seg=20) for x in (-PIN_X, PIN_X)])  # kerah di bawah flens atas (268)


def rail(n, x0, x1, s):  # rel roda drag di y = s * RAIL_Y, kepala rel rata RAIL_TOP
    y = s * RAIL_Y
    put(n, "steel", box(x0, x1, y - 20, y + 20, RAIL_TOP - 22, RAIL_TOP), box(x0, x1, y - 9, y + 9, -186, RAIL_TOP - 21), box(x0, x1, y - 32, y + 32, -200, -185))


def rollers(n, x0, x1, floor, legs, skip=()):  # rol pendek (cope) + rel (roda drag) dari x0 sampai x1, kaki di x pada legs; skip = [(xa, xb)] tanpa rol
    for s in (-1, 1):
        y0, y1 = (ROLL_Y0, ROLL_Y1) if s > 0 else (-ROLL_Y1, -ROLL_Y0)
        put(n, "steel", *[cyl(x, y0, -ROLL_R - 2, ROLL_R, y1 - y0, "y", 20) for x in range(x0 + 25, x1 - 24, ROLL_P) if not any(a <= x <= b for a, b in skip)])
        put(n, "cream", box(x0, x1, s * 416, s * 428, -150, -20, 3), box(x0, x1, s * 280, s * 305, -150, -20, 3))
        rail(n, x0, x1, s)
        for x in legs:
            put(n, "cream", box(x - 40, x + 40, s * 280, s * 500, floor, -201, 3), box(x - 40, x + 40, s * 280, s * 428, -200, -151, 3), cbox(x, s * 390, floor + 7, 160, 260, 14))


def drag_wheels():  # node "wheel" (satu roda, pusat di origin, sumbu Y, gelang di +Y) dan "wheel_bkt" (dudukan, ikut flask drag)
    put("wheel", "steel", turn([(56, -20), (WHEEL_R, -16), (WHEEL_R, 16), (56, 20)], axis="y", seg=36), turn([(68, 21), (72, 24), (72, 28), (68, 31)], axis="y", seg=36))
    put("wheel", "dark", turn([(22, -24), (22, 33)], axis="y"))
    bolts("wheel", [(38 * math.cos(a), -25, 38 * math.sin(a)) for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2)], 8, 8, "y")
    put("wheel_bkt", "dark", *[cbox(x, s * 494, -42, 96, 12, 88, 3) for x in (-WHEEL_X, WHEEL_X) for s in (-1, 1)])


def gear_tree(dx=0, dz=0, dy=0):  # roda + dudukan drag untuk cek tabrakan; letak dan arah sama dengan animasi (sisi +Y diputar 180°)
    bms = []
    for x in (-WHEEL_X, WHEEL_X):
        for s in (-1, 1):
            m = Matrix.Translation(Vector((x + dx, s * RAIL_Y + dy, dz - WHEEL_R)) * MM) @ Matrix.Rotation(math.pi if s > 0 else 0, 4, "Z")
            for b, _ in PARTS["wheel"]:
                c = b.copy()
                c.transform(m)
                bms.append(c)
    for b, _ in PARTS["wheel_bkt"]:
        c = b.copy()
        c.transform(Matrix.Translation(Vector((dx, dy, dz)) * MM))
        bms.append(c)
    bm = join(*bms)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    return BVHTree.FromBMesh(bm, epsilon=0)


def sand(z0, z1):
    return prism(rrect(IN_X - 2 * SAND_TOL, IN_Y - 2 * SAND_TOL, IN_R - SAND_TOL), z0, z1)


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def inset(pts, d):  # poligon siku CCW digeser d ke dalam
    out = []
    for a, b, c in zip(pts[-1:] + pts[:-1], pts, pts[1:] + pts[:1]):
        n0, n1 = Vector((a[1] - b[1], b[0] - a[0])).normalized(), Vector((b[1] - c[1], c[0] - b[0])).normalized()
        out.append((b[0] + d * (n0.x + n1.x), b[1] + d * (n0.y + n1.y)))
    return out


def pocket(x0, x1, y0, y1, depth, top=FLASK_H, d=8, pts=None):  # rongga dari muka atas: dasar di FLASK_H - depth, tembus sampai top
    pts = pts or rect(x0, x1, y0, y1)
    return loft([(FLASK_H - depth, inset(pts, d)), (top + 2, pts)])


def pocket_down(pts, depth, d=8):  # rongga dari muka bawah
    return loft([(-2, pts), (depth, inset(pts, d))])


def runner(s=1):  # runner L: s=1 cope dibalik (sprue di x = -CUP_X), s=-1 cope sebelum dibalik dan mould tertutup (x = CUP_X)
    x, w = -CUP_X, RUN_W
    pts = [(CAV_X - 10, RUN_Y - w), (x - w, RUN_Y - w), (x - w, CUP_Y - w), (x + w, CUP_Y - w), (x + w, RUN_Y + w), (CAV_X - 10, RUN_Y + w)]
    return pts if s > 0 else [(-px, py) for px, py in reversed(pts)]


def cup_rect(half, x=CUP_X):
    return rect(x - half[0], x + half[0], CUP_Y - half[1], CUP_Y + half[1])


def cup(x, z, s=1):  # pouring cup kotak di (x, CUP_Y), mulut di z; s=1 terbuka ke atas, s=-1 ke bawah; 20 mm lebih di luar mulut
    a, b = cup_rect(CUP_A, x), cup_rect(CUP_B, x)
    return loft(sorted([(z + 20 * s, a), (z, a), (z - CUP_D * s, b)], key=lambda r: r[0]))


def sprue(x, z0, h):
    return cyl(x, CUP_Y, z0, SPRUE_R, h, seg=32)


def drag_up(top=FLASK_H):  # pasir drag, rongga + lubang baut di muka atas
    return cut(sand(0, top), fuse(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, DRAG_D, top),
                                  *[turn([(54, FLASK_H - DRAG_D - 50), (60, FLASK_H - DRAG_D + 2)], (x, -10, 0), seg=28) for x in BORES]))


def stamp(up=True):  # bekas kaki di muka belakang cope: di atas sampai dibalik di Drill, sesudahnya di bawah (x dicerminkan)
    return join(*[box(s * x - FOOT_X / 2, s * x + FOOT_X / 2, y - FOOT_Y / 2, y + FOOT_Y / 2, *((FLASK_H - d, FLASK_H + 10) if up else (-10, d)))
                  for x, y, d in foot_xy for s in [1 if up else -1]])


def cope_up(top=FLASK_H):  # pasir cope sesudah dibalik di Drill: rongga + saluran di atas, cawan + bekas kaki di muka bawah, sprue tembus
    return cut(sand(0, top), pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D, top), pocket(0, 0, 0, 0, RUNNER_Z, top, 3, runner()),
               cup(-CUP_X, 0, -1), sprue(-CUP_X, CUP_D - 10, FLASK_H - RUNNER_Z - CUP_D + 20), stamp(False))
