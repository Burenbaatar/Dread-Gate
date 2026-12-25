"""Everything that is not the hall: runners, night outside, windows, and the reading traces.

blender -b -P art/blender/extras.py -- <job> --out x.png [--scale 1] [--samples 64] [--only 0,6]
jobs: runner-boy runner-dead runner-girls runner-candle | night-wide night-tall | windows-wide windows-tall | head | truck
"""
import argparse
import math
import pathlib
import sys

import bpy
import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import common as C  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("job")
ap.add_argument("--out", required=True)
ap.add_argument("--scale", type=float, default=1.0)
ap.add_argument("--samples", type=int, default=48)
ap.add_argument("--only", default="")
a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
out = pathlib.Path(a.out).resolve()
out.parent.mkdir(parents=True, exist_ok=True)
only = [int(v) for v in a.only.split(",")] if a.only else None
sc = bpy.context.scene


def ortho(loc, rot, size):
    cam = bpy.data.cameras.new("cam")
    cam.type, cam.ortho_scale, cam.clip_end = "ORTHO", size, 500
    co = bpy.data.objects.new("cam", cam)
    co.location, co.rotation_euler = loc, rot
    bpy.context.scene.collection.objects.link(co)
    bpy.context.scene.camera = co
    return co


def sun(rot, power, col, angle=0.02):
    li = bpy.data.lights.new("sun", "SUN")
    li.energy, li.color, li.angle = power, col, angle
    ob = bpy.data.objects.new("sun", li)
    ob.rotation_euler = rot
    bpy.context.scene.collection.objects.link(ob)
    return ob


# ------------------------------------------------------------------ runners
def head():
    """A frozen head seen from above, one full roll in 36 frames."""
    import os
    C.reset()
    C.setup_cycles(a.samples, True)
    bpy.ops.import_scene.gltf(filepath=os.environ["ML_TEX"] + "/marble_bust_01/model.gltf")
    src = next(o for o in bpy.context.scene.objects if o.type == "MESH")
    me = src.data
    M = np.array(src.matrix_world)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", co)
    v = (np.c_[co.reshape(-1, 3), np.ones(len(co) // 3)] @ M.T)[:, :3]
    # cut through the neck, a little ragged
    ang = np.arctan2(v[:, 0], v[:, 1])
    cut = 0.296 + 0.10 * (v[:, 1] + 0.01) + 0.005 * np.sin(7 * ang) + 0.004 * np.sin(17 * ang)
    loops = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get("vertex_index", loops)
    keep_v = v[:, 2] > cut
    faces = [tuple(p.vertices) for p in me.polygons]
    kept = [f for f in faces if all(keep_v[i] for i in f)]
    from collections import Counter
    uv = np.empty(len(me.loops) * 2, np.float32)
    me.uv_layers.active.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    idx = {}
    vs = []
    for f in kept:
        for i in f:
            if i not in idx:
                idx[i] = len(vs)
                vs.append(v[i])
    vs = np.array(vs)
    centre = np.array([(vs[:, 0].min() + vs[:, 0].max()) / 2, (vs[:, 1].min() + vs[:, 1].max()) / 2, 0.405])
    rad = float(np.abs(vs - centre).max())
    print("head radius", rad, "faces", len(kept))
    m2 = bpy.data.meshes.new("head")
    m2.from_pydata([tuple(p) for p in vs - centre], [], [tuple(idx[i] for i in f) for f in kept])
    m2.polygons.foreach_set("use_smooth", np.ones(len(kept), bool))
    hd = bpy.data.objects.new("head", m2)
    bpy.data.objects.remove(src)
    piv = bpy.data.objects.new("piv", None)
    bpy.context.scene.collection.objects.link(piv)
    C.link(hd).parent = piv
    skin = C.Mat("dead", (0.30, 0.34, 0.35), 0.55)
    z = skin.pos("Z")
    mott = skin.ramp(skin.noise(30.0, 8, 0.65), [(0.30, (0.13, 0.16, 0.19)), (0.55, (0.34, 0.37, 0.36)), (0.75, (0.46, 0.47, 0.43))])
    low = skin.math("ADD", skin.math("MULTIPLY", z, -8.0), skin.math("MULTIPLY", skin.noise(22.0, 9, 0.7), 1.5))
    blood = skin.ramp(skin.math("SUBTRACT", low, 0.88), [(0.55, 0.0), (0.72, 1.0)])
    hairline = skin.ramp(skin.math("ADD", skin.math("MULTIPLY", z, 7.0), skin.math("ADD", skin.math("MULTIPLY", skin.pos("Y"), 5.0), skin.math("MULTIPLY", skin.noise(40.0, 5), 0.25))), [(0.40, 0.0), (0.50, 1.0)])
    frost = skin.ramp(skin.noise(55.0, 10, 0.75), [(0.50, 0.0), (0.64, 0.75)])
    c1 = skin.mix(hairline, mott, (0.030, 0.030, 0.034))
    c2 = skin.mix(frost, c1, (0.62, 0.70, 0.74))
    skin.wire("Base Color", skin.mix(blood, c2, (0.050, 0.002, 0.003)))
    skin.wire("Roughness", skin.ramp(blood, [(0.2, 0.62), (0.8, 0.22)]))
    skin.wire("Normal", skin.bump(skin.noise(90.0, 6), 0.35, 0.002))
    skin.set("Subsurface Weight", 0.12)
    m2.materials.append(skin.m)
    # the cut itself
    rim = C.Mat("neck", (0.060, 0.003, 0.004), 0.25)
    bone = C.Mat("bone", (0.20, 0.13, 0.10), 0.4)
    nz = 0.312 - centre[2]
    ring = vs[(vs[:, 2] < 0.325)] - centre
    nx, ny = (ring[:, 0].min() + ring[:, 0].max()) / 2, (ring[:, 1].min() + ring[:, 1].max()) / 2
    rx, ry = (ring[:, 0].max() - ring[:, 0].min()) / 2, (ring[:, 1].max() - ring[:, 1].min()) / 2
    o = C.ball("flesh", (nx, ny, nz + 0.004), (rx * 0.97, ry * 0.95, 0.014), rim.m)
    o.parent = piv
    o = C.lathe("spine", [(0.004, -0.004), (0.005, -0.0115), (0.010, -0.0118), (0.012, -0.008), (0.012, 0.01)], bone.m, None, 24, (nx, ny + ry * 0.35, nz))
    o.parent = piv
    sun((math.radians(38), math.radians(-34), 0), 2.6, (0.66, 0.82, 0.96), 0.05)
    C.area("sky", (0.3, 0.6, 1.4), (0, 0, 0), (2, 2), 7, (0.45, 0.60, 0.72))
    C.area("bounce", (0, 0, -1.2), (0, 0, 0), (2, 2), 3.0, (0.50, 0.62, 0.72))
    ortho((0, 0, 3), (0, 0, 0), 2 * rad * 1.04)
    for k in range(36):
        if only and k not in only:
            continue
        # frame 0: face up; then it rolls towards the bottom of the picture
        piv.rotation_euler = (-math.pi / 2 + k * math.tau / 36, 0, 0)
        C.render(out.with_name(f"{out.stem}-{k:02d}.png"), 192 * a.scale, 192 * a.scale)


def truck():
    """The blue water truck from above, driving towards the bottom of the picture."""
    C.reset()
    C.setup_cycles(a.samples, True)
    blue = C.Mat("blue", (0.030, 0.095, 0.17), 0.45)
    rust = blue.ramp(blue.noise(3.5, 10, 0.72), [(0.48, 0.0), (0.64, 0.9)])
    blue.wire("Base Color", blue.mix(rust, (0.030, 0.095, 0.17), (0.075, 0.035, 0.016)))
    white, black = C.Mat("white", (0.52, 0.54, 0.52), 0.6), C.Mat("black", (0.012, 0.012, 0.013), 0.7)
    glass = C.Mat("glass", (0.008, 0.012, 0.015), 0.08)
    snow = C.textured("snow", "snow_02", 1.2, (0.80, 0.88, 0.95), 0.6, 0.02)
    steel = C.Mat("steel", (0.10, 0.10, 0.10), 0.5, 0.7)
    C.box("frame", (0.9, 6.3, 0.2), (0, 0.1, 0.7), black.m)
    for y in (-2.05, 1.55, 2.55):
        for x in (-0.98, 0.98):
            o = C.lathe("wheel", [(0, -0.16), (0.40, -0.16), (0.50, -0.10), (0.50, 0.10), (0.40, 0.16), (0, 0.16)], black.m, None, 40, (x, y, 0.5))
            o.rotation_euler = (0, math.pi / 2, 0)
    # tank, lying along the frame
    t = np.linspace(0, math.tau, 72, endpoint=False)[None, :]
    y = np.linspace(-0.62, 3.25, 40)[:, None]
    e = np.sqrt(np.clip(1 - np.clip((np.abs(y - 1.315) - 1.70) / 0.24, 0, 1) ** 2, 0, 1)) * 0.25 + 0.75
    e = np.where(np.abs(y - 1.315) >= 1.93, 0.0, e)
    C.grid("tank", np.stack(np.broadcast_arrays(1.06 * e * np.cos(t), y, 1.62 + 0.78 * e * np.sin(t)), -1), blue.m, close_u=True)
    C.box("band", (2.16, 0.42, 0.02), (0, 1.3, 2.39), white.m, None, 0)
    for by in (0.05, 2.55):
        C.box("strap", (2.18, 0.07, 0.05), (0, by, 2.38), steel.m, None, 0.01)
    C.lathe("hatch", [(0, 0.10), (0.20, 0.10), (0.24, 0.07), (0.25, 0.0)], steel.m, None, 40, (0, 0.62, 2.36))
    C.box("walk", (0.24, 1.9, 0.03), (0.0, 2.1, 2.41), steel.m, None, 0.01)
    # cab and bonnet
    C.box("cab", (1.98, 1.35, 1.15), (0, -1.45, 1.55), blue.m, None, 0.16)
    C.box("screen", (1.62, 0.34, 0.60), (0, -2.10, 1.70), glass.m, None, 0.05, (math.radians(-24), 0, 0))
    C.box("bonnet", (1.22, 1.25, 0.62), (0, -2.75, 1.10), blue.m, None, 0.18)
    for x in (-0.82, 0.82):
        C.box("fender", (0.52, 1.28, 0.30), (x, -2.55, 0.98), blue.m, None, 0.13)
        C.ball("lamp", (x * 0.92, -3.24, 1.02), (0.13, 0.07, 0.13), white.m)
        C.box("mirror", (0.10, 0.16, 0.30), (x * 1.42, -2.0, 1.75), black.m, None, 0.03)
    C.box("bumper", (2.10, 0.16, 0.22), (0, -3.42, 0.72), white.m, None, 0.04)
    hs = [(1.12 + 0.05 * math.sin(k * 1.3), 0.2 + k * 0.33, 1.25 + 0.05 * math.cos(k * 1.7)) for k in range(10)]
    C.tube("hose", hs, 0.07, black.m)
    # old snow on the roof and the tank
    def drift(cx, cy, rx, ry, z0, h, seed, bend=0.0):
        q = np.linspace(0, math.tau, 90, endpoint=False)[None, :]
        s = np.linspace(0, 1, 18)[:, None]
        rr = 1 + 0.16 * np.sin(3 * q + seed) + 0.09 * np.sin(7 * q + 2 * seed)
        X = cx + rx * rr * s * np.cos(q)
        C.grid("drift", np.stack(np.broadcast_arrays(X, cy + ry * rr * s * np.sin(q), z0 + h * np.sqrt(np.clip(1 - s**4, 0, 1)) - bend * (X - cx) ** 2), -1), snow.m, close_u=True)
    drift(-0.15, -1.40, 0.66, 0.42, 2.11, 0.07, 1)
    drift(0.42, 2.72, 0.42, 0.40, 2.30, 0.08, 4, 0.35)
    drift(-0.45, 1.95, 0.40, 0.62, 2.28, 0.08, 7, 0.35)
    drift(0.1, -2.9, 0.34, 0.30, 1.39, 0.05, 2)
    sun((math.radians(40), math.radians(-36), 0), 2.6, (0.66, 0.82, 0.96), 0.03)
    C.area("sky", (1, 2, 9), (0, 0, 0), (9, 9), 420, (0.45, 0.60, 0.72))
    ortho((0, 0, 20), (0, 0, 0), 7.2)
    C.render(out, 7.2 * 0.40 * 84 * a.scale, 7.2 * 84 * a.scale)


def ground():
    """A strip of trodden snow under a low moon, for the reading traces."""
    C.reset()
    C.setup_cycles(a.samples)
    sm = C.Mat("snow", (0.80, 0.86, 0.92), 0.65)
    sm.set("Subsurface Weight", 0.35)
    fine = sm.math("ADD", sm.math("MULTIPLY", sm.noise(60.0, 6, 0.7), 0.35), sm.noise(9.0, 6, 0.55))
    sm.wire("Normal", sm.bump(fine, 0.55, 0.035))
    x, y = np.meshgrid(np.linspace(-1.1, 1.1, 300), np.linspace(-5.4, 5.4, 1500))
    from objects import wobble
    z = 0.050 * wobble(x * 1.2, y * 1.2, 3, 5) + 0.030 * np.sin(3.4 * y + 1.5 * wobble(x, y, 9, 3) * 3)
    C.grid("g", np.stack([x, y, z], -1), sm.m)
    sun((math.radians(60), math.radians(-34), 0), 2.6, (0.62, 0.80, 0.96), 0.03)
    C.area("sky", (0, 0, 9), (0, 0, 0), (9, 9), 150, (0.40, 0.56, 0.70))
    ortho((0, 0, 20), (0, 0, 0), 10.0)
    C.render(out, 400 * a.scale, 2000 * a.scale)


{
    "ground": ground,
    "head": head,
    "truck": truck,
}[a.job]()
print("DONE", out)
