"""Cars with real bodywork: a coarse cage per style, smoothed by subdivision, wheel arches cut out of it."""
import math
import bpy, bmesh
from mathutils import Vector
from fastlib import *

# Each cage is a row of cross-sections from tail to nose:
#   x, half width, floor, beltline, top, half width of the top, side, roof
# side / roof name what fills the span up to the next section: P paint, G glass.
STYLES = {
    "sedan": dict(wr=0.335, ax=(-1.42, 1.42), sill=0.19, rows=[
        (-2.36, 0.70, 0.46, 0.78, 0.84, 0.60, "P", "P"), (-2.31, 0.82, 0.32, 0.90, 0.99, 0.72, "P", "P"), (-2.12, 0.885, 0.23, 0.945, 1.035, 0.76, "P", "P"),
        (-1.66, 0.91, 0.20, 0.95, 1.045, 0.74, "P", "G"), (-0.98, 0.92, 0.19, 0.95, 1.36, 0.60, "P", "P"), (-0.84, 0.92, 0.19, 0.945, 1.405, 0.60, "G", "P"),
        (-0.08, 0.92, 0.19, 0.935, 1.45, 0.61, "P", "P"), (0.0, 0.92, 0.19, 0.935, 1.45, 0.61, "G", "P"), (0.48, 0.92, 0.19, 0.925, 1.415, 0.60, "G", "G"),
        (1.34, 0.915, 0.19, 0.89, 0.955, 0.74, "P", "P"), (1.5, 0.91, 0.19, 0.87, 0.93, 0.74, "P", "P"), (1.98, 0.88, 0.20, 0.79, 0.855, 0.72, "P", "P"), (2.27, 0.80, 0.24, 0.67, 0.73, 0.66, "P", "P"), (2.36, 0.66, 0.34, 0.56, 0.60, 0.54, "P", "P")]),
    "suv": dict(wr=0.4, ax=(-1.42, 1.46), sill=0.27, rows=[
        (-2.44, 0.78, 0.48, 0.98, 1.10, 0.70, "P", "P"), (-2.40, 0.90, 0.34, 1.08, 1.22, 0.76, "P", "G"), (-2.22, 0.955, 0.28, 1.11, 1.66, 0.70, "P", "P"),
        (-2.06, 0.965, 0.27, 1.11, 1.76, 0.70, "G", "P"), (-1.28, 0.97, 0.27, 1.10, 1.81, 0.71, "P", "P"), (-1.18, 0.97, 0.27, 1.10, 1.81, 0.71, "G", "P"),
        (-0.2, 0.97, 0.27, 1.09, 1.82, 0.71, "P", "P"), (-0.11, 0.97, 0.27, 1.09, 1.82, 0.71, "G", "P"), (0.62, 0.97, 0.27, 1.08, 1.775, 0.70, "G", "G"),
        (1.22, 0.965, 0.27, 1.06, 1.13, 0.80, "P", "P"), (1.38, 0.96, 0.27, 1.05, 1.115, 0.80, "P", "P"), (2.02, 0.94, 0.28, 1.00, 1.065, 0.79, "P", "P"), (2.36, 0.88, 0.34, 0.88, 0.96, 0.74, "P", "P"), (2.45, 0.78, 0.46, 0.74, 0.80, 0.68, "P", "P")]),
    "van": dict(wr=0.355, ax=(-1.62, 1.6), sill=0.25, rows=[
        (-2.62, 0.84, 0.46, 1.06, 1.16, 0.76, "P", "P"), (-2.59, 0.92, 0.32, 1.12, 1.30, 0.80, "P", "G"), (-2.50, 0.965, 0.27, 1.14, 1.86, 0.78, "P", "P"),
        (-2.34, 0.975, 0.25, 1.14, 2.03, 0.78, "G", "P"), (-1.32, 0.98, 0.25, 1.13, 2.08, 0.79, "P", "P"), (-1.22, 0.98, 0.25, 1.13, 2.08, 0.79, "G", "P"), (-0.12, 0.98, 0.25, 1.13, 2.09, 0.79, "P", "P"), (-0.02, 0.98, 0.25, 1.13, 2.09, 0.79, "G", "P"),
        (0.92, 0.98, 0.25, 1.11, 2.06, 0.78, "P", "P"), (1.01, 0.98, 0.25, 1.11, 2.055, 0.78, "G", "P"), (1.34, 0.975, 0.25, 1.10, 2.0, 0.76, "G", "G"),
        (2.06, 0.96, 0.26, 1.04, 1.16, 0.80, "P", "P"), (2.2, 0.95, 0.27, 1.01, 1.10, 0.79, "P", "P"), (2.52, 0.90, 0.32, 0.86, 0.94, 0.75, "P", "P"), (2.62, 0.80, 0.42, 0.72, 0.78, 0.68, "P", "P")]),
    "pickup": dict(wr=0.4, ax=(-1.72, 1.62), sill=0.3, rows=[
        (-2.68, 0.88, 0.52, 1.06, 1.10, 0.84, "P", "P"), (-2.65, 0.95, 0.42, 1.12, 1.17, 0.88, "P", "P"), (-2.5, 0.965, 0.36, 1.13, 1.18, 0.88, "P", "P"),
        (-1.0, 0.97, 0.30, 1.12, 1.17, 0.88, "P", "P"), (-0.82, 0.97, 0.30, 1.12, 1.17, 0.88, "P", "G"), (-0.66, 0.97, 0.30, 1.12, 1.72, 0.70, "P", "P"),
        (-0.56, 0.97, 0.30, 1.12, 1.79, 0.70, "G", "P"), (0.10, 0.97, 0.30, 1.11, 1.82, 0.71, "P", "P"), (0.19, 0.97, 0.30, 1.11, 1.82, 0.71, "G", "P"), (0.72, 0.97, 0.30, 1.10, 1.775, 0.70, "G", "G"),
        (1.36, 0.965, 0.30, 1.08, 1.15, 0.80, "P", "P"), (1.52, 0.96, 0.30, 1.07, 1.135, 0.80, "P", "P"), (2.24, 0.94, 0.31, 1.02, 1.08, 0.79, "P", "P"), (2.56, 0.88, 0.38, 0.90, 0.97, 0.74, "P", "P"), (2.66, 0.78, 0.50, 0.76, 0.82, 0.68, "P", "P")]),
}
CACHE = {}
PAINT, GLASS, TRIM, HEAD, TAIL = 0, 1, 2, 3, 4


def _ring(r):
    x, w, z0, belt, top, tw = r[:6]
    h = belt - z0
    up = top - belt
    pts = [(0, z0), (w * 0.86, z0), (w * 0.965, z0 + 0.05), (w * 0.985, z0 + 0.15), (w, z0 + h * 0.52), (w * 0.985, belt - 0.085), (w * 0.955, belt),
           (tw + 0.045, top - min(0.05, up * 0.4)), (tw - 0.05, top), (tw * 0.5, top + 0.018), (0, top + 0.024)]
    return [(x, y, z) for y, z in pts]


def _body(style):
    if style in CACHE:
        return CACHE[style]
    s = STYLES[style]
    rows = s["rows"]
    half = [_ring(r) for r in rows]
    K = len(half[0])
    verts, faces, mats = [], [], []
    idx = []
    for ring in half:
        a = []
        for x, y, z in ring:
            a.append(len(verts))
            verts.append((x, y, z))
        b = [a[0]] + [None] * (K - 2) + [a[-1]]
        for k in range(1, K - 1):
            b[k] = len(verts)
            verts.append((ring[k][0], -ring[k][1], ring[k][2]))
        idx.append((a, b))
    for i in range(len(rows) - 1):
        side, roof = rows[i][6], rows[i][7]
        for s_, (p, q) in enumerate(((idx[i][0], idx[i + 1][0]), (idx[i][1], idx[i + 1][1]))):
            for k in range(K - 1):
                f = [p[k], q[k], q[k + 1], p[k + 1]]
                if s_ == 1:
                    f.reverse()
                faces.append(f)
                mats.append(TRIM if k < 3 else GLASS if (k == 6 and side == "G") or (k >= 8 and roof == "G") else TAIL if k == 5 and i < 2 else HEAD if k == 5 and i >= len(rows) - 3 else PAINT)
    for end, flip in ((0, False), (len(rows) - 1, True)):
        a, b = idx[end]
        for k in range(K - 1):
            f = [a[k], a[k + 1], b[k + 1], b[k]]
            f = [v for n, v in enumerate(f) if v not in f[:n]]
            if flip:
                f.reverse()
            faces.append(f)
            mats.append(TRIM if k < 3 else (HEAD if end else TAIL) if k in (4, 5) else PAINT)
    me = bpy.data.meshes.new("cage")
    me.from_pydata(verts, [], faces)
    for n in ("p", "g", "t", "h", "r"):
        me.materials.append(bpy.data.materials.get("cage_" + n) or bpy.data.materials.new("cage_" + n))
    me.polygons.foreach_set("material_index", mats)
    ob = bpy.data.objects.new("cage", me)
    bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    cr = bm.edges.layers.float.get("crease_edge") or bm.edges.layers.float.new("crease_edge")
    for e in bm.edges:
        m_ = {f.material_index for f in e.link_faces}
        if GLASS in m_ and len(m_) > 1:
            e[cr] = 1.0           # crisp window edges
        elif TRIM in m_ and PAINT in m_:
            e[cr] = 0.55
        elif all(abs(v.co.y) > 0.6 for v in e.verts) and abs(e.verts[0].co.z - e.verts[1].co.z) < 0.09 and abs(e.verts[0].co.x - e.verts[1].co.x) > 0.03:
            ks = [f for f in e.link_faces]
            if len(ks) == 2 and ks[0].normal.angle(ks[1].normal, 0) > 0.42:
                e[cr] = 0.45      # shoulder line
    vc = bm.verts.layers.float.get("crease_vert") or bm.verts.layers.float.new("crease_vert")
    for v in bm.verts:              # and corners that stay corners
        n = sum(f.material_index == GLASS for f in v.link_faces)
        if n == 1:
            v[vc] = 0.72
    bm.to_mesh(me)
    bm.free()
    sub = ob.modifiers.new("s", "SUBSURF")
    sub.levels = sub.render_levels = 2
    # wheel arches
    r = s["wr"] * 1.17
    for n, ax in enumerate(s["ax"]):
        for sy in (-1, 1):
            cm = bpy.data.meshes.new("cut")
            b2 = bmesh.new()
            bmesh.ops.create_cone(b2, cap_ends=True, segments=28, radius1=r, radius2=r, depth=0.5)
            b2.to_mesh(cm)
            b2.free()
            for mt in me.materials:
                cm.materials.append(mt)
            cm.polygons.foreach_set("material_index", [TRIM] * len(cm.polygons))
            co = bpy.data.objects.new("cut", cm)
            co.rotation_euler = (math.radians(90), 0, 0)
            co.location = (ax, sy * (0.92 - 0.02), s["wr"] + 0.01)
            co.hide_render = True
            bpy.context.scene.collection.objects.link(co)
            mo = ob.modifiers.new("b", "BOOLEAN")
            mo.operation = "DIFFERENCE"
            mo.solver = "EXACT"
            mo.object = co
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    em = ev.to_mesh()
    V = [tuple(v.co) for v in em.vertices]
    out = {k: [] for k in range(5)}
    x0, x1 = rows[0][0], rows[-1][0]
    for p in em.polygons:
        k, c = min(p.material_index, 4), p.center
        # lamps wrap the corners of the shell; between them the nose carries the grille and the tail stays painted
        if k == HEAD:
            wide = abs(c.y) > 0.36
            hi = c.z > rows[-1][3] - 0.10
            k = HEAD if wide and hi and c.x > x1 - 0.30 else TRIM if not wide and c.x > x1 - 0.12 else PAINT
        elif k == TAIL:
            k = TAIL if abs(c.y) > 0.36 and c.z > rows[0][3] - 0.10 and c.x < x0 + 0.26 else PAINT
        out[k].append(list(p.vertices))
    ev.to_mesh_clear()
    for o in [o for o in bpy.data.objects if o.name.startswith(("cage", "cut"))]:
        bpy.data.objects.remove(o)
    res = []
    for k in range(5):
        used, remap = [], {}
        fs = []
        for f in out[k]:
            g = []
            for v in f:
                if v not in remap:
                    remap[v] = len(used)
                    used.append(V[v])
                g.append(remap[v])
            fs.append(g)
        res.append((used, fs))
    CACHE[style] = res
    return res


def _wheel(G, m, rim, wr, cx, sy, yo):
    """Tyre with a rounded shoulder, dished five-spoke rim, disc behind it. yo = outer face."""
    w = 0.235
    n = 26
    prof = [(wr * 0.66, 0.012), (wr * 0.72, 0.0), (wr * 0.93, 0.004), (wr * 0.985, 0.03), (wr, 0.06), (wr, w - 0.05), (wr * 0.95, w)]
    v, f = [], []
    for i in range(n):
        a = i / n * 2 * math.pi
        for r, d in prof:
            v.append((cx + math.cos(a) * r, sy * (yo - d), wr + math.sin(a) * r))
    P = len(prof)
    for i in range(n):
        j = (i + 1) % n
        for k in range(P - 1):
            q = [i * P + k, i * P + k + 1, j * P + k + 1, j * P + k]
            f.append(q if sy > 0 else q[::-1])
    G.add_raw(m["rubber"], v, f)
    v, f = [], []
    prof = [(wr * 0.7, 0.008), (wr * 0.64, 0.016), (wr * 0.6, 0.09)]
    for i in range(n):
        a = i / n * 2 * math.pi
        for r, d in prof:
            v.append((cx + math.cos(a) * r, sy * (yo - d), wr + math.sin(a) * r))
    for i in range(n):
        j = (i + 1) % n
        for k in range(2):
            q = [i * 3 + k, j * 3 + k, j * 3 + k + 1, i * 3 + k + 1]
            f.append(q if sy < 0 else q[::-1])
    G.add_raw(rim, v, f)
    G.cyl(m["plastic_dark"], wr * 0.6, 0.01, at=(cx, sy * (yo - 0.1), wr), axis="y", seg=20)
    G.cyl(rim, wr * 0.17, 0.05, at=(cx, sy * (yo - 0.03), wr), axis="y", seg=12)
    for i in range(5):
        a = i / 5 * 2 * math.pi + 0.3
        for da in (-0.13, 0.13):
            c, s_ = math.cos(a + da), math.sin(a + da)
            t = (-s_, c)
            r0, r1, h0, h1 = wr * 0.12, wr * 0.63, 0.022, 0.03
            pts = []
            for r, h, d in ((r0, h0, 0.02), (r1, h1 * 0.8, 0.03)):
                for sgn in (-1, 1):
                    pts.append((cx + c * r + t[0] * h * sgn, sy * (yo - d), wr + s_ * r + t[1] * h * sgn))
            back = [(p[0], p[1] - sy * 0.035, p[2]) for p in pts]
            q = [[0, 1, 3, 2], [0, 2, 6, 4], [1, 5, 7, 3]]
            G.add_raw(rim, pts + back, [x if sy < 0 else x[::-1] for x in q])


def car(G, m, style="sedan", paint=None, lights=True):
    """Car centred on the local origin, wheels on z = 0, nose towards +X."""
    s = STYLES[style]
    rows = s["rows"]
    paint = paint or M("carpaint_silver", "#b9bec4", rough=0.3, metal=0.6)
    rim = M("rim", "#a4a9af", rough=0.25, metal=0.85)
    chrome = M("car_chrome", "#c8ccd0", rough=0.12, metal=1.0)
    trim = m["plastic_dark"]
    glass = m["glass_dark"]
    for (v, f), mat in zip(_body(style), (paint, glass, trim, m["head"] if lights else glass, m["tail"] if lights else trim)):
        if f:
            G.add_raw(mat, v, f)
    x0, x1 = rows[0][0], rows[-1][0]
    W = max(r[1] for r in rows)
    belt = rows[-3][3]
    # nose: grille, lower intake, plate, lamps wrapped round the corners
    nose, tail = rows[-1], rows[0]
    zg = (nose[2] + nose[3]) / 2 + 0.02
    G.box(chrome, (0.012, 0.62, 0.012), at=(x1 - 0.012, 0, zg + 0.075))
    G.box(trim, (0.1, W * 1.1, 0.08), at=(x1 - 0.1, 0, nose[2] - 0.02), bevel=0.02)
    G.box(m["white_paint"] if "white_paint" in m else chrome, (0.012, 0.5, 0.11), at=(x1 - 0.004, 0, zg - 0.11))
    for sy in (-1, 1):
        # mirrors, handles
        mx = next(r[0] for r in rows[::-1] if r[4] - r[3] > 0.3) + 0.42
        zb = rows[len(rows) // 2][3]
        G.box(paint, (0.12, 0.2, 0.13), at=(mx, sy * (W + 0.08), zb + 0.09), rot=(0, 0, sy * 8), bevel=0.04)
        G.box(trim, (0.05, 0.1, 0.03), at=(mx + 0.02, sy * (W - 0.02), zb + 0.05))
        for r in [r for r in rows if r[6] == "G"][-3:]:
            G.box(chrome, (0.15, 0.02, 0.022), at=(r[0] + 0.16, sy * (W * 0.985 + 0.008), zb - 0.13), bevel=0.006)
    if lights:
        G.box(m["tail"], (0.03, W * 1.1, 0.018), at=(x0 + 0.012, 0, tail[3] + 0.01))
    G.box(trim, (0.1, W * 1.3, 0.13), at=(x0 + 0.055, 0, tail[2] - 0.02), bevel=0.03)
    G.box(m["white_paint"] if "white_paint" in m else chrome, (0.012, 0.5, 0.11), at=(x0 - 0.002, 0, (tail[2] + tail[3]) / 2 + 0.02))
    if style == "suv":
        for sy in (-1, 1):
            G.box(chrome, (2.3, 0.03, 0.025), at=(-0.75, sy * 0.66, 1.865))
    if style == "pickup":
        G.box(trim, (1.6, 1.56, 0.03), at=(-1.78, 0, 1.2), bevel=0.01)
    for ax in s["ax"]:
        for sy in (-1, 1):
            _wheel(G, m, rim, s["wr"], ax, sy, W + 0.005)
    return dict(L=x1 - x0, W=W * 2)
