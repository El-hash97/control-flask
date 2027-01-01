# Alat bersama skrip model mesin (mould_mc.py, f_closing.py). Target: Blender 5.2 LTS, Python 3.13.
# Semua angka dalam mm dan dikali MM saat vertex dibuat (1 unit Blender = 1 meter). Z = atas, -Y = sisi operator.
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

assert bpy.app.version[:2] == (5, 2), f"skrip ini untuk Blender 5.2, bukan {bpy.app.version_string}"
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[argv.index("--out") + 1] if "--out" in argv else "."
MM = 0.001
CUT_Y = 0.3  # bidang penampang; bukan 0 supaya tidak lewat tepat di titik silinder

# ---------- material: warna linear, metallic, roughness
MATS = {
    "cream": ((.66, .64, .55), 0, .55), "white": ((.84, .84, .80), 0, .5), "yellow": ((.95, .50, .02), 0, .45),
    "black": ((.025, .028, .032), 0, .5), "cast": ((.115, .15, .19), .1, .55), "steel": ((.40, .42, .44), .75, .42),
    "dark": ((.12, .13, .145), .5, .5), "chrome": ((.78, .80, .82), 1, .16), "bronze": ((.62, .33, .08), .7, .35),
    "sand": ((.060, .068, .078), 0, 1), "orange": ((.90, .22, .03), 0, .45), "blue": ((.02, .17, .52), 0, .4),
    "red": ((.75, .03, .02), 0, .4), "green": ((.03, .40, .13), 0, .4), "rubber": ((.035, .035, .04), 0, .8),
    "floor": ((.80, .79, .74), 0, .9), "glass": ((.72, .80, .83), 0, .12), "screen": ((.01, .03, .05), 0, .25),
    "lamp_r": ((.55, .03, .02), 0, .3), "lamp_y": ((.65, .38, .03), 0, .3), "lamp_g": ((.03, .42, .12), 0, .3), "lamp_w": ((.80, .78, .70), 0, .3),
    "cut_steel": ((.60, .10, .06), 0, .8), "cut_sand": ((.17, .19, .215), 0, 1), "cut_bronze": ((.90, .52, .14), 0, .7),
    "core_sand": ((.42, .20, .07), 0, 1), "cut_core": ((.75, .42, .18), 0, 1),
    "plate": ((.45, .43, .39), .2, .6),
    "ladle": ((.30, .29, .27), .3, .7), "lamp_melt": ((.95, .32, .04), 0, .35),  # lamp_*: mesh sendiri, menyala di animasi
}
CUT = {"sand": "cut_sand", "bronze": "cut_bronze", "chrome": "chrome", "core_sand": "cut_core", "lamp_melt": "lamp_melt"}  # warna muka potong; lainnya cut_steel. Poros tidak diarsir


# ---------- bentuk dasar: tiap fungsi mengembalikan satu solid bmesh
def solid(verts, faces):
    bm = bmesh.new()
    vs = [bm.verts.new(Vector(v) * MM) for v in verts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def box(x0, x1, y0, y1, z0, z1, b=0):
    (x0, x1), (y0, y1), (z0, z1) = sorted((x0, x1)), sorted((y0, y1)), sorted((z0, z1))
    bm = solid([(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))],
               [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    if b:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b * MM, offset_type="OFFSET", segments=1, affect="EDGES", clamp_overlap=True)
    return bm


def cbox(x, y, z, sx, sy, sz, b=0):
    return box(x - sx / 2, x + sx / 2, y - sy / 2, y + sy / 2, z - sz / 2, z + sz / 2, b)


def loft(rings):  # [(z, [(x, y), ...]), ...] jumlah titik sama
    n = len(rings[0][1])
    vs = [(x, y, z) for z, r in rings for x, y in r]
    fs = [tuple(range(n)), tuple(range(len(vs) - n, len(vs)))]
    for a in range(0, len(vs) - n, n):
        fs += [(a + i, a + (i + 1) % n, a + n + (i + 1) % n, a + n + i) for i in range(n)]
    return solid(vs, fs)


def rrect(sx, sy, r, seg=6, cx=0, cy=0):
    pts = []
    for k, (ux, uy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for i in range(seg + 1):
            a = math.radians(90 * k + 90 * i / seg)
            pts.append((cx + ux * (sx / 2 - r) + r * math.cos(a), cy + uy * (sy / 2 - r) + r * math.sin(a)))
    return pts


def prism(pts, z0, z1):
    return loft([(z0, pts), (z1, pts)])


AXIS = {"z": Matrix.Identity(4), "x": Matrix.Rotation(math.pi / 2, 4, "Y"), "y": Matrix.Rotation(-math.pi / 2, 4, "X")}


def turn(profile, at=(0, 0, 0), axis="z", seg=24):  # profile [(r, z), ...] dari bawah ke atas, r > 0
    bm = loft([(z, [(r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg)) for i in range(seg)]) for r, z in profile])
    bm.transform(Matrix.Translation(Vector(at) * MM) @ AXIS[axis])
    return bm


def cyl(x, y, z, r, h, axis="z", seg=24, b=0):  # (x, y, z) = pusat dasar, memanjang ke +axis
    return turn([(r - b, 0), (r, b), (r, h - b), (r - b, h)] if b else [(r, 0), (r, h)], (x, y, z), axis, seg)


def tube(path, r, seg=8):  # selang/pipa lewat titik-titik (Catmull-Rom)
    P = [Vector(p) for p in path]
    pts = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(6):
            t = k / 6
            pts.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    pts.append(P[-1])
    up, vs = None, []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        up = d.orthogonal().normalized() if up is None else (up - d * up.dot(d)).normalized()
        s = d.cross(up)
        vs += [tuple(p + r * (math.cos(2 * math.pi * k / seg) * up + math.sin(2 * math.pi * k / seg) * s)) for k in range(seg)]
    fs = [tuple(range(seg)), tuple(range(len(vs) - seg, len(vs)))]
    for a in range(0, len(vs) - seg, seg):
        fs += [(a + i, a + (i + 1) % seg, a + seg + (i + 1) % seg, a + seg + i) for i in range(seg)]
    return solid(vs, fs)


def boolean(a, others, op):  # solver EXACT, hasil dibaca dari depsgraph (tanpa modifier_apply)
    tmp = []
    for bm in (a, *others):
        me = bpy.data.meshes.new("tmp")
        bm.to_mesh(me)
        ob = bpy.data.objects.new("tmp", me)
        bpy.context.scene.collection.objects.link(ob)
        tmp.append(ob)
    for o in tmp[1:]:
        md = tmp[0].modifiers.new("bool", "BOOLEAN")
        md.operation, md.solver, md.object = op, "EXACT", o
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    ev = tmp[0].evaluated_get(dg)
    out = bmesh.new()
    out.from_mesh(ev.to_mesh())
    ev.to_mesh_clear()
    for o in tmp:
        me = o.data
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(out, verts=out.verts, dist=1e-6)
    bmesh.ops.dissolve_degenerate(out, edges=out.edges, dist=1e-6)
    return out


def cut(a, *others):
    return boolean(a, others, "DIFFERENCE")


def fuse(a, *others):
    return boolean(a, others, "UNION")


def join(*bms):  # gabung tanpa boolean (solid yang tidak saling menyentuh)
    out = bmesh.new()
    for b in bms:
        me = bpy.data.meshes.new("tmp")
        b.to_mesh(me)
        out.from_mesh(me)
        bpy.data.meshes.remove(me)
    return out


PARTS = {}  # nama node -> [(solid, material)]


def put(node, mat, *bms):
    PARTS.setdefault(node, []).extend((b, mat) for b in bms)


def bolts(node, pts, r=11, h=10, axis="z"):  # kepala baut segi enam
    put(node, "chrome", *[cyl(*p, r, h, axis, 6) for p in pts])


CAPS = []  # muka potong semua halves(): normal (nx, ny) dan nx*x + ny*y = c (mm)


def plane_front(y):  # poligon yang dibuang di depan bidang y
    return [(-4000, -4000), (4000, -4000), (4000, y), (-4000, y)]


def halves(*names, front=None):  # belahan untuk adegan penampang: node <nama>_cut. front = poligon XY (CCW) yang dibuang, bawaan y<CUT_Y
    front = front or plane_front(CUT_Y)
    for (ax, ay), (bx, by) in zip(front, front[1:] + front[:1]):  # muka sisa potongan menghadap ke dalam poligon yang dibuang
        n = Vector((ay - by, bx - ax)).normalized()
        CAPS.append((n.x, n.y, n.x * ax + n.y * ay))
    F = prism(front, -3000, 4000)
    for src in names:
        for bm, m in PARTS[src]:
            c = cut(bm, F)
            if c.verts:
                put(src + "_cut", m, c)


# ---------- census: tiap solid harus tertutup, searah, tanpa sisa, dan bervolume positif
def census(bm):
    return dict(nonmanifold=sum(not e.is_manifold for e in bm.edges), flipped=sum(e.is_manifold and not e.is_contiguous for e in bm.edges),
                loose=sum(not v.link_faces for v in bm.verts), degenerate=sum(f.calc_area() <= 1e-10 for f in bm.faces), inverted=int(bm.calc_volume(signed=True) <= 0))


def check_census():
    bad = [(n, k, m, c) for n, L in PARTS.items() for k, (bm, m) in enumerate(L) if any((c := census(bm)).values())]
    assert not bad, "census gagal:\n" + "\n".join(map(str, bad))


# ---------- jarak bebas antar bagian bergerak, sepanjang lintasannya
def tree(n, dx=0, dy=0, dz=0, rot_y=0, pivot=(0, 0, 0)):  # "s_" = semua bagian diam; rot_y = putar (rad) pada sumbu Y lewat pivot
    bm = join(*[b for k, L in PARTS.items() if k == n or (n == "s_" and k.startswith(n)) for b, _ in L])
    bmesh.ops.triangulate(bm, faces=bm.faces)  # muka cekung berlubang (flens, pasir berongga) harus dipecah benar, bukan kipas
    p = Vector(pivot) * MM
    bm.transform(Matrix.Translation(Vector((dx, dy, dz)) * MM + p) @ Matrix.Rotation(rot_y, 4, "Y") @ Matrix.Translation(-p))
    return BVHTree.FromBMesh(bm, epsilon=0)


hits = []


def clear(label, a, b):
    n = len(a.overlap(b))
    if n:
        hits.append(f"{label}: {n} pasang muka")


# ---------- objek + ekspor
def make_objects():
    mats = {}
    for n, (c, me, ro) in MATS.items():
        m = mats[n] = bpy.data.materials.new(n)
        m.use_backface_culling = True
        b = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value = (*c, 1)
        b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = me, ro
        m.diffuse_color, m.metallic, m.roughness = (*c, 1), me, ro
        if n == "glass":
            b.inputs["Alpha"].default_value = .16
            m.diffuse_color = (*c, .16)
            m.surface_render_method = "BLENDED"

    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    objs, tris = {}, 0
    for n, L in PARTS.items():
        used, out = [], bmesh.new()
        for bm, m in L:
            cap = CUT.get(m, "cut_steel") if n.endswith("_cut") else m
            used += [q for q in dict.fromkeys((m, cap)) if q not in used]
            for f in bm.faces:
                p = f.calc_center_median() / MM
                capped = cap != m and any(f.normal.x * nx + f.normal.y * ny > .999 and abs(p.x * nx + p.y * ny - c) < 1e-3 for nx, ny, c in CAPS)
                f.material_index, f.smooth = used.index(cap if capped else m), True
            me = bpy.data.meshes.new("tmp")
            bm.to_mesh(me)
            out.from_mesh(me)
            bpy.data.meshes.remove(me)
        bmesh.ops.triangulate(out, faces=out.faces)
        tris += len(out.faces)
        me = bpy.data.meshes.new(n)
        for q in used:
            me.materials.append(mats[q])
        out.to_mesh(me)
        me.set_sharp_from_angle(angle=math.radians(32))
        objs[n] = bpy.data.objects.new(n, me)
        bpy.context.scene.collection.objects.link(objs[n])
    return objs, tris


def export_glb(path):  # satu-satunya operator selain render: exporter tidak punya API data
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_extras=True, export_texcoords=False,
                              export_animations=False, export_cameras=False, export_lights=False, export_apply=False)


# ---------- lembar 6 tampak (untuk menilai proporsi, bukan topologi)
def sheet(objs, keep, shows, scale=5.6, center_z=.6):  # keep = node yang tampil di tempatnya; shows = [(node, x, y, z, rot_y)] salinan
    sc = bpy.context.scene
    for n in objs:
        objs[n].hide_render = not n.startswith("s_") and n not in keep
    for n, x, y, z, *r in shows:
        o = objs[n].copy()
        sc.collection.objects.link(o)
        o.location, o.hide_render = Vector((x, y, z)) * MM, False
        if r:
            o.rotation_euler = (0, r[0], 0)
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light, sh.color_type, sh.show_cavity, sh.show_object_outline, sh.background_type = "STUDIO", "MATERIAL", True, True, "WORLD"
    sc.world = bpy.data.worlds.new("w")
    sc.world.color = (1, 1, 1)
    sc.view_settings.view_transform = "Standard"
    sc.render.resolution_x, sc.render.resolution_y = 900, 700
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type, cam.data.ortho_scale, cam.data.clip_end = "ORTHO", scale, 100
    sc.collection.objects.link(cam)
    sc.camera = cam
    for i, d in enumerate(((0, -1, 0), (0, 1, 0), (-1, 0, 0), (1, 0, 0), (0, -.001, 1), (.75, -1, .62))):
        v = Vector(d).normalized()
        cam.location = Vector((0, 0, center_z)) + v * 12
        cam.rotation_euler = (-v).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = f"{OUT}/sheet{i}.png"
        bpy.ops.render.render(write_still=True)
