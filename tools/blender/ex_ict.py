"""Level 07 - Industrial ICT: the systems that watch, connect and admit.
Server room -> CCTV and video wall -> access control lane -> network cabinet -> software desk.
Scope: FAST O&M profile pp. 17-20.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from exhibit_common import *

G, m = begin("sweep")
FIBRE = m["cable_yellow"]
SS = m["stainless"]

# ----------------------------------------------------------------------------- 1. server room
sx0, sy0 = -2.6, 6.2
bay(G, "servers", old=(-2.6, 6.45), s=1.06)
with G.at((sx0, sy0, Z)):
    for i in range(4):
        eq.rack(G, m, (-0.93 + i * 0.62, 0, 0.0), h=2.05, w=0.6, d=0.95, seed=i, facing="+y")
    # overhead tray with fibre trunking
    eq.cable_tray(G, m, [(-1.35, -0.1, 2.42), (1.35, -0.1, 2.42)], w=0.4)
    G.box(FIBRE, (2.7, 0.1, 0.08), at=(0, 0.02, 2.47))
    for i in range(4):
        G.tube(FIBRE, [(-0.93 + i * 0.62, 0.02, 2.44), (-0.93 + i * 0.62, 0.02, 2.04)], 0.014, seg=6)
    # one server on its rails: lid off, fans, heat sinks, memory
    with part(G, "server", (0.31, 0.1, 1.12), move=(0, 0.66, 0)):
        with G.at((0.31, 0.1, 1.12)):
            G.box(SS, (0.5, 0.78, 0.012), at=(0, 0, -0.07))
            for sx_ in (-0.25, 0.25):
                G.box(SS, (0.01, 0.78, 0.13), at=(sx_, 0, -0.01))
            G.box(m["plastic_dark"], (0.52, 0.03, 0.15), at=(0, 0.4, 0.0), bevel=0.004)
            for k in range(8):
                G.box(m["castiron"], (0.052, 0.012, 0.1), at=(-0.21 + k * 0.06, 0.418, 0.0))
                G.box(m["led_green"], (0.008, 0.008, 0.008), at=(-0.21 + k * 0.06, 0.426, 0.035))
            PCB = M("pcb", "#1d6b45", rough=0.5)
            G.box(PCB, (0.48, 0.5, 0.008), at=(0, -0.12, -0.058))
            for k in range(2):
                cx_ = -0.11 + k * 0.22
                G.box(m["copper"], (0.1, 0.12, 0.02), at=(cx_, -0.12, -0.044))
                for q in range(9):
                    G.box(SS, (0.1, 0.004, 0.075), at=(cx_, -0.17 + q * 0.0125, 0.0))
                for q in range(4):
                    for sx_ in (-0.075, 0.075):
                        G.box(m["plastic_dark"], (0.006, 0.15, 0.045), at=(cx_ + sx_ + (0.008 * q if sx_ > 0 else -0.008 * q), -0.12, -0.03))
    for k in range(4):
        with G.group(f"srv_fan{k}", bake="vc", pivot=(0.13 + k * 0.12, 0.32, 1.12), parent="server", spin=spin("y", 16.0)):
            G.cyl(m["plastic_dark"], 0.018, 0.03, at=(0.13 + k * 0.12, 0.32, 1.12), axis="y", seg=10)
            for q in range(5):
                a = q * math.pi * 2 / 5
                G.box(m["paint_grey"], (0.036, 0.004, 0.022), at=(0.13 + k * 0.12 + math.cos(a) * 0.032, 0.32, 1.12 + math.sin(a) * 0.032), rot=(28, -math.degrees(a), 0))
station(G, "servers", (sx0 + 0.31, sy0 + 0.6, Z + 1.2), aim=1.3, calls=[(sx0 + 0.31, sy0 + 0.85, Z + 1.2), (sx0 - 0.6, sy0 + 0.1, Z + 2.52), (sx0 - 0.93, sy0 + 0.5, Z + 0.9)])

# ----------------------------------------------------------------------------- 2. CCTV and video wall
cx0, cy0 = 2.0, 6.0
bay(G, "cctv", old=(2.0, 6.75), s=1.0)
with G.at((cx0, cy0, Z)):
    # video wall: 2 x 2 LED panels on a frame (image drawn by the engine)
    G.box(m["paint_dark"], (2.7, 0.1, 1.7), at=(0, -0.1, 1.75), bevel=0.01)
    for sx_ in (-1.15, 1.15):
        G.box(m["paint_dark"], (0.08, 0.3, 0.95), at=(sx_, -0.1, 0.47))
        G.box(m["paint_dark"], (0.6, 0.5, 0.03), at=(sx_, -0.1, 0.015))
    with G.group("scr_cctv", bake="none", screen="cctv"):
        G.plane(m["screen"], (2.56, 1.56), at=(0, -0.045, 1.75), rot=(90, 0, 180), uvfit=True)
    # operator console
    G.box(m["paint_dark"], (1.6, 0.6, 0.04), at=(0, 1.3, 0.8), bevel=0.008)
    for sx_ in (-0.72, 0.72):
        G.box(m["paint_dark"], (0.06, 0.5, 0.8), at=(sx_, 1.3, 0.4))
    G.box(m["plastic_dark"], (0.42, 0.14, 0.02), at=(-0.25, 1.4, 0.83))
    G.cyl(m["plastic_dark"], 0.02, 0.1, at=(0.35, 1.38, 0.87), seg=8)
    G.box(m["plastic_dark"], (0.16, 0.12, 0.03), at=(0.35, 1.38, 0.83), bevel=0.006)
# camera column with a PTZ dome and two fixed cameras
with G.at((cx0 + 1.42, cy0 + 1.15, Z)):
    G.cyl(m["galv"], 0.2, 0.05, at=(0, 0, 0.025), seg=14)
    G.cyl(m["galv"], 0.05, 2.9, at=(0, 0, 1.45), seg=12)
    G.box(m["galv"], (0.8, 0.05, 0.05), at=(0, 0, 2.8))
    G.cyl(m["white"], 0.11, 0.1, at=(0, 0.18, 2.68), seg=16)
    with G.group("ptz", bake="vc", pivot=(0, 0.18, 2.6), pan=[0.9, 0.22]):
        G.sphere(m["plastic_dark"], 0.1, at=(0, 0.18, 2.58), seg=14, rings=8)
        G.cyl(m["glass_dark"], 0.04, 0.03, at=(0, 0.27, 2.54), axis="y", seg=10)
    for sx_ in (-0.4, 0.4):
        G.box(m["white"], (0.1, 0.3, 0.1), at=(sx_, 0.12, 2.68), rot=(-14, 0, 12 if sx_ < 0 else -12), bevel=0.01)
        G.cyl(m["glass_dark"], 0.035, 0.02, at=(sx_ + (0.03 if sx_ < 0 else -0.03), 0.28, 2.64), axis="y", seg=10)
        G.box(m["led_red"], (0.01, 0.006, 0.01), at=(sx_, 0.27, 2.7))
    G.box(m["paint_grey"], (0.3, 0.16, 0.4), at=(0, 0.1, 1.5), bevel=0.01)
# a camera five times life size on a plinth, taken apart along its lens axis
kx, ky, kz = cx0 - 1.3, cy0 + 1.25, Z + 1.12
G.cyl(m["white"], 0.24, 0.8, at=(kx, ky, Z + 0.4), seg=36)
G.cyl(m["accent"], 0.243, 0.012, at=(kx, ky, Z + 0.7), seg=36)
G.cyl(m["steel"], 0.03, 0.2, at=(kx, ky - 0.05, Z + 0.88), seg=12)
G.box(m["white"], (0.3, 0.44, 0.03), at=(kx, ky - 0.02, kz + 0.16), bevel=0.01)          # sunshade
G.lathe(m["white"], [(0.12, -0.24), (0.14, -0.22), (0.14, 0.14), (0.125, 0.14), (0.125, -0.2)], at=(kx, ky, kz), seg=32, axis="y")
for k, (dy_, r_, mt) in enumerate(((0.1, 0.105, "pcb_"), (0.12, 0.1, "steel"), (0.14, 0.12, "glass_dark"))):
    with part(G, f"cam{k}", (kx, ky + dy_, kz), move=(0, 0.13 + 0.15 * k, 0), delay=0.1 * (2 - k)):
        if k == 0:
            G.box(M("pcb", "#1d6b45", rough=0.5), (0.15, 0.01, 0.15), at=(kx, ky + dy_, kz))
            G.box(m["glass_dark"], (0.06, 0.012, 0.045), at=(kx, ky + dy_ + 0.008, kz))
        elif k == 1:
            G.lathe(m["castiron"], [(0.05, -0.03), (0.085, -0.03), (0.095, 0.02), (0.05, 0.03)], at=(kx, ky + dy_, kz), seg=28, axis="y")
            G.cyl(m["glass_dark"], 0.05, 0.03, at=(kx, ky + dy_, kz), axis="y", seg=24)
        else:
            G.lathe(m["white"], [(0.085, -0.015), (0.14, -0.015), (0.14, 0.015), (0.085, 0.015)], at=(kx, ky + dy_, kz), seg=32, axis="y")
            G.cyl(m["glass_dark"], 0.085, 0.01, at=(kx, ky + dy_, kz), axis="y", seg=28)
            for q in range(12):
                a = q * math.pi / 6
                G.sphere(m["led_red"], 0.009, at=(kx + math.cos(a) * 0.112, ky + dy_ + 0.016, kz + math.sin(a) * 0.112), seg=8, rings=5)
station(G, "cctv", (cx0, cy0, Z + 1.9), aim=1.4, dist=4.8, fov=48, calls=[(kx, ky + 0.4, kz), (cx0 + 1.42, cy0 + 1.4, Z + 2.56), (cx0 - 0.2, cy0, Z + 2.5)])

# ----------------------------------------------------------------------------- 3. access control lane
ax, ay = 6.2, 6.6
bay(G, "access", old=(6.2, 6.6), s=1.12)
with G.at((ax, ay, Z)):
    # three stainless pedestals forming two lanes with glass flaps
    for i, xx in enumerate((-1.2, 0.0, 1.2)):
        if i != 1:
            G.box(SS, (0.26, 1.3, 0.98), at=(xx, 0, 0.49), bevel=0.03, maxseg=0.6)
            G.box(m["plastic_dark"], (0.2, 1.24, 0.02), at=(xx, 0, 0.99))
        else:
            # the middle pedestal opens: motor, gearbox, controller
            G.box(m["paint_dark"], (0.26, 1.3, 0.2), at=(xx, 0, 0.1), bevel=0.01)
            G.box(m["galv"], (0.03, 1.1, 0.72), at=(xx, 0, 0.55))
            for sg in (-1, 1):
                eq.motor(G, m, (xx + sg * 0.065, 0.0, 0.42), axis="z", L=0.24, r=0.045, mat=m["paint_grey"], feet=False)
                G.cyl(m["brass"], 0.045, 0.05, at=(xx + sg * 0.065, 0.0, 0.62), seg=20)
                G.cyl(SS, 0.014, 0.3, at=(xx + sg * 0.065, 0.0, 0.76), seg=10)
                for q in range(3):
                    G.box(M("pcb", "#1d6b45", rough=0.5), (0.012, 0.2, 0.14), at=(xx + sg * 0.024, 0.36 - q * 0.0, 0.36 + q * 0.18))
                    G.box(m["plastic_dark"], (0.03, 0.05, 0.05), at=(xx + sg * 0.03, 0.36, 0.36 + q * 0.18))
                G.tube(m["cable_blue"], [(xx + sg * 0.03, 0.26, 0.4), (xx + sg * 0.05, 0.12, 0.36), (xx + sg * 0.06, 0.05, 0.3)], 0.008, seg=6, bend=0.04)
        if i != 1:
            G.box(m["led_green"], (0.12, 0.012, 0.03), at=(xx, 0.652, 0.86))
            G.plane(m["screen"], (0.12, 0.08), at=(xx, 0.45, 1.002), uvfit=True)
        else:
            with part(G, "gate_hood", (xx, 0, 0.6), move=(0, 0, 0.62)):
                for sg in (-1, 1):
                    G.box(SS, (0.012, 1.3, 0.78), at=(xx + sg * 0.124, 0, 0.59))
                    G.box(SS, (0.26, 0.012, 0.78), at=(xx, sg * 0.644, 0.59))
                G.box(m["plastic_dark"], (0.26, 1.3, 0.02), at=(xx, 0, 0.99), bevel=0.004)
                G.box(m["accent"], (0.12, 0.012, 0.03), at=(xx, 0.656, 0.86))
    for i, (xx, sgn) in enumerate(((-1.07, 1), (-0.13, -1), (0.13, 1), (1.07, -1))):
        with G.group(f"flap{i}", bake="none", pivot=(xx, 0, 0.55), swing=[sgn * 1.25, 3.4, 0.5 if i < 2 else 2.2], env="floor"):
            G.plane(m["glass_clear"], (0.44, 0.75), at=(xx + sgn * 0.22, 0, 0.6), rot=(-90, 0, 0))
            G.box(SS, (0.44, 0.02, 0.03), at=(xx + sgn * 0.22, 0, 0.96))
# face and card reader on a slim post
with G.at((ax - 1.5, ay + 0.75, Z)):
    G.cyl(m["paint_dark"], 0.13, 0.02, at=(0, 0, 0.01), seg=24)
    G.cyl(SS, 0.022, 1.2, at=(0, 0, 0.6), seg=12)
    G.box(m["plastic_dark"], (0.15, 0.03, 0.26), at=(0, 0.02, 1.32), bevel=0.012)
    G.box(m["accent"], (0.1, 0.006, 0.008), at=(0, 0.037, 1.24))
    G.cyl(m["glass_dark"], 0.014, 0.008, at=(0, 0.038, 1.42), axis="y", seg=12)
station(G, "access", (ax, ay + 0.65, Z + 0.9), aim=1.05, calls=[(ax, ay + 0.2, Z + 0.6), (ax + 0.65, ay, Z + 0.95), (ax - 1.5, ay + 0.8, Z + 1.35)])

# ----------------------------------------------------------------------------- 4. network cabinet
nx, ny = 10.0, 6.3
bay(G, "network", old=(9.95, 6.35), s=1.2)
with G.at((nx, ny, Z)):
    G.box(m["paint_dark"], (0.7, 0.7, 0.05), at=(0, 0, 0.025))
    for sx_ in (-0.3, 0.3):
        for sy_ in (-0.3, 0.3):
            G.box(m["paint_dark"], (0.05, 0.05, 2.1), at=(sx_, sy_, 1.07))
    G.box(m["paint_dark"], (0.7, 0.7, 0.05), at=(0, 0, 2.13))
    u = 0.11
    for i in range(15):
        z = 0.25 + i * u
        kind = i % 5
        if kind in (0, 3):
            # patch panel with a row of ports
            G.box(m["plastic_dark"], (0.56, 0.05, u * 0.8), at=(0, 0.3, z))
            for k in range(12):
                G.box(m["castiron"], (0.028, 0.01, 0.03), at=(-0.23 + k * 0.042, 0.33, z))
        elif kind in (1, 4):
          # switch with link LEDs; one of them comes out on its rails, uplinks glowing
          with (part(G, "switch", (0, 0.17, z), move=(0, 0.42, 0)) if i == 9 else G.at((0, 0, 0))):
            G.box(m["paint_grey"], (0.56, 0.3, u * 0.8), at=(0, 0.17, z))
            for k in range(12):
                G.box(m["led_green"] if (k * 7 + i) % 5 else m["led_amber"], (0.012, 0.006, 0.012), at=(-0.23 + k * 0.042, 0.324, z + 0.02))
        else:
            G.box(m["castiron"], (0.56, 0.02, u * 0.5), at=(0, 0.3, z))
    # patch cords looping between panels
    for k in range(7):
        x = -0.22 + k * 0.07
        z0 = 0.25 + (k % 3) * 5 * u
        G.tube(FIBRE if k % 2 else m["cable_blue"], [(x, 0.34, z0), (x, 0.42, z0 - 0.06), (x + 0.03, 0.42, z0 + u - 0.03), (x + 0.03, 0.34, z0 + u)], 0.007, seg=5, bend=0.03)
    eq.cables(G, [m["cable_blue"], FIBRE], [(0, -0.2, 2.15), (0, -0.2, 2.45), (0.95, -0.4, 2.45), (0.95, -0.4, 2.3)], n=5, r=0.012, spread=0.03, axis="x")
# wireless access point on a post and a touch display
G.cyl(m["galv"], 0.03, 2.3, at=(nx + 0.95, ny - 0.4, Z + 1.15), seg=8)
G.cyl(m["white"], 0.13, 0.04, at=(nx + 0.95, ny - 0.4, Z + 2.32), seg=18)
G.box(m["accent"], (0.03, 0.03, 0.006), at=(nx + 0.95, ny - 0.3, Z + 2.298))
eq.monitor(G, m, (nx - 1.03, ny - 0.1, Z + 1.45), size=(1.1, 0.64), name="smartboard", facing="+y")
flow(G, "uplink", [(nx, ny - 0.2, Z + 2.2), (nx, ny - 0.2, Z + 2.45), (nx + 0.95, ny - 0.4, Z + 2.45), (nx + 0.95, ny - 0.4, Z + 2.34)], speed=1.4, color="#5ad2ff", count=5, size=0.1)
station(G, "network", (nx, ny + 0.4, Z + 1.24), aim=1.4, calls=[(nx + 0.1, ny + 0.75, Z + 1.24), (nx + 0.95, ny - 0.3, Z + 2.35), (nx - 0.15, ny + 0.45, Z + 0.8)])

# ----------------------------------------------------------------------------- 5. software desk
dx, dy = 13.2, 6.4
bay(G, "software", old=(13.2, 6.15), s=1.04)
with G.at((dx, dy, Z)):
    G.box(m["wood"], (2.2, 0.85, 0.04), at=(0, 0, 0.75), bevel=0.008)
    for sx_ in (-1.0, 1.0):
        G.box(m["paint_dark"], (0.05, 0.75, 0.75), at=(sx_, 0, 0.375))
    G.box(m["paint_dark"], (2.0, 0.04, 0.3), at=(0, -0.36, 0.55))
    G.box(m["plastic_dark"], (0.44, 0.15, 0.02), at=(-0.35, 0.22, 0.78))
    G.box(m["plastic_dark"], (0.07, 0.11, 0.03), at=(0.05, 0.24, 0.785), bevel=0.01)
    G.box(m["paint_dark"], (0.2, 0.45, 0.42), at=(0.85, -0.05, 0.98), bevel=0.01)
    G.box(m["accent"], (0.01, 0.006, 0.1), at=(0.85, 0.176, 1.02))
    # tablet on a stand
    G.box(m["plastic_dark"], (0.26, 0.02, 0.18), at=(0.4, 0.2, 0.9), rot=(-20, 0, 0), bevel=0.006)
eq.monitor(G, m, (dx - 0.6, dy - 0.15, Z + 1.13), size=(0.62, 0.36), name="code", facing="+y", stand=False)
eq.monitor(G, m, (dx + 0.1, dy - 0.15, Z + 1.13), size=(0.62, 0.36), name="bi", facing="+y", stand=False)
for xx in (dx - 0.6, dx + 0.1):
    G.box(m["plastic_dark"], (0.05, 0.05, 0.2), at=(xx, dy - 0.12, Z + 0.87))
    G.box(m["plastic_dark"], (0.24, 0.16, 0.012), at=(xx, dy - 0.12, Z + 0.776))
eq.monitor(G, m, (dx, dy - 1.2, Z + 1.95), size=(2.2, 1.24), name="erp", facing="+y")
# the layers of an application lift off the wall screen: data, logic, interface
for k, mt in enumerate(("led_green", "led_amber", "accent")):
    with part(G, f"app{k}", (dx, dy - 1.12, Z + 1.95), move=(0.0, 0.3 + 0.27 * k, 0.12 + 0.1 * k), delay=0.12 * (2 - k), bake="none"):
        with G.at((dx, dy - 1.13 + 0.004 * k, Z + 1.95)):
            for sg in (-1, 1):
                G.box(m[mt], (1.9, 0.008, 0.012), at=(0, 0, sg * 0.52))
                G.box(m[mt], (0.012, 0.008, 1.04), at=(sg * 0.95, 0, 0))
            for q in range(4 + k):
                G.box(m[mt], (0.22 + 0.13 * ((q * 7 + k * 3) % 4), 0.006, 0.03), at=(-0.5 + ((q + k) % 3) * 0.5, 0, 0.36 - q * 0.15))
# task chair
with G.at((dx - 0.2, dy + 0.75, Z)):
    G.cyl(m["plastic_dark"], 0.3, 0.03, at=(0, 0, 0.04), seg=5)
    G.cyl(m["chrome"], 0.025, 0.4, at=(0, 0, 0.25), seg=8)
    G.box(m["fabric"], (0.46, 0.46, 0.07), at=(0, 0, 0.48), bevel=0.02)
    G.box(m["fabric"], (0.42, 0.06, 0.5), at=(0, 0.22, 0.8), rot=(-8, 0, 0), bevel=0.02)
station(G, "software", (dx - 0.25, dy - 0.1, Z + 1.15), aim=1.45, height=1.95, fov=48, calls=[(dx + 0.7, dy - 0.7, Z + 2.5), (dx - 0.6, dy, Z + 1.3), (dx + 0.85, dy + 0.1, Z + 1.05)])

overview(G)
finish(G, "ict")
