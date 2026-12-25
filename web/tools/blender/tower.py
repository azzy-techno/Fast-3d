"""Balhamer Business Gate, Dammam - the building FAST works from - for the home page and the contact page.

  blender -b --factory-startup -P tools/blender/tower.py -- tower [--preview] [--fast] [--nobake]

Modelled from photographs: a curved prow with a flat nose, two square wings behind it, blue mirror glass,
stone fins that sweep down both sides, a stone crown with louvres and the building's own name on it.
The real tower has more storeys; here it is nine tiers, one per service, each a furnished floor that slides out.
Groups fl0..fl8 and roof are pivots; the page spreads the floors and slides one out. Units are metres.
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fastlib import *
import kit, eq
import numpy as np

reset_scene()
m = eq.emats(kit.mats())
G = Geo()
rnd = random.Random(11)
H = 3.1                        # height of a tier
N = 9
Z0 = 5.1                       # top of the two stone bands over the ground floor
ACC = ["#F5B83D", "#3E9BF0", "#1EC8B5", "#FF8A45", "#FF5347", "#7A8CFF", "#B57BFF", "#35D6E8", "#4ADE8C"]

STONE = M("bbg_stone", "#e9cb9b", rough=0.72)
FIN = M("fin_stone", "#efd2a2", rough=0.7)
FACADE = M("facade_glass", "#2a6fc4", rough=0.06, kind="facade")
LOBBY = M("facade_lobby", "#1d4a63", rough=0.06, kind="facade")
GROOVE = M("groove", "#28313b", rough=0.45, metal=0.3)
GRANITE = M("granite_black", "#23282e", rough=0.35)
SLAB = M("slab_white", "#eef1f4", rough=0.6)
CEIL = M("level_cap", "#b9c3ce", rough=0.7)     # closes a level from above, so an open floor never shows the one below it
DECK = M("deck_floor", "#c4ccd4", rough=0.45)
PAVE = M("plot_paving", "#d9d6d0", rough=0.85)
PAVE2 = M("plot_paving_b", "#c9b8a6", rough=0.85)
GRASS = M("plot_grass", "#7fa35c", rough=0.95)
ROAD = M("plot_road", "#4a5058", rough=0.92)
CONC = M("conc_a", "#c9c6bf", rough=0.82)
PRE = M("precast_a", "#e4ddcf", rough=0.75)
CART = M("carton", "#c89b66", rough=0.88)
ROB = M("robot", "#f0822e", rough=0.38, metal=0.1)
SHELL = M("vessel_shell", "#d3d8dc", rough=0.28, metal=0.7)
HOLO = M("holo", "#35d6e8", emit=3.0, kind="emit")
FRP = M("frp", "#dfe3e4", rough=0.5)
RED = m["paint_red"]

# ----------------------------------------------------------------------------- plan of the tower
NOSE, HALF, LONG, REACH = 2.2, 5.8, 11.9, 11.0   # half nose, half width, ellipse length, prow length
YJ, WX, WD = 3.5, 8.25, 4.1                      # where prow and wings meet, half wingspan, wing depth
TN = math.asin(REACH / LONG)


def side(t):
    """Right-hand flank: t = 0 at the wing, t = TN at the corner of the nose."""
    return (HALF * math.cos(t), YJ - LONG * math.sin(t))


def flank(t0, t1, n, sx=1):
    p = [side(t0 + (t1 - t0) * k / n) for k in range(n + 1)]
    return [(sx * x, y) for x, y in p]


YN = YJ - REACH
R_ = flank(TN, 0, 20)
OUTLINE = R_ + [(WX, YJ), (WX, YJ + WD), (-WX, YJ + WD), (-WX, YJ)] + [(-x, y) for x, y in reversed(R_)]   # CCW, starts at the right nose corner
PROW = [(-x, y) for x, y in reversed(R_)] + R_    # left wing joint -> nose -> right wing joint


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


def ribbon(mat, path, o0, o1, z0, z1, closed=False, nz=1):
    """Solid band that follows a path between offsets o0 (inner) and o1 (outer); z0 and z1 may vary along it."""
    n = len(path)
    lo = z0 if isinstance(z0, (list, tuple)) else [z0] * n
    hi = z1 if isinstance(z1, (list, tuple)) else [z1] * n
    A, B = off(path, o0, closed), off(path, o1, closed)
    v, f, q = [], [], 2 * (nz + 1)
    for i in range(n):
        zs = [lo[i] + (hi[i] - lo[i]) * k / nz for k in range(nz + 1)]
        v += [(*B[i], z) for z in zs] + [(*A[i], z) for z in reversed(zs)]
    for i in range(n if closed else n - 1):
        a, b = i * q, ((i + 1) % n) * q
        for j in range(q):
            k = (j + 1) % q
            f.append([a + j, b + j, b + k, a + k])
    if not closed:
        f.append(list(range(q)))
        f.append([(n - 1) * q + j for j in reversed(range(q))])
    G.add_raw(mat, v, f)


def skin(mat, path, o, z0, z1, closed=False, rows=1):
    """Glass skin: one sheet with panel coordinates (64 m of perimeter = 1, tier height = 1)."""
    P = off(path, o, closed)
    if closed:
        P.append(P[0])
    v, f, uv, d = [], [], [], 0.0
    for i, p in enumerate(P):
        if i:
            d += math.dist(P[i - 1], p)
        v += [(*p, z0), (*p, z1)]
        uv.append(d / 64.0)
    U = []
    for i in range(len(P) - 1):
        a = i * 2
        f.append([a, a + 2, a + 3, a + 1])
        U.append([(uv[i], 0), (uv[i + 1], 0), (uv[i + 1], 1), (uv[i], 1)])
    G.add_raw(mat, v, f, U)


# how far each fin runs from the wing towards the nose, read off the photograph (top one first)
REACHES = [58, 58, 62, 66, 70, 75, 80, 88, 98, 110, 126, 143, 163, 186, 215, 250]


def fin_angle(px):
    want, best = px / 285.0, 0.0
    f = lambda t: ((HALF - side(t)[0]) * math.cos(0.47) + (YJ - side(t)[1]) * math.sin(0.47))
    for k in range(400):
        t = TN * k / 400
        if f(t) / f(TN) <= want:
            best = t
    return best


def person(x, y, vest="", rz=0.0, s=1.0):
    """An engineer in vest and helmet or, with vest="office", someone at a desk."""
    office = bool(vest)
    navy, skin_ = M("wear_navy", "#22304f", rough=0.85), M("skin", "#b98562", rough=0.7)
    with G.at((x, y, 0), rz=rz, s=s):
        for sx in (-0.1, 0.1):
            G.cyl(navy, 0.085, 0.84, at=(sx, 0, 0.42), seg=7)
        G.box(M("wear_shirt", "#5f9fe0", rough=0.8) if office else M("wear_vest", "#d6e52a", rough=0.7), (0.44, 0.26, 0.62), at=(0, 0, 1.13), bevel=0.08)
        for sx in (-0.27, 0.27):
            G.cyl(navy, 0.06, 0.6, at=(sx, -0.05, 1.1), seg=6, rot=(12, 0, 0))
        G.sphere(skin_, 0.125, at=(0, 0, 1.58), seg=9, rings=6)
        G.sphere(M("wear_hair", "#2a211c", rough=0.9) if office else m["white"], 0.137 if office else 0.15, at=(0, 0.02 if office else 0, 1.64), seg=10, rings=6, scale=(1, 1.12, 0.72))


# ----------------------------------------------------------------------------- furnishing, one per discipline
def f_elec():
    for x in (-3.6, -0.6):
        with G.at((x, -1.9, 0)):
            G.box(m["paint_grey"], (1.9, 1.1, 1.3), at=(0, 0, 0.75), bevel=0.02)
            for sy in (-1, 1):
                for i in range(11):
                    G.box(m["paint_grey"], (0.03, 0.24, 1.05), at=(-0.85 + i * 0.17, sy * 0.66, 0.75))
            for k in range(3):
                G.cyl(m["porcelain"], 0.09, 0.42, at=(-0.5 + k * 0.4, -0.2, 1.62), seg=10, r2=0.05)
            G.cyl(m["paint_grey"], 0.18, 1.1, at=(0, 0.35, 1.85), axis="x", seg=12)
    for i in range(5):
        x = 2.0 + i * 0.86
        G.box(m["paint_ral"], (0.82, 0.8, 1.9), at=(x, -2.9, 0.97), bevel=0.02)
        G.box(m["paint_dark"], (0.5, 0.02, 0.4), at=(x, -3.31, 1.45))
        G.box(m["led_green"] if i % 2 else m["led_red"], (0.08, 0.02, 0.05), at=(x, -3.33, 1.2))
    eq.cable_tray(G, m, [(-5.0, -0.6, 2.35), (5.9, -0.6, 2.35)], w=0.5, rung=0.5)
    for k in range(3):
        G.tube(m["cable_red"], [(-5.0, -0.75 + k * 0.14, 2.42), (5.9, -0.75 + k * 0.14, 2.42)], 0.05, seg=6)


def f_mech():
    for x in (-3.4, 0.2):
        eq.pump(G, m, (x + 0.9, -2.4, 0.0), axis="x", size=1.35, mat=m["paint_green"], motor_mat=m["paint_blue"])
    G.box(m["paint_ral"], (3.0, 1.6, 1.8), at=(4.0, -2.4, 0.95), bevel=0.04)
    G.box(m["paint_dark"], (1.1, 0.03, 1.1), at=(3.4, -3.22, 1.0))
    G.cyl(m["steel"], 0.42, 0.05, at=(3.4, -3.25, 1.0), axis="y", seg=18)
    eq.pipe(G, m["paint_blue"], [(-2.5, -2.4, 1.2), (-2.5, -2.4, 2.3), (4.4, -2.4, 2.3)], 0.28)
    eq.pipe(G, m["paint_green"], [(1.1, -2.4, 1.2), (1.1, -2.4, 2.0), (1.1, -0.6, 2.0), (5.4, -0.6, 2.0)], 0.26)


def f_civil():
    G.box(m["soil_a"], (3.4, 2.4, 0.4), at=(-3.6, -2.3, 0.2), bevel=0.03)
    for x in (-4.7, -2.5):
        for y in (-3.0, -1.6):
            G.box(CONC, (0.36, 0.36, 1.2), at=(x, y, 0.95))
            for sx in (-0.1, 0.1):
                for sy in (-0.1, 0.1):
                    G.cyl(m["rebar"], 0.025, 0.7, at=(x + sx, y + sy, 1.85), seg=5)
    G.box(CONC, (2.7, 0.3, 0.3), at=(-3.6, -3.0, 1.5))
    G.box(CONC, (2.7, 0.3, 0.3), at=(-3.6, -1.6, 1.5))
    for k in range(4):
        G.box(PRE, (2.6, 1.4, 0.2), at=(0.6, -2.4, 0.16 + k * 0.28), bevel=0.02)
    for i in range(3):
        G.box(PRE, (0.16, 1.9, 1.7), at=(3.2 + i * 0.6, -2.3, 0.9), bevel=0.02, rot=(0, 8, 0))
    # a small excavator
    with G.at((5.2, -0.3, 0), rz=200):
        for sy in (-0.42, 0.42):
            G.box(m["rubber"], (1.5, 0.32, 0.36), at=(0, sy, 0.2), bevel=0.1)
        G.box(m["paint_yellow"], (1.2, 0.9, 0.55), at=(-0.1, 0, 0.7), bevel=0.06)
        G.box(m["glass_dark"], (0.5, 0.5, 0.6), at=(0.15, 0.18, 1.2), bevel=0.03)


def f_fab():
    eq.skid(G, M("primer", "#b5512f", rough=0.5, metal=0.2), 4.4, 1.9, at=(-2.8, -2.4, 0), h=0.24, cross=3)
    eq.vessel(G, SHELL, (-2.8, -2.4, 1.32), 0.72, 2.6, axis="x", head=0.45)
    for x in (-3.7, -1.9):
        eq.saddle(G, m, (x, -2.4, 0.24), 0.9, w=0.25)
        G.cyl(SHELL, 0.12, 0.3, at=(x, -2.4, 2.14), seg=12)
    G.cyl(SHELL, 0.85, 1.9, at=(1.6, -2.3, 1.0), seg=28)
    G.cyl(SHELL, 0.85, 0.25, at=(1.6, -2.3, 2.07), seg=28, r2=0.3)
    for k in range(3):
        G.ibeam(M("primer", "#b5512f"), 3.0, h=0.26, w=0.2, at=(4.4, -3.2 + k * 0.4, 0.2))
    G.box(m["paint_red"], (0.6, 0.8, 0.7), at=(3.4, -1.2, 0.4), bevel=0.04)


def f_fire():
    for y in (-3.0, -1.5):
        eq.pump(G, m, (-1.6, y, 0.0), axis="x", size=1.25, mat=RED, motor_mat=RED)
    eq.pipe(G, RED, [(-1.6, -3.0, 1.1), (-1.6, -3.0, 2.0), (3.2, -3.0, 2.0)], 0.26)
    eq.pipe(G, RED, [(-1.6, -1.5, 1.1), (-1.6, -1.5, 2.0), (3.2, -1.5, 2.0)], 0.26)
    for i in range(3):
        G.box(RED, (0.8, 0.45, 1.7), at=(1.2 + i * 0.95, -3.5, 0.9), bevel=0.03)
        G.box(m["screen"], (0.34, 0.02, 0.22), at=(1.2 + i * 0.95, -3.74, 1.35))
    for x in (4.6, 5.4):
        G.cyl(RED, 0.16, 0.8, at=(x, -2.6, 0.45), seg=14)
        G.sphere(RED, 0.18, at=(x, -2.6, 0.88), seg=12, rings=7)
        G.cyl(m["brass"], 0.09, 0.5, at=(x, -2.6, 0.6), axis="x", seg=10)


def f_it():
    for r_ in range(2):
        for i in range(8):
            x = -4.6 + i * 0.68
            y = -3.0 + r_ * 1.9
            G.box(m["paint_dark"], (0.64, 1.0, 2.1), at=(x, y, 1.08), bevel=0.015)
            for k in range(6):
                G.box(m["castiron"], (0.5, 0.02, 0.18), at=(x, y - 0.505, 0.4 + k * 0.29))
                G.box(m["led_green"] if (i * 3 + k) % 5 else m["led_amber"], (0.05, 0.02, 0.04), at=(x - 0.18, y - 0.52, 0.4 + k * 0.29))
                G.box(m["led_blue"], (0.05, 0.02, 0.04), at=(x - 0.08, y - 0.52, 0.4 + k * 0.29))
    G.box(m["paint_dark"], (3.4, 0.12, 1.6), at=(3.4, -1.0, 1.4))
    G.box(m["screen"], (3.2, 0.03, 1.4), at=(3.4, -1.075, 1.4))
    G.box(m["white"], (2.6, 0.8, 0.08), at=(3.4, -2.9, 0.8))
    for x in (2.6, 4.2):
        G.box(m["plastic_dark"], (0.7, 0.06, 0.42), at=(x, -2.75, 1.12))
        G.box(m["paint_dark"], (0.5, 0.5, 0.5), at=(x, -3.6, 0.45), bevel=0.06)


def f_auto():
    G.box(m["plastic_dark"], (9.4, 0.8, 0.1), at=(-0.4, -3.1, 0.92))
    for sy in (-0.42, 0.42):
        G.box(m["stainless"], (9.4, 0.08, 0.2), at=(-0.4, -3.1 + sy, 0.88))
    for x in (-4.6, -2.2, 0.2, 2.6, 4.0):
        G.box(m["paint_dark"], (0.1, 0.7, 0.8), at=(x, -3.1, 0.42))
    for i in range(6):
        G.box(CART, (0.6, 0.55, 0.46), at=(-4.4 + i * 1.6, -3.1, 1.2), bevel=0.02)
    for x in (-2.6, 1.6):
        G.cyl(m["paint_dark"], 0.42, 0.5, at=(x, -1.6, 0.25), seg=18)
        G.box(ROB, (0.5, 0.5, 0.5), at=(x, -1.6, 0.75), bevel=0.08)
        G.box(ROB, (0.3, 0.32, 1.2), at=(x, -1.75, 1.45), bevel=0.08, rot=(14, 0, 0))
        G.box(ROB, (0.26, 1.3, 0.26), at=(x, -2.4, 2.05), bevel=0.08, rot=(18, 0, 0))
        G.cyl(m["paint_dark"], 0.1, 0.4, at=(x, -3.0, 1.7), seg=10)
    G.box(m["paint_ral"], (1.4, 0.6, 1.9), at=(5.2, -1.4, 0.97), bevel=0.03)
    G.box(m["screen"], (0.7, 0.02, 0.5), at=(5.2, -1.71, 1.4))


def f_d3():
    G.cyl(m["paint_dark"], 1.7, 0.16, at=(-2.8, -2.2, 0.1), seg=36)
    G.lathe(HOLO, [(1.6, 0), (1.72, 0), (1.72, 0.04), (1.6, 0.04), (1.6, 0)], at=(-2.8, -2.2, 0.18), seg=40)
    e = 0.04
    for sx in (-0.9, 0.0, 0.9):
        for sy in (-0.5, 0.5):
            G.box(HOLO, (e, e, 1.5), at=(-2.8 + sx, -2.2 + sy, 0.95))
    for zz in (0.9, 1.7):
        for sy in (-0.5, 0.5):
            G.box(HOLO, (1.84, e, e), at=(-2.8, -2.2 + sy, zz))
        for sx in (-0.9, 0.0, 0.9):
            G.box(HOLO, (e, 1.04, e), at=(-2.8 + sx, -2.2, zz))
    for x in (1.2, 3.4, 5.4):
        G.box(m["white"], (1.7, 0.85, 0.08), at=(x, -2.8, 0.8), bevel=0.01)
        for dx in (-0.36, 0.36):
            G.box(m["screen"], (0.62, 0.05, 0.4), at=(x + dx, -2.6, 1.14))
        G.box(m["paint_dark"], (0.5, 0.5, 0.5), at=(x, -3.5, 0.45), bevel=0.06)
    for a in range(3):
        an = a * 2.094
        G.tube(m["paint_yellow"], [(5.2 + math.cos(an) * 0.5, -0.8 + math.sin(an) * 0.5, 0), (5.2, -0.8, 1.4)], 0.035, seg=6)
    G.box(m["white"], (0.36, 0.26, 0.46), at=(5.2, -0.8, 1.62), bevel=0.03)


def f_erp():
    for r_ in range(2):
        for i in range(4):
            x, y = -4.4 + i * 2.1, -3.2 + r_ * 1.7
            G.box(m["wood"], (1.6, 0.8, 0.07), at=(x, y, 0.8))
            G.box(m["screen"], (0.8, 0.05, 0.46), at=(x, y + 0.2, 1.14))
            G.box(m["paint_blue"] if (i + r_) % 2 else m["paint_dark"], (0.52, 0.52, 0.5), at=(x, y - 0.62, 0.45), bevel=0.08)
    G.box(m["screen"], (0.06, 3.2, 1.5), at=(5.9, -2.0, 1.4)) if False else None
    G.cyl(m["wood"], 0.95, 0.08, at=(4.9, -2.4, 0.8), seg=26)
    G.cyl(m["paint_dark"], 0.1, 0.8, at=(4.9, -2.4, 0.4), seg=10)
    for k in range(5):
        a = k * 1.2566
        G.box(m["paint_blue"], (0.44, 0.44, 0.5), at=(4.9 + math.cos(a) * 1.35, -2.4 + math.sin(a) * 1.35, 0.42), bevel=0.07, rot=(0, 0, math.degrees(a)))


# ----------------------------------------------------------------------------- the prow: one large piece per discipline
def p_elec():
    G.box(m["paint_dark"], (5.0, 1.9, 0.22), at=(0, 0, 0.11), bevel=0.02)                 # generator set
    G.box(m["paint_yellow"], (2.3, 1.2, 1.15), at=(-0.7, 0, 0.85), bevel=0.05)
    G.cyl(m["paint_grey"], 0.55, 1.2, at=(1.2, 0, 0.85), axis="x", seg=20)
    G.box(m["castiron"], (0.35, 1.6, 1.5), at=(-2.2, 0, 1.0), bevel=0.02)
    for k in range(7):
        G.box(m["steel"], (0.03, 1.4, 0.05), at=(-2.4, 0, 0.42 + k * 0.19))
    G.box(m["paint_ral"], (0.5, 0.9, 1.5), at=(2.2, 0, 0.98), bevel=0.02)
    G.box(m["screen"], (0.02, 0.5, 0.34), at=(2.46, 0, 1.35))
    G.tube(m["steel"], [(-0.9, 0.35, 1.4), (-0.9, 0.35, 2.05), (0.6, 0.35, 2.05)], 0.1, seg=8)
    for x, y, c in ((-2.0, -2.2, "cable_red"), (1.9, -2.2, "cable_red")):
        for sy in (-0.38, 0.38):
            G.cyl(m["wood"], 0.62, 0.07, at=(x, y + sy, 0.62), axis="y", seg=20)
        G.cyl(m[c], 0.44, 0.7, at=(x, y, 0.62), axis="y", seg=18)
    person(0.1, -2.1, rz=20)
    person(3.3, 1.0, rz=70)


def p_mech():
    G.box(CONC, (3.7, 3.4, 0.34), at=(-0.9, -0.1, 0.17), bevel=0.02)                      # cooling tower cell
    for k in range(6):
        G.box(FRP, (3.4, 3.1, 0.06), at=(-0.9, -0.1, 0.45 + k * 0.15))
    G.box(m["paint_dark"], (3.0, 2.7, 0.86), at=(-0.9, -0.1, 0.8))
    G.box(FRP, (3.4, 3.1, 0.95), at=(-0.9, -0.1, 1.72), bevel=0.03, maxseg=0.6)
    G.lathe(FRP, [(1.25, 2.2), (1.15, 2.4), (1.26, 2.72), (1.34, 2.72), (1.25, 2.4), (1.32, 2.2)], at=(-0.9, -0.1, 0), seg=30)
    for k in range(6):
        with G.at((-0.9, -0.1, 2.5), rz=k * 60):
            G.box(m["white"], (0.95, 0.3, 0.03), at=(0.62, 0, 0), rot=(20, 0, 0))
    eq.pipe(G, m["paint_blue"], [(0.9, 0.6, 0.6), (2.5, 0.6, 0.6), (2.5, -0.3, 0.6)], 0.32)
    eq.pump(G, m, (2.5, -0.7, 0.0), axis="y", size=0.95, mat=m["paint_blue"], motor_mat=m["paint_green"])
    person(-3.2, -1.4, rz=-60)
    person(1.3, -2.4, rz=30)


def p_civil():
    for k, (c, h) in enumerate(((M("road_top", "#3c4249", rough=0.9), 0.62), (M("road_base", "#8d8f8e", rough=0.95), 0.44), (m["soil_a"], 0.24))):
        G.box(c, (4.6 - 0.0 * k, 0.95, h), at=(-0.4, 0.9 - k * 0.95, h / 2), bevel=0.015, maxseg=0.6)
    for k in range(4):
        G.box(m["paint"], (0.6, 0.08, 0.012), at=(-2.1 + k * 1.15, 0.9, 0.63))
    with G.at((1.9, -2.0, 0)):                                                             # box culvert and rebar cage
        G.box(PRE, (1.3, 1.4, 0.16), at=(0, 0, 0.08))
        G.box(PRE, (1.3, 1.4, 0.16), at=(0, 0, 1.22))
        for sx in (-0.57, 0.57):
            G.box(PRE, (0.16, 1.4, 1.0), at=(sx, 0, 0.65))
    for a in range(8):
        an = a * 0.785
        G.cyl(m["rebar"], 0.03, 2.3, at=(3.5 + math.cos(an) * 0.38, 0.6 + math.sin(an) * 0.38, 1.15), seg=5)
    for k in range(7):
        G.lathe(m["rebar"], [(0.4, 0), (0.43, 0), (0.43, 0.04), (0.4, 0.04), (0.4, 0)], at=(3.5, 0.6, 0.2 + k * 0.33), seg=14)
    for x in (-2.6, -1.7, -0.8):
        G.cyl(ROB, 0.17, 0.5, at=(x, -1.9, 0.27), seg=10, r2=0.03)
        G.box(ROB, (0.42, 0.42, 0.04), at=(x, -1.9, 0.02))
    person(0.4, -1.9, rz=-20)
    person(-3.4, -0.2, rz=-70)


def p_fab():
    prim = M("primer", "#b5512f", rough=0.5, metal=0.2)
    for x in (-3.0, 0.9):                                                                  # portal frame
        G.ibeam(prim, 2.4, h=0.3, w=0.24, at=(x, 0.8, 1.2), rot=(0, 90, 0))
    G.ibeam(prim, 4.3, h=0.32, w=0.24, at=(-1.05, 0.8, 2.42))
    eq.pipe(G, SHELL, [(-2.6, -0.9, 0.7), (-0.2, -0.9, 0.7), (-0.2, -2.3, 0.7)], 0.42)
    for x, y, ax in ((-2.6, -0.9, "x"), (-0.2, -2.3, "y")):
        G.cyl(m["steel"], 0.38, 0.09, at=(x, y, 0.7), axis=ax, seg=20)
    for x in (-2.2, -0.9):
        G.box(m["paint_yellow"], (0.14, 0.7, 0.46), at=(x, -0.9, 0.23))
    G.box(m["steel"], (2.0, 1.1, 0.09), at=(2.4, -1.1, 0.86))
    for sx in (-0.85, 0.85):
        for sy in (-0.42, 0.42):
            G.box(m["paint_dark"], (0.09, 0.09, 0.82), at=(2.4 + sx, -1.1 + sy, 0.41))
    G.cyl(SHELL, 0.2, 1.0, at=(2.3, -1.1, 1.1), axis="x", seg=16)
    G.sphere(m["light_warm"], 0.09, at=(2.8, -1.32, 1.12), seg=8, rings=5)
    person(2.9, -2.0, rz=175)
    person(-3.6, -0.4, rz=-40)


def p_fire():
    G.cyl(RED, 0.78, 3.0, at=(-0.9, 0.5, 1.05), axis="x", seg=26)                          # foam bladder tank
    for sx in (-1.5, 1.5):
        G.sphere(RED, 0.78, at=(-0.9 + sx, 0.5, 1.05), seg=20, rings=10, scale=(0.45, 1, 1))
    for x in (-1.9, 0.1):
        G.box(m["paint_dark"], (0.18, 1.2, 0.5), at=(x, 0.5, 0.25))
    for y in (-0.9, -2.0):                                                                 # sprinkler ceiling grid
        G.cyl(RED, 0.07, 6.0 if y > -1 else 4.8, at=(0, y, 2.55), axis="x", seg=8)
        for k in range(4):
            G.cyl(m["brass"], 0.04, 0.24, at=(-2.0 + k * 1.33, y, 2.4), seg=6)
    G.cyl(RED, 0.09, 2.55, at=(2.6, -0.9, 1.27), seg=10)
    G.cyl(RED, 0.3, 0.09, at=(2.6, -1.1, 1.3), axis="y", seg=16)
    G.box(RED, (1.0, 0.36, 1.2), at=(2.5, 0.9, 1.2), bevel=0.03)
    G.lathe(M("hose", "#e8e2d2", rough=0.9), [(0.1, 0), (0.36, 0), (0.36, 0.1), (0.1, 0.1), (0.1, 0)], at=(2.5, 0.68, 1.2), rot=(90, 0, 0), seg=22)
    person(1.0, -1.6, rz=30)
    person(-3.5, -0.8, rz=-60)


def p_it():
    for k in range(5):                                                                     # control room: curved desk and video wall
        a = math.radians(-52 + k * 26)
        x, y = math.sin(a) * 2.7, 1.2 - math.cos(a) * 2.6
        with G.at((x, y, 0), rz=math.degrees(a)):
            G.box(m["white"], (1.24, 0.7, 0.08), at=(0, 0, 0.8), bevel=0.01)
            G.box(m["paint_dark"], (1.1, 0.08, 0.72), at=(0, -0.28, 0.4))
            for dx in (-0.29, 0.29):
                G.box(m["screen"], (0.54, 0.04, 0.34), at=(dx, -0.12, 1.12))
    G.box(m["paint_dark"], (5.6, 0.14, 1.9), at=(0, 2.0, 1.4))
    G.box(m["screen"], (5.4, 0.03, 1.7), at=(0, 1.915, 1.4))
    for x in (-1.0, 0.9):
        G.box(m["paint_dark"], (0.5, 0.5, 0.5), at=(x, -0.5, 0.45), bevel=0.07)
    person(-0.1, 0.4, vest="office", rz=180)
    person(3.2, 0.6, vest="office", rz=60)


def p_auto():
    for sx in (-1, 1):                                                                     # fenced robot cell
        for k in range(4):
            G.box(m["paint_yellow"], (0.06, 0.06, 1.2), at=(sx * 2.6, -1.2 + k * 0.9, 0.6))
        for z in (0.35, 0.75, 1.15):
            G.box(m["paint_yellow"], (0.03, 2.7, 0.03), at=(sx * 2.6, 0.15, z))
    G.cyl(m["paint_dark"], 0.62, 0.5, at=(0, 0.3, 0.25), seg=22)
    G.box(ROB, (0.75, 0.75, 0.62), at=(0, 0.3, 0.8), bevel=0.1)
    G.box(ROB, (0.4, 0.42, 1.5), at=(0, 0.12, 1.6), bevel=0.1, rot=(12, 0, 0))
    G.box(ROB, (0.34, 1.7, 0.34), at=(0, -0.62, 2.3), bevel=0.1, rot=(14, 0, 0))
    G.cyl(m["paint_dark"], 0.14, 0.6, at=(0, -1.4, 1.75), seg=12)
    G.box(m["paint_ral"], (1.5, 1.0, 0.7), at=(0, -1.6, 0.35), bevel=0.03)
    G.box(SHELL, (0.8, 0.6, 0.4), at=(0, -1.6, 0.92), bevel=0.08)
    for x in (-3.4, 3.4):
        G.box(m["paint_blue"], (0.9, 1.3, 0.3), at=(x, 0.7, 0.24), bevel=0.05)
        G.box(CART, (0.7, 0.8, 0.6), at=(x, 0.7, 0.72), bevel=0.03)
    person(1.7, -2.2, rz=30)


def p_d3():
    G.box(m["paint_dark"], (4.6, 2.4, 0.7), at=(-0.3, -0.2, 0.35), bevel=0.05)             # a plant and its digital twin
    G.box(HOLO, (4.66, 0.04, 0.05), at=(-0.3, -1.42, 0.62))
    G.box(HOLO, (0.04, 2.46, 0.05), at=(2.02, -0.2, 0.62))
    e = 0.035
    for x, y, r_, h in ((-1.7, 0.1, 0.45, 1.1), (-0.6, 0.1, 0.45, 1.1), (0.7, -0.1, 0.34, 1.7)):
        for z in (0.75, 0.75 + h / 2, 0.75 + h):
            G.lathe(HOLO, [(r_ - e, 0), (r_, 0), (r_, e), (r_ - e, e), (r_ - e, 0)], at=(x, y, z), seg=20)
        for k in range(8):
            G.box(HOLO, (e, e, h), at=(x + math.cos(k * 0.785) * r_, y + math.sin(k * 0.785) * r_, 0.75 + h / 2))
    for y in (-0.8, -0.95):
        G.box(HOLO, (3.4, e, e), at=(-0.4, y, 1.1))
    for k in range(5):
        G.box(HOLO, (e, e, 0.4), at=(-2.0 + k * 0.8, -0.87, 0.92))
    person(2.9, -0.8, vest="office", rz=70)
    person(-3.4, -0.6, vest="office", rz=-70)


def p_erp():
    G.box(m["wood"], (4.4, 1.5, 0.08), at=(-0.2, -0.3, 0.8), bevel=0.02)                   # meeting table under a dashboard
    for x in (-1.8, 1.4):
        G.box(m["paint_dark"], (0.12, 1.0, 0.76), at=(x, -0.3, 0.38))
    for k in range(4):
        for sy in (-1, 1):
            G.box(m["paint_blue"], (0.52, 0.5, 0.5), at=(-1.75 + k * 1.05, -0.3 + sy * 1.15, 0.42), bevel=0.08)
            G.box(m["paint_blue"], (0.5, 0.1, 0.6), at=(-1.75 + k * 1.05, -0.3 + sy * 1.4, 0.85), bevel=0.04)
    for x in (-1.2, 0.8):
        G.box(m["plastic_dark"], (0.5, 0.36, 0.03), at=(x, -0.3, 0.86))
        G.box(m["screen"], (0.5, 0.03, 0.3), at=(x, -0.12, 1.0))
    G.box(m["paint_dark"], (3.6, 0.1, 1.5), at=(-0.2, 1.95, 1.5))
    G.box(m["screen"], (3.4, 0.03, 1.35), at=(-0.2, 1.885, 1.5))
    for x in (-3.2, 3.0):
        G.cyl(m["white"], 0.26, 0.5, at=(x, -0.9, 0.25), seg=14, r2=0.32)
        G.sphere(M("canopy_a", "#6f9a4e", rough=0.9), 0.5, at=(x, -0.9, 0.95), seg=9, rings=6)
    person(2.6, 0.6, vest="office", rz=60)


FURNISH = [f_elec, f_mech, f_civil, f_fab, f_fire, f_it, f_auto, f_d3, f_erp]
PROWS = [p_elec, p_mech, p_civil, p_fab, p_fire, p_it, p_auto, p_d3, p_erp]

# ----------------------------------------------------------------------------- floors
IN = off(OUTLINE, -0.1, True)
for i in range(N):
    z = Z0 + i * H
    acc = M(f"acc{i}", ACC[i], emit=2.4, kind="emit", floor=i)
    with G.at((0, 0, z)):
        with G.group(f"fl{i}", bake="vc", pivot=(0, 0, 0), floor=i):
            ribbon(SLAB, OUTLINE, -0.5, -0.1, 0.0, 0.27, closed=True)
            G.extrude(DECK, off(OUTLINE, -0.22, True), 0.02, at=(0, 0, 0.26), maxseg=1.15)
            ribbon(acc, OUTLINE, -0.12, -0.06, 0.07, 0.19, closed=True)     # lit edge, hidden behind the glass until the floor opens
            if i < N - 1:
                G.extrude(CEIL, off(OUTLINE, -0.03, True), 0.02, at=(0, 0, H - 0.04))
            for x, y in ((-7.4, 4.3), (7.4, 4.3), (-7.4, 6.8), (7.4, 6.8), (-4.9, -0.6), (4.9, -0.6), (-1.9, -6.7), (1.9, -6.7)):
                G.cyl(CONC, 0.2, H - 0.36, at=(x, y, 0.28 + (H - 0.36) / 2), seg=12)
            with G.at((-0.4, 6.7, 0.28)):                          # open floor, no lift block: a back row and a front piece
                FURNISH[i]()
            with G.at((0, -2.6, 0.28)):
                PROWS[i]()
            # the fins: two to a tier, short at the top, sweeping out towards the nose further down
            if i < 8:
                for k in (0, 1):
                    t = fin_angle(REACHES[15 - (2 * i + k)])
                    for sx in (-1, 1):
                        p = flank(t, 0, 12) if sx > 0 else flank(0, t, 12, -1)
                        ribbon(FIN, p, -0.02, 0.24, 0.42 + k * 1.55, 0.98 + k * 1.55)
            else:
                for k in range(3):
                    ribbon(GROOVE, PROW, -0.02, 0.07, 1.62 + k * 0.17, 1.72 + k * 0.17)
        with G.group(f"glass{i}", bake="none", pivot=(0, 0, 0), parent=f"fl{i}"):
            skin(FACADE, OUTLINE, 0.0, 0.0, H, closed=True)

# ----------------------------------------------------------------------------- crown
zr = Z0 + N * H
NS = 26
FR = flank(TN, 0, NS)                                       # right flank, nose first


def crest(s):
    """Top of the crown; s = 0 at the wing, 1 at the nose."""
    return 2.05 + 4.4 * s - 3.2 * s * s


with G.at((0, 0, zr)):
    with G.group("roof", bake="vc", pivot=(0, 0, 0)):
        G.extrude(PAVE2, IN, 0.12, at=(0, 0, 0.0), maxseg=1.0)
        ribbon(STONE, OUTLINE, -0.45, 0.14, 0.0, 0.72, closed=True)
        for sx in (-1, 1):
            S_ = [1 - k / NS for k in range(NS + 1)]
            path = FR if sx > 0 else [(-x, y) for x, y in reversed(FR)]
            ss = S_ if sx > 0 else S_[::-1]
            top = [crest(s) for s in ss]
            ribbon(STONE, path, -0.4, 0.34, [t - 0.95 if s > 0.42 else 0.72 for s, t in zip(ss, top)], top, nz=2)
            pick = [k for k, s in enumerate(ss) if 0.4 <= s <= 0.97]
            seg = [path[k] for k in pick]
            ribbon(GROOVE, seg, -0.42, -0.34, 0.7, [crest(ss[k]) - 0.9 for k in pick])
            for q in range(5):                               # louvres inside the opening
                run = [k for k in pick if crest(ss[k]) - 1.0 > 0.9 + q * 0.3 and ss[k] > 0.44]
                if len(run) > 1:
                    ribbon(STONE, [path[k] for k in run], -0.3, 0.02, 0.86 + q * 0.3, 0.96 + q * 0.3)
            slot = [path[k] for k, s in enumerate(ss) if 0.06 <= s <= 0.4]
            ribbon(GROOVE, slot, 0.3, 0.36, 1.06, 1.24)
            # rail for the cleaning gondola
            for p, q in list(zip(off(path, 0.12), off(path, 0.62)))[::3]:
                G.tube(m["steel"], [(*p, 0.12), (*q, 0.34)], 0.03, seg=5)
            # the horn that closes the arch at the corner of the nose
            c, d = (sx * NOSE, YN), (sx * 0.62, -0.78)
            n_ = (-d[1], d[0])
            prof = [(-0.5, 0.5), (0.22, 0.5), (0.95, crest(1) + 0.22), (-0.5, crest(1))]
            v = [(c[0] + d[0] * r_ + n_[0] * w, c[1] + d[1] * r_ + n_[1] * w, z_) for w in (-0.17, 0.17) for r_, z_ in prof]
            G.add_raw(STONE, v, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]])
            # square caps of the wings, with a barred opening at the side
            G.box(STONE, (WX - HALF + 0.5, WD + 0.3, 2.5), at=(sx * (WX + HALF - 0.2) / 2, YJ + WD / 2, 1.25), maxseg=0.8)
            G.box(GROOVE, (0.03, 1.5, 0.8), at=(sx * (WX + 0.075), YJ + 2.3, 1.5))
            for k in range(5):
                G.box(STONE, (0.06, 1.5, 0.06), at=(sx * (WX + 0.09), YJ + 2.3, 1.2 + k * 0.16))
            G.tube(m["steel"], [(sx * (HALF + 0.3), YJ - 0.55, 0.34), (sx * (WX + 0.6), YJ - 0.55, 0.34), (sx * (WX + 0.6), YJ + WD + 0.5, 0.34)], 0.045, seg=6)
        G.tube(m["steel"], [(*p, 0.34) for p in off(PROW, 0.62)], 0.045, seg=6, bend=0.05)
        G.box(STONE, (2 * HALF, 0.4, 1.5), at=(0, YJ + WD - 0.15, 0.75), maxseg=0.9)
        G.box(STONE, (2 * NOSE - 0.1, 0.4, 2.35), at=(0, YN + 0.1, 1.55), maxseg=0.5)      # plain panel at the nose
        for y in (1.6, -1.7):                                                               # cooling towers behind the parapet
            G.box(CONC, (2.7, 2.7, 0.3), at=(0, y, 0.24))
            for k in range(4):
                G.box(FRP, (2.5, 2.5, 0.06), at=(0, y, 0.5 + k * 0.16))
            G.box(FRP, (2.5, 2.5, 0.9), at=(0, y, 1.55), bevel=0.02, maxseg=0.6)
            G.lathe(FRP, [(1.0, 2.0), (0.95, 2.2), (1.06, 2.55), (1.13, 2.55), (1.05, 2.2), (1.07, 2.0)], at=(0, y, 0), seg=30)
        eq.pipe(G, m["paint_blue"], [(2.4, 2.6, 0.5), (2.4, -2.8, 0.5), (0.6, -4.2, 0.5)], 0.3)
        eq.pipe(G, M("pipe_hot", "#c8502f", rough=0.42, metal=0.2), [(-2.4, 2.6, 0.5), (-2.4, -2.8, 0.5), (-0.6, -4.2, 0.5)], 0.26)
    for i, y in enumerate((1.6, -1.7)):
        with G.group(f"fan{i}", bake="vc", pivot=(0, y, 2.3), parent="roof", spin=[0, 1, 0, 5.0]):
            G.cyl(m["paint_dark"], 0.2, 0.2, at=(0, y, 2.3), seg=12)
            for k in range(6):
                with G.at((0, y, 2.3), rz=k * 60):
                    G.box(m["white"], (0.8, 0.28, 0.03), at=(0.52, 0, 0), rot=(20, 0, 0))

# ----------------------------------------------------------------------------- ground floor: columns, glass, two stone bands
with G.group("base", bake="vc"):
    G.extrude(GRANITE, off(OUTLINE, 1.7, True), 0.14, maxseg=1.4)
    G.extrude(GRANITE, off(OUTLINE, 1.2, True), 0.14, at=(0, 0, 0.14), maxseg=1.4)
    ribbon(STONE, OUTLINE, -0.5, 0.26, 3.12, 3.72, closed=True)
    ribbon(STONE, OUTLINE, -0.5, 0.26, 4.5, 5.1, closed=True)
    G.extrude(SLAB, IN, 0.1, at=(0, 0, 3.0), maxseg=1.4)
    G.extrude(CEIL, off(OUTLINE, -0.03, True), 0.02, at=(0, 0, Z0 - 0.04))
    for t in (0.0, 0.3, 0.56, 0.8, 1.0):
        x, y = side(TN * t)
        for sx in (-1, 1):
            G.box(STONE, (0.62, 0.62, 2.9), at=(sx * (x - 0.22), y + 0.2, 1.7), maxseg=0.7)
    for sx in (-1, 1):
        for y in (YJ + 0.25, YJ + WD - 0.25):
            G.box(STONE, (0.62, 0.62, 2.9), at=(sx * (WX - 0.25), y, 1.7), maxseg=0.7)
    for x in (-3.0, 3.0):
        G.box(STONE, (0.62, 0.62, 2.9), at=(x, YJ + WD - 0.25, 1.7), maxseg=0.7)
    for x in (-0.85, 0.0, 0.85):
        G.box(m["stainless"], (0.05, 0.06, 1.7), at=(x, YN + 0.72, 1.13))
    G.box(m["stainless"], (2.6, 0.06, 0.06), at=(0, YN + 0.72, 1.98))
with G.group("base_glass", bake="none"):
    skin(LOBBY, OUTLINE, -0.75, 0.28, 3.12, closed=True)
    skin(FACADE, OUTLINE, 0.0, 3.6, 4.6, closed=True)

# ----------------------------------------------------------------------------- plot
PX, PY = 15.4, 14.8


def rounded(w, d, r, n=8):
    pts = []
    for cx, cy, a0 in ((w - r, d - r, 0), (-w + r, d - r, 90), (-w + r, -d + r, 180), (w - r, -d + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return pts


with G.group("plot", bake="vc"):
    G.extrude(M("plot_edge", "#b9c2cb", rough=0.8), rounded(PX, PY, 2.4), 0.5, at=(0, 0, -0.5), bevel=0.06, maxseg=1.6)
    G.plane(PAVE, (2 * PX - 3.4, 2 * PY - 3.4), at=(0, 0, 0.012), sub=(44, 42))
    # ring road
    for y in (-PY + 1.9, PY - 1.9):
        G.plane(ROAD, (2 * PX - 3.0, 2.3), at=(0, y, 0.02), sub=(40, 4))
    for x in (-PX + 1.9, PX - 1.9):
        G.plane(ROAD, (2.3, 2 * PY - 3.0), at=(x, 0, 0.021), sub=(4, 40))
    for k in range(17):
        for y in (-PY + 1.9, PY - 1.9):
            G.box(m["paint"], (0.8, 0.09, 0.012), at=(-11.6 + k * 1.45, y, 0.03))
    for k in range(15):
        for x in (-PX + 1.9, PX - 1.9):
            G.box(m["paint"], (0.09, 0.8, 0.012), at=(x, -10.2 + k * 1.45, 0.03))
    # forecourt: clay paving, black planters, parking on the right
    G.plane(PAVE2, (20.6, 5.6), at=(0, -8.6, 0.016), sub=(26, 8))
    BEDS = [(-10.6, -1.2, 2.2, 8.6), (10.6, 0.6, 2.2, 5.0), (-6.4, -9.9, 5.6, 1.5), (6.4, -9.9, 5.6, 1.5), (0, 10.3, 17.0, 1.7), (-10.6, 6.6, 2.2, 4.6), (10.6, 7.2, 2.2, 4.0)]
    for x, y, w, d in BEDS:
        G.box(GRANITE, (w + 0.3, d + 0.3, 0.3), at=(x, y, 0.15), maxseg=1.0)
        G.box(GRASS, (w, d, 0.34), at=(x, y, 0.17), maxseg=0.7)
    for k in range(6):
        G.box(m["paint"], (2.6, 0.07, 0.012), at=(10.6, -8.0 + k * 1.15, 0.03))

LEAF = [M("canopy_a", "#6f9a4e", rough=0.9), M("canopy_b", "#5d8742", rough=0.9), M("canopy_c", "#86ab5a", rough=0.9)]


def tree(x, y, s=1.0):
    mat = rnd.choice(LEAF)
    G.cyl(m["trunk"], 0.11 * s, 1.5 * s, at=(x, y, 0.95 * s), seg=6)
    G.sphere(mat, 0.95 * s, at=(x, y, 2.2 * s), seg=9, rings=6, scale=(1, 1, 0.9))
    a = rnd.uniform(0, 6.28)
    G.sphere(mat, 0.62 * s, at=(x + math.cos(a) * 0.55 * s, y + math.sin(a) * 0.55 * s, 2.75 * s), seg=8, rings=5)


def palm(x, y, h=4.6):
    G.cyl(m["trunk"], 0.14, h, at=(x, y, h / 2), seg=6, r2=0.09)
    a0 = rnd.uniform(0, 6.28)
    for k in range(10):
        az = a0 + k * 0.6283
        L, tilt = rnd.uniform(1.6, 2.0), rnd.uniform(12, 38)
        c, s_ = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
        G.plane(m["leaf"], (L, 0.5), at=(x + math.cos(az) * L / 2 * c, y + math.sin(az) * L / 2 * c, h + 0.06 - s_ * L / 2), rot=(0, tilt, math.degrees(az)))


with G.group("green", bake="vc"):
    for y in (-4.6, -2.3, 0.2, 2.4, 5.4, 7.8):
        tree(-10.6 + rnd.uniform(-0.3, 0.3), y, rnd.uniform(0.95, 1.25))
    for y in (-1.0, 1.0, 6.2, 8.4):
        tree(10.6 + rnd.uniform(-0.3, 0.3), y, rnd.uniform(0.95, 1.2))
    for x in (-8.8, -6.9, -5.0, 6.3, 8.6):
        palm(x, -9.9, rnd.uniform(3.6, 4.6))
    for x in (-7.2, -3.6, 0.2, 3.7, 7.2):
        tree(x, 10.3, rnd.uniform(0.9, 1.15))
    # street lamps with two arms, as on the road in front of the tower
    for x, y in ((-10.6, -11.2), (0, -11.2), (10.6, -11.2), (12.0, 3.4), (-12.0, 3.4), (0, 11.6)):
        G.cyl(m["paint_dark"], 0.06, 4.6, at=(x, y, 2.3), seg=6)
        for sx in (-1, 1):
            G.tube(m["paint_dark"], [(x, y, 4.2), (x + sx * 0.25, y, 4.75), (x + sx * 1.0, y, 4.95)], 0.045, seg=5)
            G.box(m["light_soft"], (0.42, 0.16, 0.05), at=(x + sx * 1.1, y, 4.92))
    person(-1.6, -9.0, rz=20)
    person(1.4, -10.4, vest="office", rz=160)
    person(4.9, -8.6, rz=80)


def car(mat):
    G.box(mat, (1.9, 0.86, 0.36), at=(0, 0, 0.36), bevel=0.09)
    G.box(m["glass_dark"], (1.05, 0.76, 0.3), at=(-0.08, 0, 0.66), bevel=0.09)
    G.box(m["head"], (0.02, 0.66, 0.08), at=(0.955, 0, 0.4))
    G.box(m["tail"], (0.02, 0.66, 0.08), at=(-0.955, 0, 0.42))
    for x in (-0.58, 0.58):
        for y in (-0.42, 0.42):
            G.cyl(m["rubber"], 0.19, 0.1, at=(x, y, 0.2), axis="y", seg=12)


CARS = [M("car_white", "#f4f6f8", rough=0.25, metal=0.2), M("car_blue", "#2a62d8", rough=0.25, metal=0.3), M("car_red", "#c8352c", rough=0.25, metal=0.3), M("car_grey", "#6d7884", rough=0.25, metal=0.4)]
# cars circulating on the ring road (the page drives them), and parked ones
for i in range(4):
    with G.group(f"car{i}", bake="vc", pivot=(0, 0, 0), loop=[PX - 1.9, PY - 1.9, 0.55 if i % 2 else -0.55, 3.0, i * 0.25 + 0.05]):
        with G.at((0, 0, 0.02)):
            car(CARS[i])
with G.group("parked", bake="vc"):
    for k, i in ((0, 0), (1, 3), (3, 1), (4, 2)):
        with G.at((10.6, -7.42 + k * 1.15, 0.02), rz=180):
            car(CARS[i])

G.finish()

# ----------------------------------------------------------------------------- light, bake, export
sc = bpy.context.scene
empties = {o.name: o for o in sc.objects if o.type == "EMPTY"}
rest = {k: v.location.copy() for k, v in empties.items()}


def pose(gap, out=-1, slide=0.0):
    for i in range(N):
        empties[f"fl{i}"].location = rest[f"fl{i}"] + Vector((slide * 0.57 if i == out else 0, -slide * 0.82 if i == out else 0, gap * i + (3.6 if 0 <= out < i else 0)))
    empties["roof"].location = rest["roof"] + Vector((0, 0, gap * N + (3.6 if out >= 0 else 0)))
    bpy.context.view_layer.update()


set_world_color("#dfe8f5", 0.7)
add_area((26, -34, 52), 30, 52000, color=(1.0, 0.95, 0.88), target=(0, 0, 12))
add_area((-40, -14, 30), 24, 15000, color=(0.82, 0.9, 1.0), target=(0, 0, 14))
add_area((10, 40, 40), 24, 15000, color=(0.9, 0.95, 1.0), target=(0, 0, 14))
for i, (x, y) in enumerate(((3, -11.7), (-6, 11.7), (13.5, 5), (-13.5, -3))):
    if f"car{i}" in empties:
        empties[f"car{i}"].location = (x * 1.0, y * 1.1, 0)

if arg("--preview"):
    render_preview("tower_closed", (38, -56, 30), (0, 0, 17.5), fov=33, res=(900, 1000), samples=24)
    render_preview("tower_front", (0, -75, 14), (0, 0, 17.5), fov=33, res=(700, 1000), samples=24)
    render_preview("tower_crown", (17, -30, 44), (0, -1, 34), fov=36, res=(1000, 800), samples=24)
    pose(0, 4, 7.0)
    render_preview("tower_open", (26, -36, 38), (3, -4, 20), fov=34, res=(1000, 900), samples=24)
    pose(0)

if arg("--floors"):                                            # every open floor, from the website's angle and from above
    for i in range(N):
        pose(0, i, 7.0)
        z = Z0 + i * H
        render_preview(f"tower_f{i + 1}", (24, -31, z + 17), (3.4, -4, z + 1.2), fov=30, res=(640, 460), samples=12)
        for k, e in empties.items():                               # lift everything above out of the way for the plan
            if k == "roof" or (k.startswith("fl") and k[2:].isdigit() and int(k[2:]) > i):
                e.location.z += 200
        bpy.context.view_layer.update()
        render_preview(f"tower_p{i + 1}", (4.0, -5.8, z + 40), (4.0, -5.7, z), fov=30, res=(460, 460), samples=8)
    pose(0)

if not arg("--nobake"):
    pose(3.2)
    # the ceilings stay out of the bake, or they would shade their own floors; they take the brightness of the open decks
    meshes = [o for o in sc.objects if o.type == "MESH"]
    wears = lambda o, name: any(k.material and k.material.name.startswith(name) for k in o.material_slots)
    ceil = [o for o in meshes if wears(o, "level_cap")]
    for o in ceil:
        o["bake"], o.hide_render = "none", True
    bake_vertex(samples=48 if arg("--fast") else 160)
    decks = []
    for o in (o for o in meshes if wears(o, "deck_floor")):
        a = o.data.color_attributes["Col"]
        buf = np.empty(len(a.data) * 4, dtype=np.float32)
        a.data.foreach_get("color", buf)
        decks.append(buf.reshape(-1, 4)[:, :3])
    tone = np.percentile(np.concatenate(decks), 60, axis=0)
    for o in ceil:
        a = o.data.color_attributes.get("Col") or o.data.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
        o.data.color_attributes.active_color = a
        a.data.foreach_set("color", np.tile(np.append(tone, 1.0).astype(np.float32), len(a.data)))
        o["bake"], o.hide_render = "vc", False
    log(f"{len(ceil)} ceilings, tone {tone.round(2)}")
    pose(0)
    for i in range(4):
        empties[f"car{i}"].location = rest[f"car{i}"]
    export_glb("tower")
