"""Gallery floor plate shared by levels 01-08, in floor-local coordinates (z = 0 is the finished floor).

A bright exhibition hall: pale polished floor, a canopy of oak fins rolling overhead like a wave, glass on
three sides and one dark media wall on the core. The visitor steps out of the lift on the core wall
(y = GY1); each level sets its own stages out across the floor (see exhibit_common.LAYOUTS).
"""
import math
from fastlib import M, set_sky, add_area
from building import W, MOD, LIFT_X, LIFT_B_X, LOBBY_BACK, lift_portal, sofa
import kit

GX0, GX1 = -W / 2 + 0.6, W / 2 - 0.6     # inside faces of the end glazing
GY0, GY1 = 0.35, LOBBY_BACK              # front glazing .. core wall
GH = 6.0                                 # floor to soffit
ROWS = (3.3, 7.0, 10.6)                  # light rows above the canopy
MEDIA = (8.4, 2.95, 12.0, 4.0)           # media wall: centre x, centre z, width, height


def canopy(x, y):
    """Lower edge of the oak canopy."""
    return 4.98 + 0.40 * math.sin(0.27 * x + 0.9 * math.sin(0.30 * y + 0.4)) + 0.13 * math.sin(0.62 * y + 0.21 * x)


def fins(G, mat):
    n, t, top = 15, 0.065, 5.86
    x = GX0 + 0.35
    while x < GX1 - 0.2:
        verts, faces, uvs = [], [], []
        for j in range(n + 1):
            y = GY0 + 0.45 + (GY1 - GY0 - 0.6) * j / n
            z = canopy(x, y)
            verts += [(x - t / 2, y, z), (x + t / 2, y, z), (x + t / 2, y, top), (x - t / 2, y, top)]
        for j in range(n):
            a, b = j * 4, j * 4 + 4
            for q in ((a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1), (a + 3, a, b, b + 3)):
                faces.append(list(q))
                uvs.append([((verts[i][2] + verts[i][0]) / 1.2, verts[i][1] / 1.2) for i in q])
        G.add_raw(mat, verts, faces, uvs)
        x += 0.44


def gallery(G, m, lm="lm_floor"):
    cx, cy = 0.0, (GY0 + GY1) / 2
    oak = M("oak_fin", "#bfa583", rough=0.55, tex="wood", tile=1.2)
    floor = M("floor_hall", "#c9c4ba", rough=0.12, tex="polished", tile=4.8)
    plaster = M("plaster", "#ded9cf", rough=0.92)
    mx, mz, mw, mh = MEDIA
    with G.group("sills", bake="vc"):
        for lx in (LIFT_B_X, LIFT_X):
            G.box(m["steel"], (1.6, 0.56, 0.1), at=(lx, GY1 + 0.24, -0.046))
    with G.group("shell", bake="lm", lm=lm, env="floor", shell=1):
        G.box(floor, (GX1 - GX0 + 0.6, GY1 - GY0 + 0.3, 0.2), at=(cx, cy - 0.15, -0.1))
        G.box(plaster, (GX1 - GX0 + 0.6, GY1 - GY0 + 0.3, 0.2), at=(cx, cy - 0.15, GH + 0.1))
        # core wall built around the two lift openings
        lw, lh = 1.4, 2.5
        edges = [GX0 - 0.3, LIFT_B_X - lw / 2, LIFT_B_X + lw / 2, LIFT_X - lw / 2, LIFT_X + lw / 2, GX1 + 0.3]
        for a_, b_ in ((edges[0], edges[1]), (edges[2], edges[3]), (edges[4], edges[5])):
            G.box(m["stone_wall"], (b_ - a_, 0.3, GH), at=((a_ + b_) / 2, GY1 + 0.15, GH / 2))
        for lx in (LIFT_B_X, LIFT_X):
            G.box(m["stone_wall"], (lw, 0.3, GH - lh), at=(lx, GY1 + 0.15, lh + (GH - lh) / 2))
        # the media wall stands proud of the stone
        G.box(m["wall_dark"], (mw + 0.5, 0.16, mh + 0.5), at=(mx, GY1 - 0.08, mz))
        # sill and head of the glazing on three sides
        for z, hh in ((0.1, 0.2), (GH - 0.2, 0.4)):
            G.box(plaster, (GX1 - GX0 + 0.6, 0.25, hh), at=(cx, GY0 - 0.1, z))
            for sx in (-1, 1):
                G.box(plaster, (0.25, GY1 - GY0, hh), at=(sx * (GX1 + 0.1), cy, z))
        for x in (-16, -8, 0, 8, 16):
            G.cyl(plaster, 0.34, GH, at=(x, GY0 + 0.95, GH / 2), seg=28)

    with G.group("glazing", bake="none", shell=1, env="floor"):
        x = GX0 + 0.4
        while x < GX1:
            G.plane(m["glass_clear"], (MOD - 0.05, 5.4), at=(x + MOD / 2 - 0.4, GY0, 2.9), rot=(-90, 0, 0))
            x += MOD
        for sx in (-1, 1):
            y = GY0 + 1.0
            while y < GY1 - 0.5:
                G.plane(m["glass_clear"], (MOD - 0.05, 5.4), at=(sx * GX1, y, 2.9), rot=(0, -90 * sx, 0))
                y += MOD

    with G.group("fit", bake="vc", shell=1, env="floor"):
        x = GX0 - 0.6
        while x <= GX1 + 0.6:
            G.box(m["darkmetal"], (0.05, 0.14, GH - 0.6), at=(x, GY0, GH / 2 - 0.1))
            x += MOD
        for sx in (-1, 1):
            y = GY0
            while y < GY1:
                G.box(m["darkmetal"], (0.14, 0.05, GH - 0.6), at=(sx * GX1, y, GH / 2 - 0.1))
                y += MOD
        fins(G, oak)
        # oak battens either side of the media wall
        for a_, b_ in ((-0.55, mx - mw / 2 - 0.35), (mx + mw / 2 + 0.35, GX1)):
            n = int((b_ - a_) / 0.16)
            for i in range(n):
                G.box(oak, (0.08, 0.07, GH - 0.9), at=(a_ + 0.08 + i * 0.16, GY1 - 0.035, GH / 2 - 0.35))
        # photo frames on the core wall beside the lift
        for fx in (-5.6, -3.7, -1.8):
            G.box(m["darkmetal"], (1.6, 0.05, 1.22), at=(fx, GY1 - 0.03, 1.8), bevel=0.008)
        for tx, ty, th, sd in ((-17.3, 12.2, 3.9, 5), (-16.9, 2.9, 4.2, 11), (17.8, 12.6, 3.7, 9)):
            with G.at((tx, ty, 0)):
                kit.indoor_tree(G, m, th, seed=sd)
        # a place to sit by the window, on a round rug
        G.cyl(m["carpet"], 2.5, 0.02, at=(-12.4, 4.6, 0.01), seg=48)
        with G.at((-12.4, 6.0, 0)):
            sofa(G, m, 2.6)
        G.cyl(m["marble"], 0.55, 0.05, at=(-12.4, 4.4, 0.38), seg=28)
        G.cyl(m["darkmetal"], 0.05, 0.36, at=(-12.4, 4.4, 0.18), seg=10)
        lift_portal(G, m, LIFT_X, GY1, open_cabin=True, prefix="lift")
        lift_portal(G, m, LIFT_B_X, GY1, open_cabin=False, prefix="liftB")
        G.box(m["steel"], (0.16, 0.03, 0.4), at=((LIFT_X + LIFT_B_X) / 2, GY1 - 0.02, 1.2), bevel=0.005)

    with G.group("lights", bake="none", shell=1):
        # light lines above the canopy glow through the gaps; one more washes the top of the core wall
        for row_y in ROWS:
            G.box(m["light_cool"], (GX1 - GX0 - 2.0, 0.09, 0.012), at=(cx, row_y, 5.9))
        G.box(m["light_warm"], (GX1 - GX0 - 1.0, 0.05, 0.012), at=(cx, GY1 - 0.5, 5.86))
        for x in (-16, -8, 0, 8, 16):
            G.box(m["light_soft"], (0.035, 0.012, 3.6), at=(x, GY0 + 0.95 + 0.345, 2.3))

    with G.group("signs", bake="none", shell=1):
        G.plane(M("sign_floor", "#ffffff", emit=1.2, kind="sign", sign="floor"), (mw, mh), at=(mx, GY1 - 0.166, mz), rot=(90, 0, 0), uvfit=True)
        for i, fx in enumerate((-5.6, -3.7, -1.8)):
            G.plane(M(f"sign_photo{i}", "#cccccc", emit=1.0, kind="sign", sign=f"photo{i}"), (1.5, 1.12), at=(fx, GY1 - 0.062, 1.8), rot=(90, 0, 0), uvfit=True)

    # camera shots / stands shared by all floors (each exhibit adds its overview and stations)
    G.shot("arrive", (LIFT_X + 0.4, 12.9, 1.66), (2.5, 6.4, 1.5), fov=56)
    G.shot("lift", (-4.3, 10.6, 1.66), (-5.4, 14.0, 1.75), fov=52)
    G.stand("arrive", (LIFT_X + 2.6, 11.6, 0), (LIFT_X + 0.4, 12.9, 1.6))
    G.stand("lift", (-2.2, 12.5, 0), (-4.3, 10.6, 1.6))
    G.hotspot("lift", (LIFT_X, GY1 - 0.1, 2.9))


def gallery_lighting(stages=()):
    """Lights used when baking / previewing a gallery floor and its exhibit."""
    set_sky("sunset")
    for row_y in ROWS:
        add_area((0, row_y, 4.25), (36.0, 0.5), 560, color=(1.0, 0.96, 0.9), rot=(0, 0, 0))
        add_area((0, row_y, 5.8), (36.0, 0.3), 210, color=(1.0, 0.93, 0.82), rot=(0, 0, 0))
    add_area((0, 13.0, 5.6), (36.0, 0.15), 190, color=(1.0, 0.88, 0.72), target=(0, 14.0, 1.5))
    # the media wall gives off a little light of its own
    add_area((MEDIA[0], GY1 - 0.4, MEDIA[1]), (MEDIA[2], MEDIA[3]), 60, color=(0.55, 0.75, 1.0), target=(MEDIA[0], 0, 1.0))
    add_area((LIFT_X, 15.3, 2.6), 1.4, 34, color=(1.0, 0.9, 0.75), rot=(0, 0, 0))
    # one soft spot over every stage
    for x, y, r in stages:
        add_area((x, y, 4.1), r * 1.3, 210, color=(1.0, 0.97, 0.92), rot=(0, 0, 0), shape="DISK")
