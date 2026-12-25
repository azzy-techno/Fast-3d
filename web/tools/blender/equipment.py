"""The nine equipment models shown on the service pages.

  blender -b --factory-startup -P tools/blender/equipment.py -- <key> [--preview] [--turntable] [--fast] [--nobake]

keys: elec mech civil fab fire it auto d3 erp

Every model is a set of parts. A part is a pivot group with an `explode` offset (three.js axes), so the page can
take the equipment apart; `callout` markers say where a part's label attaches. The visitor looks from +X / -Y.
Lighting is baked with the parts partly open, so the inside is lit when the page opens it.
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fastlib import *
import kit, eq

KEY = next((a for a in ARGS if not a.startswith("--")), "mech")
reset_scene()
m = eq.emats(kit.mats())
G = Geo()
PARTS = {}
BAKE_AT = {}


def ex(v):
    """Blender offset -> three.js axes."""
    return [round(v[0], 3), round(v[2], 3), round(-v[1], 3)]


def part(name, off=(0, 0, 0), bake_at=None, **props):
    PARTS[name] = off
    if bake_at:
        BAKE_AT[name] = bake_at
    return G.group(name, bake="vc", pivot=(0, 0, 0), explode=ex(off), part=name, **props)


def callout(name, pos, order):
    """Label anchor for a part; it moves with the part."""
    G.marker("callout", name, pos, attach=name, order=order)


def spin(axis, speed):
    v = {"x": (1, 0, 0), "y": (0, 0, -1), "z": (0, 1, 0)}[axis]
    return [v[0], v[1], v[2], speed]


def emit(name, pos, kind, **props):
    G.marker("fx", name, pos, fx=kind, **props)


# ============================================================================= electrical
def elec():
    LAM = M("lamination", "#5c646d", rough=0.42, metal=0.7)
    WIND = M("winding", "#c97f45", rough=0.34, metal=0.75)
    PRESS = M("pressboard", "#d9c7a2", rough=0.8)
    BODY = M("tx_body", "#b9c0c4", rough=0.42, metal=0.25)
    tw, td, th, z0 = 2.0, 1.1, 1.4, 0.14
    with G.at((1.05, 0, 0)):
        with part("tank"):
            eq.skid(G, m["paint_dark"], 2.2, 1.15, h=0.14, cross=2)
            G.box(BODY, (tw, td, 0.03), at=(0, 0, z0 + 0.015))
            for sy in (-1, 1):
                G.box(BODY, (tw, 0.035, th), at=(0, sy * td / 2, z0 + th / 2), maxseg=0.3)
                for i in range(20):
                    G.box(BODY, (0.022, 0.26, th - 0.26), at=(-tw / 2 + 0.1 + i * (tw - 0.2) / 19, sy * (td / 2 + 0.14), z0 + th / 2), maxseg=0.5)
                for zz in (0.3, th - 0.3):
                    G.box(BODY, (tw - 0.12, 0.03, 0.05), at=(0, sy * (td / 2 + 0.26), z0 + zz))
            for sx in (-1, 1):
                G.box(BODY, (0.035, td, th), at=(sx * tw / 2, 0, z0 + th / 2), maxseg=0.3)
                for i in range(8):
                    G.box(BODY, (0.2, 0.022, th - 0.36), at=(sx * (tw / 2 + 0.1), -td / 2 + 0.14 + i * (td - 0.28) / 7, z0 + th / 2), maxseg=0.5)
            G.box(m["paint_dark"], (tw + 0.08, 0.05, 0.05), at=(0, -td / 2 - 0.01, z0 + th - 0.02))
            G.box(m["paint_dark"], (tw + 0.08, 0.05, 0.05), at=(0, td / 2 + 0.01, z0 + th - 0.02))
            G.box(m["paint_yellow"], (0.34, 0.006, 0.12), at=(-0.35, -td / 2 - 0.28, 0.86))
            eq.nameplate(G, m, (0.25, -td / 2 - 0.282, 0.86), (0.3, 0.2), "-y")
        with part("core", (0, 0, 1.55)):
            zb = z0 + 0.16
            for zz in (zb, zb + 1.02):
                G.box(LAM, (1.62, 0.42, 0.2), at=(0, 0, zz + 0.02), maxseg=0.4)
                for sy in (-1, 1):
                    G.box(m["paint_dark"], (1.7, 0.05, 0.16), at=(0, sy * 0.25, zz + 0.02))
            for k in (-1, 0, 1):
                x = k * 0.56
                G.cyl(LAM, 0.15, 0.96, at=(x, 0, zb + 0.52), seg=16)
                G.cyl(WIND, 0.255, 0.74, at=(x, 0, zb + 0.52), seg=30)
                for j in range(9):
                    G.lathe(WIND, [(0.25, -0.03), (0.272, -0.024), (0.272, 0.024), (0.25, 0.03)], at=(x, 0, zb + 0.2 + j * 0.08), seg=30)
                for zz in (zb + 0.13, zb + 0.91):
                    G.cyl(PRESS, 0.27, 0.035, at=(x, 0, zz), seg=26)
                for j in range(6):
                    a = j * math.pi / 3
                    G.box(PRESS, (0.02, 0.03, 0.74), at=(x + math.cos(a) * 0.272, math.sin(a) * 0.272, zb + 0.52), rot=(0, 0, math.degrees(a)))
                G.tube(m["copper"], [(x, -0.24, zb + 0.86), (x, -0.36, zb + 0.98), (x, -0.36, zb + 1.2)], 0.018, seg=8)
            for sx in (-0.86, 0.86):
                for sy in (-0.25, 0.25):
                    G.cyl(m["steel"], 0.014, 1.2, at=(sx * 0.95, sy, zb + 0.54), seg=6)
        with part("lid", (0, 0, 3.0)):
            zl = z0 + th
            G.box(BODY, (tw + 0.14, td + 0.14, 0.045), at=(0, 0, zl + 0.022), bevel=0.01, maxseg=0.35)
            for i in range(12):
                for sy in (-1, 1):
                    G.cyl(m["galv"], 0.016, 0.03, at=(-tw / 2 + 0.05 + i * (tw - 0.1) / 11, sy * (td / 2 + 0.035), zl + 0.055), seg=6)
            for k in range(3):
                bx, by = -0.62 + k * 0.42, -0.26
                for r_ in range(8):
                    G.cyl(m["porcelain"], 0.095 - r_ * 0.004, 0.04, at=(bx, by, zl + 0.08 + r_ * 0.066), seg=18, r2=0.055)
                G.cyl(m["brass"], 0.02, 0.16, at=(bx, by, zl + 0.62), seg=10)
            for k in range(4):
                G.cyl(m["porcelain"], 0.055, 0.18, at=(0.2 + k * 0.2, 0.2, zl + 0.13), seg=14, r2=0.038)
                G.box(m["copper"], (0.06, 0.014, 0.12), at=(0.2 + k * 0.2, 0.2, zl + 0.27))
            eq.vessel(G, BODY, (0.05, 0.42, zl + 0.62), 0.18, 1.15, axis="x", head=0.3)
            for sx in (-0.4, 0.4):
                G.box(BODY, (0.05, 0.08, 0.5), at=(sx, 0.42, zl + 0.28))
            G.tube(BODY, [(0.5, 0.42, zl + 0.5), (0.5, 0.16, zl + 0.38), (0.62, 0.0, zl + 0.05)], 0.026, seg=8)
            eq.gauge(G, m, (0.86, -0.3, zl + 0.16), facing="-y", r=0.07, stem=0.1)
    with G.at((-1.85, -0.05, 0)):
        w, d, h = 1.65, 0.85, 1.75
        with part("rmu", (-0.5, 0.25, 0)):
            G.box(m["paint_dark"], (w - 0.04, d - 0.04, 0.12), at=(0, 0, 0.06))
            G.box(m["paint_ral"], (w, 0.03, h - 0.12), at=(0, d / 2 - 0.015, 0.12 + (h - 0.12) / 2), maxseg=0.35)
            for sx in (-1, 1):
                G.box(m["paint_ral"], (0.03, d, h - 0.12), at=(sx * (w / 2 - 0.015), 0, 0.12 + (h - 0.12) / 2), maxseg=0.35)
            G.box(m["paint_ral"], (w + 0.05, d + 0.06, 0.05), at=(0, 0, h + 0.025), bevel=0.01, maxseg=0.35)
            # switch modules and busbars behind the doors
            for i in range(3):
                x = -0.53 + i * 0.53
                G.box(m["stainless"], (0.44, 0.46, 0.62), at=(x, 0.1, 1.28), bevel=0.02, maxseg=0.3)
                G.cyl(m["paint_dark"], 0.07, 0.06, at=(x, -0.15, 1.3), axis="y", seg=16)
                for k in range(3):
                    G.cyl(m["xlpe"], 0.035, 0.3, at=(x - 0.12 + k * 0.12, 0.02, 0.84), seg=10, r2=0.05)
                    G.cyl(m["cable_red"], 0.03, 0.62, at=(x - 0.12 + k * 0.12, 0.02, 0.4), seg=10)
            for k in range(3):
                G.box(m["copper"], (1.45, 0.02, 0.05), at=(0, 0.02 + k * 0.08, 1.64))
        with part("doors", (-0.5, -0.75, 0)):
            f = -d / 2
            for i in range(3):
                x = -0.53 + i * 0.53
                G.box(m["paint_ral"], (0.5, 0.03, 0.68), at=(x, f, 0.52), bevel=0.006, maxseg=0.3)
                G.box(m["paint_ral"], (0.5, 0.03, 0.78), at=(x, f, 1.28), bevel=0.006, maxseg=0.3)
                G.box(m["paint_dark"], (0.36, 0.012, 0.3), at=(x, f - 0.02, 1.42), bevel=0.004)
                G.cyl(m["paint_red"] if i == 1 else m["paint_green"], 0.055, 0.03, at=(x - 0.07, f - 0.03, 1.42), axis="y", seg=16)
                G.box(m["led_green"] if i != 1 else m["led_red"], (0.03, 0.01, 0.03), at=(x + 0.09, f - 0.03, 1.5))
                G.box(m["led_amber"], (0.03, 0.01, 0.03), at=(x + 0.09, f - 0.03, 1.42))
                G.box(m["white"], (0.2, 0.006, 0.012), at=(x, f - 0.018, 1.12))
                G.box(m["plastic_dark"], (0.03, 0.04, 0.16), at=(x + 0.18, f - 0.03, 0.56), bevel=0.006)
                G.box(m["paint_yellow"], (0.1, 0.006, 0.09), at=(x - 0.1, f - 0.018, 0.68))
    with part("cables", (0, -0.35, 0)):
        for k in range(3):
            o = k * 0.09
            G.tube(m["cable_red"], [(-1.6 + o, -0.62 - o * 0.4, 0.05), (-1.0, -0.98 - o, 0.05), (1.9, -0.98 - o, 0.05), (2.35, -0.75 - o * 0.5, 0.05), (2.5, -0.45, 0.05)], 0.034, seg=10, bend=0.22)
        for x in (-0.6, 0.3, 1.2):
            G.box(m["galv"], (0.05, 0.42, 0.04), at=(x, -1.07, 0.02))
    callout("doors", (-1.85, -0.5, 1.45), 1)
    callout("cables", (0.4, -1.08, 0.1), 2)
    callout("tank", (2.05, -0.85, 0.9), 3)
    callout("core", (1.05, -0.35, 0.9), 4)
    callout("lid", (0.85, -0.3, 2.2), 5)


# ============================================================================= mechanical: cooling tower cell
def mech():
    S = 4.4
    FRP = M("frp", "#c9d3da", rough=0.5)
    PVCF = M("fill_pvc", "#3f6f9d", rough=0.5, side="double")
    PVCE = M("elim_pvc", "#7fa9cc", rough=0.5, side="double")
    NOZ = M("nozzle", "#ef7f2d", rough=0.5)
    HOT = M("pipe_hot", "#c8502f", rough=0.42, metal=0.2)
    COLD = m["paint_blue"]
    k_ = 0.78
    with part("basin"):
        G.box(m["conc_fresh"], (S + 0.7, S + 0.7, 0.2), at=(0, 0, 0.1), maxseg=0.45)
        G.box(m["conc_fresh"], (S + 0.3, S + 0.3, 0.12), at=(0, 0, 0.26), maxseg=0.45)
        for sgn in (-1, 1):
            G.box(m["conc_fresh"], (S + 0.3, 0.14, 0.6), at=(0, sgn * (S / 2 + 0.08), 0.5), maxseg=0.45)
            G.box(m["conc_fresh"], (0.14, S + 0.3, 0.6), at=(sgn * (S / 2 + 0.08), 0, 0.5), maxseg=0.45)
        G.box(m["galv"], (0.7, 0.7, 0.02), at=(1.2, -1.2, 0.34))
        for sx in (-1, 1):
            for sy in (-1, 1):
                G.box(m["galv"], (0.13, 0.13, 3.6), at=(sx * (S / 2 - 0.06), sy * (S / 2 - 0.06), 2.6), maxseg=0.6)
        for z in (2.0, 4.3):
            for sgn in (-1, 1):
                G.box(m["galv"], (S, 0.1, 0.1), at=(0, sgn * (S / 2 - 0.06), z), maxseg=0.6)
                G.box(m["galv"], (0.1, S, 0.1), at=(sgn * (S / 2 - 0.06), 0, z), maxseg=0.6)
        for sgn in (-1, 1):
            for k in range(6):
                z = 0.98 + k * 0.183
                G.box(FRP, (S - 0.3, 0.02, 0.24), at=(0, sgn * (S / 2 - 0.03), z), rot=(sgn * 42, 0, 0), maxseg=0.8)
                G.box(FRP, (0.02, S - 0.3, 0.24), at=(sgn * (S / 2 - 0.03), 0, z), rot=(0, -sgn * 42, 0), maxseg=0.8)
    with G.group("water", bake="none"):
        G.plane(M("water_blue", "#3f9be0", rough=0.08, metal=0.1, alpha=0.82, kind="water"), (S, S), at=(0, 0, 0.66))
    with part("fill", (0, 0, 0.75 * k_)):
        n = 38
        for k in range(n):
            x = -S / 2 + 0.2 + k * (S - 0.4) / (n - 1)
            G.box(PVCF, (0.014, S - 0.34, 1.0), at=(x, 0, 2.55), rot=(0, 0, 3 if k % 2 else -3), maxseg=0.75)
        for sgn in (-1, 1):
            G.box(m["galv"], (S - 0.3, 0.06, 0.06), at=(0, sgn * (S / 2 - 0.25), 2.03))
    with part("dist", (0, 0, 1.75 * k_)):
        eq.pipe(G, HOT, [(0, -S / 2 - 0.55, 3.35), (0, S / 2 - 0.3, 3.35)], 0.28, flanges=[((0, -S / 2 - 0.2, 3.35), "y")])
        for k in range(6):
            y = -1.75 + k * 0.7
            G.cyl(HOT, 0.055, S - 0.5, at=(0, y, 3.35), axis="x", seg=10)
            for j in range(6):
                x = -1.75 + j * 0.7
                G.cyl(NOZ, 0.055, 0.12, at=(x, y, 3.23), seg=10, r2=0.022)
                G.cyl(NOZ, 0.085, 0.014, at=(x, y, 3.16), seg=12)
    with part("elim", (0, 0, 2.7 * k_)):
        n = 24
        for k in range(n):
            y = -S / 2 + 0.3 + k * (S - 0.6) / (n - 1)
            G.box(PVCE, (S - 0.4, 0.01, 0.16), at=(0, y - 0.035, 3.86), rot=(34, 0, 0), maxseg=1.2)
            G.box(PVCE, (S - 0.4, 0.01, 0.16), at=(0, y + 0.035, 3.74), rot=(-34, 0, 0), maxseg=1.2)
        for sgn in (-1, 1):
            G.box(m["galv"], (0.05, S - 0.3, 0.3), at=(sgn * (S / 2 - 0.2), 0, 3.8))
    with part("drive", (0, 0, 3.6 * k_)):
        G.box(m["paint_green"], (0.55, 0.55, 0.42), at=(0, 0, 4.48), bevel=0.05)
        G.cyl(m["paint_green"], 0.18, 0.2, at=(0, 0, 4.74), seg=16)
        G.cyl(m["stainless"], 0.05, 1.9, at=(1.25, 0, 4.48), axis="x", seg=12)
        for x in (0.35, 2.1):
            G.cyl(m["paint_yellow"], 0.11, 0.12, at=(x, 0, 4.48), axis="x", seg=14)
        eq.motor(G, m, (2.75, 0, 4.48), axis="x", L=0.7, r=0.22, mat=m["paint_blue"], feet=False)
        G.box(m["galv"], (1.0, 0.5, 0.06), at=(2.75, 0, 4.24))
        G.box(m["galv"], (3.6, 0.14, 0.1), at=(1.2, 0, 4.2))
    with part("fanlift", (0, 0, 4.5 * k_)):
        with G.group("fan", bake="vc", pivot=(0, 0, 4.82), parent="fanlift", spin=spin("z", 2.6)):
            r = 1.45
            G.cyl(m["paint_dark"], 0.3, 0.24, at=(0, 0, 4.82), seg=20)
            G.sphere(m["steel"], 0.3, at=(0, 0, 4.94), seg=20, rings=8, scale=(1, 1, 0.45))
            for k in range(7):
                with G.at((0, 0, 4.82), rz=k * 360 / 7):
                    prof = [(0.28, -0.11), (0.6, -0.2), (r, -0.12), (r, 0.12), (0.6, 0.19), (0.28, 0.11)]
                    with G.at((0, 0, 0), rx=17):
                        G.extrude(m["white"], prof, 0.035, at=(0, 0, -0.017), bevel=0.008)
    with part("deck", (0, 0, 5.5 * k_)):
        r = 1.6
        for sgn in (-1, 1):
            G.box(FRP, (S, (S - 2 * r) / 2, 0.06), at=(0, sgn * (r + (S - 2 * r) / 4), 4.33), maxseg=0.45)
            G.box(FRP, ((S - 2 * r) / 2, 2 * r, 0.06), at=(sgn * (r + (S - 2 * r) / 4), 0, 4.33), maxseg=0.45)
        G.lathe(FRP, [(r + 0.02, 4.36), (r - 0.06, 4.62), (r - 0.05, 4.86), (r + 0.0, 5.1), (r + 0.12, 5.42), (r + 0.17, 5.42), (r + 0.05, 5.08), (r + 0.0, 4.86), (r + 0.0, 4.62), (r + 0.08, 4.36)], seg=44)
        for k in range(12):
            a = k * math.pi / 6
            G.box(FRP, (0.05, 0.1, 1.0), at=(math.cos(a) * (r + 0.07), math.sin(a) * (r + 0.07), 4.86), rot=(0, 0, math.degrees(a)))
        eq.handrail(G, m, [(-S / 2, -S / 2, 4.36), (0, -S / 2, 4.36), (S / 2, -S / 2, 4.36), (S / 2, 0, 4.36), (S / 2, S / 2, 4.36), (0, S / 2, 4.36), (-S / 2, S / 2, 4.36), (-S / 2, 0, 4.36), (-S / 2, -S / 2, 4.36)], h=1.0)
    # casing: the two walls towards the visitor slide away, the far ones stay as a backdrop
    for nm, sides, off in (("casing", "es", (2.1, -2.1, 0)), ("casing_far", "wn", (-0.9, 0.9, 0))):
        with part(nm, off, bake_at=(9.0, -9.0, 0) if nm == "casing" else None):
            for side in sides:
                if side in "we":
                    sgn = -1 if side == "w" else 1
                    G.box(FRP, (0.05, S, 2.3), at=(sgn * S / 2, 0, 3.15), maxseg=0.45)
                    for k in range(-2, 3):
                        G.box(FRP, (0.09, 0.05, 2.3), at=(sgn * (S / 2 + 0.02), k * 0.85, 3.15), maxseg=0.8)
                else:
                    sgn = -1 if side == "s" else 1
                    G.box(FRP, (S, 0.05, 2.3), at=(0, sgn * S / 2, 3.15), maxseg=0.45)
                    for k in range(-2, 3):
                        G.box(FRP, (0.05, 0.09, 2.3), at=(k * 0.85, sgn * (S / 2 + 0.02), 3.15), maxseg=0.8)
    with part("pump", (0.9, -0.5, 0)):
        eq.pump(G, m, (3.7, -2.7, 0.0), axis="y", size=1.35, mat=m["paint_green"], motor_mat=m["paint_blue"])
        eq.pipe(G, HOT, [(3.7, -2.7, 1.25), (3.7, -2.7, 2.5), (3.7, -3.5, 2.5), (0, -3.5, 2.5), (0, -3.5, 3.35), (0, -2.8, 3.35)], 0.26, flanges=[((3.7, -2.7, 1.7), "z"), ((2.0, -3.5, 2.5), "x")])
        eq.support(G, m, (1.6, -3.5, 0), 2.5, 0.26)
        eq.gate_valve(G, m, HOT, (2.9, -3.5, 2.5), "x", 0.22)
    callout("deck", (1.2, -1.2, 5.3), 1)
    callout("fanlift", (0.5, -0.7, 4.9), 2)
    callout("drive", (2.75, -0.2, 4.5), 3)
    callout("elim", (-0.8, -2.0, 3.8), 4)
    callout("dist", (1.0, -1.8, 3.35), 5)
    callout("fill", (-1.0, -2.0, 2.5), 6)
    callout("basin", (0.6, -2.35, 0.55), 7)
    callout("pump", (3.7, -3.2, 0.7), 8)
    emit("mist", (0, 0, 5.3), "mist", radius=1.4, height=2.4)
    emit("rain", (0, 0, 3.1), "rain", radius=1.9, height=2.3, attach="dist")


# ============================================================================= civil: a frame in construction order
def civil():
    CONC = M("conc_a", "#c9c6bf", rough=0.82)
    PRE = M("precast_a", "#e4ddcf", rough=0.75)
    FORM = M("formply", "#b98a4e", rough=0.7)
    xs, ys = (-1.9, 0.0, 1.9), (-1.25, 1.25)
    with part("ground"):
        G.box(m["soil_b"], (5.4, 4.1, 0.4), at=(0, 0, 0.2), maxseg=0.42)
        G.box(m["soil_a"], (5.4, 4.1, 0.24), at=(0, 0, 0.52), maxseg=0.42)
        G.box(m["sand"], (5.4, 4.1, 0.12), at=(0, 0, 0.7), maxseg=0.42)
    with part("footing", (0, 0, 0.8)):
        for x in xs:
            for y in ys:
                G.box(CONC, (0.95, 0.95, 0.24), at=(x, y, 0.62), bevel=0.02, maxseg=0.32)
                G.box(CONC, (0.4, 0.4, 0.3), at=(x, y, 0.88), maxseg=0.32)
        for y in ys:
            G.box(CONC, (3.8, 0.24, 0.26), at=(0, y, 0.8), maxseg=0.4)
        for x in xs:
            G.box(CONC, (0.24, 2.5, 0.26), at=(x, 0, 0.8), maxseg=0.4)
    with part("slab", (0, 0, 1.5)):
        G.box(CONC, (4.7, 3.3, 0.16), at=(0, 0, 1.0), bevel=0.015, maxseg=0.32)
    with part("columns", (0, 0, 2.25)):
        rb = m["rebar"]
        for x in xs:
            for y in ys:
                G.box(CONC, (0.32, 0.32, 1.6), at=(x, y, 1.88), bevel=0.02, maxseg=0.32)
    with part("beams", (0, 0, 3.15)):
        rb = m["rebar"]
        for y in ys:
            G.box(CONC, (4.4, 0.3, 0.34), at=(0, y, 2.7), maxseg=0.4)
        for x in xs:
            G.box(CONC, (0.3, 2.8, 0.34), at=(x, 0, 2.7), maxseg=0.4)
        G.box(CONC, (4.7, 3.3, 0.16), at=(0, 0, 2.94), bevel=0.015, maxseg=0.32)
        # next lift: starter bars, stirrups, one column boxed in formwork
        for i, x in enumerate(xs):
            for j, y in enumerate(ys):
                hh = 1.25
                for sx in (-0.11, 0.11):
                    for sy in (-0.11, 0.11):
                        G.cyl(rb, 0.014, hh, at=(x + sx, y + sy, 3.0 + hh / 2), seg=6)
                for k in range(6):
                    for sx, sy, w, d in ((0, -0.12, 0.26, 0.014), (0, 0.12, 0.26, 0.014), (-0.12, 0, 0.014, 0.26), (0.12, 0, 0.014, 0.26)):
                        G.box(rb, (w, d, 0.014), at=(x + sx, y + sy, 3.15 + k * 0.17))
        for sx, sy, w, d in ((0, -0.19, 0.4, 0.03), (0, 0.19, 0.4, 0.03), (-0.19, 0, 0.03, 0.4), (0.19, 0, 0.03, 0.4)):
            G.box(FORM, (w, d, 1.0), at=(1.9 + sx, -1.25 + sy, 3.52), maxseg=0.4)
        for zz in (3.2, 3.55, 3.9):
            for sy in (-0.24, 0.24):
                G.box(m["paint_yellow"], (0.62, 0.05, 0.05), at=(1.9, -1.25 + sy, zz))
        eq.handrail(G, m, [(-2.3, -1.6, 3.02), (-1.1, -1.6, 3.02), (0.1, -1.6, 3.02), (1.3, -1.6, 3.02)], h=0.95)
        eq.handrail(G, m, [(-2.3, -1.6, 3.02), (-2.3, -0.5, 3.02), (-2.3, 0.6, 3.02), (-2.3, 1.6, 3.02)], h=0.95)
    with part("panels", (0, 1.5, 0.9)):
        for x in (-1.55, 0.0, 1.55):
            G.box(PRE, (1.5, 0.12, 1.5), at=(x, 1.58, 1.86), bevel=0.02, maxseg=0.35)
            for k in (-0.4, 0, 0.4):
                G.box(PRE, (0.05, 0.05, 1.44), at=(x + k, 1.66, 1.86))
    with part("sidewall", (1.6, 0, 0.9)):
        for y in (-0.8, 0.8):
            G.box(PRE, (0.12, 1.55, 1.5), at=(2.28, y, 1.86), bevel=0.02, maxseg=0.35)
            G.box(m["glass_dark"], (0.14, 0.9, 0.8), at=(2.28, y, 2.0))
    # a panel on the hook, swinging into place on the open front
    with part("lift", (0, -1.0, 0.6)):
        with G.group("hookload", bake="vc", pivot=(-1.0, -2.0, 5.6), parent="lift", sway=[0.045, 0.5]):
            G.box(PRE, (1.5, 0.12, 1.4), at=(-1.0, -2.0, 2.6), bevel=0.02, maxseg=0.35)
            for sx in (-1, 1):
                G.tube(m["castiron"], [(-1.0 + sx * 0.55, -2.0, 3.3), (-1.0, -2.0, 4.15)], 0.012, seg=5)
            G.box(m["paint_yellow"], (0.2, 0.16, 0.3), at=(-1.0, -2.0, 4.3), bevel=0.02)
            G.cyl(m["castiron"], 0.014, 1.2, at=(-1.0, -2.0, 5.0), seg=5)
    callout("beams", (0.5, -1.6, 2.9), 1)
    callout("columns", (0.0, -1.45, 1.9), 2)
    callout("lift", (-1.0, -2.1, 2.6), 3)
    callout("slab", (1.4, -1.65, 1.0), 4)
    callout("footing", (-1.9, -1.75, 0.65), 5)
    callout("ground", (2.6, -2.05, 0.3), 6)


# ============================================================================= fabrication: vessel on a skid
def fab():
    STEEL = M("primer", "#b5512f", rough=0.5, metal=0.2)
    SHELL = M("vessel_shell", "#d3d8dc", rough=0.28, metal=0.7, side="double")
    r, L, cz = 0.78, 2.9, 1.55
    with part("skid"):
        eq.skid(G, STEEL, 4.8, 2.1, h=0.26, cross=4)
        for k in range(13):
            G.box(m["galv"], (4.4, 0.02, 0.035), at=(0, -0.85 + k * 0.142, 0.285), maxseg=0.8)
        for k in range(20):
            G.box(m["galv"], (0.02, 1.74, 0.03), at=(-2.15 + k * 0.226, 0, 0.275), maxseg=0.8)
    with part("saddles", (0, 0, 0.45)):
        for x in (-0.95, 0.95):
            G.box(STEEL, (0.34, 1.5, 0.03), at=(x, 0, 0.32))
            n = 9
            for i in range(n):
                y = -0.62 + i * 1.24 / (n - 1)
                top = cz - math.sqrt(max(0, r * r - y * y))
                G.box(STEEL, (0.26, 1.24 / (n - 1) + 0.004, top - 0.32), at=(x, y, 0.32 + (top - 0.32) / 2), maxseg=0.4)
    with part("shell", (0, 0, 1.15)):
        G.cyl(SHELL, r, L, at=(0, 0, cz), axis="x", seg=56, cap=False)
        for x in (-0.72, 0.72):
            G.lathe(m["steel"], [(r, -0.018), (r + 0.012, 0), (r, 0.018)], at=(x, 0, cz), seg=56, axis="x")
        for x, d in ((-0.95, 0.2), (0.0, 0.3), (0.95, 0.16)):
            eq.nozzle(G, SHELL, (x, 0, cz + r - 0.03), "z", d, 0.3)
        # manway with its davit
        G.cyl(SHELL, 0.27, 0.24, at=(0.35, -r + 0.02, cz + 0.02), axis="y", seg=28)
        eq.flange(G, SHELL, (0.35, -r - 0.1, cz + 0.02), "y", 0.5, bolts=16)
        G.cyl(SHELL, 0.42, 0.04, at=(0.35, -r - 0.17, cz + 0.02), axis="y", seg=28)
        eq.handwheel(G, m, (0.35, -r - 0.24, cz + 0.02), "y", 0.13)
        G.box(m["stainless"], (0.44, 0.01, 0.26), at=(-0.7, -r - 0.012, cz + 0.1))
    for sgn, nm in ((-1, "head_l"), (1, "head_r")):
        with part(nm, (sgn * 0.95, 0, 1.15)):
            prof = [(0.0, 0.42)]
            for i in range(1, 11):
                a = math.pi / 2 * i / 10
                prof.append((r * math.sin(a), 0.42 * math.cos(a)))
            prof.append((r, -0.02))
            with G.at((sgn * L / 2, 0, cz), ry=90 * sgn):
                G.lathe(SHELL, prof, seg=56)
            G.lathe(m["steel"], [(r, -0.02), (r + 0.014, 0), (r, 0.02)], at=(sgn * (L / 2 + 0.0), 0, cz), seg=56, axis="x")
    eqb = m["paint_blue"]
    with part("piping", (0, -0.95, 0.35)):
        eq.pipe(G, eqb, [(-0.95, 0, cz + r + 0.32), (-0.95, 0, cz + r + 0.62), (-0.95, -1.25, cz + r + 0.62), (-0.95, -1.25, 0.78), (1.9, -1.25, 0.78), (1.9, -1.25, 1.35)], 0.15,
                flanges=[((-0.95, -1.25, 1.7), "z"), ((0.35, -1.25, 0.78), "x"), ((1.9, -1.25, 1.3), "z")])
        eq.gate_valve(G, m, eqb, (1.05, -1.25, 0.78), "x", 0.16)
        eq.gauge(G, m, (-0.3, -1.25, 0.95), facing="-y", r=0.1, stem=0.1)
        for x in (-0.6, 1.6):
            G.box(STEEL, (0.07, 0.07, 0.42), at=(x, -1.25, 0.5))
    with part("rail", (0, 0.95, 0.35)):
        eq.handrail(G, m, [(-2.3, 0.95, 0.3), (-1.15, 0.95, 0.3), (0, 0.95, 0.3), (1.15, 0.95, 0.3), (2.3, 0.95, 0.3)], h=1.1)
    # welder's arc on the skid corner
    G.box(m["paint_red"], (0.52, 0.8, 0.62), at=(2.85, -1.75, 0.42), bevel=0.03, maxseg=0.4)
    G.box(m["paint_dark"], (0.54, 0.82, 0.12), at=(2.85, -1.75, 0.08))
    G.box(m["plastic_dark"], (0.36, 0.012, 0.24), at=(2.85, -2.156, 0.5))
    G.tube(m["cable_black"], [(2.6, -1.6, 0.4), (2.3, -1.7, 0.06), (1.6, -1.75, 0.05), (1.1, -1.5, 0.05), (0.75, -1.16, 0.16)], 0.02, seg=8, bend=0.2)
    emit("weld", (0.72, -1.1, 0.2), "sparks")
    callout("shell", (-0.2, -0.55, cz + 0.55), 1)
    callout("head_r", (1.75, -0.3, cz + 0.3), 2)
    callout("piping", (-0.95, -1.32, 1.6), 3)
    callout("saddles", (0.95, -0.75, 0.6), 4)
    callout("skid", (-1.9, -1.05, 0.15), 5)


# ============================================================================= fire protection
def fire():
    RED = m["paint_red"]
    BRASS = m["brass"]
    with part("base"):
        eq.skid(G, m["paint_dark"], 4.3, 2.9, h=0.16, cross=4)
        for k in range(9):
            G.box(m["galv"], (4.0, 0.3, 0.012), at=(0, -1.24 + k * 0.31, 0.166), maxseg=0.5)
    z = 0.17
    with part("electric", (0.4, -0.95, 0)):
        eq.pump(G, m, (0.95, -0.7, z), axis="x", size=1.15, mat=RED, motor_mat=m["paint_blue"])
    with part("diesel", (0.4, 0.95, 0)):
        x0, y0 = 0.95, 0.72
        s = 1.15
        G.lathe(RED, [(0.0, -0.13), (0.23, -0.13), (0.34, -0.08), (0.38, 0), (0.34, 0.08), (0.23, 0.13), (0.0, 0.13)], at=(x0, y0, z + 0.48), seg=26, axis="x")
        G.cyl(RED, 0.115, 0.3, at=(x0 + 0.25, y0, z + 0.48), axis="x", seg=18)
        eq.flange(G, RED, (x0 + 0.41, y0, z + 0.48), "x", 0.23)
        G.cyl(RED, 0.092, 0.4, at=(x0, y0, z + 0.9), seg=18)
        eq.flange(G, RED, (x0, y0, z + 1.1), "z", 0.18)
        G.cyl(RED, 0.125, 0.46, at=(x0 - 0.35, y0, z + 0.48), axis="x", seg=16)
        with G.at((x0 - 1.55, y0, z)):
            G.box(m["paint_yellow"], (1.25, 0.62, 0.66), at=(0, 0, 0.56), bevel=0.04, maxseg=0.35)
            G.box(m["castiron"], (1.0, 0.5, 0.2), at=(0, 0, 0.98), bevel=0.03)
            for k in range(4):
                G.cyl(m["galv"], 0.05, 0.05, at=(-0.36 + k * 0.24, 0, 1.1), seg=12)
                G.tube(m["castiron"], [(-0.36 + k * 0.24, -0.26, 0.92), (-0.36 + k * 0.24, -0.42, 0.92)], 0.035, seg=8)
            G.cyl(m["castiron"], 0.055, 1.0, at=(0, -0.42, 0.92), axis="x", seg=12)
            G.box(m["paint_dark"], (0.14, 0.76, 0.8), at=(-0.72, 0, 0.6), bevel=0.02)
            G.cyl(m["castiron"], 0.05, 1.0, at=(0.42, -0.42, 1.42), seg=12)
            G.cyl(m["galv"], 0.11, 0.5, at=(0.42, -0.42, 1.55), seg=16)
            G.cyl(m["plastic_dark"], 0.12, 0.22, at=(0.3, 0.2, 1.2), seg=16)
    with part("header", (0, 0, 1.15)):
        h = z + 2.05
        for y in (-0.7, 0.72):
            zz = z + (1.24 if y < 0 else 1.2)
            eq.pipe(G, RED, [(0.95, y, zz), (0.95, y, h), (1.0, y, h)], 0.19, flanges=[((0.95, y, zz + 0.1), "z")], bend=0.0)
            eq.gate_valve(G, m, RED, (0.95, y, h - 0.02), "y", 0.17) if False else None
            eq.gauge(G, m, (0.95, y - 0.12, z + 1.78), facing="-y", r=0.085, stem=0.02)
        eq.pipe(G, RED, [(0.95, -1.35, h), (0.95, 1.3, h)], 0.22, flanges=[((0.95, -1.3, h), "y"), ((0.95, 0.0, h), "y"), ((0.95, 1.25, h), "y")])
        eq.pipe(G, RED, [(0.95, 0.35, h), (-1.6, 0.35, h), (-1.6, 0.35, h + 1.0)], 0.19, flanges=[((0.2, 0.35, h), "x")])
        eq.gate_valve(G, m, RED, (-0.6, 0.35, h), "x", 0.19)
    with part("control", (-1.0, -0.4, 0)):
        for i, y in enumerate((-0.75,)):
            for k, x in enumerate((-1.95, -1.25)):
                eq.cabinet(G, m, (0.64, 0.34, 1.5), at=(x, -1.12, z), mat=RED, plinth=0.28, facing="-y", vents=False, meter=True,
                           lights=((-0.16, 1.05, "led_green"), (0, 1.05, "led_amber"), (0.16, 1.05, "led_red")))
    with part("sprinkler", (0, 0, 2.3)):
        t = z + 3.05
        eq.pipe(G, RED, [(-1.6, 0.35, t), (1.9, 0.35, t)], 0.12, flanges=[((-1.2, 0.35, t), "x")])
        for bx in (-1.0, 0.1, 1.2):
            G.cyl(RED, 0.035, 2.8, at=(bx, 0.1, t), axis="y", seg=10)
            for by in (-1.15, -0.35, 0.8):
                G.cyl(RED, 0.022, 0.14, at=(bx, 0.1 + by, t - 0.09), seg=8)
                G.cyl(BRASS, 0.035, 0.07, at=(bx, 0.1 + by, t - 0.18), seg=10)
                G.cyl(m["led_red"], 0.01, 0.05, at=(bx, 0.1 + by, t - 0.24), seg=6)
                G.cyl(BRASS, 0.065, 0.01, at=(bx, 0.1 + by, t - 0.28), seg=14)
    with part("hydrant", (1.0, -0.6, 0)):
        with G.at((2.85, -1.55, 0)):
            G.cyl(RED, 0.2, 0.06, at=(0, 0, 0.03), seg=20)
            G.cyl(RED, 0.14, 0.72, at=(0, 0, 0.42), seg=20)
            G.cyl(RED, 0.18, 0.05, at=(0, 0, 0.78), seg=20)
            G.sphere(RED, 0.155, at=(0, 0, 0.8), seg=18, rings=9)
            G.cyl(BRASS, 0.04, 0.09, at=(0, 0, 0.98), seg=6)
            for rz in (0, 180, -90):
                with G.at((0, 0, 0.55), rz=rz):
                    G.cyl(RED, 0.075, 0.14, at=(0.18, 0, 0), axis="x", seg=14)
                    G.cyl(BRASS, 0.09, 0.05, at=(0.26, 0, 0), axis="x", seg=14)
    callout("sprinkler", (1.2, -1.1, 3.2), 1)
    callout("header", (0.95, -1.2, 2.25), 2)
    callout("electric", (0.6, -0.95, 0.75), 3)
    callout("diesel", (-0.6, 0.5, 1.2), 4)
    callout("control", (-1.6, -1.32, 1.35), 5)
    callout("hydrant", (2.85, -1.75, 0.65), 6)
    emit("spray1", (1.2, -1.05, 2.93), "spray", radius=0.8, height=1.5, attach="sprinkler")
    emit("spray2", (0.1, -1.05, 2.93), "spray", radius=0.8, height=1.5, attach="sprinkler")


# ============================================================================= information technology
def it():
    FIBRE = M("fibre", "#f0c419", rough=0.5)
    with part("floor"):
        G.box(m["paint_grey"], (4.4, 2.6, 0.14), at=(0, 0, 0.07), maxseg=0.4)
        for i in range(8):
            G.box(m["paint_dark"], (0.012, 2.6, 0.006), at=(-2.1 + i * 0.6, 0, 0.143))
        for j in range(5):
            G.box(m["paint_dark"], (4.4, 0.012, 0.006), at=(0, -1.2 + j * 0.6, 0.143))
    z = 0.146
    for i in range(4):
        x = -1.5 + i * 0.64
        # third rack: open frame whose servers slide out
        if i == 2:
            with part("frame", (0, 0, 0)):
                for sx in (-0.29, 0.29):
                    for sy in (-0.47, 0.47):
                        G.box(m["paint_dark"], (0.04, 0.05, 2.15), at=(x + sx, 0.25 + sy, z + 1.08), maxseg=0.5)
                    G.box(m["paint_dark"], (0.012, 0.94, 2.1), at=(x + sx, 0.25, z + 1.08), maxseg=0.4)
                G.box(m["paint_dark"], (0.62, 1.0, 0.04), at=(x, 0.25, z + 2.15))
                G.box(m["paint_dark"], (0.62, 1.0, 0.06), at=(x, 0.25, z + 0.03))
                G.box(m["plastic_dark"], (0.56, 0.02, 2.0), at=(x, 0.74, z + 1.08), maxseg=0.4)
            for k in range(7):
                nm = f"server{k}"
                with G.group(nm, bake="vc", pivot=(0, 0, 0), explode=ex((0, -0.35 - 0.14 * k, 0)), part="servers"):
                    PARTS[nm] = (0, -0.35 - 0.14 * k, 0)
                    zz = z + 0.24 + k * 0.265
                    G.box(m["stainless"], (0.53, 0.82, 0.17), at=(x, 0.22, zz), bevel=0.006, maxseg=0.35)
                    G.box(m["plastic_dark"], (0.55, 0.02, 0.18), at=(x, -0.2, zz), bevel=0.004)
                    for j in range(6):
                        G.box(m["castiron"], (0.06, 0.012, 0.13), at=(x - 0.17 + j * 0.068, -0.212, zz))
                    G.box(m["led_green"], (0.016, 0.01, 0.016), at=(x + 0.235, -0.214, zz + 0.04))
                    G.box(m["led_blue"], (0.016, 0.01, 0.016), at=(x + 0.235, -0.214, zz - 0.01))
                    for j in range(3):
                        G.box(m["copper"], (0.05, 0.3, 0.05), at=(x - 0.15 + j * 0.15, 0.25, zz + 0.1))
        else:
            with part(f"rack{i}", (-0.0, 0, 0)):
                eq.rack(G, m, (x, 0.25, z), h=2.18, w=0.62, d=1.0, seed=i + 3, facing="-y")
    with part("cooling", (0.85, 0, 0)):
        eq.cabinet(G, m, (0.62, 1.0, 2.18), at=(1.13, 0.25, z), mat=m["white"], plinth=0.05, facing="-y", vents=False, meter=True)
        for k in range(16):
            G.box(m["paint_grey"], (0.5, 0.012, 0.02), at=(1.13, -0.262, z + 0.24 + k * 0.075), rot=(25, 0, 0))
    with part("tray", (0, 0.2, 0.85)):
        eq.cable_tray(G, m, [(-2.1, 0.3, 2.72), (1.9, 0.3, 2.72)], w=0.46, rung=0.22)
        G.box(FIBRE, (4.0, 0.12, 0.09), at=(-0.1, 0.62, 2.78))
        for i in range(4):
            x = -1.5 + i * 0.64
            for k in range(3):
                G.tube([m["cable_blue"], FIBRE, m["cable_black"]][k], [(x - 0.08 + k * 0.08, 0.3, 2.76), (x - 0.08 + k * 0.08, 0.3, 2.35)], 0.018, seg=8)
        for k in range(5):
            G.tube([m["cable_blue"], m["cable_black"]][k % 2], [(-2.05, 0.16 + k * 0.07, 2.74), (1.85, 0.16 + k * 0.07, 2.74)], 0.02, seg=8)
        for x in (-1.9, 1.75):
            G.box(m["galv"], (0.05, 0.6, 0.05), at=(x, 0.3, 2.65))
    with part("camera", (0.9, -0.5, 0)):
        with G.at((1.85, -1.02, z)):
            G.cyl(m["galv"], 0.16, 0.03, at=(0, 0, 0.015), seg=20)
            G.cyl(m["galv"], 0.045, 2.5, at=(0, 0, 1.25), seg=14)
            G.box(m["galv"], (0.5, 0.05, 0.05), at=(-0.2, 0, 2.48))
            G.cyl(m["white"], 0.12, 0.1, at=(-0.42, 0, 2.42), seg=20)
            with G.group("ptz", bake="vc", pivot=(-0.42, 0, 2.36), parent="camera", pan=[0.9, 0.35]):
                G.sphere(m["plastic_dark"], 0.115, at=(-0.42, 0, 2.34), seg=20, rings=12)
                G.cyl(m["glass_dark"], 0.045, 0.04, at=(-0.42, -0.1, 2.3), axis="y", seg=14)
                G.cyl(m["led_red"], 0.012, 0.01, at=(-0.36, -0.1, 2.36), axis="y", seg=8)
            G.box(m["paint_grey"], (0.24, 0.14, 0.34), at=(0, -0.05, 1.3), bevel=0.01)
    with part("turnstile", (-0.9, -0.7, 0)):
        with G.at((-1.55, -0.98, z)):
            for sx in (-0.42, 0.42):
                G.box(m["stainless"], (0.16, 0.95, 0.94), at=(sx, 0, 0.47), bevel=0.03, maxseg=0.35)
                G.box(m["glass_dark"], (0.17, 0.9, 0.03), at=(sx, 0, 0.955), bevel=0.01)
                G.box(m["led_green"], (0.1, 0.02, 0.02), at=(sx, -0.482, 0.8))
            with G.group("flap", bake="none"):
                for sx in (-1, 1):
                    G.box(m["glass_clear"], (0.3, 0.015, 0.55), at=(sx * 0.18, 0.05, 0.55))
    callout("tray", (0.3, 0.1, 2.8), 1)
    callout("server4", (-0.22, -0.22, 1.5), 2)
    callout("cooling", (1.13, -0.27, 1.6), 3)
    callout("camera", (1.43, -1.1, 2.4), 4)
    callout("turnstile", (-1.55, -1.45, 0.85), 5)


# ============================================================================= industrial automation
def auto():
    ROB = M("robot", "#f0822e", rough=0.38, metal=0.1)
    BELT = M("belt", "#23272d", rough=0.8)
    CART = M("carton", "#c89b66", rough=0.88)
    with part("base"):
        G.box(m["paint_grey"], (5.2, 3.6, 0.08), at=(0, 0, 0.04), bevel=0.02, maxseg=0.4)
        for x0, y0, x1, y1 in ((-2.45, -1.65, 2.45, -1.65), (-2.45, 1.65, 2.45, 1.65), (-2.45, -1.65, -2.45, 1.65), (2.45, -1.65, 2.45, 1.65)):
            G.box(m["paint_yellow"], (abs(x1 - x0) + 0.07, abs(y1 - y0) + 0.07, 0.004), at=((x0 + x1) / 2, (y0 + y1) / 2, 0.083))
    z = 0.08
    with part("conveyor", (0, -0.95, 0)):
        cy, cz = -0.95, z + 0.8
        for sy in (-0.36, 0.36):
            G.box(m["stainless"], (4.7, 0.06, 0.16), at=(0, cy + sy, cz - 0.03), maxseg=0.5)
        G.box(BELT, (4.6, 0.64, 0.03), at=(0, cy, cz), maxseg=0.4)
        x = -2.2
        while x <= 2.25:
            G.cyl(m["steel"], 0.04, 0.66, at=(x, cy, cz - 0.04), axis="y", seg=10)
            x += 0.3
        for x in (-2.05, -0.7, 0.7, 2.05):
            for sy in (-0.36, 0.36):
                G.box(m["paint_dark"], (0.07, 0.07, cz - z - 0.1), at=(x, cy + sy, z + (cz - z - 0.1) / 2))
        eq.motor(G, m, (2.05, cy + 0.62, cz - 0.1), axis="x", L=0.36, r=0.12, feet=False)
        for i in range(4):
            with G.group(f"carton{i}", bake="vc", pivot=(-1.9 + i * 1.15, cy, cz + 0.015), parent="conveyor", conveyor=[-2.15, 2.15, 0.34]):
                G.box(CART, (0.42, 0.4, 0.34), at=(-1.9 + i * 1.15, cy, cz + 0.187), bevel=0.012, maxseg=0.25)
                G.box(m["white"], (0.42, 0.07, 0.003), at=(-1.9 + i * 1.15, cy, cz + 0.359))
    rx, ry = -0.35, 0.55
    with part("pedestal"):
        G.cyl(m["paint_dark"], 0.42, 0.06, at=(rx, ry, z + 0.03), seg=28)
        G.cyl(m["paint_dark"], 0.32, 0.42, at=(rx, ry, z + 0.25), seg=28)
    with part("j1", (0, 0, 0.42)):
        with G.group("robot_base", bake="vc", pivot=(rx, ry, z + 0.46), parent="j1", robot="base"):
            G.cyl(ROB, 0.31, 0.3, at=(rx, ry, z + 0.6), seg=28)
            G.box(ROB, (0.42, 0.42, 0.42), at=(rx, ry, z + 0.9), bevel=0.07, maxseg=0.2)
            with G.group("robot_arm1", bake="vc", pivot=(rx, ry, z + 1.0), parent="robot_base", robot="shoulder"):
                G.cyl(m["paint_dark"], 0.17, 0.52, at=(rx, ry, z + 1.0), axis="x", seg=22)
                G.box(ROB, (0.24, 0.27, 1.15), at=(rx, ry, z + 1.6), bevel=0.08, maxseg=0.25)
                with G.group("robot_arm2", bake="vc", pivot=(rx, ry, z + 2.2), parent="robot_arm1", robot="elbow"):
                    G.cyl(m["paint_dark"], 0.15, 0.44, at=(rx, ry, z + 2.2), axis="x", seg=22)
                    G.box(ROB, (0.22, 1.15, 0.22), at=(rx, ry - 0.6, z + 2.2), bevel=0.07, maxseg=0.25)
                    G.cyl(m["paint_dark"], 0.09, 0.2, at=(rx, ry - 1.25, z + 2.2), axis="y", seg=16)
                    with G.group("robot_wrist", bake="vc", pivot=(rx, ry - 1.34, z + 2.2), parent="robot_arm2", robot="wrist"):
                        G.sphere(ROB, 0.1, at=(rx, ry - 1.34, z + 2.2), seg=16, rings=10)
                        G.cyl(m["steel"], 0.035, 0.2, at=(rx, ry - 1.34, z + 2.04), seg=10)
                        G.box(m["paint_dark"], (0.36, 0.3, 0.05), at=(rx, ry - 1.34, z + 1.92), bevel=0.01)
                        for sx in (-0.12, 0.12):
                            for sy in (-0.09, 0.09):
                                G.cyl(m["rubber"], 0.045, 0.06, at=(rx + sx, ry - 1.34 + sy, z + 1.87), seg=10)
    with part("panel", (0.75, 0.6, 0)):
        with G.at((1.9, 1.15, z)):
            G.box(m["paint_dark"], (0.86, 0.46, 0.1), at=(0, 0, 0.05))
            for sx in (-0.43, 0.43):
                G.box(m["paint_ral"], (0.02, 0.48, 1.8), at=(sx, 0, 1.0), maxseg=0.4)
            G.box(m["paint_ral"], (0.88, 0.02, 1.8), at=(0, 0.23, 1.0), maxseg=0.4)
            G.box(m["paint_ral"], (0.92, 0.52, 0.04), at=(0, 0, 1.92), bevel=0.008)
            for k in range(4):
                G.box(m["galv"], (0.74, 0.015, 0.035), at=(0, 0.19, 0.5 + k * 0.36))
                for c in range(6):
                    G.box([m["paint_grey"], m["plastic_dark"], m["paint_blue"]][(k + c) % 3], (0.09, 0.12, 0.17), at=(-0.28 + c * 0.11, 0.12, 0.5 + k * 0.36), bevel=0.004)
                    G.box(m["led_green"] if (k * c) % 4 else m["led_amber"], (0.014, 0.006, 0.014), at=(-0.28 + c * 0.11, 0.058, 0.55 + k * 0.36))
    with part("hmi", (0.75, -0.15, 0)):
        with G.at((1.9, 1.15, z)):
            G.box(m["paint_ral"], (0.86, 0.025, 1.78), at=(0, -0.24, 1.0), bevel=0.006, maxseg=0.35)
            G.box(m["plastic_dark"], (0.5, 0.03, 0.34), at=(0, -0.26, 1.42), bevel=0.008)
            G.plane(m["screen"], (0.44, 0.28), at=(0, -0.278, 1.42), rot=(90, 0, 0), uvfit=True)
            for k, c in enumerate(("paint_green", "paint_red", "paint_yellow")):
                G.cyl(m[c], 0.03, 0.04, at=(-0.12 + k * 0.12, -0.265, 1.12), axis="y", seg=14)
            G.box(m["plastic_dark"], (0.03, 0.05, 0.18), at=(0.36, -0.27, 0.95), bevel=0.006)
        for k, lm_ in enumerate(("led_green", "led_amber", "led_red")):
            G.cyl(m[lm_], 0.04, 0.07, at=(2.2, 1.15, z + 2.02 + k * 0.08), seg=14)
    with part("vision", (0, -0.4, 0.9)):
        vx, cy = 1.25, -0.95
        for sy in (-0.5, 0.5):
            G.box(m["stainless"], (0.06, 0.06, 1.75), at=(vx, cy + sy, z + 0.88))
        G.box(m["stainless"], (0.07, 1.07, 0.07), at=(vx, cy, z + 1.75))
        G.box(m["plastic_dark"], (0.18, 0.18, 0.26), at=(vx, cy, z + 1.6), bevel=0.02)
        G.lathe(m["led_white"], [(0.11, -0.012), (0.17, -0.012), (0.17, 0.012), (0.11, 0.012), (0.11, -0.012)], at=(vx, cy, z + 1.44), seg=26)
    callout("j1", (-0.35, 0.3, 1.7), 1)
    callout("vision", (1.25, -1.05, 1.7), 2)
    callout("conveyor", (-1.4, -1.35, 0.85), 3)
    callout("hmi", (1.9, 0.88, 1.5), 4)
    callout("panel", (2.3, 1.1, 1.75), 5)


# ============================================================================= 3D & digital: scanned plant
def d3():
    STEEL = m["paint_grey"]
    with part("slab"):
        G.box(m["conc_fresh"], (5.0, 3.4, 0.12), at=(0, 0, 0.06), bevel=0.02, maxseg=0.35)
    z = 0.12
    with part("column", (-0.4, 0.35, 0.55)):
        eq.vessel(G, m["stainless"], (-1.6, 0.6, z + 1.75), 0.48, 2.5, axis="z", head=0.45)
        for zz in (0.9, 1.7, 2.5):
            G.lathe(m["steel"], [(0.48, -0.02), (0.495, 0), (0.48, 0.02)], at=(-1.6, 0.6, z + zz), seg=36)
        G.cyl(m["paint_dark"], 0.4, 0.4, at=(-1.6, 0.6, z + 0.2), seg=26)
        eq.nozzle(G, m["stainless"], (-1.14, 0.6, z + 2.2), "x", 0.18, 0.2)
        # platform ring with rail
        G.lathe(m["galv"], [(0.5, -0.02), (0.92, -0.02), (0.92, 0.02), (0.5, 0.02)], at=(-1.6, 0.6, z + 1.95), seg=28)
        for k in range(12):
            a = k * math.pi / 6
            G.cyl(m["paint_yellow"], 0.014, 0.5, at=(-1.6 + math.cos(a) * 0.9, 0.6 + math.sin(a) * 0.9, z + 2.2), seg=6)
        G.lathe(m["paint_yellow"], [(0.885, -0.015), (0.915, -0.015), (0.915, 0.015), (0.885, 0.015), (0.885, -0.015)], at=(-1.6, 0.6, z + 2.45), seg=28)
    with part("drum", (0.2, 0.5, 0.35)):
        eq.vessel(G, m["paint_ral"], (0.55, 0.85, z + 0.95), 0.42, 1.6, axis="x", head=0.4)
        for x in (0.05, 1.05):
            eq.saddle(G, m, (x, 0.85, z), 0.7, w=0.16)
        eq.nozzle(G, m["paint_ral"], (0.55, 0.85, z + 1.35), "z", 0.16, 0.2)
    with part("piperack", (0, 0, 1.05)):
        for x in (-0.55, 0.85, 2.15):
            for y in (-0.75, -0.05):
                G.ibeam(m["paint_dark"], 2.15, h=0.14, w=0.12, at=(x, y, z + 1.08), rot=(0, 90, 0))
            for zz in (1.45, 2.1):
                G.ibeam(m["paint_dark"], 0.9, h=0.12, w=0.1, at=(x, -0.4, z + zz), rot=(0, 0, 90))
        for zz in (1.38, 2.03):
            for y in (-0.75, -0.05):
                G.ibeam(m["paint_dark"], 2.9, h=0.1, w=0.08, at=(0.8, y, z + zz))
        for k, (mat, d) in enumerate(((m["paint_blue"], 0.16), (m["paint_green"], 0.13), (m["paint_red"], 0.1))):
            y = -0.62 + k * 0.23
            eq.pipe(G, mat, [(-1.0, y, z + 2.26), (2.45, y, z + 2.26)], d, flanges=[((1.5, y, z + 2.26), "x")])
        eq.pipe(G, m["stainless"], [(-1.0, -0.4, z + 1.6), (2.45, -0.4, z + 1.6)], 0.2, flanges=[((0.2, -0.4, z + 1.6), "x")])
        eq.pipe(G, m["stainless"], [(0.55, 0.85, z + 1.56), (0.55, 0.85, z + 1.95), (0.55, -0.2, z + 1.95), (0.55, -0.2, z + 1.72)], 0.12)
    with part("skidpump", (0.35, -0.7, 0)):
        eq.pump(G, m, (1.75, -1.2, z), axis="x", size=0.95, mat=m["paint_green"], motor_mat=m["paint_blue"])
    with part("scanner", (-0.55, -0.75, 0)):
        with G.at((-1.85, -1.35, 0)):
            for a in range(3):
                ang = a * 2.094 + 0.5
                G.tube(m["paint_yellow"], [(math.cos(ang) * 0.42, math.sin(ang) * 0.42, 0.13), (math.cos(ang) * 0.04, math.sin(ang) * 0.04, 1.32)], 0.02, seg=8)
            G.cyl(m["paint_dark"], 0.07, 0.1, at=(0, 0, 1.36), seg=16)
            with G.group("scanhead", bake="vc", pivot=(0, 0, 1.42), parent="scanner", spin=spin("z", 1.1)):
                for sx in (-0.11, 0.11):
                    G.box(m["white"], (0.07, 0.2, 0.4), at=(sx, 0, 1.63), bevel=0.02)
                G.box(m["white"], (0.28, 0.2, 0.08), at=(0, 0, 1.46), bevel=0.02)
                G.cyl(m["glass_dark"], 0.075, 0.16, at=(0, 0, 1.66), axis="x", seg=20)
    with part("drone", (0.2, 0, 0.75)):
        with G.group("hover", bake="vc", pivot=(1.1, 0.2, 3.35), parent="drone", bob=[0.09, 0.5]):
            with G.at((1.1, 0.2, 3.35), s=1.7):
                G.box(m["paint_dark"], (0.26, 0.2, 0.09), at=(0, 0, 0), bevel=0.03)
                G.box(m["white"], (0.2, 0.15, 0.03), at=(0, 0, 0.055), bevel=0.012)
                G.sphere(m["glass_dark"], 0.045, at=(0, -0.1, -0.05), seg=14, rings=8)
                for sx in (-1, 1):
                    for sy in (-1, 1):
                        G.box(m["paint_dark"], (0.36, 0.028, 0.022), at=(sx * 0.16, sy * 0.16, 0.01), rot=(0, 0, 45 * sx * sy))
                        G.cyl(m["paint_dark"], 0.028, 0.06, at=(sx * 0.29, sy * 0.29, 0.04), seg=10)
                        with G.group(f"rotor{(sx + 1) + (sy + 1) // 2}", bake="none", pivot=(sx * 0.29, sy * 0.29, 0.078), parent="hover", spin=spin("z", 34.0 * sx * sy)):
                            G.box(m["plastic_dark"], (0.34, 0.03, 0.005), at=(sx * 0.29, sy * 0.29, 0.078))
    callout("drone", (1.1, 0.0, 3.4), 1)
    callout("piperack", (1.5, -0.7, 2.4), 2)
    callout("column", (-1.6, 0.1, 2.6), 3)
    callout("scanner", (-1.85, -1.45, 1.65), 4)
    callout("skidpump", (1.3, -1.45, 0.6), 5)


# ============================================================================= ERP: one company, one system
def erp():
    WALL = M("erp_wall", "#eef1f3", rough=0.7)
    ROOF = M("erp_roof", "#46525f", rough=0.55, metal=0.3)
    GL = M("erp_glass", "#2c5d8a", rough=0.12, metal=0.6)
    PAD = M("erp_pad", "#cfd6dc", rough=0.8)
    CART = M("carton", "#c89b66", rough=0.88)
    with part("plot"):
        G.box(PAD, (5.6, 4.4, 0.12), at=(0, 0, 0.06), bevel=0.03, maxseg=0.35)
        G.box(m["asphalt"], (5.6, 0.5, 0.012), at=(0, 0.05, 0.124), maxseg=0.5)
        G.box(m["asphalt"], (0.5, 4.4, 0.012), at=(0, 0, 0.125), maxseg=0.5)
        for k in range(12):
            if abs(-2.6 + k * 0.47) > 0.32:
                G.box(m["paint"], (0.2, 0.025, 0.004), at=(-2.6 + k * 0.47, 0.05, 0.133))
        for k in range(9):
            if abs(-2.0 + k * 0.5) > 0.32:
                G.box(m["paint"], (0.025, 0.2, 0.004), at=(0, -2.0 + k * 0.5, 0.134))
    z = 0.13

    def walls(cx, cy, w, d, h, t=0.05, mat=WALL):
        for sy in (-1, 1):
            G.box(mat, (w, t, h), at=(cx, cy + sy * (d / 2 - t / 2), z + h / 2), maxseg=0.25)
        for sx in (-1, 1):
            G.box(mat, (t, d - 2 * t, h), at=(cx + sx * (w / 2 - t / 2), cy, z + h / 2), maxseg=0.25)

    # factory (front right), warehouse (front left), office (back right), shop (back left)
    fx, fy = 1.5, -1.2
    with part("factory"):
        walls(fx, fy, 2.0, 1.5, 0.75)
        for i in range(4):
            G.box(GL, (0.32, 0.02, 0.24), at=(fx - 0.72 + i * 0.48, fy - 0.752, z + 0.45))
        for i in range(3):
            G.box(m["paint_blue"], (0.36, 0.5, 0.26), at=(fx - 0.6 + i * 0.6, fy + 0.2, z + 0.13), bevel=0.02)
            G.cyl(m["steel"], 0.09, 0.24, at=(fx - 0.6 + i * 0.6, fy + 0.2, z + 0.38), seg=14)
            G.box(m["led_green"], (0.03, 0.01, 0.03), at=(fx - 0.6 + i * 0.6, fy - 0.055, z + 0.2))
        G.box(m["plastic_dark"], (1.7, 0.2, 0.12), at=(fx, fy - 0.35, z + 0.06))
        for i in range(5):
            G.box(CART, (0.14, 0.14, 0.12), at=(fx - 0.7 + i * 0.35, fy - 0.35, z + 0.18), bevel=0.004)
    with part("factory_roof", (0, 0, 1.0)):
        for i in range(4):
            x = fx - 0.75 + i * 0.5
            prof = [(-0.25, 0), (0.25, 0), (0.25, 0.32)]
            with G.at((x, fy + 0.77, z + 0.75), rx=90):
                G.extrude(ROOF, prof, 1.54)
            G.box(GL, (0.012, 1.4, 0.24), at=(x + 0.253, fy, z + 0.9))
        G.cyl(m["steel"], 0.09, 0.7, at=(fx + 0.75, fy + 0.5, z + 1.25), seg=18)
        G.cyl(m["paint_red"], 0.095, 0.08, at=(fx + 0.75, fy + 0.5, z + 1.5), seg=18)
    wx, wy = -1.5, -1.2
    with part("warehouse"):
        walls(wx, wy, 2.0, 1.5, 0.95)
        for i in range(3):
            G.box(m["paint_grey"], (0.4, 0.02, 0.5), at=(wx - 0.6 + i * 0.6, wy - 0.755, z + 0.26))
            G.box(m["plastic_dark"], (0.46, 0.05, 0.05), at=(wx - 0.6 + i * 0.6, wy - 0.77, z + 0.54))
        for r_ in range(3):
            y = wy - 0.35 + r_ * 0.38
            for lv in range(3):
                G.box(m["paint_orange"], (1.7, 0.2, 0.02), at=(wx, y, z + 0.14 + lv * 0.27))
                for i in range(8):
                    if (r_ * 5 + lv * 3 + i) % 7:
                        G.box(CART, (0.16, 0.16, 0.15), at=(wx - 0.74 + i * 0.21, y, z + 0.225 + lv * 0.27), bevel=0.004)
            for sx in (-0.85, 0, 0.85):
                G.box(m["paint_blue"], (0.025, 0.2, 0.8), at=(wx + sx, y, z + 0.4))
    with part("warehouse_roof", (0, 0, 1.0)):
        G.box(ROOF, (2.1, 1.6, 0.06), at=(wx, wy, z + 0.98), bevel=0.012, maxseg=0.3)
        for i in range(4):
            G.box(GL, (0.24, 0.9, 0.03), at=(wx - 0.72 + i * 0.48, wy, z + 1.02))
        for i in range(2):
            G.cyl(m["galv"], 0.1, 0.12, at=(wx - 0.4 + i * 0.8, wy + 0.62, z + 1.07), seg=14)
    ox, oy = 1.5, 1.35
    with part("office"):
        for f in range(4):
            zz = z + f * 0.42
            G.box(WALL, (1.5, 1.15, 0.06), at=(ox, oy, zz + 0.03), bevel=0.008, maxseg=0.3)
            G.box(GL, (1.38, 1.03, 0.36), at=(ox, oy, zz + 0.24))
            for i in range(8):
                G.box(WALL, (0.03, 1.1, 0.36), at=(ox - 0.68 + i * 0.194, oy, zz + 0.24))
    with part("office_roof", (0, 0, 0.75)):
        G.box(WALL, (1.5, 1.15, 0.08), at=(ox, oy, z + 1.72), bevel=0.01, maxseg=0.3)
        G.box(m["paint_grey"], (0.5, 0.36, 0.18), at=(ox + 0.3, oy, z + 1.85), bevel=0.01)
        G.cyl(m["steel"], 0.012, 0.5, at=(ox - 0.5, oy + 0.3, z + 2.0), seg=6)
        G.sphere(m["led_red"], 0.025, at=(ox - 0.5, oy + 0.3, z + 2.26), seg=8, rings=6)
    sx_, sy_ = -1.5, 1.35
    with part("shop"):
        walls(sx_, sy_, 1.7, 1.15, 0.62)
        G.box(GL, (1.3, 0.02, 0.4), at=(sx_, sy_ - 0.58, z + 0.26))
        for r_ in range(3):
            G.box(m["white"], (0.3, 0.7, 0.3), at=(sx_ - 0.5 + r_ * 0.5, sy_ + 0.05, z + 0.15), bevel=0.01)
            for k in range(4):
                G.box([m["paint_red"], m["paint_yellow"], m["paint_green"], m["paint_blue"]][(k + r_) % 4], (0.22, 0.1, 0.1), at=(sx_ - 0.5 + r_ * 0.5, sy_ - 0.2 + k * 0.17, z + 0.35), bevel=0.006)
        for k in range(6):
            G.box([m["paint_red"], m["white"]][k % 2], (0.24, 0.3, 0.02), at=(sx_ - 0.6 + k * 0.24, sy_ - 0.7, z + 0.54), rot=(18, 0, 0))
    with part("shop_roof", (0, 0, 0.9)):
        G.box(ROOF, (1.8, 1.25, 0.06), at=(sx_, sy_, z + 0.65), bevel=0.012, maxseg=0.3)
    # the system itself: a data core above the crossroads
    with part("hub", (0, 0, 0.75)):
        G.cyl(m["paint_dark"], 0.34, 0.1, at=(0, 0.05, z + 0.05), seg=36)
        for k in range(3):
            G.cyl(m["stainless"], 0.27, 0.2, at=(0, 0.05, z + 0.24 + k * 0.29), seg=36)
            G.lathe(m["accent"], [(0.27, -0.018), (0.3, -0.018), (0.3, 0.018), (0.27, 0.018), (0.27, -0.018)], at=(0, 0.05, z + 0.385 + k * 0.29), seg=36)
        G.cyl(m["paint_dark"], 0.27, 0.04, at=(0, 0.05, z + 1.0), seg=36)
    with G.group("truck", bake="vc", pivot=(-2.2, -0.06, z), drive=[-2.45, 2.45, 0.5]):
        G.box(m["white"], (0.46, 0.2, 0.22), at=(-2.26, -0.06, z + 0.17), bevel=0.01)
        G.box(m["paint_blue"], (0.14, 0.19, 0.17), at=(-1.95, -0.06, z + 0.13), bevel=0.02)
        G.box(m["glass_dark"], (0.02, 0.16, 0.07), at=(-1.875, -0.06, z + 0.17))
        for x in (-2.42, -2.2, -1.94):
            for sy in (-0.1, 0.1):
                G.cyl(m["rubber"], 0.04, 0.03, at=(x, -0.06 + sy, z + 0.04), axis="y", seg=12)
    callout("hub", (0, -0.2, 1.05), 1)
    callout("factory", (fx, fy - 0.75, 0.75), 2)
    callout("warehouse", (wx, wy - 0.75, 0.9), 3)
    callout("office", (ox + 0.7, oy - 0.4, 1.4), 4)
    callout("shop", (sx_ - 0.6, sy_ - 0.6, 0.6), 5)
    for nm, x, y, h in (("f", fx, fy, 0.95), ("w", wx, wy, 1.05), ("o", ox, oy, 1.85), ("s", sx_, sy_, 0.75)):
        emit("link_" + nm, (x, y, z + h), "link", to=[0.0, round(z + 1.1, 3), -0.05])


BUILD = dict(elec=elec, mech=mech, civil=civil, fab=fab, fire=fire, it=it, auto=auto, d3=d3, erp=erp)
BUILD[KEY]()
bpyobjs = G.finish()

# ----------------------------------------------------------------------------- studio
sc = bpy.context.scene
meshes = [o for o in sc.objects if o.type == "MESH"]
lo = Vector((1e9, 1e9, 1e9))
hi = -lo
for o in meshes:
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c)
        lo = Vector(map(min, lo, w))
        hi = Vector(map(max, hi, w))
size = hi - lo
R = max(size.x, size.y) * 0.5
C = (lo + hi) / 2

# the floor the equipment stands on: exported as a baked contact shadow
floor_mat = M("shadow_floor", "#ffffff", rough=0.9, kind="shadow")
Gf = Geo()
n = 44
ext = R * 1.75
Gf.groups["static"]["bake"] = "vc"
Gf.plane(floor_mat, (ext * 2, ext * 2), at=(C.x, C.y, 0.0), sub=(n, n))
floor = Gf.finish()[0]
floor.name = "shadow"
floor["bake"] = "vc"
floor["group"] = "shadow"

set_world_color("#dfe8f5", 0.62)
add_area((C.x + R * 1.6, C.y - R * 2.4, hi.z + R * 2.0), R * 2.2, 160 * R * R, color=(1.0, 0.96, 0.9), target=(C.x, C.y, size.z * 0.4))
add_area((C.x - R * 2.6, C.y - R * 1.0, hi.z + R * 0.6), R * 1.8, 55 * R * R, color=(0.82, 0.9, 1.0), target=(C.x, C.y, size.z * 0.5))
add_area((C.x + R * 0.4, C.y + R * 2.6, hi.z + R * 1.2), R * 1.6, 60 * R * R, color=(0.9, 0.95, 1.0), target=(C.x, C.y, size.z * 0.5))

empties = {o.name: o for o in sc.objects if o.type == "EMPTY"}
rest = {n_: empties[n_].location.copy() for n_ in PARTS if n_ in empties}


def pose(e):
    for n_, off in PARTS.items():
        if n_ in rest:
            empties[n_].location = rest[n_] + Vector(off) * e
    bpy.context.view_layer.update()


def cam_at(az, el, dist, tgt, fov):
    a, b = math.radians(az), math.radians(el)
    return (tgt[0] + math.sin(a) * math.cos(b) * dist, tgt[1] - math.cos(a) * math.cos(b) * dist, tgt[2] + math.sin(b) * dist)


top = {n_: 0.0 for n_ in PARTS}
xmax = max([abs(o[0]) for o in PARTS.values()] + [abs(o[1]) for o in PARTS.values()] + [0])
zmax = max([o[2] for o in PARTS.values()] + [0])

if arg("--preview"):
    for e, nm in ((0, "closed"), (1, "open")):
        pose(e)
        h = size.z + zmax * e
        rad = math.sqrt((R * 1.25 + xmax * e * 0.8) ** 2 + (h / 2) ** 2)
        t = (C.x, C.y, h / 2)
        render_preview(f"{KEY}_{nm}", cam_at(38, 22, rad / math.sin(math.radians(15)), t, 30), t, fov=30, res=(760, 640), samples=24)
    pose(0)

if arg("--turntable"):
    # frames for the service cards: the equipment turns a little and opens, on a transparent background
    floor.hide_render = True
    outdir = os.path.join(WORK, "turn", KEY)
    os.makedirs(outdir, exist_ok=True)
    cam = bpy.data.cameras.new("turn")
    co = bpy.data.objects.new("turn", cam)
    sc.collection.objects.link(co)
    cam.sensor_fit = "VERTICAL"
    cam.angle_y = math.radians(26)
    sc.camera = co
    sc.render.resolution_x, sc.render.resolution_y = 560, 460
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.cycles.samples = 40
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = -0.55
    N = 20
    for i in range(N):
        t_ = i / (N - 1)
        e = max(0.0, (t_ - 0.12) / 0.88)
        e = e * e * (3 - 2 * e) * 0.8
        pose(e)
        h = size.z + zmax * e
        rad = math.sqrt((R * 1.18 + xmax * e * 0.75) ** 2 + (h / 2) ** 2)
        tgt = (C.x, C.y, h / 2 + 0.02 * h)
        p = cam_at(28 + 34 * t_, 20, rad / math.sin(math.radians(13)) * 0.98, tgt, 26)
        co.location = p
        co.rotation_euler = (Vector(tgt) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = os.path.join(outdir, f"{i:02d}.png")
        bpy.ops.render.render(write_still=True)
    pose(0)
    floor.hide_render = False
    bpy.data.objects.remove(co)
    log("turntable", KEY, N)

if not arg("--nobake"):
    pose(0.6)
    for n_, off in BAKE_AT.items():
        empties[n_].location = rest[n_] + Vector(off)
    bpy.context.view_layer.update()
    bake_vertex(samples=48 if arg("--fast") else 192)
    pose(0)
    export_glb("eq_" + KEY)
