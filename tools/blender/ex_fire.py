"""Level 06 - Fire Protection: detect, alert, suppress.
Fire pump set -> riser valve station -> sprinkler bay -> alarm panel and devices -> hydrant, hose reel, clean agent.
Scope: FAST O&M profile pp. 15-16.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from exhibit_common import *

G, m = begin("stagger")
RED = m["paint_red"]
BRASS = m["brass"]

# ----------------------------------------------------------------------------- 1. fire pump set
bay(G, "pumps", old=(-2.35, 6.35), r=2.3, s=0.86)
eq.skid(G, m["paint_dark"], 3.6, 2.4, at=(-2.6, 6.4, Z), h=0.14, cross=3)
# electric duty pump
p1 = eq.pump(G, m, (-1.55, 7.2, Z + 0.14), axis="x", size=1.0, mat=RED, motor_mat=RED)
# diesel standby pump: pump end + engine block with radiator, exhaust and batteries
p2c = (-1.55, 5.8, Z + 0.14)
G.lathe(RED, [(0.0, -0.11), (0.2, -0.11), (0.3, -0.07), (0.33, 0), (0.3, 0.07), (0.2, 0.11), (0.0, 0.11)], at=(p2c[0], p2c[1], p2c[2] + 0.42), seg=24, axis="x")
G.cyl(RED, 0.1, 0.26, at=(p2c[0] + 0.22, p2c[1], p2c[2] + 0.42), axis="x", seg=16)
eq.flange(G, RED, (p2c[0] + 0.36, p2c[1], p2c[2] + 0.42), "x", 0.2)
G.cyl(RED, 0.08, 0.34, at=(p2c[0], p2c[1], p2c[2] + 0.78), seg=16)
eq.flange(G, RED, (p2c[0], p2c[1], p2c[2] + 0.96), "z", 0.16)
G.cyl(RED, 0.11, 0.4, at=(p2c[0] - 0.3, p2c[1], p2c[2] + 0.42), axis="x", seg=14)
with G.at((p2c[0] - 1.35, p2c[1], p2c[2])):
    G.box(RED, (1.1, 0.56, 0.5), at=(0, 0, 0.45), bevel=0.03)                 # engine block
    for k in range(4):                                                        # four cylinders under the cover
        G.lathe(m["stainless"], [(0.075, 0.0), (0.1, 0.0), (0.1, 0.13), (0.075, 0.13)], at=(-0.33 + k * 0.22, 0.06, 0.69), seg=20)
        with G.group(f"piston{k}", bake="vc", pivot=(-0.33 + k * 0.22, 0.06, 0.8), bob=[0.05, 1.5, 0.0 if k in (0, 3) else 0.5]):
            G.cyl(m["brass"], 0.072, 0.1, at=(-0.33 + k * 0.22, 0.06, 0.8), seg=20)
            G.cyl(m["stainless"], 0.014, 0.14, at=(-0.33 + k * 0.22, 0.06, 0.91), seg=8)
    with part(G, "rocker", (0, 0, 0.9), move=(0, 0, 0.5)):
        G.box(m["castiron"], (0.98, 0.5, 0.2), at=(0, 0, 0.87), bevel=0.03)   # rocker cover
        G.box(RED, (0.5, 0.3, 0.03), at=(0, 0, 0.98), bevel=0.008)
    G.box(m["paint_dark"], (0.1, 0.7, 0.7), at=(-0.62, 0, 0.55))              # radiator
    for k in range(10):
        G.box(m["galv"], (0.012, 0.6, 0.6), at=(-0.69 - 0.0, 0, 0.55)) if k == 0 else None
    G.cyl(m["castiron"], 0.045, 1.5, at=(0.1, -0.36, 1.3), seg=10)             # exhaust riser
    G.cyl(m["galv"], 0.09, 0.5, at=(0.1, -0.36, 1.5), seg=14)                  # silencer
    for bx in (0.0, 0.3):
        G.box(m["plastic_dark"], (0.26, 0.17, 0.2), at=(bx - 0.2, 0.42, 0.26), bevel=0.01)
    G.cyl(m["paint_yellow"], 0.13, 0.24, at=(0.74, 0, 0.56), axis="x", seg=14)
# jockey pump (vertical multistage)
jx, jy = -3.9, 7.3
G.cyl(m["stainless"], 0.07, 0.6, at=(jx, jy, Z + 0.6), seg=14)
G.cyl(RED, 0.1, 0.12, at=(jx, jy, Z + 0.26), seg=14)
eq.motor(G, m, (jx, jy, Z + 1.12), axis="z", L=0.34, r=0.1, mat=RED, feet=False)
# discharge header with OS&Y valves, gauges and a test line
eq.pipe(G, RED, [(-1.55, 7.2, Z + 1.1), (-1.55, 7.2, Z + 1.75), (-0.55, 7.2, Z + 1.75), (-0.55, 6.5, Z + 1.75), (-0.55, 6.5, Z + 2.5)], 0.18, flanges=[((-1.55, 7.2, Z + 1.3), "z")])
eq.pipe(G, RED, [(-1.55, 5.8, Z + 1.1), (-1.55, 5.8, Z + 1.75), (-0.55, 5.8, Z + 1.75), (-0.55, 6.5, Z + 1.75)], 0.18, flanges=[((-1.55, 5.8, Z + 1.3), "z")])
eq.gate_valve(G, m, RED, (-1.08, 7.2, Z + 1.75), "x", 0.18)
eq.gate_valve(G, m, RED, (-1.08, 5.8, Z + 1.75), "x", 0.18)
eq.gauge(G, m, (-1.55, 7.2, Z + 1.86), facing="+y", r=0.07, stem=0.1)
eq.gauge(G, m, (-1.55, 5.8, Z + 1.86), facing="+y", r=0.07, stem=0.1)
eq.pipe(G, RED, [(-1.19, 7.2, Z + 0.56), (-0.6, 7.2, Z + 0.56), (-0.6, 5.8, Z + 0.56), (-1.19, 5.8, Z + 0.56)], 0.2)
# pump controllers
for i, cx in enumerate((-4.0, -3.3)):
    c = eq.cabinet(G, m, (0.6, 0.3, 1.4), at=(cx, 5.2, Z), mat=RED, plinth=0.3, facing="+y", vents=False, meter=True,
                   lights=((-0.15, 1.25, "led_green"), (0, 1.25, "led_amber"), (0.15, 1.25, "led_red")))
station(G, "pumps", (-1.55, 7.35, Z + 0.75), aim=1.15, dist=4.95, height=2.35, fov=49, calls=[(-1.6, 7.35, Z + 0.72), (-2.8, 5.85, Z + 1.0), (-0.55, 6.5, Z + 2.3)])

# ----------------------------------------------------------------------------- 2. riser valve station
bay(G, "riser", old=(1.95, 6.35), s=1.04)
rx, ry = 1.9, 6.5
G.box(m["wall_dark"], (2.4, 0.12, 3.6), at=(rx, ry - 0.5, Z + 1.8), maxseg=0.9)
G.cyl(RED, 0.1, 0.72, at=(rx, ry, Z + 0.36), seg=20)
G.cyl(RED, 0.1, 2.35, at=(rx, ry, Z + 2.43), seg=20)
# alarm check valve with trim
# the valve is shown open: half body, clapper on its hinge, cover plate drawn forward
for a0, a1 in ((188, 352),):
    vs, fs = [], []
    n = 22
    for k in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * k / n)
        for rr in (0.2, 0.17):
            vs += [(rx + math.cos(a) * rr, ry + math.sin(a) * rr, Z + 0.78), (rx + math.cos(a) * rr, ry + math.sin(a) * rr, Z + 1.22)]
    for k in range(n):
        a, b = k * 4, k * 4 + 4
        fs += [[a, b, b + 1, a + 1], [a + 3, b + 3, b + 2, a + 2]]
    G.add_raw(RED, vs, fs)
G.lathe(BRASS, [(0.1, 0.0), (0.15, 0.0), (0.15, 0.025), (0.1, 0.025)], at=(rx, ry, Z + 0.86), seg=28)
with part(G, "clapper", (rx, ry - 0.14, Z + 0.9), turn=("x", 58)):
    G.cyl(BRASS, 0.13, 0.03, at=(rx, ry, Z + 0.9), seg=28)
    G.box(BRASS, (0.05, 0.16, 0.03), at=(rx, ry - 0.08, Z + 0.92))
eq.flange(G, RED, (rx, ry, Z + 0.76), "z", 0.22)
eq.flange(G, RED, (rx, ry, Z + 1.24), "z", 0.22)
with part(G, "valve_cover", (rx, ry + 0.2, Z + 1.0), move=(0, 0.5, 0)):
    G.box(RED, (0.4, 0.06, 0.42), at=(rx, ry + 0.2, Z + 1.0), bevel=0.02)
    G.box(RED, (0.24, 0.05, 0.26), at=(rx, ry + 0.25, Z + 1.0), bevel=0.02)
    for sx in (-0.16, 0.16):
        for zz in (0.85, 1.0, 1.15):
            G.cyl(m["steel"], 0.014, 0.05, at=(rx + sx, ry + 0.24, Z + zz), axis="y", seg=6)
for sgn in (-1, 1):
    G.tube(BRASS, [(rx + sgn * 0.19, ry, Z + 0.86), (rx + sgn * 0.36, ry, Z + 0.86), (rx + sgn * 0.36, ry, Z + 1.34)], 0.012, seg=6, bend=0.03)
    eq.gauge(G, m, (rx + sgn * 0.36, ry, Z + 1.36), facing="+y", r=0.06, stem=0.05)
# OS&Y gate valve above
G.box(RED, (0.3, 0.3, 0.34), at=(rx, ry, Z + 1.72), bevel=0.03)
G.cyl(m["stainless"], 0.02, 0.5, at=(rx, ry + 0.38, Z + 1.72), axis="y", seg=8)
eq.handwheel(G, m, (rx, ry + 0.62, Z + 1.72), "y", 0.2)
# flow switch and drain
G.box(RED, (0.12, 0.14, 0.16), at=(rx, ry + 0.16, Z + 2.3), bevel=0.01)
G.tube(RED, [(rx, ry, Z + 0.55), (rx + 0.5, ry, Z + 0.55), (rx + 0.5, ry, Z + 0.1)], 0.03, seg=8, bend=0.06)
eq.handwheel(G, m, (rx + 0.5, ry + 0.07, Z + 0.4), "y", 0.07)
# water motor gong on the wall
G.cyl(RED, 0.2, 0.08, at=(rx - 0.75, ry - 0.4, Z + 2.5), axis="y", seg=20)
G.cyl(BRASS, 0.05, 0.04, at=(rx - 0.75, ry - 0.34, Z + 2.5), axis="y", seg=10)
# fire department inlet (breeching)
G.box(RED, (0.5, 0.14, 0.3), at=(rx + 0.75, ry - 0.38, Z + 1.0), bevel=0.02)
for sgn in (-1, 1):
    G.cyl(BRASS, 0.06, 0.14, at=(rx + 0.75 + sgn * 0.13, ry - 0.26, Z + 1.0), axis="y", seg=12)
    G.cyl(RED, 0.07, 0.03, at=(rx + 0.75 + sgn * 0.13, ry - 0.18, Z + 1.0), axis="y", seg=12)
station(G, "riser", (rx, ry + 0.25, Z + 1.0), aim=1.6, dist=4.6, fov=50, calls=[(rx, ry + 0.05, Z + 0.98), (rx, ry + 0.6, Z + 1.72), (rx - 0.75, ry - 0.35, Z + 2.5)])

# ----------------------------------------------------------------------------- 3. sprinkler bay
bay(G, "sprinklers", old=(6.2, 6.4), s=1.0)
sx0, sy0 = 6.2, 6.4
top = Z + 3.3
for px_ in (-1.5, 1.5):
    for py_ in (-1.1, 1.1):
        G.box(m["paint_dark"], (0.07, 0.07, 3.3), at=(sx0 + px_, sy0 + py_, Z + 1.65))
for py_ in (-1.1, 1.1):
    G.box(m["paint_dark"], (3.07, 0.07, 0.07), at=(sx0, sy0 + py_, top))
for px_ in (-1.5, 1.5):
    G.box(m["paint_dark"], (0.07, 2.27, 0.07), at=(sx0 + px_, sy0, top))
eq.pipe(G, RED, [(sx0 - 1.4, sy0 - 1.0, Z), (sx0 - 1.4, sy0 - 1.0, top - 0.12), (sx0 - 1.4, sy0, top - 0.12), (sx0 + 1.4, sy0, top - 0.12)], 0.09)
heads = []
for bx in (-0.9, 0.0, 0.9):
    G.cyl(RED, 0.022, 1.9, at=(sx0 + bx, sy0, top - 0.14), axis="y", seg=8)
    for by in (-0.7, 0.7):
        hp = (sx0 + bx, sy0 + by, top - 0.3)
        G.cyl(RED, 0.015, 0.14, at=(hp[0], hp[1], top - 0.21), seg=6)
        G.cyl(BRASS, 0.022, 0.05, at=(hp[0], hp[1], hp[2] + 0.0), seg=8)
        G.cyl(m["led_red"], 0.006, 0.04, at=(hp[0], hp[1], hp[2] - 0.04), seg=5)       # glass bulb
        G.cyl(BRASS, 0.04, 0.006, at=(hp[0], hp[1], hp[2] - 0.07), seg=12)            # deflector
        heads.append(hp)
# two heads discharge over a rack of stored goods
for hp in (heads[2], heads[3]):
    G.marker("spray", f"h{heads.index(hp)}", (hp[0], hp[1], hp[2] - 0.08), radius=1.0, height=hp[2] - 0.08 - Z - 1.3)
with G.at((sx0, sy0, Z)):
    for lvl in (0.5, 1.15):
        G.box(m["galv"], (2.2, 1.0, 0.04), at=(0, 0, lvl))
    for px_ in (-1.08, 1.08):
        for py_ in (-0.48, 0.48):
            G.box(m["paint_orange"], (0.05, 0.05, 1.3), at=(px_, py_, 0.65))
    carton = M("carton", "#b08a5c", rough=0.9)
    for i in range(4):
        G.box(carton, (0.45, 0.6, 0.4), at=(-0.78 + i * 0.52, 0, 0.74), bevel=0.01)
        if i < 3:
            G.box(carton, (0.5, 0.7, 0.42), at=(-0.6 + i * 0.6, 0, 0.26), bevel=0.01)
station(G, "sprinklers", (sx0, sy0 + 0.7, top - 0.3), aim=1.75, dist=4.9, height=1.75, fov=53, calls=[(sx0 + 0.9, sy0 + 0.7, top - 0.3), (sx0 - 0.4, sy0 + 0.9, top - 0.12), (sx0, sy0 + 0.4, Z + 0.95)])

# ----------------------------------------------------------------------------- 4. fire alarm panel and devices
bay(G, "alarm", old=(10.0, 6.0), s=0.96)
ax, ay = 10.0, 6.2
G.box(m["wall_dark"], (2.6, 0.12, 3.0), at=(ax, ay - 0.3, Z + 1.5), maxseg=0.9)
G.box(m["white"], (2.6, 0.9, 0.06), at=(ax, ay + 0.1, Z + 3.0))                              # ceiling strip
# control panel
fz = Z + 1.5
G.box(RED, (0.9, 0.02, 1.1), at=(ax - 0.5, ay - 0.23, fz), bevel=0.004)
for sx in (-0.45, 0.45):
    G.box(RED, (0.02, 0.2, 1.1), at=(ax - 0.5 + sx, ay - 0.14, fz))
for zz in (-0.55, 0.55):
    G.box(RED, (0.9, 0.2, 0.02), at=(ax - 0.5, ay - 0.14, fz + zz))
# inside: loop cards, power supply, standby batteries, field wiring
PCB = M("pcb", "#1d6b45", rough=0.5)
for k in range(3):
    G.box(PCB, (0.22, 0.012, 0.34), at=(ax - 0.76 + k * 0.26, ay - 0.19, fz + 0.3))
    for q in range(4):
        G.box(m["plastic_dark"], (0.05, 0.02, 0.05), at=(ax - 0.82 + k * 0.26 + (q % 2) * 0.1, ay - 0.176, fz + 0.22 + (q // 2) * 0.14))
    G.box(m["led_green"], (0.012, 0.012, 0.012), at=(ax - 0.68 + k * 0.26, ay - 0.176, fz + 0.44))
G.box(m["galv"], (0.34, 0.08, 0.24), at=(ax - 0.7, ay - 0.17, fz - 0.06), bevel=0.006)
for k in range(2):
    G.box(m["plastic_dark"], (0.3, 0.14, 0.22), at=(ax - 0.69 + k * 0.36, ay - 0.13, fz - 0.4), bevel=0.01)
    G.box(m["paint_red"], (0.03, 0.03, 0.02), at=(ax - 0.76 + k * 0.36, ay - 0.13, fz - 0.28))
for k in range(8):
    G.tube(m["cable_red"], [(ax - 0.32 + k * 0.03, ay - 0.2, fz + 0.52), (ax - 0.32 + k * 0.03, ay - 0.17, fz + 0.16 - k * 0.02)], 0.006, seg=5)
facp = part(G, "facp_door", (ax - 0.95, ay - 0.03, fz), turn=("z", 115))
facp.__enter__()
G.box(RED, (0.9, 0.02, 1.1), at=(ax - 0.5, ay - 0.03, fz), bevel=0.004)
with G.group("scr_facp", bake="none", screen="facp", pivot=(ax - 0.95, ay - 0.03, fz), parent="facp_door"):
    G.plane(m["screen"], (0.5, 0.22), at=(ax - 0.5, ay - 0.018, Z + 1.75), rot=(90, 0, 180), uvfit=True)
for k in range(8):
    G.cyl(m["led_green" if k < 5 else ("led_amber" if k < 7 else "led_red")], 0.012, 0.01, at=(ax - 0.71 + k * 0.06, ay - 0.016, Z + 1.52), axis="y", seg=8)
for r_ in range(2):
    for c_ in range(5):
        G.box(m["plastic_dark"], (0.05, 0.01, 0.035), at=(ax - 0.66 + c_ * 0.08, ay - 0.016, Z + 1.36 - r_ * 0.07))
facp.__exit__(None, None, None)
# manual call point, sounder / strobe, bell
G.box(RED, (0.12, 0.05, 0.12), at=(ax + 0.35, ay - 0.21, Z + 1.35), bevel=0.008)
G.box(m["white"], (0.07, 0.01, 0.07), at=(ax + 0.35, ay - 0.18, Z + 1.35))
G.box(RED, (0.16, 0.08, 0.2), at=(ax + 0.35, ay - 0.2, Z + 2.25), bevel=0.01)
with G.group("strobe", bake="none", pivot=(ax + 0.35, ay - 0.15, Z + 2.3), blink=[1.0, 0.12, 0.0]):
    G.box(m["led_white"], (0.1, 0.02, 0.07), at=(ax + 0.35, ay - 0.155, Z + 2.3))
G.marker("glow", "strobe", (ax + 0.35, ay - 0.1, Z + 2.3), color="#ffffff", size=1.6, blink=[1.0, 0.12, 0.0])
G.cyl(RED, 0.11, 0.07, at=(ax + 0.85, ay - 0.2, Z + 2.25), axis="y", seg=18)
# conduits and ceiling detectors
G.tube(RED, [(ax - 0.5, ay - 0.2, Z + 2.05), (ax - 0.5, ay - 0.2, Z + 2.9), (ax - 0.5, ay + 0.1, Z + 2.94)], 0.012, seg=6, bend=0.04)
G.tube(RED, [(ax + 0.35, ay - 0.22, Z + 1.42), (ax + 0.35, ay - 0.22, Z + 2.15)], 0.012, seg=6)
for i, dx in enumerate((-0.8, 0.0, 0.8)):
    G.cyl(m["white"], 0.075, 0.045, at=(ax + dx, ay + 0.15, Z + 2.95), seg=16)
    G.cyl(m["white"], 0.05, 0.03, at=(ax + dx, ay + 0.15, Z + 2.915), seg=16)
    with G.group(f"det_led{i}", bake="none", pivot=(ax + dx + 0.05, ay + 0.19, Z + 2.92), blink=[2.4, 0.06, i * 0.8]):
        G.sphere(m["led_red"], 0.008, at=(ax + dx + 0.05, ay + 0.19, Z + 2.925), seg=6, rings=4)
station(G, "alarm", (ax - 0.5, ay + 0.05, Z + 1.55), aim=1.65, dist=4.4, fov=48, calls=[(ax - 0.5, ay - 0.1, Z + 1.8), (ax + 0.0, ay + 0.15, Z + 2.95), (ax + 0.35, ay - 0.15, Z + 1.35)])

# ----------------------------------------------------------------------------- 5. hydrant, hose reel, extinguishers, clean agent
bay(G, "hydrant", old=(13.3, 6.2), s=1.15)
hx0, hy0 = 13.2, 6.2
# pillar hydrant
with G.at((hx0 - 1.0, hy0 + 0.6, Z)):
    G.cyl(RED, 0.2, 0.06, at=(0, 0, 0.03), seg=18)
    G.cyl(RED, 0.11, 0.85, at=(0, 0, 0.48), seg=16)
    G.sphere(RED, 0.13, at=(0, 0, 0.93), seg=14, rings=8, scale=(1, 1, 0.8))
    G.cyl(m["castiron"], 0.03, 0.08, at=(0, 0, 1.06), seg=6)
    for ang in (0, 180):
        with G.at((0, 0, 0.72), rz=ang):
            G.cyl(RED, 0.055, 0.14, at=(0.15, 0, 0), axis="x", seg=12)
            G.cyl(BRASS, 0.065, 0.04, at=(0.23, 0, 0), axis="x", seg=12)
    G.cyl(RED, 0.07, 0.12, at=(0, 0.16, 0.6), axis="y", seg=12)
    G.cyl(BRASS, 0.08, 0.04, at=(0, 0.23, 0.6), axis="y", seg=12)
# hose reel cabinet, door open
with G.at((hx0 + 0.3, hy0, Z)):
    G.box(m["wall_dark"], (1.3, 0.1, 2.3), at=(0, -0.3, 1.15), maxseg=0.9)
    G.box(RED, (0.9, 0.03, 0.9), at=(0, -0.24, 1.25))
    for sx_ in (-0.45, 0.45):
        G.box(RED, (0.03, 0.26, 0.9), at=(sx_, -0.12, 1.25))
    G.box(RED, (0.93, 0.26, 0.03), at=(0, -0.12, 1.7))
    G.box(RED, (0.93, 0.26, 0.03), at=(0, -0.12, 0.8))
    with part(G, "reel_arm", (-0.42, -0.1, 1.25), turn=("z", 38), delay=0.3):
      with G.group("reel", bake="vc", pivot=(0, -0.1, 1.25), parent="reel_arm", spin=spin("y", 0.7)):
        for sy in (-0.075, 0.075):
            G.lathe(RED, [(0.26, -0.008), (0.34, -0.008), (0.34, 0.008), (0.26, 0.008)], at=(0, -0.1 + sy, 1.25), seg=30, axis="y")
            for q in range(5):
                a = q * math.pi * 2 / 5
                G.box(RED, (0.28, 0.014, 0.04), at=(math.cos(a) * 0.15, -0.1 + sy, 1.25 + math.sin(a) * 0.15), rot=(0, -math.degrees(a), 0))
        for q in range(4):
            G.lathe(m["cable_black"], [(0.17, -0.016), (0.29, -0.016), (0.29, 0.016), (0.17, 0.016)], at=(0, -0.154 + q * 0.036, 1.25), seg=30, axis="y")
        G.cyl(BRASS, 0.05, 0.2, at=(0, -0.1, 1.25), axis="y", seg=14)
    with part(G, "reel_door", (0.455, 0.02, 1.25), turn=("z", -125)):
        G.box(RED, (0.9, 0.025, 0.92), at=(0.0, 0.02, 1.25), bevel=0.004)
        G.box(m["white"], (0.34, 0.006, 0.34), at=(0.0, 0.036, 1.32))
        G.box(m["plastic_dark"], (0.03, 0.03, 0.14), at=(-0.4, 0.045, 1.25), bevel=0.006)
# extinguishers
for i, (ex_, col) in enumerate(((1.2, RED), (1.45, RED))):
    with G.at((hx0 + ex_, hy0 + 0.1, Z)):
        G.cyl(col, 0.085, 0.5, at=(0, 0, 0.3), seg=14)
        G.sphere(col, 0.085, at=(0, 0, 0.55), seg=12, rings=6, scale=(1, 1, 0.7))
        G.cyl(m["plastic_dark"], 0.03, 0.1, at=(0, 0, 0.66), seg=8)
        G.box(m["plastic_dark"], (0.16, 0.03, 0.03), at=(0.04, 0, 0.72))
        G.tube(m["plastic_dark"], [(0, 0.03, 0.66), (0.0, 0.12, 0.6), (0.0, 0.12, 0.25)], 0.012, seg=6, bend=0.04)
# clean agent cylinders with manifold and nozzle
for i in range(2):
    cx_ = hx0 - 0.25 + i * 0.36
    G.cyl(RED, 0.15, 1.45, at=(cx_, hy0 - 0.9, Z + 0.78), seg=16)
    G.sphere(RED, 0.15, at=(cx_, hy0 - 0.9, Z + 1.5), seg=14, rings=6, scale=(1, 1, 0.6))
    G.cyl(BRASS, 0.035, 0.14, at=(cx_, hy0 - 0.9, Z + 1.64), seg=8)
    G.box(m["galv"], (0.34, 0.04, 0.03), at=(cx_, hy0 - 1.06, Z + 1.0))
G.tube(m["galv"], [(hx0 - 0.25, hy0 - 0.9, Z + 1.74), (hx0 - 0.25, hy0 - 0.9, Z + 1.95), (hx0 + 0.11, hy0 - 0.9, Z + 1.95), (hx0 + 0.11, hy0 - 0.9, Z + 1.74)], 0.02, seg=6, bend=0.05)
G.tube(m["galv"], [(hx0 - 0.07, hy0 - 0.9, Z + 1.95), (hx0 - 0.07, hy0 - 0.9, Z + 2.9), (hx0 - 0.07, hy0 - 0.3, Z + 2.9)], 0.02, seg=6, bend=0.06)
G.cyl(BRASS, 0.05, 0.05, at=(hx0 - 0.07, hy0 - 0.3, Z + 2.86), seg=10)
station(G, "hydrant", (hx0 + 0.3, hy0 + 0.05, Z + 1.3), aim=1.25, fov=48, calls=[(hx0 - 1.0, hy0 + 0.6, Z + 1.0), (hx0 + 0.3, hy0 + 0.1, Z + 1.35), (hx0 - 0.07, hy0 - 0.9, Z + 2.0)])

overview(G)
finish(G, "fire")
