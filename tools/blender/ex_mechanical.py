"""Level 03 - Mechanical: a working plant room.
Pump, live pipe header with a hot tap, air handling unit, process heater, compressed air. Each one opens.
Scope: FAST O&M profile pp. 9-10.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from exhibit_common import *

G, m = begin("stagger")
CHW = m["paint_blue"]      # chilled / process water supply
RET = m["paint_green"]     # return

# ----------------------------------------------------------------------------- 1. process pump, casing opened
bay(G, "pumps", old=(0, 0), turn=38, s=1.5)
with G.at((0.05, 0, Z)):
    GRN = m["paint_green"]
    eq.skid(G, m["paint_dark"], 2.3, 0.85, at=(-0.1, 0, 0), h=0.12, cross=2)
    zc, px = 0.52, 0.42
    # motor and coupling
    eq.motor(G, m, (-0.72, 0, zc), axis="x", L=0.72, r=0.2, mat=m["paint_blue"])
    with G.group("coupling", bake="vc", pivot=(-0.18, 0, zc), spin=spin("x", 7.0)):
        G.cyl(m["stainless"], 0.11, 0.05, at=(-0.22, 0, zc), axis="x", seg=18)
        G.cyl(m["paint_red"], 0.11, 0.05, at=(-0.13, 0, zc), axis="x", seg=18)
        for k in range(6):
            a = k * math.pi / 3
            G.cyl(m["castiron"], 0.012, 0.16, at=(-0.175, math.cos(a) * 0.08, zc + math.sin(a) * 0.08), axis="x", seg=6)
    # bearing housing and pedestal
    G.cyl(GRN, 0.1, 0.36, at=(0.12, 0, zc), axis="x", seg=20)
    G.box(GRN, (0.24, 0.3, 0.3), at=(0.1, 0, 0.27), bevel=0.02)
    G.cyl(m["stainless"], 0.03, 0.9, at=(0.05, 0, zc), axis="x", seg=12)
    # volute: the back half stays, the front half slides off towards the suction
    G.lathe(GRN, [(0.08, -0.12), (0.24, -0.11), (0.34, -0.07), (0.37, 0.0), (0.33, 0.0), (0.3, -0.05), (0.05, -0.07)], at=(px, 0, zc), seg=40, axis="x")
    G.lathe(GRN, [(0.33, 0.0), (0.42, 0.0), (0.42, -0.03), (0.33, -0.03)], at=(px, 0, zc), seg=40, axis="x")
    G.cyl(GRN, 0.1, 0.42, at=(px - 0.02, 0, zc + 0.5), seg=20)
    eq.flange(G, GRN, (px - 0.02, 0, zc + 0.72), "z", 0.2)
    for sy in (-0.2, 0.2):
        G.box(GRN, (0.14, 0.1, 0.16), at=(px - 0.04, sy, 0.2), bevel=0.01)
    with G.group("impeller", bake="vc", pivot=(px, 0, zc), spin=spin("x", 4.2)):
        G.cyl(m["brass"], 0.27, 0.02, at=(px - 0.035, 0, zc), axis="x", seg=40)
        G.cyl(m["brass"], 0.075, 0.12, at=(px + 0.015, 0, zc), axis="x", seg=20, r2=0.05)
        for k in range(7):
            a0 = k * 2 * math.pi / 7
            for q in range(5):
                a, r_ = a0 + q * 0.2, 0.085 + q * 0.043
                G.box(m["brass"], (0.06 - q * 0.006, 0.052, 0.014), at=(px + 0.002, math.cos(a) * r_, zc + math.sin(a) * r_), rot=(math.degrees(a) + 42, 0, 0))
    with part(G, "casing", (px, 0, zc), move=(0.5, 0, 0)):
        G.lathe(GRN, [(0.33, 0.004), (0.42, 0.004), (0.42, 0.034), (0.36, 0.05), (0.3, 0.1), (0.14, 0.14), (0.12, 0.14), (0.27, 0.07), (0.33, 0.03), (0.33, 0.004)], at=(px, 0, zc), seg=40, axis="x")
        G.cyl(GRN, 0.12, 0.26, at=(px + 0.25, 0, zc), axis="x", seg=22)
        eq.flange(G, GRN, (px + 0.4, 0, zc), "x", 0.22)
        for k in range(10):
            a = k * math.pi / 5
            G.cyl(m["steel"], 0.014, 0.07, at=(px + 0.03, math.cos(a) * 0.385, zc + math.sin(a) * 0.385), axis="x", seg=6)
    # discharge line with a valve and a gauge
    eq.pipe(G, CHW, [(px - 0.02, 0, zc + 0.75), (px - 0.02, 0, zc + 1.35), (-0.95, 0, zc + 1.35), (-0.95, 0, 0.02)], 0.17, flanges=[((px - 0.02, 0, zc + 0.8), "z"), ((-0.5, 0, zc + 1.35), "x")])
    eq.gate_valve(G, m, CHW, (-0.12, 0, zc + 1.35), "x", 0.17)
    eq.gauge(G, m, (px - 0.02, 0.09, zc + 1.05), facing="+y", r=0.07, stem=0.0)
station(G, "pumps", (0.47, 0.42, Z + 0.55), aim=1.5, dist=5.1, height=2.1, fov=50, calls=[(0.47, 0.3, Z + 0.62), (-0.7, 0.2, Z + 0.72), (0.45, 0.05, Z + 1.55)])

# ----------------------------------------------------------------------------- 2. piping manifold + hot tap
bay(G, "piping", old=(2.45, 7.1), turn=-14, s=1.06)
for x, n in ((0.86, -1), (4.04, 1)):
    eq.flange(G, RET, (x, 6.5, Z + 0.56), "x", 0.3, bolts=10)
    eq.flange(G, CHW, (x, 6.5, Z + 1.7), "x", 0.24)
eq.pipe(G, RET, [(0.86, 6.5, Z + 0.56), (4.04, 6.5, Z + 0.56)], 0.26, flanges=[((1.3, 6.5, Z + 0.56), "x"), ((3.0, 6.5, Z + 0.56), "x")])
eq.pipe(G, CHW, [(0.86, 6.5, Z + 1.7), (4.04, 6.5, Z + 1.7)], 0.2, flanges=[((1.5, 6.5, Z + 1.7), "x")])
for x in (1.05, 3.8):
    eq.support(G, m, (x, 6.5, Z), 0.56, 0.26)
    G.box(m["paint_dark"], (0.07, 0.07, 1.14), at=(x, 6.72, Z + 1.13))
    G.box(m["paint_dark"], (0.07, 0.4, 0.05), at=(x, 6.55, Z + 1.58))
eq.butterfly_valve(G, m, m["castiron"], (3.35, 6.5, Z + 1.7), "x", 0.2)
eq.gauge(G, m, (2.9, 6.5, Z + 1.8), facing="+y", r=0.07, stem=0.12)
# strainer on the return
G.cyl(RET, 0.12, 0.5, at=(3.35, 6.5, Z + 0.4), rot=(0, 40, 0), seg=14)
# hot tap on the live return header: split tee, sandwich valve, tapping machine
hx = 2.1
G.cyl(m["paint_green"], 0.2, 0.5, at=(hx, 6.5, Z + 0.56), axis="x", seg=18)
for sgn in (-1, 1):
    G.cyl(m["paint_green"], 0.23, 0.04, at=(hx + sgn * 0.27, 6.5, Z + 0.56), axis="x", seg=18)
G.cyl(m["paint_green"], 0.11, 0.3, at=(hx, 6.5 + 0.3, Z + 0.56), axis="y", seg=16)
eq.flange(G, m["paint_green"], (hx, 6.95, Z + 0.56), "y", 0.22)
G.box(m["castiron"], (0.36, 0.14, 0.36), at=(hx, 7.06, Z + 0.56), bevel=0.02)          # sandwich valve
eq.handwheel(G, m, (hx, 7.06, Z + 0.95), "z", 0.13)
G.cyl(m["stainless"], 0.02, 0.24, at=(hx, 7.06, Z + 0.82), seg=8)
with part(G, "tapper", (hx, 7.2, Z + 0.56), move=(0, 0.42, 0)):
    G.cyl(CHW, 0.105, 0.9, at=(hx, 7.65, Z + 0.56), axis="y", seg=18)                        # tapping machine barrel
    G.cyl(CHW, 0.14, 0.16, at=(hx, 8.12, Z + 0.56), axis="y", seg=18)
    G.box(m["paint_dark"], (0.24, 0.26, 0.3), at=(hx, 8.3, Z + 0.62), bevel=0.02)             # drive
    eq.flange(G, CHW, (hx, 7.24, Z + 0.56), "y", 0.22)
    with G.group("tap_cutter", bake="vc", pivot=(hx, 7.0, Z + 0.56), parent="tapper", spin=spin("y", 5.0)):
        G.cyl(m["stainless"], 0.03, 0.5, at=(hx, 7.0, Z + 0.56), axis="y", seg=10)
        G.lathe(m["brass"], [(0.06, -0.1), (0.085, -0.1), (0.085, 0.06), (0.02, 0.08)], at=(hx, 6.86, Z + 0.56), seg=22, axis="y")
        for k in range(12):
            a = k * math.pi / 6
            G.box(m["castiron"], (0.02, 0.03, 0.012), at=(hx + math.cos(a) * 0.075, 6.75, Z + 0.56 + math.sin(a) * 0.075), rot=(0, -math.degrees(a), 0))
    with G.group("tap_feed", bake="vc", pivot=(hx, 8.46, Z + 0.62), parent="tapper", spin=spin("y", 2.2)):
        eq.handwheel(G, m, (hx, 8.46, Z + 0.62), "y", 0.17)
station(G, "piping", (hx, 7.4, Z + 0.72), aim=1.1, calls=[(hx, 7.06, Z + 1.0), (hx, 8.0, Z + 0.68), (3.35, 6.6, Z + 1.95)])

# ----------------------------------------------------------------------------- 3. air handling unit (cut open)
bay(G, "hvac", old=(6.5, 6.35), r=2.2)
ax, ay = 6.5, 6.4
aw, ad, ah = 3.0, 1.3, 1.55
G.box(m["paint_dark"], (aw + 0.1, ad + 0.1, 0.12), at=(ax, ay, Z + 0.06))
panel = m["galv"]
G.box(panel, (aw, 0.05, ah), at=(ax, ay - ad / 2, Z + 0.12 + ah / 2), maxseg=0.8)        # back
G.box(panel, (aw, ad, 0.05), at=(ax, ay, Z + 0.12 + ah))                                  # top
G.box(panel, (aw, ad, 0.05), at=(ax, ay, Z + 0.145))
for x in (ax - aw / 2, ax + aw / 2):
    G.box(panel, (0.05, ad, ah), at=(x, ay, Z + 0.12 + ah / 2), maxseg=0.8)
# frame posts on the open front, one closed access door on the fan section
for x in (ax - aw / 2, ax - 0.5, ax + 0.5, ax + aw / 2):
    G.box(m["paint_ral"], (0.06, 0.06, ah), at=(x, ay + ad / 2, Z + 0.12 + ah / 2))
G.box(m["paint_ral"], (aw, 0.06, 0.06), at=(ax, ay + ad / 2, Z + 0.12 + ah - 0.03))
G.box(m["paint_ral"], (aw, 0.06, 0.06), at=(ax, ay + ad / 2, Z + 0.15))
# filter bank (pleated)
for k in range(14):
    G.box(m["insul"], (0.03, ad - 0.2, ah - 0.25), at=(ax - 1.36 + k * 0.035 + (0.0), ay, Z + 0.12 + ah / 2), rot=(0, 0, 14 if k % 2 else -14))
G.box(m["paint_blue"], (0.06, ad - 0.1, 0.06), at=(ax - 1.12, ay, Z + 0.32))
# cooling coil: copper header + fin block
G.box(m["stainless"], (0.3, ad - 0.24, ah - 0.3), at=(ax - 0.1, ay, Z + 0.12 + ah / 2), maxseg=0.5)
for k in range(9):
    G.cyl(m["copper"], 0.018, ad - 0.1, at=(ax - 0.1, ay, Z + 0.4 + k * 0.14), axis="y", seg=6)
    G.cyl(m["copper"], 0.07, 0.02, at=(ax - 0.1, ay + ad / 2 - 0.08, Z + 0.47 + k * 0.14), axis="y", seg=10)
G.cyl(m["copper"], 0.03, ah - 0.3, at=(ax - 0.3, ay + ad / 2 - 0.1, Z + 0.12 + ah / 2), seg=8)
G.cyl(m["copper"], 0.03, ah - 0.3, at=(ax + 0.1, ay + ad / 2 - 0.1, Z + 0.12 + ah / 2), seg=8)
# supply fan (centrifugal wheel) in the last bay
fc = (ax + 1.0, ay, Z + 0.82)
G.cyl(m["paint_ral"], 0.5, 0.5, at=fc, axis="y", seg=24, cap=False)
with G.group("ahu_fan", bake="vc", pivot=fc, spin=spin("y", 7.0)):
    G.cyl(m["paint_dark"], 0.1, 0.5, at=fc, axis="y", seg=10)
    for k in range(16):
        a = 2 * math.pi * k / 16
        G.box(m["galv"], (0.14, 0.42, 0.012), at=(fc[0] + math.cos(a) * 0.36, fc[1], fc[2] + math.sin(a) * 0.36), rot=(0, -math.degrees(a) + 30, 0))
    for sy in (-0.21, 0.21):
        G.lathe(m["galv"], [(0.28, -0.006), (0.44, -0.006), (0.44, 0.006), (0.28, 0.006), (0.28, -0.006)], at=(fc[0], fc[1] + sy, fc[2]), seg=24, axis="y")
eq.motor(G, m, (ax + 1.0, ay - 0.0, Z + 0.33), axis="y", L=0.36, r=0.11, mat=m["paint_blue"], feet=False)
# chilled water into the coil, supply duct out of the top
for x_, col in ((ax - 0.25, CHW), (ax + 0.05, RET)):
    eq.pipe(G, col, [(x_, ay, Z + 0.12 + ah), (x_, ay, Z + 2.1), (x_, ay - 0.95, Z + 2.1), (x_, ay - 0.95, Z)], 0.11)
eq.duct(G, m, [(ax + 1.0, ay, Z + 0.12 + ah), (ax + 1.0, ay, Z + 2.75), (ax - 0.5, ay, Z + 2.75)], w=0.7, h=0.46)
# access doors, opened for inspection
with G.group("glass_ex", bake="none", env="floor"):       # the coil sits behind an inspection window
    G.plane(m["glass_clear"], (0.94, ah - 0.12), at=(ax, ay + ad / 2 + 0.04, Z + 0.12 + ah / 2), rot=(-90, 0, 0))
for i, x_ in ((0, ax - 1.0), (2, ax + 1.0)):
    wd = 0.94
    hs_ = -1 if i == 0 else 1
    with part(G, f"ahu_door{i}", (x_ + hs_ * wd / 2, ay + ad / 2 + 0.05, Z + 0.9), turn=("z", -hs_ * 112), delay=0.12 * i):
        G.box(panel, (wd, 0.045, ah - 0.1), at=(x_, ay + ad / 2 + 0.05, Z + 0.12 + ah / 2), bevel=0.006, maxseg=0.5)
        G.box(m["plastic_dark"], (0.03, 0.04, 0.16), at=(x_ - hs_ * (wd / 2 - 0.08), ay + ad / 2 + 0.09, Z + 0.95), bevel=0.006)
        G.cyl(m["glass_dark"], 0.12, 0.012, at=(x_, ay + ad / 2 + 0.078, Z + 1.25), axis="y", seg=24)
station(G, "hvac", (ax - 0.1, ay + 0.75, Z + 1.15), aim=1.3, dist=4.9, fov=50, calls=[(ax - 1.1, ay + 0.6, Z + 1.0), (ax - 0.1, ay + 0.6, Z + 1.4), (ax + 1.0, ay + 0.35, Z + 0.95)])

# ----------------------------------------------------------------------------- 4. process heater skid
bay(G, "heater", old=(10.0, 6.5), s=1.2)
hx0 = 10.3
eq.skid(G, m["paint_dark"], 2.6, 1.3, at=(hx0, 6.4, Z), h=0.14, cross=2)
eq.vessel(G, m["paint_grey"], (hx0 - 0.25, 6.2, Z + 0.95), 0.3, 1.5, axis="x", head=0.3)
for sx in (-0.85, 0.35):
    eq.saddle(G, m, (hx0 + sx, 6.2, Z + 0.14), 0.34)
# element bundle: withdrawn from the vessel with its flange and terminal enclosure
HOT = M("element_hot", "#ff6a24", emit=3.2, kind="emit")
eq.flange(G, m["paint_grey"], (hx0 - 1.1, 6.2, Z + 0.95), "x", 0.5, bolts=0)
with part(G, "bundle", (hx0 - 1.15, 6.2, Z + 0.95), move=(-0.62, 0, 0)):
    eq.flange(G, m["paint_grey"], (hx0 - 1.19, 6.2, Z + 0.95), "x", 0.5, bolts=12)
    G.cyl(m["paint_grey"], 0.26, 0.34, at=(hx0 - 1.4, 6.2, Z + 0.95), axis="x", seg=24)
    for q in range(2):
        G.cyl(m["stainless"], 0.225, 0.01, at=(hx0 - 0.95 + q * 0.32, 6.2, Z + 0.95), axis="x", seg=24)
with part(G, "elements", (hx0 - 1.15, 6.2, Z + 0.95), move=(-0.62, 0, 0), bake="none"):
    for q in range(14):
        a = q * math.pi * 2 / 9 if q < 9 else q * math.pi * 2 / 5
        r_ = 0.18 if q < 9 else 0.085
        G.cyl(HOT, 0.017, 1.05, at=(hx0 - 0.66, 6.2 + math.cos(a) * r_, Z + 0.95 + math.sin(a) * r_), axis="x", seg=8)
G.marker("glow", "heat", (hx0 - 1.1, 6.35, Z + 0.95), color="#ff7a30", size=1.0)
eq.nozzle(G, m["paint_grey"], (hx0 - 0.7, 6.2, Z + 1.2), "z", 0.14, 0.22)
eq.nozzle(G, m["paint_grey"], (hx0 + 0.3, 6.2, Z + 1.2), "z", 0.14, 0.22)
G.tube(m["cable_black"], [(hx0 - 0.9, 6.9, Z + 0.16), (hx0 - 0.6, 6.9, Z + 0.2), (hx0 + 0.55, 6.9, Z + 0.2), (hx0 + 0.75, 6.9, Z + 0.5)], 0.02, seg=6, bend=0.1)
# thyristor control panel with the door open
cab = eq.cabinet(G, m, (0.7, 0.4, 1.5), at=(hx0 + 0.85, 6.75, Z + 0.14), mat=m["paint_grey"], plinth=0.05, facing="+y", vents=False, handle=False)
G.box(m["galv"], (0.6, 0.012, 1.25), at=(hx0 + 0.85, 6.96, Z + 0.88))
for r_ in range(3):
    for c_ in range(3):
        eq.breaker(G, m, (hx0 + 0.67 + c_ * 0.18, 7.0, Z + 1.3 - r_ * 0.33), w=0.12, h=0.2)
for k in range(4):
    G.cyl(m["plastic_dark"], 0.03, 0.02, at=(hx0 + 0.64 + k * 0.14, 6.99, Z + 0.4), axis="y", seg=10)
G.box(m["paint_grey"], (0.03, 0.66, 1.4), at=(hx0 + 1.22, 7.28, Z + 0.9), rot=(0, 0, 8), bevel=0.004)
G.box(m["led_red"], (0.04, 0.01, 0.04), at=(hx0 + 0.6, 6.96, Z + 1.56))
station(G, "heater", (hx0 - 0.1, 6.55, Z + 1.05), aim=1.15, calls=[(hx0 - 1.35, 6.4, Z + 1.0), (hx0 + 0.15, 6.2, Z + 1.28), (hx0 + 0.85, 7.0, Z + 1.35)])

# ----------------------------------------------------------------------------- 5. compressed air
cx0 = 13.4
bay(G, "compressor", old=(13.35, 6.2), s=1.2)
BLU = m["paint_blue"]
with G.at((cx0 - 0.35, 6.3, Z)):
    G.box(m["paint_dark"], (1.5, 1.0, 0.08), at=(0, 0, 0.04))
    G.box(BLU, (1.5, 0.03, 1.42), at=(0, -0.485, 0.79), maxseg=0.5)
    for sx in (-1, 1):
        G.box(BLU, (0.03, 1.0, 1.42), at=(sx * 0.735, 0, 0.79), maxseg=0.5)
    G.box(m["paint_grey"], (1.5, 1.0, 0.04), at=(0, 0, 1.52))
    G.box(BLU, (0.05, 0.05, 1.42), at=(0, 0.475, 0.79))
    # screw airend: two meshing rotors in an open casing, belt side motor, separator, cooler
    G.box(m["castiron"], (0.62, 0.34, 0.1), at=(-0.33, 0.12, 0.62), bevel=0.02)
    for k, (yy, hand, spd) in enumerate(((0.2, 1, 3.4), (0.0, -1, -3.4))):
        with G.group(f"rotor{k}", bake="vc", pivot=(-0.33, yy, 0.82), spin=spin("x", spd)):
            G.cyl(m["stainless"], 0.03, 0.74, at=(-0.33, yy, 0.82), axis="x", seg=10)
            for q in range(14):
                for lobe in range(4):
                    a = lobe * math.pi / 2 + hand * q * 0.21 + (0.0 if k == 0 else math.pi / 4)
                    G.box(m["brass"] if k else m["stainless"], (0.042, 0.062, 0.05), at=(-0.6 + q * 0.04, yy + math.cos(a) * 0.068, 0.82 + math.sin(a) * 0.068), rot=(math.degrees(a), 0, 0))
    eq.motor(G, m, (-0.33, 0.1, 0.32), axis="x", L=0.5, r=0.14, mat=m["paint_grey"], feet=False)
    eq.vessel(G, m["paint_grey"], (0.36, 0.05, 0.6), 0.19, 0.6, axis="z", head=0.35)
    for q in range(16):
        G.box(m["galv"], (0.6, 0.2, 0.008), at=(0.36, -0.1, 1.1 + q * 0.022))
    G.tube(m["copper"], [(-0.05, 0.1, 0.82), (0.1, 0.1, 0.82), (0.2, 0.1, 0.6)], 0.025, seg=8, bend=0.06)
    for sx in (-1, 1):
        with part(G, f"cmp_door{sx}", (sx * 0.74, 0.5, 0.79), turn=("z", -sx * 118), delay=0.0 if sx < 0 else 0.15):
            G.box(BLU, (0.72, 0.03, 1.38), at=(sx * 0.375, 0.505, 0.79), bevel=0.006, maxseg=0.5)
            for q in range(9):
                G.box(m["paint_dark"], (0.46, 0.008, 0.022), at=(sx * 0.375, 0.522, 0.36 + q * 0.05))
            if sx > 0:
                G.box(m["plastic_dark"], (0.22, 0.02, 0.16), at=(0.375, 0.52, 1.2), bevel=0.006)
                G.box(m["led_green"], (0.03, 0.01, 0.02), at=(0.44, 0.532, 1.2))
# vertical air receiver
eq.vessel(G, m["paint_blue"], (cx0 + 0.95, 6.0, Z + 1.15), 0.36, 1.3, axis="z", head=0.4)
for a in range(3):
    ang = a * 2.094
    G.box(m["paint_blue"], (0.06, 0.06, 0.32), at=(cx0 + 0.95 + math.cos(ang) * 0.3, 6.0 + math.sin(ang) * 0.3, Z + 0.16))
eq.gauge(G, m, (cx0 + 0.95, 6.38, Z + 1.3), facing="+y", r=0.07, stem=0.0)
G.cyl(m["brass"], 0.03, 0.14, at=(cx0 + 0.95, 6.0, Z + 2.05), seg=8)
eq.pipe(G, m["galv"], [(cx0 + 0.2, 6.3, Z + 1.56), (cx0 + 0.2, 6.3, Z + 1.85), (cx0 + 0.95, 6.3, Z + 1.85), (cx0 + 0.95, 6.3, Z + 1.6)], 0.07)
station(G, "compressor", (cx0 - 0.7, 6.75, Z + 0.95), aim=1.25, calls=[(cx0 - 0.68, 6.6, Z + 0.9), (cx0 + 0.02, 6.4, Z + 0.85), (cx0 + 0.95, 6.2, Z + 1.75)])

overview(G)
finish(G, "mechanical")
