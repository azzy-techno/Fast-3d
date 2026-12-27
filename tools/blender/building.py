"""FAST Tower: one building used by every scene (street arrival, lobby, gallery floors, roof).

Blender coordinates: the entrance facade is the plane y = 0 facing -Y (the street); +Y goes into the building.
"""
import math, random
from mathutils import Vector
from fastlib import M, Geo, log

W, D = 40.0, 26.0                 # footprint
LOBBY_TOP = 8.6                   # finished floor level of gallery 01
FLOOR_H = 6.4                     # gallery floor-to-floor
NFLOORS = 8
ROOF_Z = LOBBY_TOP + NFLOORS * FLOOR_H     # 59.8
CROWN_Z = ROOF_Z + 4.8
MOD = 2.0                         # curtain wall module


def floor_z(k):
    """Finished floor level of gallery k (1..8); k = 9 is the roof deck."""
    return LOBBY_TOP + (k - 1) * FLOOR_H


FACES = [  # the podium: (origin, rz, length, name): local +X runs along the facade, local -Y points outwards
    ((-W / 2, 0, 0), 0, W, "front"),
    ((W / 2, 0, 0), 90, D, "right"),
    ((W / 2, D, 0), 180, W, "back"),
    ((-W / 2, D, 0), 270, D, "left"),
]

# ----------------------------------------------------------------------------- the shaft: Balhamer Business Gate, Dammam
# The building FAST works from, after photographs (the website's model, web/tools/blender/tower.py, has the same
# parts): a curved prow with a flat nose over the entrance, two square wings behind it, blue mirror glass, stone
# fins that sweep down both flanks and an arched stone crown. Its plan holds the rooftop scene of this tour.
NOSE, HALF, LONG = 6.0, 17.5, 20.1       # half nose, half width of the prow, length of the ellipse
YJ, WX = 18.9, 23.4                      # where prow and wings meet, half the span over the wings
TN = math.asin(YJ / LONG)


def side(t):
    """Right-hand flank: t = 0 at the wing, t = TN at the corner of the nose."""
    return (HALF * math.cos(t), YJ - LONG * math.sin(t))


def flank(t0, t1, n, sx=1):
    p = [side(t0 + (t1 - t0) * k / n) for k in range(n + 1)]
    return [(sx * x, y) for x, y in p]


def _steps(a, b, d=2.1):
    n = max(1, round(math.dist(a, b) / d))
    return [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]


R_ = flank(TN, 0, 12)
_WING = _steps(R_[-1], (WX, YJ)) + _steps((WX, YJ), (WX, D)) + _steps((WX, D), (-WX, D)) + _steps((-WX, D), (-WX, YJ)) + _steps((-WX, YJ), (-R_[-1][0], YJ))
_L = [(-x, y) for x, y in reversed(R_)]
OUTLINE = R_ + _WING + _L[1:] + _steps(_L[-1], R_[0])[:-1]        # counter-clockwise from the right nose corner, a pane apart
PLAN = R_ + [(WX, YJ), (WX, D), (-WX, D), (-WX, YJ)] + _L         # the same outline, corners only
PROW = _L + R_                                                    # left wing joint -> nose -> right wing joint


def mitre(path, closed=False):
    """Outward offset direction at every vertex of a CCW path, lengthened so that offsets stay parallel."""
    n, out = len(path), []

    def nrm(a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]
        q = math.hypot(dx, dy) or 1
        return dy / q, -dx / q
    for i in range(n):
        a = nrm(path[i - 1], path[i]) if (i or closed) else None
        b = nrm(path[i], path[(i + 1) % n]) if (i < n - 1 or closed) else None
        a, b = a or b, b or a
        k = 1 + a[0] * b[0] + a[1] * b[1]
        out.append(((a[0] + b[0]) / k, (a[1] + b[1]) / k))
    return out


def off(path, d, closed=False):
    return [(p[0] + q[0] * d, p[1] + q[1] * d) for p, q in zip(path, mitre(path, closed))]


def ribbon(G, mat, path, o0, o1, z0, z1, closed=False, nz=1):
    """Solid band that follows a path between offsets o0 (inner) and o1 (outer); z0 and z1 may vary along it."""
    n = len(path)
    lo = z0 if isinstance(z0, (list, tuple)) else [z0] * n
    hi = z1 if isinstance(z1, (list, tuple)) else [z1] * n
    A, B = off(path, o0, closed), off(path, o1, closed)
    v, f, uv, q, d = [], [], [], 2 * (nz + 1), 0.0
    along = [0.0]
    for i in range(1, n + 1):
        along.append(along[-1] + math.dist(path[i - 1], path[i % n]))
    for i in range(n):
        zs = [lo[i] + (hi[i] - lo[i]) * k / nz for k in range(nz + 1)]
        v += [(*B[i], z) for z in zs] + [(*A[i], z) for z in reversed(zs)]
    for i in range(n if closed else n - 1):
        a, b = i * q, ((i + 1) % n) * q
        for j in range(q):
            k = (j + 1) % q
            f.append([a + j, b + j, b + k, a + k])
            va, vk = v[a + j][2], v[a + k][2]
            if abs(vk - va) < 1e-6:
                va, vk = va, va + abs(o1 - o0)
            uv.append([(along[i] / 2.4, va / 2.4), (along[i + 1] / 2.4, va / 2.4), (along[i + 1] / 2.4, vk / 2.4), (along[i] / 2.4, vk / 2.4)])
    if not closed:
        f.append(list(range(q)))
        f.append([(n - 1) * q + j for j in reversed(range(q))])
        uv += [[(0, 0)] * q, [(0, 0)] * q]
    G.add_raw(mat, v, f, uv)


def sheet(G, mat, path, o, z0, z1, closed=False):
    """One thin skin facing outwards."""
    P = off(path, o, closed)
    if closed:
        P.append(P[0])
    v = [(*p, z) for p in P for z in (z0, z1)]
    G.add_raw(mat, v, [[i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1] for i in range(len(P) - 1)])


# how far each fin runs from the wing towards the nose, read off the photograph (top one first)
REACHES = [58, 58, 62, 66, 70, 75, 80, 88, 98, 110, 126, 143, 163, 186, 215, 250]


def fin_angle(px):
    want, best = px / 285.0, 0.0
    f = lambda t: (HALF - side(t)[0]) * math.cos(0.47) + (YJ - side(t)[1]) * math.sin(0.47)
    for k in range(400):
        t = TN * k / 400
        if f(t) / f(TN) <= want:
            best = t
    return best


def _band():
    return M("spandrel_blue", "#1b3a5f", rough=0.18, metal=0.75)


def _stone():
    return M("bbg_stone", "#ecd6b2", rough=0.74, tex="precast", tile=2.5)


def shaft(G, m, seed=7, lit=0.0):
    """The glazed tower from LOBBY_TOP to ROOF_Z (world frame). Pane coordinates are metres round the building."""
    rnd = random.Random(seed)
    STONE, n = _stone(), len(OUTLINE)
    sheet(G, m["spandrel"], PLAN, -0.12, LOBBY_TOP - 0.2, ROOF_Z, closed=True)              # the dark body behind the glass
    P = OUTLINE + [OUTLINE[0]]
    along = [0.0]
    for i in range(n):
        along.append(along[-1] + math.dist(P[i], P[i + 1]))
    for k in range(1, NFLOORS + 1):
        z0 = floor_z(k)
        sheet(G, _band(), PLAN, 0.03, z0 - 0.9, z0 + 0.3, closed=True)
        sheet(G, m["darkmetal"], PLAN, 0.06, z0 + 2.86, z0 + 2.94, closed=True)
        for j in range(2):
            run_at, run_len = (rnd.randrange(n), rnd.randint(3, 6)) if rnd.random() < lit * 4 else (-99, 0)
            za, zb = z0 + 0.33 + j * 2.6, z0 + 2.87 + j * 2.6
            for i in range(n):
                a, b = P[i], P[i + 1]
                L = math.dist(a, b)
                nx, ny = (b[1] - a[1]) / L, -(b[0] - a[0]) / L
                g = 0.03 / L
                a_, b_ = (a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g), (b[0] - (b[0] - a[0]) * g, b[1] - (b[1] - a[1]) * g)
                # each pane is tilted a hair, as real unitised panels are: the reflection breaks up per pane
                t1, t2 = rnd.uniform(-0.008, 0.008), rnd.uniform(-0.008, 0.008)
                at = lambda p, o, z: (p[0] + nx * (0.03 + o), p[1] + ny * (0.03 + o), z)
                u0, u1 = along[i] + 0.03, along[i + 1] - 0.03
                G.add_raw(m["glass_lit"] if run_at <= i < run_at + run_len else m["glass_tower"],
                          [at(a_, -t1 - t2, za), at(b_, t1 - t2, za), at(b_, t1 + t2, zb), at(a_, -t1 + t2, zb)],
                          [[0, 1, 2, 3]], [[(u0, za), (u1, za), (u1, zb), (u0, zb)]])
    H = ROOF_Z - LOBBY_TOP
    for i in range(n):
        x, y = OUTLINE[i]
        d = mitre([P[i - 1] if i else OUTLINE[-1], P[i], P[i + 1]])[1]
        with G.at((x, y, 0), rz=math.degrees(math.atan2(d[0], -d[1]))):
            G.box(m["darkmetal"], (0.07, 0.2, H), at=(0, -0.06, LOBBY_TOP + H / 2))
    # the stone fins: two to a storey, short at the top, sweeping out towards the nose further down
    for i in range(NFLOORS):
        for k in (0, 1):
            t = fin_angle(REACHES[15 - (2 * i + k)])
            z = floor_z(i + 1) + 0.2 + k * 3.2
            for sx in (-1, 1):
                p = flank(t, 0, max(3, round(12 * t / TN))) if sx > 0 else flank(0, t, max(3, round(12 * t / TN)), -1)
                ribbon(G, STONE, p, -0.02, 0.5, z, z + 1.15)
    # a slim line of light in both corners between prow and wing
    for sx in (-1, 1):
        G.box(m["led_blue"], (0.12, 0.08, H - 1.0), at=(sx * (HALF + 0.5), YJ - 0.1, LOBBY_TOP + H / 2))


def crest(s):
    """Top of the crown above the roof deck; s = 0 at the wing, 1 at the nose."""
    return 3.9 + 8.4 * s - 6.1 * s * s


def crown(G, m, sign=False, lining=False, detail=True):
    """The arched parapet round the roof deck (world frame)."""
    STONE = _stone()
    NS = 20
    ribbon(G, STONE, PLAN, -0.5, 0.3, ROOF_Z - 0.5, ROOF_Z + 1.05, closed=True)
    FR = flank(TN, 0, NS)
    for sx in (-1, 1):
        ss = [1 - k / NS for k in range(NS + 1)]
        path = FR
        if sx < 0:
            ss, path = ss[::-1], [(-x, y) for x, y in reversed(FR)]
        top = [ROOF_Z + crest(s) for s in ss]
        ribbon(G, STONE, path, -0.55, 0.55, [z - (1.5 + 0.4 * s) for z, s in zip(top, ss)], top, nz=2)
        for q in range(2 if detail else 1):                                 # louvres under the arch
            ribbon(G, STONE, path, -0.3, 0.02, [z - (2.1 + 0.4 * s) - q * 0.5 for z, s in zip(top, ss)], [z - (1.94 + 0.4 * s) - q * 0.5 for z, s in zip(top, ss)])
        ribbon(G, m["light_soft"], path, -0.62, -0.58, [z - (1.45 + 0.4 * s) for z, s in zip(top, ss)], [z - (1.39 + 0.4 * s) for z, s in zip(top, ss)])
        for k in range(1, NS, 2):                                           # posts that carry it
            d = mitre(path[k - 1:k + 2])[1]
            h = top[k] - ROOF_Z - 1.05 - 1.4
            with G.at((path[k][0], path[k][1], 0), rz=math.degrees(math.atan2(d[0], -d[1]))):
                G.box(STONE, (0.2, 0.5, h), at=(0, 0.1, ROOF_Z + 1.05 + h / 2))
        # square caps of the wings
        for (cx, cy, w, d_) in ((WX - 0.1, (YJ + D) / 2, 0.4, D - YJ + 0.6), ((WX + HALF) / 2, YJ + 0.1, WX - HALF + 0.5, 0.4)):
            G.box(STONE, (w, d_, 3.4), at=(sx * cx, cy, ROOF_Z + 1.05 + 1.5), maxseg=1.2)
    G.box(STONE, (2 * WX, 0.4, 3.4), at=(0, D - 0.1, ROOF_Z + 1.05 + 1.5), maxseg=1.6)
    # the plain panel over the nose, with its horns, carries the name
    z1 = ROOF_Z + crest(1)
    G.box(STONE, (2 * NOSE + 0.3, 0.5, crest(1) - 0.9), at=(0, -0.02, ROOF_Z + 0.9 + (crest(1) - 0.9) / 2), maxseg=1.0, bevel=0.03)
    G.box(STONE, (2 * NOSE + 1.2, 1.1, 0.5), at=(0, -0.1, z1 + 0.1), bevel=0.04, maxseg=1.2)
    for sx in (-1, 1):
        G.box(STONE, (0.7, 1.3, crest(1) + 1.0), at=(sx * (NOSE + 0.15), -0.12, ROOF_Z - 0.4 + (crest(1) + 1.0) / 2), bevel=0.05, maxseg=1.0)
    G.box(m["light_soft"], (2 * NOSE - 1.6, 0.05, 0.07), at=(0, -0.36, ROOF_Z + 1.15))
    if lining:
        for i in range(6):                                                  # and behind the name, where the plant looks at it
            G.box(m["stone_wall"], (1.9, 0.08, crest(1) - 1.0), at=(-5.0 + i * 2.0, 0.3, ROOF_Z + 0.5 + crest(1) / 2), maxseg=0.8)
        for i in range(7):
            G.box(m["bronze"], (0.06, 0.1, crest(1) - 1.0), at=(-6.0 + i * 2.0, 0.3, ROOF_Z + 0.5 + crest(1) / 2))
        with G.group("sign_crown_in", bake="none"):
            G.plane(m["sign_logo"], (5.0, 1.49), at=(-3.0, 0.4, ROOF_Z + 3.7), rot=(90, 0, 180), uvfit=True)
        # inside: stone panels with bronze joints along the wings and the back
        for a, b in (((WX - 0.4, YJ + 0.4), (WX - 0.4, D - 0.4)), ((WX - 0.4, D - 0.4), (-WX + 0.4, D - 0.4)), ((-WX + 0.4, D - 0.4), (-WX + 0.4, YJ + 0.4))):
            for p, q in zip([a] + _steps(a, b, 2.0), _steps(a, b, 2.0)):
                L = math.dist(p, q)
                with G.at(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0), rz=math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))):
                    G.box(m["stone"], (L - 0.05, 0.08, 3.9), at=(0, 0, ROOF_Z + 2.0), maxseg=0.8)
                    G.box(m["bronze"], (0.05, 0.1, 3.9), at=(-L / 2, 0, ROOF_Z + 2.0))
    if sign:
        with G.group("sign_crown", bake="none"):
            G.plane(m["sign_logo"], (9.7, 2.89), at=(0, -0.3, ROOF_Z + 1.35 + (crest(1) - 1.3) / 2), rot=(90, 0, 0), uvfit=True)


def terraces(G, m, plants=True):
    """The podium roof in front of the curved flanks: paving, a planted edge and the wings' own feet below."""
    import kit
    STONE = _stone()
    for sx in (-1, 1):
        G.box(m["paving"], (W / 2 - 4.6, YJ, 0.12), at=(sx * (W / 2 + 4.6) / 2, YJ / 2, LOBBY_TOP + 0.02), maxseg=1.6)
        for (x, y, w, d) in ((12.9, 1.0, 12.6, 1.3), (19.0, 9.6, 1.3, 15.6)):
            G.box(STONE, (w, d, 0.62), at=(sx * x, y, LOBBY_TOP + 0.35), bevel=0.03, maxseg=1.4)
            G.box(m["soil"], (w - 0.24, d - 0.24, 0.04), at=(sx * x, y, LOBBY_TOP + 0.66))
        if plants:
            rg = random.Random(5 + sx)
            v, f = [], []
            for _ in range(620):
                e = rg.random() < 0.45
                x = rg.uniform(6.8, 19.0) if e else rg.uniform(18.5, 19.5)
                y = rg.uniform(0.55, 1.45) if e else rg.uniform(2.0, 17.2)
                a_ = rg.uniform(0, 6.283)
                d = Vector((math.cos(a_) * 0.6, math.sin(a_) * 0.6, rg.uniform(0.5, 1.1))).normalized()
                kit._leaf(v, f, Vector((sx * x, y, LOBBY_TOP + 0.64)), d, Vector((0, 0, 1)), rg.uniform(0.35, 0.85), rg.uniform(0.05, 0.09))
            G.add_raw(m["leaf"], v, f)
            for k, (x, y) in enumerate(((13.6, 1.0), (19.0, 4.6), (19.0, 10.4))):
                with G.at((sx * x, y, LOBBY_TOP + 0.55)):
                    kit.indoor_tree(G, m, 4.2 - 0.3 * k, seed=11 + k + (3 if sx > 0 else 0), leaves=420, pot=False)
        # the wing down to the ground
        cx, w = sx * (WX + W / 2) / 2, WX - W / 2
        G.box(m["glass_dark"], (w - 0.5, D - YJ - 0.5, LOBBY_TOP), at=(cx, (YJ + D) / 2, LOBBY_TOP / 2))
        for x in (W / 2 + 0.35, WX - 0.4):
            for y in (YJ + 0.4, D - 0.4):
                G.box(STONE, (0.8, 0.8, LOBBY_TOP), at=(sx * x, y, LOBBY_TOP / 2), maxseg=1.4)
        for z, h in ((LOBBY_TOP - 0.35, 0.9), (LOBBY_TOP - 2.0, 0.7), (0.25, 0.5)):
            G.box(STONE, (w + 0.4, D - YJ + 0.4, h), at=(cx + sx * 0.1, (YJ + D) / 2, z), maxseg=1.4, bevel=0.03)


def podium(G, m, length, glazed, entrance=False):
    """Stone frame and lobby glazing from ground to LOBBY_TOP in the current local frame."""
    STONE = _stone()
    piers = int(round(length / 8.0))
    for i in range(piers + 1):
        x = min(max(i * length / piers, 0.55), length - 0.55)
        G.box(STONE, (1.1, 1.1, LOBBY_TOP - 0.6), at=(x, 0.1, (LOBBY_TOP - 0.6) / 2), bevel=0.03)
    G.box(STONE, (length + 0.5, 1.3, 0.6), at=(length / 2, 0.05, LOBBY_TOP - 0.3), bevel=0.04)
    G.box(m["darkmetal"], (length, 0.2, 0.12), at=(length / 2, -0.5, LOBBY_TOP - 0.66))
    if not glazed:
        G.box(STONE, (length, 0.3, LOBBY_TOP - 0.6), at=(length / 2, 0.3, (LOBBY_TOP - 0.6) / 2))
        return
    n = int(round(length / MOD))
    for i in range(n):
        x = i * MOD + MOD / 2
        if entrance and 16 <= i * MOD < 24:
            continue
        for zc, hh in ((2.1, 4.1), (6.1, 3.7)):
            G.plane(m["glass_clear"], (MOD - 0.06, hh), at=(x, 0.3, zc), rot=(90, 0, 0))
    for i in range(n + 1):
        x = i * MOD
        if entrance and 16 < x < 24:
            continue
        G.box(m["darkmetal"], (0.07, 0.14, LOBBY_TOP - 0.6), at=(x, 0.3, (LOBBY_TOP - 0.6) / 2))
    for seg in ((0, 16), (24, length)) if entrance else ((0, length),):
        G.box(m["darkmetal"], (seg[1] - seg[0], 0.12, 0.07), at=((seg[0] + seg[1]) / 2, 0.3, 4.2))
        G.box(m["stone_dark"], (seg[1] - seg[0], 0.2, 0.18), at=((seg[0] + seg[1]) / 2, 0.3, 0.09))


def entrance(G, m):
    """Entrance portal, sliding doors and canopy. Local frame of the front facade (bay x = 16..24)."""
    cx = 20.0
    # stone portal
    for sx in (-1, 1):
        G.box(_stone(), (0.9, 1.5, 6.6), at=(cx + sx * 3.55, -0.35, 3.3), bevel=0.03)
    G.box(_stone(), (8.0, 1.5, 1.9), at=(cx, -0.35, 5.65), bevel=0.03)
    with G.group("sign_portal", bake="none"):
        G.plane(m["sign_logo"], (4.4, 1.31), at=(cx, -1.12, 5.65), rot=(90, 0, 0), uvfit=True)
    # glazing above the doors and sidelights
    G.plane(m["glass_clear"], (6.2, 1.4), at=(cx, 0.3, 3.95), rot=(90, 0, 0))
    G.box(m["darkmetal"], (6.2, 0.14, 0.1), at=(cx, 0.3, 3.2))
    for sx in (-1, 1):
        G.plane(m["glass_clear"], (1.7, 3.2), at=(cx + sx * 2.25, 0.3, 1.6), rot=(90, 0, 0))
        G.box(m["darkmetal"], (0.08, 0.14, 3.2), at=(cx + sx * 1.38, 0.3, 1.6))
    # sliding door leaves (moved by the engine)
    for sx, name in ((-1, "doorL"), (1, "doorR")):
        with G.group(name, bake="none", pivot=(cx + sx * 0.68, 0.24, 0), slide=sx * 1.3):
            G.plane(m["glass_clear"], (1.3, 3.05), at=(cx + sx * 0.68, 0.24, 1.6), rot=(90, 0, 0))
            G.box(m["darkmetal"], (0.06, 0.06, 3.1), at=(cx + sx * 0.03, 0.24, 1.58))
            G.box(m["darkmetal"], (0.06, 0.06, 3.1), at=(cx + sx * 1.33, 0.24, 1.58))
            G.box(m["darkmetal"], (1.3, 0.06, 0.12), at=(cx + sx * 0.68, 0.24, 0.1))
            G.box(m["chrome"], (0.04, 0.05, 0.9), at=(cx + sx * 0.12, 0.2, 1.2))
    # canopy blade: bronze edge, timber soffit with light slots
    G.box(m["white"], (10.5, 5.6, 0.14), at=(cx, -3.9, 4.47), bevel=0.02)
    G.box(m["bronze"], (10.62, 5.72, 0.1), at=(cx, -3.9, 4.58), bevel=0.01)
    n = 34
    for i in range(n):
        x = cx - 5.1 + i * 10.2 / (n - 1)
        if min(abs(x - (cx - 3.75 + k * 2.5)) for k in range(4)) < 0.14:
            continue
        G.box(m["wood"], (0.2, 5.4, 0.06), at=(x, -3.9, 4.37))
    for sx in (-1, 1):
        G.cyl(m["darkmetal"], 0.03, 4.2, at=(cx + sx * 4.6, -3.2, 5.45), rot=(-52, 0, 0), seg=6)
    for i in range(4):
        G.box(m["light_warm"], (0.1, 5.0, 0.02), at=(cx - 3.75 + i * 2.5, -3.9, 4.35))
    # recessed door mat
    G.box(m["rubber"], (5.0, 2.2, 0.02), at=(cx, -1.3, 0.011))


def roof_silhouette(G, m):
    """Low-detail roof plant seen from the street and the skyline shots (world frame)."""
    G.extrude(m["concrete"], off(PLAN, -0.3, True), 0.3, at=(0, 0, ROOF_Z - 0.3))
    for cx in (4.6, 11.2):
        G.box(m["white"], (4.4, 4.4, 3.4), at=(cx, 8.6, ROOF_Z + 2.4), bevel=0.05)
        G.cyl(m["steel"], 1.7, 0.9, at=(cx, 8.6, ROOF_Z + 4.5), seg=20)
    G.box(m["concrete"], (10.2, 5.6, 3.6), at=(-10.2, 16.5, ROOF_Z + 1.8))


def podium_all(G, m, glazed=("front", "left", "right"), full=True):
    """Ground floor and mezzanine: the reception behind stone columns, tied by two stone bands."""
    STONE = _stone()
    for origin, rz, length, name in FACES:
        with G.at(origin, rz=rz):
            podium(G, m, length, glazed=name in glazed, entrance=name == "front" and full)
            if name == "front" and full:
                entrance(G, m)
                for x, w in ((8.0, 16.5), (32.0, 16.5)):
                    G.box(STONE, (w, 0.5, 0.7), at=(x, -0.12, LOBBY_TOP - 2.0), bevel=0.03, maxseg=1.4)
            elif name != "back":
                G.box(STONE, (length, 0.5, 0.7), at=(length / 2, -0.12, LOBBY_TOP - 2.0), bevel=0.03, maxseg=1.4)


def tower_exterior(G, m, seed=7):
    podium_all(G, m)
    terraces(G, m)
    shaft(G, m, seed=seed)
    crown(G, m, sign=True)
    roof_silhouette(G, m)


# ----------------------------------------------------------------------------- lobby
LIFT_X = -8.0          # the lift visitors use
LIFT_B_X = -13.0
LOBBY_BACK = 14.0


def lift_portal(G, m, x, y, open_cabin, prefix="lift", z0=0.0):
    """Lift entrance on a wall at y (cabin behind, +Y). Doors are pivot groups when open_cabin."""
    wdt, hgt = 1.4, 2.5
    G.box(m["steel"], (0.14, 0.34, hgt + 0.14), at=(x - wdt / 2 - 0.07, y - 0.02, z0 + (hgt + 0.14) / 2), bevel=0.01)
    G.box(m["steel"], (0.14, 0.34, hgt + 0.14), at=(x + wdt / 2 + 0.07, y - 0.02, z0 + (hgt + 0.14) / 2), bevel=0.01)
    G.box(m["steel"], (wdt + 0.28, 0.34, 0.14), at=(x, y - 0.02, z0 + hgt + 0.07), bevel=0.01)
    # indicator above the door
    G.box(m["plastic_dark"], (0.7, 0.06, 0.22), at=(x, y - 0.2, z0 + hgt + 0.42), bevel=0.01)
    with G.group(f"{prefix}_ind", bake="none"):
        G.plane(M("screen_ind", "#27a8ee", emit=4.0, kind="screen"), (0.58, 0.13), at=(x, y - 0.235, z0 + hgt + 0.42), rot=(90, 0, 0), uvfit=True)
    if open_cabin:
        for sx, name in ((-1, f"{prefix}DoorL"), (1, f"{prefix}DoorR")):
            with G.group(name, bake="none", pivot=(x + sx * wdt / 4, y + 0.08, z0), slide=sx * (wdt / 2 - 0.02)):
                G.box(m["steel"], (wdt / 2, 0.04, hgt), at=(x + sx * wdt / 4, y + 0.08, z0 + hgt / 2))
        # cabin
        cw, cd, ch = 2.2, 2.2, 2.7
        cy = y + 0.2 + cd / 2
        with G.group(f"{prefix}_cabin", bake="vc", env="lobby"):
            G.box(m["stone_dark"], (cw, cd, 0.06), at=(x, cy, z0 - 0.03))
            G.box(m["steel"], (0.05, cd, ch), at=(x - cw / 2, cy, z0 + ch / 2), maxseg=0.6)
            G.box(m["steel"], (0.05, cd, ch), at=(x + cw / 2, cy, z0 + ch / 2), maxseg=0.6)
            G.box(m["steel"], (cw, 0.05, ch), at=(x, cy + cd / 2, z0 + ch / 2), maxseg=0.6)
            G.box(m["wood_dark"], (cw - 0.1, 0.03, 1.1), at=(x, cy + cd / 2 - 0.04, z0 + 1.75))
            G.box(m["white"], (cw, cd, 0.05), at=(x, cy, z0 + ch))
            G.cyl(m["chrome"], 0.02, cw - 0.3, at=(x, cy + cd / 2 - 0.1, z0 + 0.95), axis="x", seg=8)
            G.box(m["plastic_dark"], (0.03, 0.3, 0.7), at=(x + cw / 2 - 0.04, cy - 0.6, z0 + 1.25))
        with G.group(f"{prefix}_cabinlight", bake="none"):
            G.box(m["light_soft"], (cw - 0.5, cd - 0.5, 0.02), at=(x, cy, z0 + ch - 0.04))
    else:
        G.box(m["steel"], (wdt / 2 - 0.004, 0.04, hgt), at=(x - wdt / 4, y + 0.08, z0 + hgt / 2))
        G.box(m["steel"], (wdt / 2 - 0.004, 0.04, hgt), at=(x + wdt / 4, y + 0.08, z0 + hgt / 2))


def sofa(G, m, L=2.4):
    G.box(m["fabric"], (L, 0.9, 0.24), at=(0, 0, 0.2), bevel=0.04)
    n = max(2, round(L / 0.85))
    for i in range(n):
        w = (L - 0.46) / n
        x = -L / 2 + 0.23 + w * (i + 0.5)
        G.box(m["fabric"], (w - 0.02, 0.66, 0.17), at=(x, -0.1, 0.4), bevel=0.05)
        G.box(m["fabric"], (w - 0.02, 0.2, 0.44), at=(x, 0.24, 0.66), rot=(-8, 0, 0), bevel=0.06)
    for sx in (-1, 1):
        G.box(m["cushion"], (0.4, 0.14, 0.38), at=(sx * (L / 2 - 0.5), 0.08, 0.64), rot=(-16, sx * 8, 0), bevel=0.05)
    G.box(m["fabric"], (L, 0.14, 0.62), at=(0, 0.4, 0.48), bevel=0.05)
    for sx in (-1, 1):
        G.box(m["fabric"], (0.2, 0.9, 0.34), at=(sx * (L / 2 - 0.1), 0, 0.44), bevel=0.05)
    G.box(m["darkmetal"], (L - 0.2, 0.7, 0.07), at=(0, 0, 0.05))


def indoor_plant(G, m, h=1.9, seed=0):
    import kit
    kit.blade_plant(G, m, h=h * 0.72, seed=seed)


def lobby(G, m, lm="lm_lobby"):
    """Ground-floor reception (world frame). Lightmapped shell + vertex-baked furniture."""
    import kit
    x0, x1, y0, y1, H = -W / 2 + 0.6, W / 2 - 0.6, 0.35, LOBBY_BACK, 8.0
    cx, cy = 0.0, (y0 + y1) / 2
    with G.group("lobby_shell", bake="lm", lm=lm, env="lobby"):
        G.box(m["floor_stone"], (x1 - x0, y1 - y0 + 0.6, 0.2), at=(cx, cy - 0.3, -0.1))
        # darker marble laid as a path: doors to the desk, across to the lifts
        G.box(m["floor_dark"], (3.6, 6.4, 0.004), at=(0, 3.4, 0.002))
        G.box(m["floor_dark"], (22.0, 2.4, 0.004), at=(-2.2, 7.8, 0.002))
        G.box(m["ceiling"], (x1 - x0, y1 - y0, 0.2), at=(cx, cy, H + 0.1))
        # back wall, built around the two lift openings
        lw, lh = 1.4, 2.5
        edges = [x0, LIFT_B_X - lw / 2, LIFT_B_X + lw / 2, LIFT_X - lw / 2, LIFT_X + lw / 2, x1]
        for a_, b_ in ((edges[0], edges[1]), (edges[2], edges[3]), (edges[4], edges[5])):
            G.box(m["marble"], (b_ - a_, 0.3, H), at=((a_ + b_) / 2, y1 + 0.15, H / 2))
        for lx in (LIFT_B_X, LIFT_X):
            G.box(m["marble"], (lw, 0.3, H - lh), at=(lx, y1 + 0.15, lh + (H - lh) / 2))
        for sx in (-1, 1):
            G.box(m["marble"], (0.3, y1 - y0, H), at=(sx * (x1 + 0.15), cy, H / 2))
        # floating ceiling raft with light slots
        G.box(m["white"], (30, 7.0, 0.25), at=(0, 6.6, 7.1), bevel=0.02)
        # timber feature wall behind reception (backing)
        G.box(m["wood_dark"], (17.0, 0.12, 6.2), at=(9.6, y1 - 0.06, 3.1))
    with G.group("lobby_lights", bake="none", env="lobby"):
        for i in range(5):
            G.box(m["light_warm"], (0.1, 6.2, 0.02), at=(-12 + i * 6.0, 6.6, 6.965))
        G.box(m["light_warm"], (17.0, 0.1, 0.05), at=(9.6, y1 - 0.22, 6.32))
        # pendant rings above the desk
        for px, pz, r in ((7.4, 4.6, 1.1), (10.0, 5.1, 1.5), (12.4, 4.4, 0.9)):
            G.lathe(m["light_warm"], [(r - 0.035, -0.03), (r + 0.035, -0.03), (r + 0.035, 0.03), (r - 0.035, 0.03), (r - 0.035, -0.03)], at=(px, 9.4, pz), seg=40)
    with G.group("lobby_lights", bake="none", env="lobby"):
        # light wells: under the desk, along the foot of the lift wall, around the green wall
        G.box(m["light_soft"], (18.4, 0.05, 0.03), at=(-9.6, y1 - 0.05, 7.6))
        G.box(m["light_warm"], (7.4, 0.04, 0.03), at=(8.8, 9.86, 0.03))
        G.box(m["light_soft"], (0.05, 9.4, 0.04), at=(x1 - 0.3, 7.0, 7.3))
        for lx in (-15.9, -9.1):
            G.lathe(m["light_soft"], [(0.0, 1.42), (0.2, 1.42), (0.15, 1.74), (0.0, 1.74)], at=(lx, 6.9, 0), seg=20)
    with G.group("lobby_fit", bake="vc", env="lobby"):
        # bronze trims between the marble panels, dark skirting
        for bx in (-18.0, -15.6, -10.8, -10.0, -5.8, -3.4, -1.0):
            G.box(m["bronze"], (0.035, 0.02, H - 0.4), at=(bx, y1 - 0.01, H / 2), maxseg=1.2)
        G.box(m["bronze"], (17.0, 0.02, 0.05), at=(-10.4, y1 - 0.01, 3.2), maxseg=1.5)
        for a_, b_ in ((x0, LIFT_B_X - 0.9), (LIFT_B_X + 0.9, LIFT_X - 0.9), (LIFT_X + 0.9, 1.1)):
            G.box(m["darkmetal"], (b_ - a_, 0.03, 0.12), at=((a_ + b_) / 2, y1 - 0.015, 0.06))
        for sx in (-1.82, 1.82):
            G.box(m["bronze"], (0.03, 6.4, 0.008), at=(sx, 3.4, 0.004))
        for sy in (6.58, 9.02):
            G.box(m["bronze"], (22.0, 0.03, 0.008), at=(-2.2, sy, 0.004))
        # timber baffles under the dark ceiling, in front of and behind the white raft
        for i in range(76):
            bx = -18.75 + i * 0.5
            G.box(m["wood"], (0.06, 2.2, 0.32), at=(bx, 1.7, 7.2))
            if bx < 1.0:
                G.box(m["wood"], (0.06, 3.0, 0.32), at=(bx, 12.0, 7.2))
        # living wall on the right-hand side, framed in bronze
        with G.at((x1 - 0.12, 7.0, 0.5), rz=-90):
            kit.green_wall(G, m, 9.4, 6.4, seed=4)
            for sx in (-1, 1):
                G.box(m["bronze"], (0.1, 0.3, 6.6), at=(sx * 4.78, 0.0, 3.2))
            for hz in (-0.08, 6.48):
                G.box(m["bronze"], (9.66, 0.3, 0.1), at=(0, 0.0, hz))
        G.box(m["stone_dark"], (0.7, 9.6, 0.34), at=(x1 - 0.35, 7.0, 0.17), bevel=0.02, maxseg=1.2)
        # slats
        n = int(17.0 / 0.16)
        for i in range(n):
            x = 1.2 + i * 0.16
            if 7.2 < x < 12.0 or 1.75 < x < 6.65 or 13.7 < x < 16.3:
                # calm panels for the logo, the state wall (left) and Vision 2030 (right)
                continue
            G.box(m["wood"], (0.06, 0.08, 6.1), at=(x, y1 - 0.16, 3.1))
        G.box(m["wood"], (4.9, 0.05, 2.2), at=(9.6, y1 - 0.15, 4.0))
        with G.group("sign_reception", bake="none"):
            G.plane(m["sign_logo"], (3.6, 1.07), at=(9.6, y1 - 0.2, 4.05), rot=(90, 0, 0), uvfit=True)
        # state wall, left of the logo: the flag above, the King on the viewer's right and the Crown Prince
        # on the left, each in a gilt frame with a name plate. The flag hangs flat, never draped or mirrored.
        SX = 4.2
        G.box(m["wood"], (4.9, 0.05, 4.3), at=(SX, y1 - 0.15, 4.05))
        G.box(m["darkmetal"], (1.62, 0.03, 1.12), at=(SX, y1 - 0.19, 4.98))
        for px in (SX + 0.85, SX - 0.85):
            G.box(M("gilt", "#c9a55a", rough=0.3, metal=0.9), (1.26, 0.04, 1.54), at=(px, y1 - 0.195, 3.48), bevel=0.008)
            G.box(m["darkmetal"], (1.26, 0.02, 0.26), at=(px, y1 - 0.185, 2.5))
        with G.group("sign_state", bake="none"):
            G.plane(M("sign_flag", "#ffffff", emit=1.0, kind="sign", sign="flag"), (1.5, 1.0), at=(SX, y1 - 0.21, 4.98), rot=(90, 0, 0), uvfit=True)
            G.plane(M("sign_king", "#ffffff", emit=1.0, kind="sign", sign="king"), (1.12, 1.4), at=(SX + 0.85, y1 - 0.22, 3.48), rot=(90, 0, 0), uvfit=True)
            G.plane(M("sign_cp", "#ffffff", emit=1.0, kind="sign", sign="cp"), (1.12, 1.4), at=(SX - 0.85, y1 - 0.22, 3.48), rot=(90, 0, 0), uvfit=True)
            G.plane(M("sign_cap_king", "#ffffff", emit=1.0, kind="sign", sign="cap_king"), (1.22, 0.236), at=(SX + 0.85, y1 - 0.2, 2.5), rot=(90, 0, 0), uvfit=True)
            G.plane(M("sign_cap_cp", "#ffffff", emit=1.0, kind="sign", sign="cap_cp"), (1.22, 0.236), at=(SX - 0.85, y1 - 0.2, 2.5), rot=(90, 0, 0), uvfit=True)
        # Vision 2030, right of the logo
        G.box(m["wood"], (2.5, 0.05, 2.2), at=(15.0, y1 - 0.15, 4.0))
        with G.group("sign_vision", bake="none"):
            G.plane(M("sign_v2030", "#ffffff", emit=1.0, kind="sign", sign="v2030"), (1.95, 1.3), at=(15.0, y1 - 0.2, 4.05), rot=(90, 0, 0), uvfit=True)
        # reception desk
        with G.at((9.6, 10.4, 0)):
            G.box(m["marble"], (5.4, 0.95, 0.98), at=(0, 0, 0.59), bevel=0.02, maxseg=0.6)
            G.box(m["darkmetal"], (5.2, 0.8, 0.1), at=(0, 0, 0.05))
            for bx in (-2.7, -0.9, 0.9, 2.7):
                G.box(m["bronze"], (0.03, 0.02, 0.98), at=(bx, -0.48, 0.59))
            G.box(m["wood"], (5.7, 1.2, 0.06), at=(0, -0.05, 1.11), bevel=0.01)
            G.box(M("led_desk", "#27a8ee", emit=2.2, kind="emit"), (5.3, 0.02, 0.03), at=(0, -0.49, 0.12))
            G.box(m["floor_dark"], (1.8, 0.95, 0.76), at=(-3.6, 0, 0.38), bevel=0.02, maxseg=0.6)
            for sx in (-1.2, 1.3):
                # task chairs behind the desk
                G.box(m["fabric"], (0.5, 0.48, 0.09), at=(sx, 1.0, 0.5), bevel=0.03)
                G.box(m["fabric"], (0.46, 0.07, 0.56), at=(sx, 1.24, 0.92), rot=(-8, 0, 0), bevel=0.03)
                G.cyl(m["chrome"], 0.03, 0.4, at=(sx, 1.0, 0.27), seg=10)
                for a_ in range(5):
                    G.box(m["plastic_dark"], (0.3, 0.04, 0.03), at=(sx + 0.15 * math.cos(a_ * 1.2566), 1.0 + 0.15 * math.sin(a_ * 1.2566), 0.07), rot=(0, 0, a_ * 72))
            for sx in (-1.2, 1.3):
                G.box(m["plastic_dark"], (0.6, 0.04, 0.38), at=(sx, 0.25, 1.42), rot=(-8, 0, 0), bevel=0.01)
                G.box(m["plastic_dark"], (0.08, 0.08, 0.2), at=(sx, 0.3, 1.2))
        # columns
        for sx in (-16.6, 16.6):
            G.cyl(m["marble"], 0.45, H, at=(sx, 7.0, H / 2), seg=32)
            for bz in (0.06, 3.2, 6.6):
                G.cyl(m["bronze"], 0.465, 0.1 if bz < 1 else 0.05, at=(sx, 7.0, bz), seg=32)
        # lifts
        lift_portal(G, m, LIFT_X, y1, open_cabin=True, prefix="lift")
        lift_portal(G, m, LIFT_B_X, y1, open_cabin=False, prefix="liftB")
        G.box(m["steel"], (0.16, 0.03, 0.4), at=((LIFT_X + LIFT_B_X) / 2, y1 - 0.02, 1.2), bevel=0.005)
        G.box(m["led_blue"], (0.05, 0.02, 0.05), at=((LIFT_X + LIFT_B_X) / 2, y1 - 0.04, 1.25))
        # directory wall between the lifts and the corner
        G.box(m["wall_dark"], (3.2, 0.06, 3.4), at=(-17.0, y1 - 0.03, 2.4))
        with G.group("sign_directory", bake="none"):
            G.plane(M("sign_dir", "#ffffff", emit=1.5, kind="sign", sign="directory"), (3.0, 3.2), at=(-17.0, y1 - 0.07, 2.4), rot=(90, 0, 0), uvfit=True)
        # lounge
        G.box(m["carpet_warm"], (6.8, 5.0, 0.02), at=(-12.5, 4.6, 0.01), maxseg=0.8)
        with G.at((-12.5, 6.3, 0)):
            sofa(G, m, 2.6)
        with G.at((-15.2, 4.5, 0), rz=-90):
            sofa(G, m, 2.0)
        with G.at((-9.8, 4.5, 0), rz=90):
            sofa(G, m, 2.0)
        for tx, ty, tr, tz in ((-12.75, 4.6, 0.62, 0.36), (-11.95, 4.15, 0.4, 0.48)):
            G.cyl(m["marble"], tr, 0.05, at=(tx, ty, tz), seg=32)
            G.cyl(m["bronze"], tr + 0.008, 0.02, at=(tx, ty, tz - 0.034), seg=32)
            G.cyl(m["darkmetal"], 0.05, tz, at=(tx, ty, tz / 2), seg=10)
            G.cyl(m["darkmetal"], tr * 0.55, 0.02, at=(tx, ty, 0.03), seg=24)
        for lx in (-15.9, -9.1):
            G.cyl(m["bronze"], 0.016, 1.5, at=(lx, 6.9, 0.75), seg=8)
            G.cyl(m["bronze"], 0.17, 0.03, at=(lx, 6.9, 0.03), seg=20)
        for tx, ty, th, sd in ((-17.4, 2.2, 5.2, 1), (17.2, 1.9, 4.8, 2), (-6.4, 2.4, 4.4, 5), (14.6, 2.2, 3.8, 8)):
            with G.at((tx, ty, 0)):
                kit.indoor_tree(G, m, th, seed=sd)
        with G.at((2.0, 13.2, 0)):
            indoor_plant(G, m, 2.0, 3)
        with G.at((-4.2, 13.2, 0)):
            indoor_plant(G, m, 1.8, 4)
