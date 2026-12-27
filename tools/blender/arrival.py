"""Arrival: the street, plaza, FAST Tower exterior and the ground-floor reception.

  blender -b --factory-startup -P tools/blender/arrival.py -- [--preview] [--nobake] [--fast]
"""
import sys, os, json, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fastlib import *
import kit, building as B

reset_scene()
m = kit.mats()
G = Geo()

KERB_Y = -18.0        # plaza / near kerb
ROAD_W = 7.2
MED_W = 2.4
FAR_KERB_Y = KERB_Y - 2 * ROAD_W - MED_W     # -34.8
ROAD_Z = -0.15
XR = 110.0            # half-length of the modelled street

# ----------------------------------------------------------------------------- the plot (lightmapped)
# Roads, pavements and everything beyond the plot belong to the city, which the browser builds itself.
PX, PB = 42.4, 64.0
with G.group("ground", bake="lm", lm="lm_arrival"):
    G.box(m["granite"], (2 * PX, -KERB_Y + 0.4, 0.3), at=(0, KERB_Y / 2 + 0.2, -0.15))
    G.box(m["granite"], (2 * PX, PB - B.D, 0.3), at=(0, (PB + B.D) / 2, -0.15))
    for sx in (-1, 1):
        G.box(m["granite"], (PX - B.W / 2, B.D, 0.3), at=(sx * (B.W / 2 + (PX - B.W / 2) / 2), B.D / 2, -0.15))
    # darker granite: the walk to the doors, and bands across the forecourt on the column grid
    G.box(m["granite_dark"], (6.0, -KERB_Y - 1.2, 0.012), at=(0, KERB_Y / 2 - 0.4, 0.006))
    for i in range(-5, 6):
        x = i * 8.0
        if abs(x) > 3.5:
            G.box(m["granite_dark"], (0.4, -KERB_Y - 0.8, 0.008), at=(x, KERB_Y / 2 - 0.2, 0.004))
    G.box(m["granite_dark"], (2 * PX, 0.4, 0.008), at=(0, -9.0, 0.003))
    G.box(m["kerb"], (2 * PX, 0.3, 0.2), at=(0, KERB_Y, -0.06), bevel=0.02)
    for sx in (-1, 1):
        G.box(m["bronze"], (0.05, -KERB_Y - 1.2, 0.014), at=(sx * 3.05, KERB_Y / 2 - 0.4, 0.008))
with G.group("ground_lights", bake="none"):
    for sx in (-1, 1):
        for i in range(8):
            G.box(m["light_soft"], (0.05, 1.3, 0.012), at=(sx * 3.35, -2.6 - i * 1.95, 0.008))

# ----------------------------------------------------------------------------- tower + lobby
with G.group("tower", bake="vc"):
    B.tower_exterior(G, m)
B.lobby(G, m)

# ----------------------------------------------------------------------------- plaza
rnd = random.Random(3)
# palms flanking the entrance axis
for i, (px, py) in enumerate([(-7.5, -5.5), (7.5, -5.5), (-7.5, -12.5), (7.5, -12.5), (-16, -9), (16, -9), (-25, -6), (25, -6)]):
    with G.at((px, py, 0)):
        # the palms themselves are planted by the city engine, which lets them sway
        G.box(m["stone"], (2.3, 2.3, 0.5), base=True, bevel=0.04, maxseg=0.8)
        G.box(m["soil"], (2.0, 2.0, 0.04), at=(0, 0, 0.48))
        G.box(m["bronze"], (2.34, 2.34, 0.03), at=(0, 0, 0.1))
# reflecting pool with jets on the left
with G.at((-17.5, -13.5, 0)):
    G.box(m["granite_dark"], (9.0, 4.4, 0.36), at=(0, 0, 0.18), bevel=0.03, maxseg=0.9)
    with G.group("ground_lights", bake="none"):
        for sy in (-1, 1):
            G.box(m["light_soft"], (8.6, 0.03, 0.04), at=(0, sy * 2.21, 0.05))
    with G.group("pool", bake="none"):
        G.plane(m["water"], (8.5, 3.9), at=(0, 0, 0.365), sub=(1, 1))
    for i in range(5):
        G.cyl(m["steel"], 0.035, 0.1, at=(-3.2 + i * 1.6, 0, 0.4), seg=8)
        G.marker("jet", f"jet{i}", (-3.2 + i * 1.6, 0, 0.45))
# monument sign
with G.at((22.5, -14.5, 0), rz=-12):
    G.box(m["granite_dark"], (4.6, 0.5, 2.6), at=(0, 0, 1.3), bevel=0.03)
    G.box(m["led_blue"], (4.6, 0.04, 0.05), at=(0, -0.26, 0.2))
    with G.group("sign_totem", bake="none"):
        G.plane(m["sign_logo"], (3.6, 1.07), at=(0, -0.26, 1.55), rot=(90, 0, 0), uvfit=True)
# benches and bins
for bx, by, rz in ((-12, -3.2, 0), (12, -3.2, 0), (10.5, -15.5, 90), (-26, -12, 90)):
    with G.at((bx, by, 0), rz=rz):
        kit.bench(G, m)
for bx, by in ((-4.6, -16.6), (14.5, -3.4)):
    with G.at((bx, by, 0)):
        kit.bin_(G, m)
# bollards along the kerb
x = -30.0
while x <= 30.0:
    if abs(x) > 3.2:
        with G.at((x, KERB_Y + 0.9, 0)):
            kit.bollard(G, m)
    x += 2.5
# flags
for i, fx in enumerate((14.0, 16.4, 18.8)):
    with G.at((fx, -13.5, 0)):
        kit.flagpole(G, m, 9.5, phase=i * 0.7)
# planting beds along the facade (the shrubs are planted by the city engine)
for sx in (-1, 1):
    with G.at((sx * 12.0, -1.6, 0)):
        G.box(m["stone"], (9.0, 1.3, 0.45), base=True, bevel=0.03, maxseg=0.9)
        G.box(m["soil"], (8.76, 1.06, 0.04), at=(0, 0, 0.44))

# ----------------------------------------------------------------------------- camera shots, stands, hotspots
G.shot("street", (-17.0, FAR_KERB_Y - 2.6, 1.5), (-1.0, 0, 29.0), fov=62)
G.shot("cross", (-9.0, KERB_Y - 6.0, 2.6), (1.0, 0, 15.0), fov=56)
G.shot("plaza", (-5.5, -13.5, 1.75), (1.2, 0, 4.2), fov=52)
G.shot("doors", (-0.6, -3.8, 1.68), (2.5, 8, 2.0), fov=54)
G.shot("reception", (0.8, 3.4, 1.66), (8.6, 10.6, 1.45), fov=50)
G.shot("liftwalk", (-0.5, 8.6, 1.66), (-7.0, 13.5, 1.5), fov=50)
G.shot("lift", (B.LIFT_X + 0.15, 9.7, 1.66), (B.LIFT_X + 0.15, 15.0, 1.5), fov=50)
G.stand("reception", (9.3, 7.5, 0), (0.8, 3.4, 1.6))
G.stand("lift", (B.LIFT_X + 1.75, 12.7, 0), (B.LIFT_X + 0.15, 9.7, 1.6))
G.hotspot("tower", (-6.0, -0.8, 30.0))
G.hotspot("entrance", (0.0, -1.0, 3.2))
G.hotspot("desk", (9.6, 9.9, 1.3))
G.hotspot("lift", (B.LIFT_X, 13.9, 2.9))

objs = G.finish()

# ----------------------------------------------------------------------------- lighting
set_sky("sunset")
for i in range(5):
    add_area((-12 + i * 6.0, 6.6, 6.9), (0.6, 6.0), 170, color=(1.0, 0.93, 0.83), rot=(0, 0, 0))
add_area((9.6, 10.2, 5.6), 2.4, 120, color=(1.0, 0.92, 0.8), rot=(0, 0, 0))
# wash down the state wall, the lift wall and the living wall
add_area((9.6, 12.9, 6.5), (16.0, 0.2), 170, color=(1.0, 0.84, 0.62), target=(9.6, 14.0, 3.2))
add_area((-9.6, 13.0, 7.0), (18.0, 0.2), 170, color=(1.0, 0.94, 0.85), target=(-9.6, 14.0, 3.0))
add_area((17.6, 7.0, 7.0), (0.2, 9.0), 620, color=(1.0, 0.97, 0.9), target=(19.3, 7.0, 3.0))
for lx in (-15.9, -9.1):
    add_point((lx, 6.9, 1.58), 38, color=(1.0, 0.8, 0.55), radius=0.14)
add_area((B.LIFT_X, 15.3, 2.6), 1.4, 34, color=(1.0, 0.9, 0.75), rot=(0, 0, 0))
add_area((0, -3.9, 4.25), (9.0, 4.4), 190, color=(1.0, 0.84, 0.62), rot=(0, 0, 0))

if arg("--preview"):
    for name, pos, tgt, fov in (("arr_hover", (-30, -99, 23), (-1, 8, 30.5), 47), ("arr_side", (70, -60, 66), (0, 12, 40), 47), ("arr_street", (-17.0, FAR_KERB_Y - 2.6, 1.5), (-1.0, 0, 29.0), 62),
                                 ("arr_plaza", (-5.5, -13.5, 1.75), (1.2, 0, 4.2), 52),
                                 ("arr_reception", (0.8, 3.4, 1.66), (8.6, 10.6, 1.45), 50),
                                 ("arr_lift", (B.LIFT_X + 0.15, 9.7, 1.66), (B.LIFT_X + 0.15, 15.0, 1.5), 50)):
        render_preview(name, pos, tgt, fov=fov, res=(1120, 630), samples=40)

if arg("--poster"):
    render_still("poster", (-17.0, FAR_KERB_Y - 2.6, 1.5), (-1.0, 0, 29.0), fov=62, res=(1920, 1200), samples=160)

if not arg("--nobake"):
    render_env("lobby", (0.5, 6.5, 1.7), samples=64)
    fast = arg("--fast")
    cull_hidden([o for o in objs if o.get("lm") == "lm_arrival"], (-PX, KERB_Y, 0), (PX, PB, 40))
    cull_hidden([o for o in objs if o.get("lm") == "lm_lobby"], (-B.W / 2 + 0.6, 0.0, 0), (B.W / 2 - 0.6, B.LOBBY_BACK, 8.0))
    bake_lightmap("lm_arrival", size=1024 if fast else 2048, samples=32 if fast else 160)
    bake_lightmap("lm_lobby", size=1024 if fast else 2048, samples=48 if fast else 256)
    bake_vertex(samples=32 if fast else 192)
    export_glb("arrival")
