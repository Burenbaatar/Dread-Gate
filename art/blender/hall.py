"""Renders the exhibition hall.

blender -b -P art/blender/hall.py -- --layout wide --job plate --lamps on --out x.png
jobs: plate (whole wall) | niche (one shelf without its object) | object (only the object, alpha)
"""
import argparse
import json
import math
import pathlib
import sys

import bpy
import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import common as C  # noqa: E402
import objects as O  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--layout", default="wide")
ap.add_argument("--job", default="plate")
ap.add_argument("--lamps", default="on")
ap.add_argument("--n", type=int, default=0)
ap.add_argument("--state", default="a")
ap.add_argument("--out", required=True)
ap.add_argument("--scale", type=float, default=1.0)
ap.add_argument("--samples", type=int, default=96)
ap.add_argument("--yaws", default="")
ap.add_argument("--border", default="")
ap.add_argument("--shape", default="arch")
ap.add_argument("--light", default="cold")
ap.add_argument("--figure", type=float, default=0, help="where the one in the reflection stands, frame units")
a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])

LAYOUT = json.loads((pathlib.Path(__file__).resolve().parent / "layout.json").read_text())[a.layout]
UPU = LAYOUT["unitsPerWorld"]           # frame units per metre of wall
FX, FY, FW, FH = LAYOUT["plate"]        # what the picture covers, in frame units
FLOOR, CX = LAYOUT["floor"], LAYOUT["centre"]


def wx(u):
    return (u - CX) / UPU


def wz(v):
    return (FLOOR - v) / UPU


C.reset()
C.setup_cycles(a.samples, a.job == "object")
sc = bpy.context.scene
room = bpy.data.collections.new("room")
sc.collection.children.link(room)

DEPTH = 1.08
wall = C.textured("wall", "worn_mossy_plasterwall", 0.20, (0.20, 0.255, 0.235), 0.7, 0.03, (0.18, 0.75))
stain = wall.ramp(wall.noise(0.55, 8, 0.6), [(0.34, 0.45), (0.66, 1.15)])
wall.wire("Base Color", wall.mix(1.0, wall.col, stain, "MULTIPLY"))
inner = C.textured("inner", "worn_mossy_plasterwall", 0.33, (0.115, 0.118, 0.105), 0.7, 0.02, (0.2, 0.75), offset=(3.1, 1.7, 0.4))
trim = C.textured("stone", "concrete_floor_worn_001", 0.45, (0.36, 0.37, 0.34), 0.6, 0.015, (0.12, 0.75))
chip = trim.noise(7.0, 9, 0.7)
trim.wire("Base Color", trim.mix(trim.ramp(chip, [(0.40, 0.55), (0.62, 0.0)]), trim.col, (0.03, 0.033, 0.03)))
brass = C.Mat("lampbrass", (0.62, 0.43, 0.20), 0.35, 1.0)
brass.wire("Roughness", brass.ramp(brass.noise(14.0, 8, 0.7), [(0.3, 0.22), (0.7, 0.6)]))

LIGHT = {"cold": (0.74, 0.96, 0.93), "warm": (1.0, 0.71, 0.45)}
glow = C.Mat("glow", (0, 0, 0), 1.0)
glow.b.inputs["Emission Color"].default_value = (*LIGHT[a.light], 1)
glow.set("Emission Strength", 14)

x0, x1 = wx(FX) - 4, wx(FX + FW) + 4
zt = wz(FY) + 5


def arch(l, r, b, t, n=48):
    """Closed outline of a round-headed niche."""
    if a.shape == "rect":
        return [(l, b), (r, b), (r, t), (l, t)]
    cx, R = (l + r) / 2, (r - l) / 2
    zc = t - R
    pts = [(l, b), (r, b)]
    pts += [(cx + R * math.cos(k * math.pi / n), zc + R * math.sin(k * math.pi / n)) for k in range(n + 1)]
    return pts


cu = bpy.data.curves.new("wall", "CURVE")
cu.dimensions, cu.fill_mode, cu.extrude = "2D", "BOTH", 0.10


def spline(pts):
    s = cu.splines.new("POLY")
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts):
        p.co = (q[0], q[1], 0, 1)
    s.use_cyclic_u = True


spline([(x0, 0), (x1, 0), (x1, zt), (x0, zt)])
niches = []
for l, t, r, b in LAYOUT["niches"]:
    q = (wx(l), wx(r), wz(b), wz(t))
    niches.append(q)
    spline(arch(*q)[::-1])
cu.materials.append(wall.m)
w = C.link(bpy.data.objects.new("wall", cu), room)
w.rotation_euler, w.location = (math.pi / 2, 0, 0), (0, 0.10, 0)

groups = []
for i, (l, r, b, t) in enumerate(niches, 1):
    prof = np.array(arch(l, r, b, t) + [(l, b)])
    ys = np.linspace(0.0, DEPTH, 6)
    P = np.stack([np.column_stack([prof[:, 0], np.full(len(prof), y), prof[:, 1]]) for y in ys])
    C.grid("reveal", P, inner.m, room, smooth=False)
    me = bpy.data.meshes.new("back")
    me.from_pydata([(x, DEPTH, z) for x, z in prof[:-1]], [], [tuple(range(len(prof) - 1))])
    me.materials.append(inner.m)
    C.link(bpy.data.objects.new("back", me), room)
    # carved surround: three stepped rolls, then a sill
    cx = (l + r) / 2
    R = (r - l) / 2
    for off, rad, y in ((0.055, 0.055, -0.01), (0.135, 0.030, 0.0), (0.175, 0.018, 0.0)):
        o = arch(l - off, r + off, b, t + off)[1:]
        C.tube("roll", [(x, y, z) for x, z in o] + [(l - off, y, b)], rad, trim.m, room, res=6, kind="POLY")
    C.box("sill", (r - l + 0.50, 0.34, 0.11), (cx, -0.02, b - 0.055), trim.m, room, 0.02)
    C.box("sill2", (r - l + 0.36, 0.24, 0.06), (cx, -0.0, b - 0.135), trim.m, room, 0.02)
    # one recessed lamp in the vault
    C.lathe("bezel", [(0.115, 0.03), (0.115, 0.0), (0.082, -0.012), (0.075, 0.02)], brass.m, room, 48, (cx, 0.62, t - 0.035))
    C.lathe("lamp", [(0.0, 0.0), (0.078, 0.0)], glow.m if a.lamps == "on" else brass.m, room, 32, (cx, 0.62, t - 0.036))

    coll = bpy.data.collections.new(f"ex{i}")
    sc.collection.children.link(coll)
    if a.n == i or (a.job == "plate" and not a.n):
        O.BUILD[i](coll, a.state if a.n in (0, i) else "a")
        empty = bpy.data.objects.new(f"root{i}", None)
        coll.objects.link(empty)
        for ob in list(coll.objects):
            if ob is not empty and ob.parent is None:
                ob.parent = empty
        empty.location = (cx, (0.50, 0.50, 0.50, 0.50, 0.40)[i - 1], b)
        empty.scale = [(1.05, 1.13, 1.0, 1.03, 1.16)[i - 1]] * 3
    groups.append(coll)
    if a.lamps == "on" and (a.job == "plate" or abs(a.n - i) <= 1):
        tone = LIGHT[a.light]
        sp = bpy.data.lights.new("down", "SPOT")
        sp.energy, sp.color, sp.spot_size, sp.spot_blend, sp.shadow_soft_size = 430, tone, math.radians(84), 0.55, 0.04
        so = C.link(bpy.data.objects.new("down", sp), room)
        so.location, so.rotation_euler = (cx, 0.66, t - 0.07), (math.radians(7), 0, 0)
        so.visible_camera = so.visible_glossy = False
        li = C.area("pic", (cx, -1.0, t + 0.25), (cx, 0.6, (b + t) / 2 - 0.6), (0.5, 0.16), 78, tone, room)
        li.data.spread = math.radians(56)
        li.visible_glossy = True
        lo = C.area("low", (cx, -2.6, b + 1.3), (cx, 0.5, b + 0.75), (0.6, 0.5), 9, tone, room)
        lo.data.spread = math.radians(50)

floor = C.textured("floor", "concrete_floor_worn_001", 0.22, (0.030, 0.034, 0.033), 0.10, 0.006, (0.0, 0.5))
wet = floor.noise(0.75, 7, 0.55)
floor.wire("Roughness", floor.ramp(wet, [(0.36, 0.025), (0.52, 0.075), (0.70, 0.22)]))
floor.set("Coat Weight", 0.6)
floor.set("Coat Roughness", 0.02)
C.box("floor", (x1 - x0, 24, 0.1), (0, -11.95, -0.05), floor.m, room, 0)
C.box("skirting", (x1 - x0, 0.06, 0.16), (0, -0.03, 0.08), trim.m, room, 0.015)

# cold light that is always there, as if from a high window on the left
C.area("moon", (-9, -7, 9), (1.0, 0, 2.0), (4, 3), 900, (0.42, 0.62, 0.78), room)
C.area("fill", (6, -14, 5), (0, 0, 2.0), (6, 4), 420, (0.40, 0.55, 0.62), room)

if a.job == "plate" and LAYOUT.get("figure") is not None:
    # Someone who can only be seen in the wet floor.
    fc = bpy.data.collections.new("figure")
    sc.collection.children.link(fc)
    cloth = C.Mat("shroud", (0.42, 0.42, 0.38), 0.9)
    skin = C.Mat("fskin", (0.50, 0.47, 0.42), 0.6)
    hair = C.Mat("fhair", (0.004, 0.004, 0.004), 0.45)
    fx, fy = wx(a.figure or LAYOUT["figure"]), -0.42
    th = np.linspace(0, math.tau, 240, endpoint=False)[None, :]
    t_ = np.linspace(0, 1, 160)[:, None]
    A = np.interp(t_, [0, .06, .14, .30, .42, .7, 1], [.05, .10, .205, .165, .185, .205, .235])
    B = np.interp(t_, [0, .06, .14, .30, .42, .7, 1], [.05, .07, .110, .100, .120, .150, .175])
    f = 0.035 * t_**1.3 * (np.sin(9 * th + 2 * t_) + 0.5 * np.sin(15 * th + 1))
    P = np.stack(np.broadcast_arrays((A + f) * np.cos(th), (B + f) * np.sin(th), 2.20 * (1 - t_) + 0.10 + 0.10 * t_**6 * (np.sin(7 * th) + np.sin(17 * th + 1))), -1)
    C.grid("dress", P, cloth.m, fc, close_u=True)
    C.ball("head", (0.03, -0.05, 2.40), (0.125, 0.15, 0.175), skin.m, fc, 48, (0.35, 0.12, 0))
    h = np.linspace(0, 1, 60)[:, None]
    rh = np.interp(h, [0, .1, .25, .5, 1], [.02, .125, .150, .150, .06])
    st = 0.012 * np.sin(38 * th + 3 * h) + 0.008 * np.sin(71 * th)
    P = np.stack(np.broadcast_arrays((rh + st) * np.cos(th) + 0.03 * h, (rh * 1.1 + st) * np.sin(th) - 0.05, 2.60 - 0.74 * h + 0.09 * np.sin(11 * th) * h), -1)
    C.grid("hair", P, hair.m, fc, close_u=True)
    for sx in (-1, 1):
        C.tube("arm", [(sx * .17, 0, 2.02), (sx * .235, -0.01, 1.70), (sx * .245, -0.05, 1.32), (sx * .25, -0.07, 1.06)], [.060, .048, .038, .026], cloth.m, fc)
        C.ball("hand", (sx * .25, -0.08, 0.95), (.024, .034, .105), skin.m, fc, 24)
        C.ball("foot", (sx * .09, -0.12, 0.03), (.05, .12, .035), skin.m, fc, 24)
    root = bpy.data.objects.new("froot", None)
    fc.objects.link(root)
    for ob in list(fc.objects):
        if ob is not root:
            ob.parent = root
            ob.visible_camera = ob.visible_shadow = ob.visible_diffuse = False
            ob.visible_transmission = False
    root.location, root.rotation_euler = (fx, fy, 0), (0, 0, 0.12)
    k = C.area("flight", (fx - 0.4, fy - 1.9, 3.1), (fx, fy, 1.5), (0.5, 0.5), 4.5, (0.80, 0.86, 0.80), fc)
    k.data.spread = math.radians(60)
    lc = bpy.data.collections.new("only-figure")
    for ob in fc.objects:
        if ob.type != "EMPTY" and ob.type != "LIGHT":
            lc.objects.link(ob)
    k.light_linking.receiver_collection = lc

# camera: the wall plane maps 1:1 to the frame units
cam = bpy.data.cameras.new("cam")
co = bpy.data.objects.new("cam", cam)
sc.collection.objects.link(co)
sc.camera = co
D, EYE = LAYOUT["distance"], LAYOUT["eye"]
co.location = ((FX + FW / 2 - CX) / UPU, -D, EYE)
co.rotation_euler = (math.pi / 2, 0, 0)
cam.sensor_fit = "HORIZONTAL" if FW >= FH else "VERTICAL"
big = max(FW, FH) / UPU
cam.sensor_width = cam.sensor_height = 36
cam.lens = 36 * D / big
zc = wz(FY + FH / 2)
cam.shift_y = (zc - EYE) / big
cam.clip_end = 200

W, H = FW * a.scale, FH * a.scale
out = pathlib.Path(a.out).resolve()
out.parent.mkdir(parents=True, exist_ok=True)

if a.job == "plate" and not a.n:
    b = tuple(float(v) for v in a.border.split(",")) if a.border else None
    C.render(out, W, H, b)
else:
    l, t, r, b = LAYOUT["dancer"] if a.yaws else LAYOUT["crops"][a.n - 1]
    border = ((l - FX) / FW, (t - FY) / FH, (r - FX) / FW, (b - FY) / FH)
    mine = groups[a.n - 1]
    others = {"object": room.objects, "niche": mine.objects}.get(a.job, [])
    for ob in others:
        if ob.type not in ("LIGHT", "EMPTY"):
            ob.visible_camera = False
    if a.job == "object" and not a.yaws:
        for ob in mine.objects:
            if ob.get("dancer"):
                ob.visible_camera = False
    if a.yaws:
        # turntable of the dancer only
        d = [ob for ob in mine.objects if ob.get("dancer")]
        for ob in mine.objects:
            if ob not in d and ob.type not in ("LIGHT", "EMPTY"):
                ob.is_holdout = True
        piv = bpy.data.objects.new("piv", None)
        mine.objects.link(piv)
        piv.parent, piv.location = d[0].parent, (0, -0.02, 0)
        bpy.context.view_layer.update()
        for ob in d:
            ob.parent = piv
            ob.location.y += 0.02
        for k in range(int(a.yaws)):
            piv.rotation_euler = (0, 0, k * math.tau / int(a.yaws))
            C.render(out.with_name(f"{out.stem}-{k:02d}.png"), W, H, border)
    else:
        C.render(out, W, H, border)
print("DONE", out)
