"""Level 02 - Electrical: power from the grid to the load.
Ring main unit -> distribution transformer -> LV switchboard -> cable ladder and terminations -> feeder
pillar and lighting. Scope: FAST O&M profile pp. 7-8.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from exhibit_common import *

G, m = begin("loop")

# ----------------------------------------------------------------------------- 1. smart ring main unit
bay(G, "rmu", old=(-2.6, 6.55), s=1.25)
with G.at((-2.6, 6.6, Z)):
    w, d, h = 1.74, 0.86, 1.62
    G.box(m["paint_dark"], (w + 0.06, d + 0.06, 0.12), at=(0, 0, 0.06))
    t3 = w / 3
    for sx in (-1, 1):
        G.box(m["paint_ral"], (t3, d, h - 0.12), at=(sx * t3, 0, 0.12 + (h - 0.12) / 2), bevel=0.014, maxseg=0.8)
    # hollow middle cubicle: back, floor, head; three vacuum interrupters on copper busbars
    G.box(m["galv"], (t3, 0.05, h - 0.12), at=(0, -d / 2 + 0.03, 0.12 + (h - 0.12) / 2), maxseg=0.4)
    G.box(m["paint_ral"], (t3, d, 0.1), at=(0, 0, h - 0.05))
    G.box(m["paint_dark"], (t3, d, 0.02), at=(0, 0, 0.13))
    G.box(m["paint_ral"], (t3, d - 0.06, 0.02), at=(0, -0.03, 0.7))
    for k in range(3):
        x_ = -0.16 + k * 0.16
        G.cyl(m["copper"], 0.018, 0.2, at=(x_, 0.1, 1.42), seg=10)
        G.cyl(m["cable_red"], 0.058, 0.36, at=(x_, 0.1, 1.14), seg=16)
        for r_ in range(4):
            G.cyl(m["cable_red"], 0.07, 0.016, at=(x_, 0.1, 1.02 + r_ * 0.08), seg=16)
        G.cyl(m["copper"], 0.022, 0.14, at=(x_, 0.1, 0.9), seg=10)
        G.box(m["copper"], (0.05, 0.012, 0.16), at=(x_, 0.1, 0.8))
        G.box(m["copper"], (0.44, 0.012, 0.05), at=(0, 0.02 - k * 0.09, 1.52))
        G.cyl(m["cable_red"], 0.045, 0.16, at=(x_, 0.14, 0.56), seg=12, r2=0.028)
    fy = d / 2 + 0.006
    for i in range(3):
      cx = -w / 2 + w / 3 * (i + 0.5)
      with (part(G, "rmu_door", (-w / 6 + 0.01, fy, 0.9), turn=("z", 118)) if i == 1 else G.at((0, 0, 0))):
        G.box(m["paint_ral"], (w / 3 - 0.03, 0.012, 0.86), at=(cx, fy, 1.13), bevel=0.004)
        G.box(m["paint_grey"], (w / 3 - 0.03, 0.012, 0.52), at=(cx, fy, 0.42), bevel=0.004)
        # mimic diagram: busbar, switch, cable
        G.box(m["plastic_dark"], (w / 3 - 0.12, 0.004, 0.022), at=(cx, fy + 0.008, 1.44))
        G.box(m["plastic_dark"], (0.022, 0.004, 0.2), at=(cx, fy + 0.008, 1.33))
        G.cyl(m["plastic_dark"], 0.05, 0.03, at=(cx, fy + 0.012, 1.17), axis="y", seg=14)
        G.box(m["paint_yellow"] if i < 2 else m["paint_red"], (0.03, 0.02, 0.11), at=(cx, fy + 0.03, 1.17), rot=(0, 35 if i < 2 else 0, 0))
        G.box(m["plastic_dark"], (0.022, 0.004, 0.2), at=(cx, fy + 0.008, 0.98))
        G.box(m["led_green"] if i < 2 else m["led_amber"], (0.05, 0.008, 0.03), at=(cx - 0.14, fy + 0.008, 0.86))
        G.box(m["plastic_dark"], (0.12, 0.008, 0.05), at=(cx + 0.1, fy + 0.008, 0.86))
        eq.nameplate(G, m, (cx, fy + 0.008, 1.55), (0.22, 0.045), "+y")
        # MV cable terminations in the cable box (visible below)
        pass
    for k in range(3):
        G.tube(m["cable_red"], [(-0.16 + k * 0.16, 0.14, 0.5), (-0.16 + k * 0.16, 0.14, 0.14)], 0.024, seg=8)
    eq.gauge(G, m, (w / 2 - 0.12, fy - 0.01, 1.3), facing="+y", r=0.045, stem=0.0)
    # the "smart" part: remote terminal unit and antenna on top
    G.box(m["paint_grey"], (0.5, 0.3, 0.34), at=(-0.45, 0.05, h + 0.17), bevel=0.01)
    G.box(m["led_green"], (0.03, 0.006, 0.02), at=(-0.6, 0.205, h + 0.24))
    G.box(m["accent"], (0.03, 0.006, 0.02), at=(-0.54, 0.205, h + 0.24))
    G.cyl(m["plastic_dark"], 0.012, 0.42, at=(-0.28, 0.05, h + 0.55), seg=6)
station(G, "rmu", (-2.6, 6.95, Z + 1.15), aim=1.0, calls=[(-2.6, 6.75, Z + 1.18), (-2.6, 6.8, Z + 0.5), (-3.05, 6.7, Z + 1.98)])

# ----------------------------------------------------------------------------- 2. distribution transformer
bay(G, "transformer", old=(1.9, 6.3), s=1.08)
with G.at((1.9, 6.3, Z), s=1.12):
    tw, td, th = 1.5, 0.82, 1.15
    eq.skid(G, m["paint_dark"], 1.7, 0.9, at=(0, 0, 0), h=0.12, cross=2)
    for sx in (-0.6, 0.6):
        for sy in (-0.45, 0.45):
            G.cyl(m["castiron"], 0.09, 0.07, at=(sx, sy, 0.06), axis="y", seg=12)
    for sy in (-1, 1):
        G.box(m["paint_grey"], (tw, 0.03, th), at=(0, sy * (td / 2 - 0.015), 0.12 + th / 2), maxseg=0.5)
        for i in range(22):
            G.box(m["paint_grey"], (0.018, 0.2, th - 0.22), at=(-tw / 2 + 0.07 + i * (tw - 0.14) / 21, sy * (td / 2 + 0.1), 0.12 + th / 2))
    for sx in (-1, 1):
        G.box(m["paint_grey"], (0.03, td, th), at=(sx * (tw / 2 - 0.015), 0, 0.12 + th / 2), maxseg=0.5)
        for i in range(9):
            G.box(m["paint_grey"], (0.16, 0.018, th - 0.3), at=(sx * (tw / 2 + 0.08), -td / 2 + 0.1 + i * (td - 0.2) / 8, 0.12 + th / 2))
    G.box(m["paint_grey"], (tw, td, 0.03), at=(0, 0, 0.135))
    lid = 0.12 + th
    with part(G, "tx_active", (0, 0, lid), move=(0, 0, 1.06)):
        G.box(m["paint_grey"], (tw + 0.1, td + 0.1, 0.04), at=(0, 0, lid + 0.02), bevel=0.008)
        for k in range(3):
            bx, by = -0.45, -0.35 + k * 0.28 + 0.07
            for r_ in range(6):
                G.cyl(m["porcelain"], 0.075 - r_ * 0.004, 0.035, at=(bx, by, lid + 0.07 + r_ * 0.06), seg=14, r2=0.045)
            G.cyl(m["brass"], 0.016, 0.12, at=(bx, by, lid + 0.46), seg=8)
        for k in range(4):
            G.cyl(m["porcelain"], 0.05, 0.16, at=(0.45, -0.33 + k * 0.22, lid + 0.12), seg=12, r2=0.035)
            G.box(m["copper"], (0.05, 0.012, 0.1), at=(0.45, -0.33 + k * 0.22, lid + 0.25))
        eq.vessel(G, m["paint_grey"], (0.0, -0.44, lid + 0.52), 0.13, 0.9, axis="x", head=0.3)
        for sx in (-0.3, 0.3):
            G.box(m["paint_grey"], (0.04, 0.06, 0.42), at=(sx, -0.4, lid + 0.24))
        # core and windings hang from the lid
        lam = M("core_steel", "#4b5158", rough=0.35, metal=0.7)
        for zz in (lid - 0.16, lid - 0.94):
            G.box(lam, (1.2, 0.2, 0.15), at=(0, 0, zz))
            for sy in (-0.12, 0.12):
                G.box(m["paint_green"], (1.24, 0.04, 0.1), at=(0, sy, zz))
        for k in range(3):
            x_ = -0.42 + k * 0.42
            G.cyl(lam, 0.085, 0.7, at=(x_, 0, lid - 0.55), seg=16)
            G.cyl(m["xlpe"], 0.15, 0.6, at=(x_, 0, lid - 0.55), seg=26)
            for r_ in range(9):
                G.cyl(m["copper"], 0.185, 0.048, at=(x_, 0, lid - 0.81 + r_ * 0.065), seg=26)
            G.tube(m["copper"], [(x_, 0.16, lid - 0.24), (x_, 0.2, lid - 0.1), (x_ * 0.6, 0.2, lid - 0.02)], 0.014, seg=6, bend=0.04)
        for sx in (-0.62, 0.62):
            G.cyl(m["galv"], 0.014, 0.9, at=(sx, 0, lid - 0.5), seg=6)
    eq.nameplate(G, m, (0.1, td / 2 + 0.215, 0.9), (0.26, 0.18), "+y")
    G.box(m["paint_yellow"], (0.3, 0.004, 0.08), at=(0.1, td / 2 + 0.214, 0.62))
station(G, "transformer", (1.9, 6.85, Z + 1.0), aim=1.5, height=2.2, dist=5.0, fov=50, calls=[(1.4, 6.4, Z + 2.85), (1.9, 6.5, Z + 2.0), (2.5, 6.95, Z + 0.7)])

# ----------------------------------------------------------------------------- 3. LV switchboard
bay(G, "lvpanel", old=(6.4, 6.5), s=1.12)
with G.at((6.4, 6.4, Z)):
    sw, sd, sh = 0.8, 0.8, 2.1
    for i in range(3):
        cx = -0.8 + i * sw
        G.box(m["paint_dark"], (sw - 0.02, sd - 0.04, 0.1), at=(cx, 0, 0.05))
        if i == 1:
            # middle section stands open: frame, copper busbars and outgoing breakers on show
            for sx in (-1, 1):
                G.box(m["paint_ral"], (0.03, sd, sh - 0.1), at=(cx + sx * (sw / 2 - 0.015), 0, 0.1 + (sh - 0.1) / 2))
            G.box(m["paint_ral"], (sw, sd, 0.03), at=(cx, 0, sh - 0.015))
            G.box(m["paint_ral"], (sw, 0.03, sh - 0.1), at=(cx, -sd / 2 + 0.015, 0.1 + (sh - 0.1) / 2))
            G.box(m["paint_grey"], (sw - 0.08, 0.012, sh - 0.2), at=(cx, -sd / 2 + 0.06, 0.1 + (sh - 0.1) / 2))
            for k in range(3):
                G.box(m["copper"], (sw - 0.1, 0.012, 0.06), at=(cx, 0.05 + k * 0.07, 1.86 - k * 0.0), bevel=0.003)
                G.box(m["copper"], (0.05, 0.012, 1.25), at=(cx - 0.24 + k * 0.1, 0.05 + k * 0.07, 1.2), bevel=0.003)
            for r_ in range(4):
                for c_ in range(2):
                    eq.breaker(G, m, (cx + 0.08 + c_ * 0.2, 0.2, 1.55 - r_ * 0.3), w=0.16, h=0.22)
            # outgoing cables dressed down the side in one neat loom
            for k in range(4):
                G.box(m["cable_black"], (0.022, 0.022, 1.5), at=(cx + 0.33, 0.12 + k * 0.03, 0.9))
            # the open door, swung out
            with part(G, "lv_door", (cx + sw / 2 - 0.01, sd / 2 + 0.02, 1.0), turn=("z", -112)):
                G.box(m["paint_ral"], (sw - 0.04, 0.03, sh - 0.2), at=(cx, sd / 2 + 0.02, 0.1 + (sh - 0.1) / 2), bevel=0.004)
                G.box(m["paint_grey"], (0.3, 0.012, 0.2), at=(cx, sd / 2 + 0.04, 1.55))
                G.box(m["plastic_dark"], (0.03, 0.03, 0.16), at=(cx - 0.3, sd / 2 + 0.045, 1.1), bevel=0.006)
        else:
            c = eq.cabinet(G, m, (sw, sd, sh), at=(cx, 0, 0), plinth=0.1, vents=True, facing="+y", meter=i == 0,
                           lights=((-0.12, 1.86, "led_red"), (0, 1.86, "led_amber"), (0.12, 1.86, "led_green")))
            if i == 0:
                # incomer: air circuit breaker
                G.box(m["castiron"], (0.5, 0.012, 0.54), at=(cx, sd / 2 + 0.012, 1.1))
                with part(G, "lv_acb", (cx, sd / 2, 1.1), move=(0, 0.42, 0), delay=0.35):
                    G.box(m["plastic_dark"], (0.46, 0.05, 0.5), at=(cx, sd / 2 + 0.03, 1.1), bevel=0.01)
                    G.box(m["paint_grey"], (0.3, 0.02, 0.16), at=(cx, sd / 2 + 0.06, 1.2))
                    G.box(m["paint_yellow"], (0.06, 0.05, 0.14), at=(cx + 0.1, sd / 2 + 0.07, 0.98), bevel=0.006)
                    G.box(m["led_green"], (0.03, 0.012, 0.03), at=(cx - 0.12, sd / 2 + 0.06, 0.98))
                    G.box(m["paint_dark"], (0.38, 0.34, 0.4), at=(cx, sd / 2 - 0.165, 1.1), bevel=0.01)
                    for k in range(3):
                        for zz in (1.0, 1.22):
                            G.box(m["copper"], (0.06, 0.1, 0.03), at=(cx - 0.12 + k * 0.12, sd / 2 - 0.37, zz))
            else:
                for r_ in range(5):
                    G.box(m["plastic_dark"], (0.5, 0.02, 0.16), at=(cx, sd / 2 + 0.016, 1.62 - r_ * 0.26), bevel=0.006)
                    G.box(m["paint_grey"], (0.08, 0.03, 0.06), at=(cx + 0.14, sd / 2 + 0.03, 1.62 - r_ * 0.26))
station(G, "lvpanel", (6.4, 6.9, Z + 1.75), aim=1.2, calls=[(5.6, 7.2, Z + 1.2), (6.32, 6.7, Z + 1.86), (7.2, 6.85, Z + 0.95)])

# ----------------------------------------------------------------------------- 4. cables: ladder, drum, terminations
bay(G, "cables", old=(9.7, 6.6), s=1.05)
# cable drum on jacks, paying out
with G.at((9.7, 5.55, Z)):
    for sy in (-1, 1):
        G.box(m["paint_yellow"], (0.5, 0.08, 0.06), at=(0, sy * 0.48, 0.03))
        G.box(m["paint_yellow"], (0.07, 0.07, 0.86), at=(0, sy * 0.48, 0.46))
    G.cyl(m["steel"], 0.03, 1.1, at=(0, 0, 0.84), axis="y", seg=8)
    with G.group("drum", bake="vc", pivot=(0, 0, 0.84), spin=spin("y", -0.35)):
        for sy in (-1, 1):
            G.cyl(m["wood"], 0.74, 0.045, at=(0, sy * 0.36, 0.84), axis="y", seg=36)
            for k in range(8):
                a = k * math.pi / 4
                G.box(m["wood_dark"], (0.62, 0.012, 0.05), at=(math.cos(a) * 0.38, sy * 0.386, 0.84 + math.sin(a) * 0.38), rot=(0, -math.degrees(a), 0))
        for k in range(9):
            G.cyl(m["cable_black"], 0.53, 0.066, at=(0, -0.29 + k * 0.0725, 0.84), axis="y", seg=30)
        G.cyl(m["wood_dark"], 0.2, 0.7, at=(0, 0, 0.84), axis="y", seg=14)
    G.tube(m["cable_black"], [(0.1, 0.05, 1.36), (0.95, 0.05, 1.0), (1.45, 0.05, 0.2), (1.75, 0.25, 0.04), (1.62, 1.2, 0.04)], 0.034, seg=8, bend=0.3)
# the cable itself, many times life size: every layer slides out of the one around it
with G.at((9.7, 7.55, Z)):
    G.box(m["white"], (2.1, 0.62, 0.62), at=(0, 0, 0.31), bevel=0.014, maxseg=0.5)
    G.box(m["accent"], (2.0, 0.01, 0.02), at=(0, 0.312, 0.56))
    for sx in (-0.72, 0.16):
        G.box(m["paint_dark"], (0.06, 0.3, 0.22), at=(sx, 0, 0.72), bevel=0.01)
    x0, zc = 0.92, 0.98
    layers = [("cable_black", 0.20, 0.0), ("copper", 0.183, 0.24), ("plastic_dark", 0.170, 0.42), ("xlpe", 0.158, 0.58), ("plastic_dark", 0.088, 0.94)]
    for k, (mn, r_, off) in enumerate(layers):
        L_ = 1.0 if k == 0 else 1.5 - off
        with (part(G, f"layer{k}", (x0, 0, zc), move=(-0.045 * k, 0, 0), delay=0.08 * k) if k else G.at((0, 0, 0))):
            G.cyl(m[mn], r_, 0.98, at=(x0 - off - 0.49, 0, zc), axis="x", seg=30)
            if mn == "copper":
                for q in range(24):
                    a = q * math.pi / 12
                    G.cyl(m["copper"], 0.012, 0.98, at=(x0 - off - 0.49, math.cos(a) * r_, zc + math.sin(a) * r_), axis="x", seg=5)
    with part(G, "layer5", (x0, 0, zc), move=(-0.3, 0, 0), delay=0.4):
        for q in range(7):
            a = q * math.pi / 3
            r_ = 0.05 if q < 6 else 0.0
            G.cyl(m["copper"], 0.026, 1.1, at=(x0 - 1.0 - 0.49, math.cos(a) * r_, zc + math.sin(a) * r_), axis="x", seg=10)
station(G, "cables", (9.7, 7.75, Z + 1.0), aim=1.0, height=1.9, fov=44, calls=[(9.55, 7.7, Z + 1.13), (8.35, 7.6, Z + 1.0), (9.5, 5.95, Z + 1.55)])

# ----------------------------------------------------------------------------- 5. feeder pillar and lighting
bay(G, "lighting", old=(13.45, 5.95), s=1.12, halo=False)
with G.at((13.0, 6.4, Z)):
    G.box(m["conc_fresh"], (1.3, 0.6, 0.16), at=(0, 0, 0.08), bevel=0.01)
    c = eq.cabinet(G, m, (1.1, 0.42, 1.25), at=(0, 0, 0.16), mat=m["paint_grey"], doors=2, plinth=0.06, facing="+y")
    G.box(m["paint_grey"], (1.2, 0.52, 0.05), at=(0, 0, 1.44), rot=(6, 0, 0), bevel=0.01)
    # way fuses and the smart meter behind the doors
    G.box(m["galv"], (1.02, 0.012, 1.06), at=(0, 0.222, 0.83))
    for r_ in range(2):
        G.box(m["copper"], (0.9, 0.014, 0.05), at=(0, 0.236, 1.2 - r_ * 0.62))
    for k in range(5):
        G.box(m["plastic_dark"], (0.11, 0.06, 0.4), at=(-0.36 + k * 0.13, 0.26, 0.9), bevel=0.008)
        G.box(m["paint_yellow"], (0.07, 0.02, 0.1), at=(-0.36 + k * 0.13, 0.295, 0.9))
    G.box(m["white"], (0.2, 0.06, 0.3), at=(0.36, 0.255, 0.9), bevel=0.01)
    G.plane(m["screen"], (0.13, 0.07), at=(0.36, 0.287, 0.97), rot=(90, 0, 180), uvfit=True)
    G.box(m["led_red"], (0.014, 0.008, 0.014), at=(0.42, 0.287, 0.83))
    for sx in (-1, 1):
        with part(G, f"fp_door{sx}", (sx * 0.545, 0.31, 0.8), turn=("z", -sx * 125)):
            G.box(m["paint_grey"], (0.54, 0.025, 1.1), at=(sx * 0.272, 0.31, 0.83), bevel=0.004)
            for k in range(5):
                G.box(m["paint_dark"], (0.3, 0.004, 0.014), at=(sx * 0.272, 0.324, 1.2 + k * 0.03))
# lighting column with LED floodlights, fed from the pillar
with G.at((14.1, 4.6, Z)):
    G.box(m["conc_fresh"], (0.5, 0.5, 0.12), at=(0, 0, 0.06))
    G.cyl(m["galv"], 0.075, 3.7, at=(0, 0, 1.95), seg=12, r2=0.05)
    G.box(m["galv"], (0.9, 0.05, 0.05), at=(0, 0, 3.8))
    for sx in (-0.38, 0.38):
        G.box(m["paint_dark"], (0.34, 0.26, 0.09), at=(sx, 0.08, 3.71), rot=(-40, 0, 0), bevel=0.01)
        with G.group("lamp_on", bake="none"):
            G.box(m["led_white"], (0.3, 0.22, 0.012), at=(sx, 0.115, 3.67), rot=(-40, 0, 0))
        G.marker("glow", f"flood{sx}", (sx, 0.2, 3.63), color="#f4f8ff", size=1.5)
G.tube(m["cable_black"], [(13.3, 6.3, Z + 0.3), (13.7, 5.6, Z + 0.05), (14.1, 5.0, Z + 0.05), (14.1, 4.7, Z + 0.2)], 0.018, seg=6, bend=0.15)
station(G, "lighting", (13.0, 6.8, Z + 1.0), aim=1.85, height=2.0, dist=5.0, fov=54, calls=[(14.1, 4.8, Z + 3.6), (12.8, 6.75, Z + 1.25), (13.36, 6.75, Z + 0.75)])

overview(G)
finish(G, "electrical")
