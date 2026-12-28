"""Everything the night corridor on the front page is made of, as flat pictures with the light already in them.

blender -b -P art/blender/corridor.py -- <job> --out x.png [--samples 64] [--scale 1]
jobs: wall plain floor ceiling end figure, door-<1..4>, room-<1..4>,
      stair-<side|top|front|rail|foot|ground|gate|fire>
The corridor is 2.6 m wide and 2.9 m high; one wall piece is 6 m long with a doorway 1.06 x 2.16 m in its middle.
The rooms need MPFB (see figures.py); the people in them are only seen against the light.
"""
import argparse
import math
import os
import pathlib
import sys

import bpy
import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import common as C  # noqa: E402
from common import Mat, TEX  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("job"), ap.add_argument("--out", required=True)
ap.add_argument("--samples", type=int, default=64), ap.add_argument("--scale", type=float, default=1.0)
a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
out = pathlib.Path(a.out).resolve()
out.parent.mkdir(parents=True, exist_ok=True)
L, HT, W = 6.0, 2.9, 2.6
DW, DH = 1.06, 2.16
PX = 300 * a.scale  # pixels in a metre

WORLD = [True]  # a wall is built from many boxes, so its paint has to be laid in world coordinates
_coords, _pos = Mat.coords, Mat.pos


def coords(self, scale=1.0, offset=(0, 0, 0), kind="Object"):
    if not (WORLD[0] and kind == "Object"):
        return _coords(self, scale, offset, kind)
    g, mp = self.node("ShaderNodeNewGeometry"), self.node("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale if hasattr(scale, "__len__") else (scale,) * 3
    mp.inputs["Location"].default_value = offset
    self.link(g.outputs["Position"], mp.inputs[0])
    return mp.outputs[0]


def pos(self, axis="Z", kind="Object"):
    if not (WORLD[0] and kind == "Object"):
        return _pos(self, axis, kind)
    s = self.node("ShaderNodeSeparateXYZ")
    self.link(self.node("ShaderNodeNewGeometry").outputs["Position"], s.inputs[0])
    return s.outputs[axis]


Mat.coords, Mat.pos = coords, pos


def sky(name, *args):
    """A light that metal can see."""
    ob = C.area(name, *args)
    ob.visible_glossy = True
    return ob


C.reset()
C.setup_cycles(a.samples, a.job in ("wall", "stair-foot") or a.job.startswith("figure"))


def ortho(loc, rot, size):
    cam = bpy.data.cameras.new("cam")
    cam.type, cam.ortho_scale = "ORTHO", size
    ob = bpy.data.objects.new("cam", cam)
    ob.location, ob.rotation_euler = loc, rot
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.scene.camera = ob


def lens(loc, target, mm, shift=0.0):
    from mathutils import Vector

    cam = bpy.data.cameras.new("cam")
    cam.lens, cam.shift_y = mm, shift
    ob = bpy.data.objects.new("cam", cam)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.scene.camera = ob


def plaster(line=1.42):
    """Oil paint to the height of a shoulder, whitewash above it, both old: every school and hospital here has such walls."""
    m = C.textured("wall", "painted_plaster_wall", 0.42, (1, 1, 1), 0.35, 0.010, (0.1, 0.75))
    z = m.pos("Z")
    grey = m.node("ShaderNodeRGBToBW")
    m.link(m.col, grey.inputs[0])
    tone = m.ramp(grey.outputs[0], [(0.10, 0.45), (0.55, 1.15)])
    edge = m.math("ADD", z, m.math("MULTIPLY", m.math("SUBTRACT", m.noise(2.2, 6), 0.5), 0.035))
    low = m.math("LESS_THAN", edge, line)
    paint = m.mix(low, (0.40, 0.40, 0.355), (0.030, 0.105, 0.098))
    band = m.math("MULTIPLY", m.math("GREATER_THAN", edge, line - 0.028), low)
    paint = m.mix(band, paint, (0.012, 0.034, 0.034))
    # where the paint let go, the plaster looks out
    chip = m.math("MULTIPLY", m.ramp(m.math("ADD", m.math("MULTIPLY", m.noise(1.7, 9, 0.66), 0.72), m.math("MULTIPLY", m.noise(9.0, 6, 0.7), 0.28)), [(0.545, 0.0), (0.565, 1.0)]), low)
    paint = m.mix(chip, paint, (0.24, 0.215, 0.175))
    # damp climbs from the floor and runs from the ceiling
    v = m.coords((2.4, 2.4, 0.16))
    run = m.ramp(m.math("ADD", m.noise(1.0, 7, 0.6, v), m.math("MULTIPLY", z, 0.045)), [(0.56, 1.0), (0.74, 0.34)])
    foot = m.ramp(m.math("SUBTRACT", z, m.math("MULTIPLY", m.noise(1.3, 5), 0.55)), [(-0.12, 0.30), (0.25, 1.0)])
    c = m.mix(1.0, m.mix(1.0, m.mix(1.0, paint, tone, "MULTIPLY"), run, "MULTIPLY"), foot, "MULTIPLY")
    m.wire("Base Color", c)
    m.wire("Roughness", m.mix(low, (0.85,) * 3, m.ramp(m.noise(5.0, 6), [(0.3, 0.22), (0.7, 0.5)])))
    m.wire("Normal", m.bump(chip, -0.5, 0.004, m.bump(m.hgt, 0.35, 0.008, m.bump(m.noise(3.0, 4), 0.25, 0.02))))
    return m


def slab(name, w, h, hole, mat):
    """A wall in the plane y=0 with a doorway."""
    x0, x1, zt = -hole[0] / 2, hole[0] / 2, hole[1]
    for n, (p, q, r, s) in enumerate([(-w / 2, x0, 0, h), (x1, w / 2, 0, h), (x0, x1, zt, h)]):
        C.box(f"{name}{n}", (q - p, 0.30, s - r), ((p + q) / 2, 0.15, (r + s) / 2), mat, None, 0.0)


def dim(mat, k):
    """The same material, darker."""
    s = mat.b.inputs["Base Color"].links[0].from_socket
    mat.wire("Base Color", mat.mix(1.0, s, (k, k, k), "MULTIPLY"))
    return mat


def frame(wood, w=DW, h=DH):
    t = 0.13
    for sx in (-1, 1):
        C.box("jamb", (t, 0.36, h + t), (sx * (w / 2 + t / 2), 0.13, (h + t) / 2), wood, None, 0.012)
        C.box("lip", (0.035, 0.05, h + t), (sx * (w / 2 + t - 0.01), -0.055, (h + t) / 2), wood, None, 0.01)
    C.box("head", (w + 2 * t, 0.36, t), (0, 0.13, h + t / 2), wood, None, 0.012)
    C.box("headlip", (w + 2 * t + 0.03, 0.05, 0.035), (0, -0.055, h + t - 0.01), wood, None, 0.01)


def lamps():
    """One shaded bulb over the middle, and enough of a fill to keep the paint: the page adds the dark itself."""
    sky("bulb", (0, -1.25, 2.86), (0, 0.0, 1.0), (0.6, 0.4), 105, (0.97, 0.98, 0.88))
    sky("fill", (0, -6, 1.5), (0, 0, 1.4), (7, 3), 190, (0.72, 0.84, 0.86))


def wall(hole=True):
    m = plaster()
    if hole:
        slab("wall", L, HT, (DW, DH), m.m)
        frame(C.textured("frame", "rough_wood", 0.8, (0.42, 0.36, 0.30), 0.5, 0.006, (0.15, 0.7)).m)
    else:
        C.box("wall", (L, 0.3, HT), (0, 0.15, HT / 2), m.m, None, 0.0)
        paint = C.textured("paint", "painted_plaster_wall", 0.9, (0.55, 0.54, 0.47), 0.4, 0.003, (0.0, 0.5))
        for i in range(11):  # a cold radiator
            C.box("rib", (0.074, 0.13, 0.56), (-0.45 + i * 0.09, -0.10, 0.46), paint.m, None, 0.03)
        for z in (0.24, 0.68):
            C.tube("pipe", [(-0.52, -0.10, z), (0.52, -0.10, z)], 0.022, paint.m, None, 8, kind="POLY")
        C.tube("riser", [(0.52, -0.10, 0.68), (0.66, -0.10, 0.68), (0.66, -0.085, 1.2), (0.66, -0.085, 2.55)], 0.020, paint.m, None, 8, kind="POLY")
    iron = C.textured("iron", "rust_coarse_01", 1.1, (0.34, 0.33, 0.31), 0.5, 0.006, (0.1, 0.8), metal=0.2)
    skirt = C.textured("skirt", "dark_wood", 0.9, (0.5, 0.42, 0.36), 0.4, 0.005, (0.2, 0.6))
    for sx in (-1, 1):
        x0, x1 = DW / 2 + 0.13 if hole else 0, L / 2
        C.box("skirting", (x1 - x0, 0.035, 0.13), (sx * (x0 + x1) / 2, -0.016, 0.065), skirt.m, None, 0.008)
    # a heating pipe under the ceiling, a cable that nobody fixed
    for z, r in ((2.62, 0.034), (2.52, 0.024)):
        C.tube("pipe", [(x, -0.085, z) for x in np.linspace(-L / 2 - 0.1, L / 2 + 0.1, 9)], r, iron.m, None, 8, kind="POLY")
    for x in (-2.3, 2.3):
        C.box("clamp", (0.035, 0.12, 0.20), (x, -0.05, 2.57), iron.m, None, 0.006)
    black = Mat("cable", (0.008, 0.008, 0.008), 0.5)
    pts = [(x, -0.03, 2.42 - 0.05 * math.sin((x + 3) * 2.1) ** 2 - (0.10 if 1.2 < x < 2.2 else 0)) for x in np.linspace(-L / 2 - 0.05, L / 2 + 0.05, 40)]
    C.tube("cable", pts, 0.008, black.m, None, 4)
    if not hole:
        ortho((0, -6, HT / 2), (math.pi / 2, 0, 0), L)
        lamps()
        return C.render(out, L * PX, HT * PX)
    C.box("switch", (0.085, 0.03, 0.085), (0.95, -0.012, 1.28), Mat("plate", (0.32, 0.29, 0.22), 0.4).m, None, 0.012)
    C.box("key", (0.03, 0.02, 0.05), (0.95, -0.03, 1.28), Mat("key", (0.26, 0.23, 0.17), 0.4).m, None, 0.005)
    lamps()
    ortho((0, -6, HT / 2), (math.pi / 2, 0, 0), L)
    C.render(out, L * PX, HT * PX)


def end():
    m = plaster()
    C.box("wall", (W, 0.2, HT), (0, 0.1, HT / 2), m.m, None, 0.0)
    wood = C.textured("frame", "rough_wood", 0.8, (0.16, 0.135, 0.115), 0.5, 0.006, (0.15, 0.7))
    frame(wood.m, 1.2, DH)
    C.box("dark", (1.2, 0.02, DH), (0, -0.002, DH / 2), Mat("dark", (0.002, 0.002, 0.002), 1.0).m, None, 0.0)
    r = np.random.default_rng(9)
    for i, z in enumerate((0.30, 0.66, 1.02, 1.44, 1.80, 2.04)):
        b = C.textured(f"board{i}", "rough_wood", 0.7, (0.50, 0.43, 0.36), 0.7, 0.008, (0.2, 0.7), (i * 1.7, 0, i * 0.7))
        C.box("board", (1.52, 0.035, 0.19), (r.uniform(-0.03, 0.03), -0.095 - 0.012 * (i % 2), z), b.m, None, 0.006, (0, math.radians(r.uniform(-5, 5)), 0))
    lamps()
    ortho((0, -6, HT / 2), (math.pi / 2, 0, 0), HT)
    C.render(out, W * PX, HT * PX)


def floor():
    m = C.textured("lino", "concrete_floor_worn_001", 0.36, (0.52, 0.40, 0.33), 0.5, 0.010, (0.0, 0.6))
    x, y = m.pos("X"), m.pos("Y")
    # painted boards, worn to the wood along the middle
    line = m.math("ABSOLUTE", m.math("SINE", m.math("MULTIPLY", y, math.pi / 0.145)))
    gap = m.ramp(line, [(0.0, 0.10), (0.07, 1.0)])
    worn = m.ramp(m.math("SUBTRACT", m.math("ABSOLUTE", y), m.math("MULTIPLY", m.noise(1.1, 7, 0.6, m.coords((0.7, 2.0, 1))), 1.15)), [(-0.62, 1.0), (-0.25, 0.0)])
    c = m.mix(worn, m.col, m.mix(1.0, m.col, (1.9, 1.75, 1.6), "MULTIPLY"))
    m.wire("Base Color", m.mix(1.0, c, gap, "MULTIPLY"))
    m.wire("Normal", m.bump(gap, 0.6, 0.006, m.bump(m.hgt, 0.4, 0.008)))
    C.box("floor", (L, W, 0.1), (0, 0, -0.05), m.m, None, 0.0)
    C.area("bulb", (0, 0, 2.86), (0, 0, 0), (0.5, 0.35), 90, (0.96, 0.98, 0.86))
    C.area("fill", (0, 0, 5), (0, 0, 0), (6, 2.6), 90, (0.55, 0.72, 0.74))
    ortho((0, 0, 6), (0, 0, 0), L)
    C.render(out, L * PX * 0.7, W * PX * 0.7)


def ceiling():
    m = C.textured("lime", "worn_mossy_plasterwall", 0.30, (0.55, 0.55, 0.50), 0.4, 0.010, (0.3, 0.7))
    C.box("ceiling", (L, W, 0.1), (0, 0, 0.05), m.m, None, 0.0)
    glass = Mat("bulb", (0, 0, 0), 1.0)
    glass.b.inputs["Emission Color"].default_value = (1.0, 0.95, 0.80, 1)
    glass.set("Emission Strength", 9)
    C.lathe("bowl", [(0.0, -0.13), (0.07, -0.12), (0.115, -0.085), (0.125, -0.04), (0.12, -0.012)], glass.m, None, 48)
    C.lathe("rim", [(0.12, -0.03), (0.15, -0.03), (0.155, 0.0)], C.textured("iron", "rust_coarse_01", 1.2, (0.4, 0.36, 0.3), 0.5, 0.004, metal=0.4).m, None, 48)
    C.area("up", (0, 0, -1.4), (0, 0, 0), (1.2, 1.2), 30, (0.95, 0.96, 0.84))
    C.area("fill", (0, 0, -5), (0, 0, 0), (6, 2.6), 45, (0.55, 0.72, 0.74))
    ortho((0, 0, -6), (math.pi, 0, 0), L)
    C.render(out, L * PX * 0.5, W * PX * 0.5)


# ------------------------------------------------------------------- doors
def handle(x, z, mat, plate=True):
    if plate:
        C.box("plate", (0.045, 0.012, 0.21), (x, -0.030, z), mat, None, 0.006)
    C.tube("neck", [(x, -0.03, z + 0.035), (x, -0.075, z + 0.035)], 0.010, mat, None, 6, kind="POLY")
    C.tube("grip", [(x, -0.075, z + 0.035), (x - 0.05, -0.080, z + 0.036), (x - 0.12, -0.076, z + 0.030)], 0.0105, mat, None, 6)


def door(n):
    w, h = DW, DH
    iron = C.textured("iron", "rust_coarse_01", 1.4, (0.55, 0.48, 0.40), 0.4, 0.003, (0.05, 0.6), metal=0.6)
    if n == 1:  # sheet iron, painted blue, ice growing from the threshold
        m = C.textured("tin", "rusty_metal_02", 0.55, (1, 1, 1), 0.35, 0.006, (0.05, 0.75))
        rust = m.ramp(m.math("ADD", m.math("MULTIPLY", m.noise(2.4, 8, 0.65), 0.75), m.math("MULTIPLY", m.math("SUBTRACT", 1.1, m.pos("Z")), 0.10)), [(0.50, 0.0), (0.60, 1.0)])
        c = m.mix(rust, m.mix(1.0, (0.022, 0.085, 0.150), m.ramp(m.noise(4.0, 6), [(0.3, 0.55), (0.7, 1.3)]), "MULTIPLY"), m.mix(1.0, m.col, (0.55, 0.36, 0.24), "MULTIPLY"))
        ice = m.ramp(m.math("SUBTRACT", m.math("ADD", m.math("MULTIPLY", m.noise(3.4, 9, 0.68), 1.25), m.math("MULTIPLY", m.noise(26.0, 4), 0.25)), m.math("MULTIPLY", m.pos("Z"), 0.62)), [(0.24, 0.0), (0.56, 1.0)])
        m.wire("Base Color", m.mix(ice, c, (0.52, 0.62, 0.68)))
        m.wire("Normal", m.bump(ice, 0.8, 0.012, m.bump(m.hgt, 0.3, 0.004)))
        m.wire("Roughness", m.mix(ice, (0.42,) * 3, (0.62,) * 3))
        C.box("leaf", (w, 0.05, h), (0, 0, h / 2), m.m, None, 0.006)
        for z in (0.13, 1.08, h - 0.13):
            C.box("rail", (w - 0.02, 0.03, 0.075), (0, -0.035, z), m.m, None, 0.006)
        for sx in (-1, 1):
            C.box("stile", (0.075, 0.03, h - 0.02), (sx * (w / 2 - 0.045), -0.035, h / 2), m.m, None, 0.006)
        C.tube("brace", [(-w / 2 + 0.07, -0.036, 0.17), (w / 2 - 0.07, -0.036, 1.04)], 0.018, m.m, None, 6, kind="POLY")
        C.tube("brace", [(-w / 2 + 0.07, -0.036, h - 0.17), (w / 2 - 0.07, -0.036, 1.12)], 0.018, m.m, None, 6, kind="POLY")
        C.box("hasp", (0.17, 0.02, 0.05), (w / 2 - 0.10, -0.058, 1.20), iron.m, None, 0.005)
        C.tube("ring", [(w / 2 - 0.13 + 0.038 * math.cos(t), -0.075, 1.12 + 0.05 * math.sin(t)) for t in np.linspace(0, math.tau, 14, endpoint=False)], 0.008, iron.m, None, 6, True)
    elif n == 2:  # a ward: white paint, wired glass, tape
        m = C.textured("white", "painted_plaster_wall", 0.8, (1, 1, 1), 0.25, 0.004, (0.0, 0.55))
        dirt = m.ramp(m.math("ADD", m.math("MULTIPLY", m.noise(2.0, 8, 0.64), 0.8), m.math("MULTIPLY", m.pos("Z"), 0.10)), [(0.32, 0.30), (0.62, 1.0)])
        m.wire("Base Color", m.mix(1.0, (0.42, 0.435, 0.40), dirt, "MULTIPLY"))
        gz0, gz1, gw = 1.12, 1.86, 0.62
        for p in [(-w / 2, -gw / 2, 0, h), (gw / 2, w / 2, 0, h), (-gw / 2, gw / 2, 0, gz0), (-gw / 2, gw / 2, gz1, h)]:
            C.box("leaf", (p[1] - p[0] + 0.001, 0.05, p[3] - p[2] + 0.001), ((p[0] + p[1]) / 2, 0, (p[2] + p[3]) / 2), m.m, None, 0.0)
        for z in (gz0, gz1):
            C.box("bead", (gw + 0.06, 0.03, 0.035), (0, -0.03, z), m.m, None, 0.006)
        for sx in (-1, 1):
            C.box("bead", (0.035, 0.03, gz1 - gz0), (sx * (gw / 2 + 0.012), -0.03, (gz0 + gz1) / 2), m.m, None, 0.006)
        C.box("kick", (w - 0.12, 0.012, 0.30), (0, -0.030, 0.19), C.textured("kick", "rusty_metal_02", 0.7, (0.45, 0.45, 0.42), 0.3, 0.003, (0.1, 0.5), metal=0.8).m, None, 0.004)
        g = Mat("glass", (0.02, 0.03, 0.032), 0.25)
        x, z = g.pos("X"), g.pos("Z")
        s = lambda q, o: g.math("LESS_THAN", g.math("ABSOLUTE", g.math("SINE", g.math("ADD", g.math("MULTIPLY", q, math.pi / 0.032), o))), 0.10)
        wire = g.math("MAXIMUM", s(x, 0.0), s(z, 0.4), True)
        fog = g.ramp(g.math("SUBTRACT", g.noise(3.0, 6), g.math("MULTIPLY", g.math("SUBTRACT", z, 1.12), 0.35)), [(0.35, 0.0), (0.62, 1.0)])
        g.wire("Base Color", g.mix(wire, g.mix(fog, (0.012, 0.020, 0.022), (0.17, 0.21, 0.21)), (0.05, 0.05, 0.045)))
        C.box("glass", (gw, 0.01, gz1 - gz0), (0, 0.0, (gz0 + gz1) / 2), g.m, None, 0.0)
        # a palm that slid down the glass, and two strips of red tape
        blood = Mat("blood", (0.075, 0.003, 0.004), 0.35)
        for i, (fx, fz, l) in enumerate(((-0.055, 1.60, 0.075), (-0.020, 1.635, 0.085), (0.015, 1.635, 0.083), (0.048, 1.61, 0.072), (0.075, 1.54, 0.055))):
            C.ball("finger", (0.05 + fx, -0.008, fz), (0.0085, 0.003, l / 2), blood.m, None, 20, (0, (fx + (0.02 if i < 4 else 0.10)) * 3.0, 0))
        C.ball("palm", (0.055, -0.008, 1.52), (0.043, 0.003, 0.042), blood.m, None, 24)
        r = np.random.default_rng(5)
        for i in range(9):
            x0 = 0.02 + r.uniform(-0.03, 0.08)
            ln = r.uniform(0.08, 0.34)
            C.tube("run", [(x0, -0.008, 1.52), (x0 + 0.006, -0.008, 1.52 - ln * 0.6), (x0 + 0.004, -0.008, 1.52 - ln)], [0.006, 0.004, 0.0022], blood.m, None, 4)
        tape = Mat("tape", (0.34, 0.012, 0.012), 0.35)
        for ang, z in ((24, 0.92), (-21, 0.98)):
            C.box("tape", (w * 1.06, 0.004, 0.052), (0, -0.050, z), tape.m, None, 0.0, (0, math.radians(ang), 0))
        handle(w / 2 - 0.09, 1.02, C.textured("steel", "rusty_metal_02", 0.9, (0.75, 0.75, 0.72), 0.2, 0.002, (0.0, 0.45), metal=1.0).m)
    elif n == 3:  # the door of a home: planks, a felt edge, two hooks for two hats
        m = C.textured("wood", "wood_cabinet_worn_long", 0.52, (0.62, 0.50, 0.42), 0.6, 0.010, (0.1, 0.75))
        C.box("leaf", (w, 0.05, h), (0, 0, h / 2), m.m, None, 0.006)
        for i in range(5):
            C.box("plank", (w / 5 - 0.008, 0.022, h - 0.02), (-w / 2 + (i + 0.5) * w / 5, -0.030, h / 2), C.textured(f"p{i}", "wood_cabinet_worn_long", 0.52, (0.52 + 0.06 * (i % 3), 0.42 + 0.04 * (i % 2), 0.35), 0.6, 0.008, (0.1, 0.75), (i * 0.9, 0, i * 0.37)).m, None, 0.005)
        for z in (0.32, h - 0.34):
            C.box("bar", (w - 0.06, 0.03, 0.13), (0, -0.052, z), m.m, None, 0.008)
        handle(w / 2 - 0.09, 1.04, iron.m)
        import objects as O

        for sx in (-1, 1):
            C.tube("hook", [(sx * 0.17, -0.04, 1.66), (sx * 0.17, -0.12, 1.66), (sx * 0.17, -0.135, 1.70)], 0.007, iron.m, None, 6)
            coll = bpy.data.collections.new("hat")
            bpy.context.scene.collection.children.link(coll)
            before = set(bpy.data.objects)
            WORLD[0] = False
            O.knit_hat(coll, O.wool(f"wool{sx}", (0.20, 0.004, 0.005)).m, (0, 0, 0), (math.radians(6), math.radians(4 * sx), math.radians(-18)), 30 + sx)
            WORLD[0] = True
            root = bpy.data.objects.new("root", None)
            coll.objects.link(root)
            for ob in set(bpy.data.objects) - before - {root}:
                ob.parent = root
            root.scale = (0.33,) * 3
            root.location = (sx * 0.17, -0.155, 1.50)
    else:  # an old panelled door; whatever burns behind it has blackened its edges
        m = C.textured("oak", "lacquered_cherry_wood", 0.55, (1.05, 0.72, 0.52), 0.4, 0.006, (0.05, 0.6))
        soot = m.ramp(m.math("ADD", m.pos("Z"), m.math("MULTIPLY", m.noise(3.0, 7), 0.55)), [(0.22, 0.10), (0.85, 1.0)])
        m.wire("Base Color", m.mix(1.0, m.col, soot, "MULTIPLY"))
        C.box("leaf", (w, 0.05, h), (0, 0, h / 2), m.m, None, 0.008)
        for sx in (-1, 1):
            for z, ph in ((0.58, 0.78), (1.58, 0.86)):
                C.box("mould", (0.38, 0.026, ph), (sx * 0.245, -0.030, z), m.m, None, 0.018)
                C.box("panel", (0.29, 0.030, ph - 0.09), (sx * 0.245, -0.040, z), m.m, None, 0.022)
        brass = C.textured("brass", "rusty_metal_02", 1.2, (0.75, 0.50, 0.20), 0.2, 0.002, (0.0, 0.5), metal=1.0)
        handle(w / 2 - 0.085, 1.04, brass.m)
    lamps()
    ortho((0, -4, h / 2), (math.pi / 2, 0, 0), h)
    C.render(out, w * PX * 1.35, h * PX * 1.35)


job = a.job.split("-")
if job[0] in ("room", "figure"):
    exec(compile((HERE / "rooms.py").read_text(encoding="utf8"), "rooms.py", "exec"))
elif job[0] == "stair":
    exec(compile((HERE / "stairs.py").read_text(encoding="utf8"), "stairs.py", "exec"))
else:
    {"wall": wall, "plain": lambda: wall(False), "end": end, "floor": floor, "ceiling": ceiling, "door": lambda: door(int(job[1]))}[job[0]]()
print("DONE", out)
