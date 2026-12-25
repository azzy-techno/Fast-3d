"""Shared scaffolding for the service-floor exhibits.

An exhibit script does:
    G, m = begin("loop")                  # which plan the level uses, see LAYOUTS
    bay(G, "rmu", old=(-2.6, 6.6))        # opens a round stage; everything after it stands on that stage
    ... build equipment around (old x, old y), using Z for the top of the stage ...
    station(G, "rmu", hotspot)            # the stop: camera, guide and hotspot, relative to the stage
    ...
    finish(G, "electrical")
Moving parts: `with part(G, "lid", pivot, move=(0, 0, 0.8)):` slides or turns while the visitor is at the stop.
Run:  blender -b --factory-startup -P tools/blender/ex_<id>.py -- [--preview] [--nobake] [--fast] [--still]
"""
import sys, os, json, math
from fastlib import *
import kit, eq, building as B, gallery as GA

_state = {}
Z = 0.18          # top of a stage
R = 2.1           # its usual radius


def _face(p, f):
    return math.degrees(math.atan2(-(f[0] - p[0]), f[1] - p[1]))


_SF = (8.2, 11.6)
# slot: (x, y, facing in degrees, sideways offset of the camera). A stage's front is its local +Y.
LAYOUTS = {
    # a circuit: along the window, across the end, back along the media wall
    "loop": dict(slots=[(0.3, 3.3, 0, 1.6), (7.3, 3.3, 0, 1.6), (15.2, 7.3, 90, -0.5), (10.7, 11.25, 180, 1.6), (4.1, 11.25, 180, 1.6)],
                 overview=((-7.2, 8.7, 3.2), (7.0, 6.9, 1.0), 56), via={}),
    # an open fan: the first stage greets the lift, the next three curve round the visitor, the last closes the ring
    "sweep": dict(slots=[(-0.1, 4.5, 27, 1.6)] + [(x, y, _face((x, y), _SF), 1.6) for x, y in ((5.6, 3.1), (11.1, 3.1), (16.0, 6.7))] + [(9.4, 11.25, 180, 1.6)],
                  overview=((-7.2, 8.7, 3.2), (7.0, 6.9, 1.0), 56), via={}),
    # stepping stones: near, far, near, far down the hall
    "stagger": dict(slots=[(-0.9, 4.3, 8, 1.7), (3.6, 7.3, 8, 1.7), (8.1, 4.3, 8, 1.7), (12.5, 7.3, 8, 1.7), (16.6, 3.9, 14, 1.2)],
                    overview=((-7.2, 8.7, 3.2), (7.0, 6.9, 1.0), 56),
                    via={"end": [((8.0, 12.2, 1.8), (-1.0, 12.0, 1.6))]}),
}


def begin(layout="loop"):
    reset_scene()
    m = eq.emats(kit.mats())
    G = Geo()
    GA.gallery(G, m)
    _state.update(G=G, m=m, n_shell_markers=len(G.markers), shots=[], stages=[], layout=LAYOUTS[layout], bay=None)
    return G, m


def spin(axis, speed):
    """Spin property for a pivot group, in the node's own three.js axes: [x, y, z, rad/s]."""
    v = {"x": (1, 0, 0), "y": (0, 0, -1), "z": (0, 1, 0)}[axis]
    return [v[0], v[1], v[2], speed]


def flow(G, id, pts, speed=2.0, color="#27a8ee", count=None, size=0.18):
    """A path that the engine animates with moving light pulses (power, water, data...)."""
    flat = []
    for p in pts:
        w = G.world(p)
        flat += [round(w.x, 3), round(w.z, 3), round(-w.y, 3)]
    G.marker("flow", id, pts[0], pts=flat, speed=speed, color=color, count=count or max(3, int(len(pts) * 1.5)), size=size)


def part(G, name, pivot, move=None, turn=None, delay=0.0, bake="vc", **props):
    """A piece that opens while the visitor is at this stop: `move` slides it (metres), `turn` = (axis, degrees)."""
    if move:
        k = _state["bay"]["s"]
        props["move"] = [move[0] * k, move[2] * k, -move[1] * k]
    if turn:
        v = {"x": (1, 0, 0), "y": (0, 0, -1), "z": (0, 1, 0)}[turn[0]]
        props["turn"] = [v[0], v[1], v[2], math.radians(turn[1])]
    if move or turn:
        props["bay"] = _state["bay"]["i"]
        props["delay"] = delay
    return G.group(name, bake=bake, pivot=pivot, **props)


def _stage(G, m, r, h):
    """Round exhibition stage: brushed rim, dark deck with an inlaid light line and a dial of small ticks."""
    rim = M("stage_rim", "#c4c8cc", rough=0.3, metal=0.75)
    deck = M("stage_deck", "#343a42", rough=0.3, metal=0.25)
    n = max(4, int(r / 0.3))
    prof = [(0.0, h)] + [((r - 0.2) * k / n, h) for k in range(1, n + 1)]
    G.lathe(deck, prof, seg=72)
    G.lathe(rim, [(r - 0.2, h), (r - 0.05, h), (r, h - 0.05), (r, 0.06), (r - 0.07, 0.0)], seg=72)
    for k in range(72):
        a = math.radians(k * 5)
        L = 0.11 if k % 6 == 0 else 0.055
        G.box(rim, (L, 0.008, 0.004), at=(math.cos(a) * (r - 0.36 - L / 2 + 0.05), math.sin(a) * (r - 0.36 - L / 2 + 0.05), h + 0.001), rot=(0, 0, k * 5))
    with G.group("stage_light", bake="none"):
        G.lathe(m["accent"], [(r - 0.24, h + 0.003), (r - 0.205, h + 0.003)], seg=72)
        G.lathe(m["accent"], [(r - 0.055, 0.022), (r + 0.004, 0.022), (r + 0.004, 0.05), (r - 0.03, 0.05)], seg=72)


def _halo(G, m, r, z=4.12):
    """Ring lamp over a stage, hung on three wires."""
    a, b = r * 0.60, r * 0.60 + 0.09
    G.lathe(m["darkmetal"], [(a, z + 0.002), (a, z + 0.07), (b, z + 0.07), (b, z + 0.002)], seg=56)
    for k in range(3):
        q = k * 2.094 + 0.4
        G.cyl(m["darkmetal"], 0.005, 1.5, at=(math.cos(q) * (a + b) / 2, math.sin(q) * (a + b) / 2, z + 0.8), seg=5)
    with G.group("halos", bake="none"):
        G.lathe(M("halo", "#fff4e2", emit=14.0, kind="emit"), [(b - 0.006, z), (a + 0.006, z)], seg=56)


def bay(G, id, old=(0.0, 0.0), r=R, turn=0.0, s=1.0, halo=True):
    """Open the next stage of the level's plan. Following geometry is placed as if the stage centre were `old`,
    turned by `turn` degrees and scaled by `s` about it."""
    i = len(_state["stages"])
    x, y, yaw, side = _state["layout"]["slots"][i]
    Mw = Matrix.Translation((x, y, 0)) @ Euler((0, 0, math.radians(yaw))).to_matrix().to_4x4()
    del G.stack[:]
    G.stack += [Matrix.Identity(4), Mw]
    G.cur_group = "static"
    _stage(G, _state["m"], r, Z)
    if halo:
        _halo(G, _state["m"], r)
    G.marker("stage", id, (0, 0, 0), r=r, i=i)
    G.stack.append(Mw @ Euler((0, 0, math.radians(turn))).to_matrix().to_4x4() @ Matrix.Translation((0, 0, Z)) @ Matrix.Scale(s, 4) @ Matrix.Translation((-old[0], -old[1], -Z)))
    _state["bay"] = dict(i=i, id=id, M=Mw, r=r, side=side, s=s)
    _state["stages"].append((x, y, r, id))
    return Z


def station(G, id, hs, height=1.9, dist=4.7, aim=1.15, fov=46, side=None, lean=0.0, stand=None, calls=()):
    """One guided stop on the current stage. hs and `calls` are given like the geometry (around `old`);
    the camera, its aim and the guide are given on the stage itself (x to the visitor's left, y towards them)."""
    b = _state["bay"]
    G.hotspot(id, hs)
    for n, c in enumerate(calls):
        G.marker("call", f"{id}:{n}", c, i=b["i"])
    s = b["side"] if side is None else side
    keep = G.stack[:]
    G.stack.append(b["M"])
    cam, tgt = (s, dist, height), (lean - 0.05 * s, 0.0, aim)
    st = stand or (-(b["r"] + 0.32), -0.35, 0)
    G.shot(id, cam, tgt, fov=fov)
    G.stand(id, st, cam)
    w = lambda p: tuple(G.world(p))
    _state["shots"].append((id, w(cam), w(tgt), fov, w(st)))
    G.stack[:] = keep


def _world(G):
    del G.stack[:]
    G.stack.append(Matrix.Identity(4))
    G.cur_group = "static"


def overview(G, stand=(-3.7, 6.5, 0)):
    """Crane shot over the whole level, the light path that links the stages, and passing points for the camera."""
    _world(G)
    L, m = _state["layout"], _state["m"]
    cam, tgt, fov = L["overview"]
    G.shot("overview", cam, tgt, fov=fov)
    G.stand("overview", stand, cam)
    _state["overview"] = (cam, tgt, fov, stand)
    for after, pts in L["via"].items():
        for n, (c, t) in enumerate(pts):
            G.shot(f"via:{after}:{n}", c, t, fov=54)
    # inlaid light path: lift -> stage -> stage, drawn between the rims
    pts = [Vector((B.LIFT_X + 0.6, 11.4, 0))]
    path = [pts[0]]
    with G.group("stage_light", bake="none"):
        prev, pr = pts[0], 0.0
        for x, y, r, _ in _state["stages"]:
            c = Vector((x, y, 0))
            d = (c - prev)
            u = d.normalized()
            a, b_ = prev + u * (pr + 0.02), c - u * (r + 0.02)
            mid, ln = (a + b_) / 2, (b_ - a).length
            G.box(m["accent"], (ln, 0.035, 0.006), at=(mid.x, mid.y, 0.003), rot=(0, 0, math.degrees(math.atan2(u.y, u.x))))
            path += [a, b_]
            prev, pr = c, r
    flow(G, "path", [(p.x, p.y, 0.05) for p in path], speed=2.6, color="#ffffff", count=10, size=0.16)


def _check():
    """The camera must stay inside the hall and clear of every stage on its way round."""
    L, sh = _state["layout"], _state["shots"]
    keys = [("arrive", (B.LIFT_X + 0.4, 12.9, 1.66)), ("overview", L["overview"][0])]
    keys += [("via", c) for c, _ in L["via"].get("overview", [])]
    for s in sh:
        keys.append((s[0], s[1]))
        keys += [("via", c) for c, _ in L["via"].get(s[0], [])]
    keys += [("via", c) for c, _ in L["via"].get("end", [])] + [("lift", (-4.3, 10.6, 1.66))]
    for (na, a), (nb, b) in zip(keys, keys[1:]):
        a, b = Vector(a), Vector(b)
        if not (GA.GX0 + 0.4 < b.x < GA.GX1 - 0.4 and GA.GY0 + 0.5 < b.y < GA.GY1 - 0.5):
            log(f"built WARNING camera {nb} leaves the hall at {tuple(round(c, 2) for c in b)}")
        for x, y, r, sid in _state["stages"]:
            d = min((Vector((x, y)) - (a.lerp(b, t / 30)).to_2d()).length for t in range(31)) - r
            if d < 0.25:
                log(f"built WARNING camera {na} -> {nb} passes {d:.2f} m from stage {sid}")


def _dummy(pos):
    """Human-sized stand-in used only in preview renders to judge framing against the guide."""
    import bmesh
    me = bpy.data.meshes.new("dummy")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.2, radius2=0.17, depth=1.45)
    bmesh.ops.translate(bm, verts=bm.verts[:], vec=(0, 0, 0.725))
    r = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.12)
    bmesh.ops.translate(bm, verts=r["verts"], vec=(0, 0, 1.6))
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("dummy", me)
    ob.location = pos
    me.materials.append(M("dummy", "#d6e023", rough=0.8))
    bpy.context.scene.collection.objects.link(ob)
    return ob


def finish(G, floor_id, glass=None):
    name = f"ex_{floor_id}"
    _check()
    objs = G.finish()
    GA.gallery_lighting([q[:3] for q in _state["stages"]])
    sc = bpy.context.scene
    mine = [o for o in sc.objects if o.type == "MESH" and not o.get("shell")]
    shell_marker_names = {f"{mk['kind']}:{mk['id']}" for mk in G.markers[: _state["n_shell_markers"]]}
    empties = [o for o in sc.objects if o.type == "EMPTY" and o.name not in shell_marker_names]

    rest = [(e, e.matrix_basis.copy()) for e in empties if e.get("move") or e.get("turn")]

    def open_parts():
        """Every moving part at the end of its travel: how a visitor sees it, and so how it is lit."""
        for e, mb in rest:
            mv, tn = e.get("move"), e.get("turn")
            if mv:
                e.matrix_basis = e.matrix_basis @ Matrix.Translation((mv[0], -mv[2], mv[1]))
            if tn:
                e.matrix_basis = e.matrix_basis @ Matrix.Rotation(tn[3], 4, Vector((tn[0], -tn[2], tn[1])))
        bpy.context.view_layer.update()

    if arg("--open"):
        open_parts()
    if arg("--preview"):
        dummies = []
        ov = _state.get("overview")
        shots = ([("overview",) + ov] if ov else []) + _state["shots"]
        for sid, cam, tgt, fov, stand in shots:
            d = _dummy(stand)
            render_preview(f"{name}_{sid}", cam, tgt, fov=fov, res=(800, 450), samples=24)
            bpy.data.objects.remove(d)
    if arg("--still") and _state.get("overview"):
        cam, tgt, fov, _ = _state["overview"]
        render_still(f"floor-{floor_id}", cam, tgt, fov=fov, res=(1280, 880), samples=128)
    if not arg("--nobake"):
        if not arg("--open"):
            open_parts()
        bake_vertex(samples=32 if arg("--fast") else 160, all_objs=mine)
        for e, mb in rest:
            e.matrix_basis = mb
        bpy.context.view_layer.update()
        export_glb(name, mine + empties)
    return objs
