# Flask dan rol di line atas sesudah Mould M/C, dipakai pouring_cup.py, drill.py, s_cutter.py, v_check.py.
# Dari pengguna (2026-12-12): line memakai rol tetap, flask tanpa roda; drag tidak pernah dibalik (rongga di atas sejak
# Mould M/C); cope rongga di bawah sampai dibalik di Drill sesudah dibor. Bentuk flask = f_closing.py (bos bush di tengah
# dinding panjang, lubang pin di flens ujung). Sumbu: X = arah line, -Y = sisi operator, Z = atas, z=0 = dasar flask di rol.
from bentuk import *  # noqa: F403

IN_X, IN_Y, IN_R = 1000, 800, 60        # lubang dalam flask
FLASK_H = 300
TOP_X, TOP_Y = 1560, 1000
PITCH = 1750
ROLL_R, ROLL_Y, ROLL_P = 50, 400, 250   # rol line: jari-jari, letak kiri-kanan, jarak
BUSH_Z, BUSH_Y = 150, 520               # sumbu bush (tengah kedalaman) dan muka bos bush
PIN_X = 710
SAND_TOL = 2
CAV_X, CAV_Y0, CAV_Y1 = 340, -230, 210  # rongga produk
DRAG_D, COPE_D = 130, 100
CUP_X, CUP_R0, CUP_R1, CUP_D = -430, 50, 24, 60  # cawan tuang cope sebelum dibalik (sesudahnya di x = -CUP_X, di muka bawah)
RUNNER_Z, SPRUE_R = 40, 24
BORES = [-192 + 128 * i for i in range(4)]


def flask_half(n="half"):  # setengah flask f_closing.py: terbuka atas-bawah, simetris atas-bawah di sumbu bush
    def opening(z0, z1, grow=0):
        return prism(rrect(IN_X + grow, IN_Y + grow, IN_R + grow / 2), z0, z1)
    body = fuse(prism(rrect(IN_X + 60, IN_Y + 60, IN_R + 30), 0, FLASK_H - 3),
                box(-650, 650, -TOP_Y / 2, TOP_Y / 2, 268, FLASK_H - 3),
                box(-TOP_X / 2, -640, -TOP_Y / 2, TOP_Y / 2, 252, 282), box(640, TOP_X / 2, -TOP_Y / 2, TOP_Y / 2, 252, 282),
                box(-600, 600, -TOP_Y / 2, TOP_Y / 2, 1, 26))
    put(n, "steel", cut(body, opening(-50, 400), join(*[cyl(x, 0, 100, 27, 400) for x in (-PIN_X, PIN_X)])))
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


def rollers(n, x0, x1, floor, legs):  # rol line tetap dari x0 sampai x1, kaki di x pada legs
    for s in (-1, 1):
        put(n, "steel", *[cyl(x, s * ROLL_Y - 70, -ROLL_R - 2, ROLL_R, 140, "y", 20) for x in range(x0 + 25, x1 - 24, ROLL_P)])
        put(n, "cream", box(x0, x1, s * 475, s * 505, -150, -20, 3), box(x0, x1, s * 300, s * 330, -150, -20, 3))
        for x in legs:
            put(n, "cream", box(x - 40, x + 40, s * 300, s * 505, floor, -151, 3), cbox(x, s * 402, floor + 7, 160, 260, 14))


def sand(z0, z1):
    return prism(rrect(IN_X - 2 * SAND_TOL, IN_Y - 2 * SAND_TOL, IN_R - SAND_TOL), z0, z1)


def pocket(x0, x1, y0, y1, depth, top=FLASK_H, d=8):  # rongga dari muka atas: dasar di FLASK_H - depth, tembus sampai top
    return loft([(FLASK_H - depth, [(x0 + d, y0 + d), (x1 - d, y0 + d), (x1 - d, y1 - d), (x0 + d, y1 - d)]), (top + 2, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])])


def drag_up(top=FLASK_H):  # pasir drag, rongga + lubang baut di muka atas
    return cut(sand(0, top), fuse(pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, DRAG_D, top),
                                  *[turn([(54, FLASK_H - DRAG_D - 50), (60, FLASK_H - DRAG_D + 2)], (x, -10, 0), seg=28) for x in BORES]))


def cope_up(top=FLASK_H):  # pasir cope sesudah dibalik di Drill: rongga + saluran di atas, cawan tuang di muka bawah, sprue tembus
    x = -CUP_X
    return cut(sand(0, top), pocket(-CAV_X, CAV_X, CAV_Y0, CAV_Y1, COPE_D, top), pocket(CAV_X - 10, 455, -32, 32, RUNNER_Z, top, 3),
               turn([(CUP_R0, -20), (CUP_R0, 0), (CUP_R1, CUP_D)], (x, 0, 0), seg=36),
               cyl(x, 0, CUP_D - 10, SPRUE_R, FLASK_H - RUNNER_Z - CUP_D + 20, seg=32))
