"""Level 08 - Digital Manufacturing: the automated line and its digital twin.
Robot palletising cell -> vision inspection -> SCADA / MES control desk -> laser scanning and digital twin -> ERP wall.
Scope: FAST O&M profile pp. 21-24 (Industrial Automation, 3D Engineering & Digital, ERP) and partner pages.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from exhibit_common import *

G, m = begin("loop")
ROBOT = m["paint_orange"]
BELT = M("belt", "#1d1f22", rough=0.8)
CARTON = M("carton", "#b08a5c", rough=0.9)
HOLO = M("holo", "#5ad2ff", emit=3.0, kind="emit")

cy = 6.5
cz = Z + 0.82


def conveyor(xc, L, tag, n, speed):
    """A length of belt conveyor along X, centred on xc, with cartons moved by the engine."""
    a, b = xc - L / 2, xc + L / 2
    for sy_ in (-0.33, 0.33):
        G.box(m["paint_grey"], (L, 0.06, 0.14), at=(xc, cy + sy_, cz - 0.03), bevel=0.006)
        G.box(m["accent"], (L, 0.004, 0.014), at=(xc, cy + sy_ + (0.032 if sy_ > 0 else -0.032), cz + 0.0))
        for x_ in (a + 0.2, b - 0.2):
            G.box(m["paint_grey"], (0.06, 0.06, cz - Z - 0.1), at=(x_, cy + sy_, Z + (cz - Z - 0.1) / 2))
    G.box(BELT, (L - 0.06, 0.58, 0.03), at=(xc, cy, cz))
    for x_ in (a + 0.03, b - 0.03):
        G.cyl(m["steel"], 0.045, 0.6, at=(x_, cy, cz - 0.03), axis="y", seg=14)
    G.box(m["paint_blue"], (0.3, 0.2, 0.22), at=(b - 0.2, cy - 0.46, cz - 0.12), bevel=0.02)
    step = (L - 0.5) / n
    for i in range(n):
        x_ = b - 0.3 - i * step
        with G.group(f"{tag}{i}", bake="vc", pivot=(x_, cy, cz + 0.015), conveyor=[b - 0.25, a + 0.25, speed]):
            G.box(CARTON, (0.36, 0.32, 0.26), at=(x_, cy, cz + 0.145), bevel=0.01)
            G.box(m["paint_ral"], (0.36, 0.05, 0.002), at=(x_, cy, cz + 0.276))
            G.box(m["white"], (0.1, 0.002, 0.07), at=(x_ + 0.08, cy + 0.161, cz + 0.17))


# ----------------------------------------------------------------------------- 1. robot palletising cell
rx, ry = -3.2, 5.2
bay(G, "line", old=(-3.2, 6.05), r=2.25, s=1.0)
conveyor(rx + 0.05, 3.3, "carton", 3, 0.42)
G.cyl(m["paint_dark"], 0.34, 0.5, at=(rx, ry, Z + 0.25), seg=20)
with G.group("robot_base", bake="vc", pivot=(rx, ry, Z + 0.5), robot="base"):
    G.cyl(ROBOT, 0.26, 0.26, at=(rx, ry, Z + 0.63), seg=20)
    G.box(ROBOT, (0.3, 0.36, 0.34), at=(rx, ry, Z + 0.9), bevel=0.05)
    for sg in (-1, 1):
        G.cyl(m["paint_dark"], 0.09, 0.03, at=(rx + sg * 0.165, ry, Z + 0.95), axis="x", seg=18)
    with G.group("robot_arm1", bake="vc", pivot=(rx, ry, Z + 0.95), parent="robot_base", robot="shoulder"):
        G.cyl(m["paint_dark"], 0.13, 0.42, at=(rx, ry, Z + 0.95), axis="x", seg=14)
        G.box(ROBOT, (0.2, 0.22, 1.1), at=(rx, ry, Z + 1.5), bevel=0.05)
        with G.group("robot_arm2", bake="vc", pivot=(rx, ry, Z + 2.05), parent="robot_arm1", robot="elbow"):
            G.cyl(m["paint_dark"], 0.11, 0.36, at=(rx, ry, Z + 2.05), axis="x", seg=14)
            G.box(ROBOT, (0.17, 1.2, 0.17), at=(rx, ry + 0.6, Z + 2.05), bevel=0.04)
            G.cyl(m["paint_dark"], 0.07, 0.2, at=(rx, ry + 1.25, Z + 2.05), axis="y", seg=12)
            # vacuum gripper
            G.cyl(m["steel"], 0.025, 0.3, at=(rx, ry + 1.3, Z + 1.87), seg=8)
            G.box(m["paint_dark"], (0.36, 0.3, 0.04), at=(rx, ry + 1.3, Z + 1.71))
            for sx_ in (-0.12, 0.12):
                for sy_ in (-0.09, 0.09):
                    G.cyl(m["rubber"], 0.035, 0.05, at=(rx + sx_, ry + 1.3 + sy_, Z + 1.67), seg=8)
# full pallet on the visitor's side, light curtain posts
with G.at((rx + 1.05, ry + 2.15, Z), s=0.8):
    for k in range(3):
        G.box(m["wood"], (1.2, 0.1, 0.1), at=(0, -0.35 + k * 0.35, 0.05))
    for k in range(5):
        G.box(m["wood"], (0.14, 0.9, 0.025), at=(-0.5 + k * 0.25, 0, 0.11))
    for lvl in range(2):
        for i in range(3):
            for j in range(2):
                if lvl == 1 and (i == 2 or j == 1):
                    continue
                G.box(CARTON, (0.38, 0.4, 0.28), at=(-0.4 + i * 0.4, -0.21 + j * 0.42, 0.265 + lvl * 0.29), bevel=0.01)
for sx_ in (-1.35, 1.75):
    G.box(m["paint_yellow"], (0.07, 0.07, 1.15), at=(rx + sx_, ry + (2.1 if sx_ < 0 else 0.2), Z + 0.575), bevel=0.01)
    G.box(m["led_amber"], (0.02, 0.012, 0.9), at=(rx + sx_, ry + (2.1 if sx_ < 0 else 0.2) + 0.038, Z + 0.62))
station(G, "line", (rx, ry + 0.2, Z + 2.1), aim=1.35, dist=5.0, height=2.15, fov=50, calls=[(rx, ry + 0.7, Z + 2.2), (rx, ry + 1.3, Z + 1.66), (rx - 1.1, cy + 0.2, Z + 1.0)])

# ----------------------------------------------------------------------------- 2. vision inspection
vx = 2.0
bay(G, "vision", old=(2.0, 6.4), s=1.2)
conveyor(vx, 2.9, "part", 3, 0.36)
for sx_ in (-0.5, 0.5):
    for sy_ in (-0.5, 0.5):
        G.box(m["paint_grey"], (0.05, 0.05, 2.0), at=(vx + sx_, cy + sy_, Z + 1.0))
for sx_ in (-0.5, 0.5):
    G.box(m["paint_grey"], (0.05, 1.05, 0.05), at=(vx + sx_, cy, Z + 2.0))
    G.box(m["paint_grey"], (1.05, 0.05, 0.05), at=(vx, cy + sx_, Z + 2.0))
G.box(m["paint_grey"], (0.06, 1.0, 0.04), at=(vx, cy, Z + 2.0))
# camera, lens and ring light, drawn apart on one axis
G.box(m["plastic_dark"], (0.2, 0.2, 0.24), at=(vx, cy, Z + 1.88), bevel=0.012)
for q in range(5):
    G.box(m["castiron"], (0.21, 0.21, 0.008), at=(vx, cy, Z + 1.82 + q * 0.035))
with part(G, "lens", (vx, cy, Z + 1.74), move=(0, 0, -0.1)):
    G.lathe(m["castiron"], [(0.0, -0.06), (0.075, -0.06), (0.085, 0.0), (0.06, 0.06), (0.0, 0.06)], at=(vx, cy, Z + 1.74), seg=26)
    G.lathe(m["brass"], [(0.086, -0.012), (0.09, -0.012), (0.09, 0.012), (0.086, 0.012)], at=(vx, cy, Z + 1.735), seg=26)
with part(G, "ringlight", (vx, cy, Z + 1.66), move=(0, 0, -0.22), bake="none"):
    G.lathe(m["led_white"], [(0.13, -0.012), (0.19, -0.012), (0.19, 0.012), (0.13, 0.012), (0.13, -0.012)], at=(vx, cy, Z + 1.66), seg=24)
with G.group("scanbeam", bake="none"):
    for sg in (-1, 1):
        G.tube(HOLO, [(vx, cy, Z + 1.55), (vx + sg * 0.3, cy + 0.3, cz + 0.02)], 0.0035, seg=4)
        G.tube(HOLO, [(vx, cy, Z + 1.55), (vx + sg * 0.3, cy - 0.3, cz + 0.02)], 0.0035, seg=4)
with G.group("scanline", bake="none", pivot=(vx, cy, cz + 0.33), scan=[0.3, 0.7]):
    G.box(HOLO, (0.012, 0.6, 0.004), at=(vx, cy, cz + 0.33))
G.marker("glow", "ring", (vx, cy, Z + 1.6), color="#eaf4ff", size=1.1)
eq.monitor(G, m, (vx + 1.05, cy - 0.35, Z + 1.5), size=(0.8, 0.48), name="vision", facing="+y")
station(G, "vision", (vx, cy + 0.1, Z + 1.75), aim=1.35, dist=4.6, calls=[(vx + 0.08, cy + 0.1, Z + 1.9), (vx - 0.18, cy, Z + 1.45), (vx + 1.05, cy - 0.3, Z + 1.74)])

# ----------------------------------------------------------------------------- 3. control desk: SCADA / MES
dx, dy = 6.3, 6.6
bay(G, "control", old=(6.75, 6.2), r=2.25, s=0.98)
with G.at((dx, dy, Z)):
    G.box(m["paint_dark"], (2.4, 0.9, 0.05), at=(0, 0.1, 0.76), bevel=0.01)
    G.box(m["paint_dark"], (2.4, 0.05, 0.7), at=(0, -0.3, 0.38))
    for sx_ in (-1.17, 1.17):
        G.box(m["paint_dark"], (0.05, 0.85, 0.74), at=(sx_, 0.1, 0.37))
    G.box(m["accent"], (2.4, 0.012, 0.02), at=(0, 0.555, 0.74))
    for i in range(3):
        G.box(m["plastic_dark"], (0.4, 0.14, 0.02), at=(-0.75 + i * 0.75, 0.32, 0.795))
for i, nm in enumerate(("scada", "mes", "ems")):
    eq.monitor(G, m, (dx - 0.75 + i * 0.75, dy - 0.05, Z + 1.14), size=(0.66, 0.38), name=nm, facing="+y", stand=False)
    G.box(m["plastic_dark"], (0.05, 0.05, 0.2), at=(dx - 0.75 + i * 0.75, dy - 0.02, Z + 0.88))
eq.monitor(G, m, (dx + 0.1, dy - 1.15, Z + 2.2), size=(2.4, 1.02), name="oee", facing="+y")
# PLC cabinet with the door open and a stack light
with G.at((dx + 1.78, dy - 0.3, Z)):
    w, d, h = 0.8, 0.35, 1.7
    G.box(m["paint_ral"], (w, 0.03, h), at=(0, -d / 2, 0.1 + h / 2), maxseg=0.6)
    for sx_ in (-1, 1):
        G.box(m["paint_ral"], (0.03, d, h), at=(sx_ * w / 2, 0, 0.1 + h / 2))
    G.box(m["paint_ral"], (w, d, 0.03), at=(0, 0, 0.1 + h))
    G.box(m["paint_dark"], (w, d, 0.1), at=(0, 0, 0.05))
    G.box(m["galv"], (w - 0.1, 0.012, h - 0.14), at=(0, -d / 2 + 0.04, 0.1 + h / 2))
    # PLC rack: power supply, CPU, I/O modules with channel LEDs
    for k in range(7):
      with (part(G, f"io{k}", (-0.27 + k * 0.085, -d / 2 + 0.1, 1.45), move=(0, 0.14 + 0.09 * (k - 2), 0), delay=0.2 + 0.08 * k) if k in (2, 3, 4) else G.at((0, 0, 0))):
        G.box(m["paint_grey"] if k else m["paint_dark"], (0.075, 0.1, 0.24), at=(-0.27 + k * 0.085, -d / 2 + 0.1, 1.45), bevel=0.004)
        if k:
            for l in range(4):
                G.box(m["led_green"] if (k + l) % 3 else m["led_amber"], (0.01, 0.006, 0.01), at=(-0.27 + k * 0.085, -d / 2 + 0.152, 1.4 + l * 0.03))
    for r_ in range(2):
        G.box(m["steel"], (w - 0.2, 0.02, 0.03), at=(0, -d / 2 + 0.06, 1.0 - r_ * 0.4))
        for c_ in range(6):
            eq.breaker(G, m, (-0.26 + c_ * 0.1, -d / 2 + 0.1, 1.0 - r_ * 0.4), w=0.07, h=0.1)
    with part(G, "plc_door", (w / 2, d / 2 + 0.02, 1.0), turn=("z", -105)):
        G.box(m["paint_ral"], (w, 0.03, h), at=(0, d / 2 + 0.02, 0.1 + h / 2), bevel=0.005)
        G.box(m["glass_dark"], (w - 0.3, 0.006, 0.6), at=(0, d / 2 + 0.037, 1.3))
        G.box(m["plastic_dark"], (0.03, 0.03, 0.16), at=(-w / 2 + 0.07, d / 2 + 0.045, 1.0), bevel=0.006)
    # stack light
    G.cyl(m["galv"], 0.015, 0.3, at=(0.25, 0, 1.95), seg=6)
    for k, lm_ in enumerate(("led_green", "led_amber", "led_red")):
        with G.group(f"stack{k}", bake="none", pivot=(0.25, 0, 2.13 + k * 0.07), blink=[3.0, 0.34, k * 1.0]):
            G.cyl(m[lm_], 0.035, 0.065, at=(0.25, 0, 2.13 + k * 0.07), seg=12)
station(G, "control", (dx, dy - 0.05, Z + 1.2), aim=1.45, dist=5.0, height=2.0, fov=50, calls=[(dx + 1.72, dy + 0.1, Z + 1.5), (dx - 0.75, dy, Z + 1.34), (dx + 0.1, dy - 1.1, Z + 2.72)])

# ----------------------------------------------------------------------------- 4. laser scanning and digital twin
tx, ty = 10.2, 6.3
bay(G, "twin", old=(10.2, 6.2), r=2.25, s=1.08)
# the physical asset: a small pipe-rack mock-up
with G.at((tx - 0.9, ty - 0.4, Z)):
    for sx_ in (-0.6, 0.6):
        G.box(m["paint_grey"], (0.07, 0.07, 1.4), at=(sx_, 0, 0.7))
    G.box(m["paint_grey"], (1.3, 0.07, 0.07), at=(0, 0, 1.4))
    G.box(m["paint_grey"], (1.3, 0.07, 0.07), at=(0, 0, 0.8))
    eq.pipe(G, m["paint_green"], [(-0.9, 0, 1.52), (0.9, 0, 1.52)], 0.14, flanges=[((0.2, 0, 1.52), "x")])
    eq.pipe(G, m["paint_blue"], [(-0.9, 0, 0.92), (0.4, 0, 0.92), (0.4, 0.5, 0.92)], 0.12)
    eq.gate_valve(G, m, m["paint_blue"], (-0.3, 0, 0.92), "x", 0.12)
# its twin as a hologram: at the stop it moves out of the real rack onto a lit ring
hx, hy = tx + 0.88, ty - 0.1
with G.group("twin_ring", bake="none"):
    G.lathe(HOLO, [(0.66, 0.004), (0.69, 0.004)], at=(hx, hy, Z), seg=48)
    G.lathe(HOLO, [(0.74, 0.004), (0.75, 0.004)], at=(hx, hy, Z), seg=48)
hxr, hyr = tx - 0.9, ty - 0.4
with part(G, "twin", (hxr, hyr, Z + 0.1), move=(hx - hxr, hy - hyr, 0.0), bake="none", spin=spin("z", 0.35)):
    with G.at((hxr, hyr, Z + 0.1), s=0.86):
        e = 0.012
        for sx_ in (-0.6, 0.6):
            G.box(HOLO, (e, e, 1.4), at=(sx_, 0, 0.7))
        for zz in (1.4, 0.8):
            G.box(HOLO, (1.3, e, e), at=(0, 0, zz))
        for yy in (-0.07, 0.07):
            G.box(HOLO, (1.8, e, e), at=(0, yy, 1.52))
            G.box(HOLO, (1.3, e, e), at=(-0.25, yy * 0.86, 0.92))
        for xx in (-0.9, -0.45, 0.0, 0.45, 0.9):
            G.lathe(HOLO, [(0.066, -0.004), (0.074, -0.004), (0.074, 0.004), (0.066, 0.004), (0.066, -0.004)], at=(xx, 0, 1.52), seg=12, axis="x")
        G.box(HOLO, (e, e, 0.4), at=(-0.3, 0, 1.12))
        G.lathe(HOLO, [(0.085, -0.004), (0.095, -0.004), (0.095, 0.004), (0.085, 0.004), (0.085, -0.004)], at=(-0.3, 0, 1.22), seg=12)
G.marker("glow", "twin", (hx, hy, Z + 0.9), color="#5ad2ff", size=2.6)
# terrestrial laser scanner on a tripod, head turning
with G.at((tx - 0.1, ty + 1.15, Z)):
    for a in range(3):
        ang = a * 2.094 + 0.5
        G.cyl(m["paint_dark"], 0.014, 1.35, at=(math.cos(ang) * 0.27, math.sin(ang) * 0.27, 0.63), rot=(math.sin(ang) * 23, -math.cos(ang) * 23, 0), seg=5)
    G.cyl(m["paint_dark"], 0.05, 0.1, at=(0, 0, 1.3), seg=10)
    with G.group("scanner", bake="vc", pivot=(0, 0, 1.4), spin=spin("z", 1.4)):
        G.box(m["paint_grey"], (0.2, 0.12, 0.28), at=(0, 0, 1.5), bevel=0.02)
        G.cyl(m["glass_dark"], 0.05, 0.13, at=(0, 0, 1.52), axis="y", seg=12)
        pass
# survey drone hovering above
with G.group("drone", bake="vc", pivot=(tx + 0.0, ty - 0.5, Z + 2.45), bob=[0.09, 0.5]):
    with G.at((tx + 0.0, ty - 0.5, Z + 2.45)):
        G.box(m["paint_dark"], (0.26, 0.2, 0.08), at=(0, 0, 0), bevel=0.02)
        G.sphere(m["glass_dark"], 0.045, at=(0, 0.1, -0.05), seg=10, rings=6)
        for sx_ in (-1, 1):
            for sy_ in (-1, 1):
                G.box(m["paint_dark"], (0.36, 0.025, 0.02), at=(sx_ * 0.16, sy_ * 0.16, 0.01), rot=(0, 0, 45 * sx_ * sy_))
                G.cyl(m["paint_dark"], 0.025, 0.05, at=(sx_ * 0.29, sy_ * 0.29, 0.04), seg=8)
                with G.group(f"rotor{sx_}{sy_}", bake="none", pivot=(sx_ * 0.29, sy_ * 0.29, 0.075), parent="drone", spin=spin("z", 60.0 * sx_ * sy_)):
                    G.box(m["plastic_dark"], (0.34, 0.03, 0.004), at=(sx_ * 0.29, sy_ * 0.29, 0.075))
        G.box(m["led_red"], (0.02, 0.01, 0.02), at=(0, -0.105, 0.0))
station(G, "twin", (hx, hy, Z + 1.3), aim=1.35, dist=4.9, height=2.0, fov=49, calls=[(tx - 1.0, ty - 0.35, Z + 1.6), (hx, hy + 0.2, Z + 1.0), (tx - 0.1, ty + 1.2, Z + 1.65)])

# ----------------------------------------------------------------------------- 5. ERP wall
ex0, ey0 = 13.4, 6.0
bay(G, "erp", old=(13.4, 6.25), s=1.06)
# three module towers: the outer two swing round the visitor, the middle one steps forward
for i, nm in enumerate(("erp1", "erp2", "erp3")):
    xx = ex0 - 0.98 + i * 0.98
    pv = (xx + (0.44 if i == 0 else -0.44 if i == 2 else 0), ey0, Z + 1.15)
    kw = dict(move=(0, 0.35, 0)) if i == 1 else dict(turn=("z", -24 if i == 0 else 24), move=(-0.12 if i == 0 else 0.12, 0.12, 0))
    with part(G, f"tower{i}", pv, delay=0.1 * abs(i - 1), **kw):
        G.box(m["paint_dark"], (0.88, 0.08, 2.12), at=(xx, ey0, Z + 1.16), bevel=0.012)
        G.box(m["paint_dark"], (0.7, 0.42, 0.04), at=(xx, ey0, Z + 0.02), bevel=0.008)
        G.box(m["accent"], (0.88, 0.006, 0.012), at=(xx, ey0 + 0.041, Z + 0.14))
    with G.group(f"scr_{nm}", bake="none", screen=nm, pivot=pv, parent=f"tower{i}"):
        G.plane(m["screen"], (0.78, 1.92), at=(xx, ey0 + 0.045, Z + 1.21), rot=(90, 0, 180), uvfit=True)
# kiosk with a work-order tablet
with G.at((ex0 - 1.25, ey0 + 1.1, Z)):
    G.cyl(m["paint_dark"], 0.22, 0.03, at=(0, 0, 0.015), seg=28)
    G.cyl(m["stainless"], 0.03, 1.0, at=(0, 0, 0.5), seg=12)
    G.box(m["plastic_dark"], (0.36, 0.03, 0.26), at=(0, 0, 1.1), rot=(-30, 0, 0), bevel=0.006)
station(G, "erp", (ex0, ey0 + 0.1, Z + 1.5), aim=1.3, calls=[(ex0 + 1.0, ey0 + 0.25, Z + 2.2), (ex0, ey0 + 0.4, Z + 2.2), (ex0 - 1.0, ey0 + 0.25, Z + 2.2)])

overview(G)
finish(G, "digital")
