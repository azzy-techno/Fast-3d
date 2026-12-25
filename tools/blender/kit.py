"""Shared materials and street / architectural props for the FAST Tower scenes."""
import math, random
from mathutils import Vector
from fastlib import M, Geo

# ----------------------------------------------------------------------------- palette
def mats():
    """All shared materials. Call once per scene script after reset_scene()."""
    m = {}
    # exterior ground
    m["asphalt"] = M("asphalt", "#3a3c40", rough=0.92, tex="asphalt", tile=3.0)
    m["paving"] = M("paving", "#c9bda9", rough=0.8, tex="paving", tile=2.4)
    m["kerb"] = M("kerb", "#aaa69c", rough=0.85, tex="precast", tile=2.0)
    m["paint"] = M("paint", "#e9e6dc", rough=0.7)
    m["paint_y"] = M("paint_y", "#d9a514", rough=0.7)
    m["sand"] = M("sand", "#c8b48f", rough=0.95)
    m["soil"] = M("soil", "#4c4034", rough=0.95)
    m["granite"] = M("granite", "#a89f92", rough=0.62, tex="granite", tile=2.4)
    m["granite_dark"] = M("granite_dark", "#4a4744", rough=0.4, tex="granite", tile=2.4)
    # architecture
    m["stone"] = M("stone", "#e2dbcd", rough=0.78, tex="stone", tile=2.4)
    m["stone_dark"] = M("stone_dark", "#5c5850", rough=0.7, tex="stone", tile=2.4)
    m["concrete"] = M("concrete", "#9a9893", rough=0.85, tex="precast", tile=2.5)
    m["white"] = M("white", "#f1eee8", rough=0.6)
    m["darkmetal"] = M("darkmetal", "#1c2026", rough=0.42, metal=0.75)
    m["fin"] = M("fin", "#c9aa7c", rough=0.34, metal=0.85)
    m["steel"] = M("steel", "#a9afb5", rough=0.34, metal=0.65)
    m["chrome"] = M("chrome", "#d6dadd", rough=0.12, metal=1.0)
    m["spandrel"] = M("spandrel", "#0f151b", rough=0.22, metal=0.7)
    m["glass_tower"] = M("glass_tower", "#93a9bb", rough=0.05, metal=1.0, kind="glass", glass="mirror")
    m["glass_lit"] = M("glass_lit", "#a39a8c", rough=0.08, metal=1.0, kind="glass", glass="mirror", emit=0.3, emit_color="#ffc88a", lit=1)
    m["glass_clear"] = M("glass_clear", "#9fb6c4", rough=0.04, kind="glass", glass="clear", alpha=0.22, transmission=1.0)
    m["glass_dark"] = M("glass_dark", "#0b1016", rough=0.08, metal=0.9)
    # interior
    m["floor_stone"] = M("floor_stone", "#a5a19a", rough=0.14, tex="marble", tile=4.8)
    m["floor_dark"] = M("floor_dark", "#48464a", rough=0.12, tex="marble", tile=4.8)
    m["floor_conc"] = M("floor_conc", "#6f6d69", rough=0.2, tex="polished", tile=4.0)
    m["marble"] = M("marble", "#d4d0c9", rough=0.2, tex="marble", tile=4.8)
    m["bronze"] = M("bronze", "#8d6b43", rough=0.32, metal=0.9)
    m["carpet"] = M("carpet", "#6c7480", rough=0.98, tex="carpet", tile=1.0)
    m["carpet_warm"] = M("carpet_warm", "#8b7a66", rough=0.98, tex="carpet", tile=1.0)
    m["cushion"] = M("cushion", "#b98a4e", rough=0.95)
    m["wall"] = M("wall", "#ebe6dc", rough=0.9)
    m["stone_wall"] = M("stone_wall", "#ddd5c6", rough=0.82)
    m["wall_dark"] = M("wall_dark", "#262a30", rough=0.8)
    m["ceiling"] = M("ceiling", "#17191d", rough=0.9)
    m["wood"] = M("wood", "#8f6a48", rough=0.55, tex="wood", tile=1.2)
    m["wood_dark"] = M("wood_dark", "#4c3626", rough=0.5, tex="wood", tile=1.2)
    m["fabric"] = M("fabric", "#33475c", rough=0.95)
    m["leather"] = M("leather", "#6a4a34", rough=0.6)
    m["rubber"] = M("rubber", "#15161a", rough=0.9)
    m["plastic_dark"] = M("plastic_dark", "#24272c", rough=0.55)
    # light
    m["light_warm"] = M("light_warm", "#ffd9a8", emit=22.0, kind="emit")
    m["light_soft"] = M("light_soft", "#ffe6c4", emit=6.0, kind="emit")
    m["light_cool"] = M("light_cool", "#eaf2ff", emit=18.0, kind="emit")
    m["led_blue"] = M("led_blue", "#27a8ee", emit=10.0, kind="emit")
    m["lamp_head"] = M("lamp_head", "#ffe2b0", emit=40.0, kind="emit")
    m["tail"] = M("tail", "#ff2b1c", emit=6.0, kind="emit")
    m["head"] = M("head", "#fff3d6", emit=14.0, kind="emit")
    m["sig_red"] = M("sig_red", "#ff3324", emit=8.0, kind="emit")
    m["sig_green"] = M("sig_green", "#39f08a", emit=8.0, kind="emit")
    # nature
    m["trunk"] = M("trunk", "#7a6650", rough=0.95)
    m["leaf"] = M("leaf", "#4d6b38", rough=0.75, side="double")
    m["leaf_dry"] = M("leaf_dry", "#7d7446", rough=0.85, side="double")
    m["shrub"] = M("shrub", "#3f5a34", rough=0.9)
    m["leaf_deep"] = M("leaf_deep", "#2f4d2a", rough=0.55, side="double")
    m["leaf_light"] = M("leaf_light", "#6d8a45", rough=0.6, side="double")
    m["water"] = M("water", "#27506a", rough=0.05, metal=0.6, kind="water")
    # signs (textured at runtime)
    m["sign_logo"] = M("sign_logo", "#ffffff", emit=3.0, kind="sign", sign="logo")
    m["flag"] = M("flag", "#1f73c4", rough=0.8, side="double")
    return m


# ----------------------------------------------------------------------------- vegetation
def palm(G, m, h=8.0, seed=0, lean=0.0):
    """Date palm, base at the local origin."""
    rnd = random.Random(seed)
    segs = 7
    pts = []
    for i in range(segs + 1):
        t = i / segs
        pts.append((lean * t * t * 1.4, 0, h * t))
    # one continuous trunk (stacked segments bake dark rings where they overlap)
    G.tube(m["trunk"], pts, 0.17, seg=9, bend=0, cap=False)
    G.cyl(m["trunk"], 0.26, 0.5, at=(0, 0, 0.25), seg=9, r2=0.18)
    top = Vector(pts[-1])
    G.sphere(m["trunk"], 0.42, at=(top.x, 0, top.z - 0.15), seg=10, rings=6, scale=(1, 1, 1.25))
    n = 20
    for k in range(n):
        az = 2 * math.pi * k / n + rnd.uniform(-0.18, 0.18)
        droop = rnd.uniform(0.15, 1.0) ** 0.8
        L = rnd.uniform(3.1, 4.0)
        steps = 9
        spine = []
        for s in range(steps + 1):
            t = s / steps
            out = L * (t - 0.12 * droop * t * t)
            up = (1.05 - 0.75 * droop) * L * 0.5 * t - (0.5 + 0.95 * droop) * L * 0.5 * t * t
            spine.append(Vector((math.cos(az) * out, math.sin(az) * out, up)) + top)
        side = Vector((-math.sin(az), math.cos(az), 0))
        mat = m["leaf_dry"] if droop > 0.95 else m["leaf"]
        verts, faces = [], []
        # the rib: a thin strip so the frond reads from underneath as well
        for s in range(steps):
            a, b = spine[s], spine[s + 1]
            base = len(verts)
            w = 0.035 * (1 - s / steps) + 0.012
            verts += [a - side * w, a + side * w, b + side * w, b - side * w]
            faces.append([base, base + 1, base + 2, base + 3])
        # narrow leaflets in pairs along the rib, raked forward and hanging a little
        pairs = 15
        for j in range(pairs):
            t = 0.1 + 0.88 * j / (pairs - 1)
            f = t * steps
            i0 = min(int(f), steps - 1)
            p = spine[i0].lerp(spine[i0 + 1], f - i0)
            fwd = (spine[i0 + 1] - spine[i0]).normalized()
            ll = (0.2 + 0.62 * math.sin(math.pi * min(1.0, t * 1.1 + 0.06))) * rnd.uniform(0.85, 1.1)
            lw = 0.05 + 0.03 * (1 - t)
            for sgn in (-1, 1):
                d = (side * sgn * 0.82 + fwd * 0.5 + Vector((0, 0, -0.3 - 0.25 * droop))).normalized()
                tip = p + d * ll
                base = len(verts)
                verts += [p - fwd * lw, p + fwd * lw, tip]
                faces.append([base, base + 1, base + 2])
        G.add_raw(mat, [tuple(v) for v in verts], faces)


def shrub(G, m, r=0.5, seed=0):
    """Clipped hedge ball / block, as planted along Gulf boulevards."""
    rnd = random.Random(seed)
    h = r * rnd.uniform(1.25, 1.6)
    G.box(m["shrub"], (r * 2.1, r * 2.0, h), at=(0, 0, h / 2), bevel=r * 0.42)


def hedge(G, m, L, w=0.8, h=0.7):
    G.box(m["shrub"], (L, w, h), at=(0, 0, h / 2), bevel=min(w, h) * 0.3, maxseg=1.6)


def blade_plant(G, m, h=1.5, seed=0, n=13):
    """Upright blade plant (sansevieria) in a planter: reads as a real lobby plant, not a green blob."""
    rnd = random.Random(seed)
    G.cyl(m["white"], 0.3, 0.62, base=True, seg=16, r2=0.36)
    G.cyl(m["soil"], 0.33, 0.02, at=(0, 0, 0.6), seg=16)
    for i in range(n):
        a = rnd.uniform(0, 6.283)
        r0 = rnd.uniform(0.0, 0.2)
        hh = h * rnd.uniform(0.55, 1.0)
        lean = rnd.uniform(0.04, 0.22)
        w = rnd.uniform(0.05, 0.085)
        bx, by = math.cos(a) * r0, math.sin(a) * r0
        dx, dy = math.cos(a), math.sin(a)
        px, py = -dy, dx
        steps = 4
        verts, faces = [], []
        for k in range(steps + 1):
            t = k / steps
            cx = bx + dx * lean * hh * t * t
            cy = by + dy * lean * hh * t * t
            cz = 0.6 + hh * t
            ww = w * (1 - t ** 2.2) + 0.004
            verts += [(cx - px * ww, cy - py * ww, cz), (cx + px * ww, cy + py * ww, cz)]
        for k in range(steps):
            faces.append([k * 2, k * 2 + 1, k * 2 + 3, k * 2 + 2])
        G.add_raw(m["leaf"], verts, faces)


def _leaf(verts, faces, p, d, up, L, w):
    """One folded leaf: two quads meeting at the midrib."""
    s = d.cross(up)
    if s.length < 1e-4:
        s = Vector((1, 0, 0))
    s.normalize()
    n = s.cross(d).normalized()
    b = len(verts)
    mid = p + d * L * 0.5 + n * w * 0.12
    verts += [tuple(p), tuple(mid + s * w * 0.5 + n * w * 0.18), tuple(p + d * L - n * L * 0.12), tuple(mid - s * w * 0.5 + n * w * 0.18)]
    faces += [[b, b + 1, b + 2], [b, b + 2, b + 3]]


def indoor_tree(G, m, h=4.6, seed=0, leaves=1500, pot=True):
    """Ficus / olive in a large planter: branching trunk and individual leaves."""
    rnd = random.Random(seed)
    if pot:
        G.cyl(m["white"], 0.46, 0.7, base=True, seg=28, r2=0.58)
        G.cyl(m["soil"], 0.55, 0.02, at=(0, 0, 0.68), seg=20)
    z0 = 0.66 if pot else 0.0
    tips = []

    def grow(p, d, L, r, depth):
        pts = [p]
        q = Vector(p)
        for _ in range(3):
            d = (d + Vector((rnd.uniform(-0.16, 0.16), rnd.uniform(-0.16, 0.16), 0.06))).normalized()
            q = q + d * (L / 3)
            pts.append(q.copy())
        G.tube(m["trunk"], [tuple(v) for v in pts], r, seg=6 if depth else 8, bend=0, cap=False)
        if depth == 0:
            tips.extend([(pts[1], d), (pts[2], d), (pts[3], d)])
            return
        for k in range(3 if depth > 1 else 4):
            a = rnd.uniform(0, 6.283)
            dd = (d * 0.62 + Vector((math.cos(a), math.sin(a), 0.25)) * 0.72).normalized()
            grow(pts[-1] if k else pts[2], dd, L * rnd.uniform(0.6, 0.78), r * 0.58, depth - 1)

    grow(Vector((0, 0, z0)), Vector((0.05, 0.02, 1)).normalized(), h * 0.42, 0.055, 2)
    for mat, share in ((m["leaf_deep"], 0.7), (m["leaf_light"], 0.3)):
        verts, faces = [], []
        for _ in range(int(leaves * share)):
            p, d = rnd.choice(tips)
            o = Vector((rnd.gauss(0, 0.2), rnd.gauss(0, 0.2), rnd.gauss(0.02, 0.17)))
            a = rnd.uniform(0, 6.283)
            dd = (o * 1.6 + Vector((math.cos(a), math.sin(a), rnd.uniform(-0.5, 0.35)))).normalized()
            _leaf(verts, faces, p + o, dd, Vector((0, 0, 1)), rnd.uniform(0.1, 0.17), rnd.uniform(0.045, 0.07))
        G.add_raw(mat, verts, faces)


def green_wall(G, m, w, h, seed=0, density=46):
    """Living wall on the local XZ plane facing -Y: drifts of different plants, thousands of leaves."""
    rnd = random.Random(seed)
    G.box(m["soil"], (w, 0.1, h), at=(0, 0.02, h / 2), maxseg=0.9)
    sets = [([], [], m["leaf_deep"]), ([], [], m["leaf"]), ([], [], m["leaf_light"])]
    for _ in range(int(w * h * density)):
        x, z = rnd.uniform(-w / 2, w / 2), rnd.uniform(0.05, h - 0.05)
        f = math.sin(x * 1.1 + 1.4 * math.sin(z * 0.8 + seed)) + 0.7 * math.sin(z * 1.7 - x * 0.6) + rnd.uniform(-0.5, 0.5)
        k = 0 if f < -0.35 else 1 if f < 0.75 else 2
        L = (0.24, 0.32, 0.2)[k] * rnd.uniform(0.7, 1.25)
        a = rnd.uniform(-1.3, 1.3)
        d = Vector((math.sin(a) * 0.8, -rnd.uniform(0.35, 1.0), -0.35 - 0.5 * math.cos(a) * rnd.random())).normalized()
        v, fc, _m = sets[k]
        _leaf(v, fc, Vector((x, -0.02, z)), d, Vector((0, 0, 1)), L, L * (0.42, 0.26, 0.5)[k])
    for v, fc, mat in sets:
        if v:
            G.add_raw(mat, v, fc)


def planter(G, m, size=(2.4, 2.4, 0.55), plant="palm", seed=0, h=7.0):
    sx, sy, sz = size
    G.box(m["stone"], (sx, sy, sz), base=True, bevel=0.03)
    G.box(m["soil"], (sx - 0.24, sy - 0.24, 0.04), at=(0, 0, sz - 0.02))
    if plant == "palm":
        with G.at((0, 0, sz - 0.05)):
            palm(G, m, h=h, seed=seed)
    else:
        with G.at((0, 0, sz - 0.08)):
            hedge(G, m, sx - 0.3, sy - 0.3, 0.62)


# ----------------------------------------------------------------------------- street furniture
def lamp_post(G, m, h=9.0, arms=1, glow=True):
    G.cyl(m["darkmetal"], 0.16, 0.5, base=True, seg=10)
    G.cyl(m["darkmetal"], 0.09, h, base=True, seg=8, r2=0.06)
    for i in range(arms):
        sgn = 1 if i == 0 else -1
        G.box(m["darkmetal"], (2.2, 0.09, 0.09), at=(sgn * 1.05, 0, h - 0.08))
        G.box(m["darkmetal"], (0.95, 0.34, 0.11), at=(sgn * 1.95, 0, h - 0.02), bevel=0.02)
        G.box(m["lamp_head"], (0.8, 0.26, 0.03), at=(sgn * 1.95, 0, h - 0.09))
        if glow:
            G.marker("glow", f"lamp{len(G.markers)}", (sgn * 1.95, 0, h - 0.14), color="#ffd9a0", size=2.6)


def bollard(G, m):
    G.cyl(m["steel"], 0.085, 0.95, base=True, seg=10)
    G.cyl(m["led_blue"], 0.088, 0.03, at=(0, 0, 0.84), seg=10)


def bench(G, m, L=2.2):
    G.box(m["stone"], (0.34, 0.5, 0.42), at=(-L / 2 + 0.25, 0, 0.21), bevel=0.015)
    G.box(m["stone"], (0.34, 0.5, 0.42), at=(L / 2 - 0.25, 0, 0.21), bevel=0.015)
    for i in range(5):
        G.box(m["wood"], (L, 0.085, 0.045), at=(0, -0.21 + i * 0.105, 0.445), bevel=0.008)


def bin_(G, m):
    G.cyl(m["darkmetal"], 0.24, 0.85, base=True, seg=12)
    G.cyl(m["steel"], 0.255, 0.05, at=(0, 0, 0.86), seg=12)


def traffic_light(G, m, h=5.6, arm=4.2):
    G.cyl(m["darkmetal"], 0.1, h, base=True, seg=8)
    G.box(m["darkmetal"], (arm, 0.09, 0.09), at=(arm / 2, 0, h - 0.1))
    for px in (arm - 0.2, 0.0):
        z = h - 0.75 if px > 0 else 3.0
        G.box(m["plastic_dark"], (0.34, 0.26, 1.0), at=(px, -0.02, z), bevel=0.03)
        G.cyl(m["sig_red"], 0.1, 0.03, at=(px, -0.16, z + 0.3), axis="y", seg=10)
        G.cyl(m["plastic_dark"], 0.1, 0.03, at=(px, -0.16, z), axis="y", seg=10)
        G.cyl(m["plastic_dark"], 0.1, 0.03, at=(px, -0.16, z - 0.3), axis="y", seg=10)


def flagpole(G, m, h=9.0, phase=0.0):
    G.cyl(m["steel"], 0.07, h, base=True, seg=8, r2=0.045)
    G.sphere(m["chrome"], 0.08, at=(0, 0, h + 0.05), seg=8, rings=5)
    with G.group(f"flag{len(G.groups)}", bake="none", pivot=(0, 0, h - 1.0), phase=phase, flag=1):
        G.plane(m["flag"], (2.4, 1.5), at=(1.25, 0, h - 1.0), rot=(90, 0, 0), sub=(12, 4), uvfit=True)


# ----------------------------------------------------------------------------- vehicles
CAR_STYLES = {"sedan": dict(L=4.72), "suv": dict(L=4.89), "pickup": dict(L=5.34), "van": dict(L=5.24)}


def car(G, m, style="sedan", paint=None, lights=True):
    """Car centred on the local origin, wheels on z=0, nose towards +X. See carkit.py."""
    import carkit
    return carkit.car(G, m, style, paint, lights)
