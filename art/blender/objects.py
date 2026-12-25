"""The five exhibits. Each builder returns nothing and fills its collection.

Local space: x right, z up, the viewer is at -y, the shelf is z = 0.
state "a" is the first visit, state "b" is what you find when you come back.
"""
import math
import pathlib

import bpy
import numpy as np
from common import Mat, ball, box, grid, lathe, link, smoothstep, textured, tube

RNG = np.random.default_rng(7)


def wobble(x, y, seed=0, octaves=4, base=1.0):
    """Cheap smooth 2D noise built from sines, about -1..1."""
    r = np.random.default_rng(seed)
    out = np.zeros(np.broadcast(x, y).shape)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        f = base * 2**o
        for _ in range(3):
            a, p = r.uniform(0, math.tau), r.uniform(0, math.tau)
            out = out + amp * np.sin(f * (x * math.cos(a) + y * math.sin(a)) + p) / 3
        tot += amp * 0.6
        amp *= 0.5
    return out / tot


def puddle(name, coll, mat, cx, cy, rx, ry, seed=1, h=0.012, rough=0.22):
    n, m = 160, 14
    a = np.linspace(0, math.tau, n, endpoint=False)
    edge = 1 + rough * wobble(np.cos(a) * 2, np.sin(a) * 2, seed, 4, 1.0)
    s = np.linspace(0, 1, m)[:, None]
    z = h * np.sqrt(np.clip(1 - s**6, 0, 1))
    P = np.stack([cx + rx * edge * s * np.cos(a), cy + ry * edge * s * np.sin(a), z * np.ones_like(a)], -1)
    return grid(name, P, mat, coll, close_u=True)


def blood_mat(name, fresh):
    m = Mat(name, (0.060, 0.0006, 0.001) if fresh else (0.018, 0.0014, 0.0014), 0.06 if fresh else 0.28)
    m.set("Coat Weight", 0.8 if fresh else 0.3)
    m.set("Coat Roughness", 0.03)
    return m


# ------------------------------------------------------------ 1. Хорио
def shovel(coll, state):
    fresh = state == "b"
    steel = textured("steel", "rusty_metal_02", 0.9, (0.34, 0.33, 0.32), 0.5, 0.01, (0.05, 0.75), metal=0.75)
    n = steel.noise(5.0, 8, 0.62)
    z = steel.pos("Z")
    # blood climbs from the tip; frost lies on what is left
    runs = steel.noise(1.0, 3, 0.5, vec=steel.coords((15.0, 15.0, 1.1)))
    edge = steel.math("ADD", z, steel.math("MULTIPLY", steel.math("SUBTRACT", steel.math("ADD", steel.math("MULTIPLY", n, 0.45), steel.math("MULTIPLY", runs, 0.55)), 0.5), 2.6 if fresh else 2.2))
    blood = steel.ramp(edge, [(0.0, 1.0), (0.62 if fresh else 0.46, 1.0), (0.66 if fresh else 0.50, 0.0), (1.0, 0.0)])
    frost_n = steel.math("ADD", steel.math("MULTIPLY", steel.noise(60.0, 10, 0.8), 0.45), steel.math("MULTIPLY", steel.noise(3.2, 5, 0.6), 0.55))
    frost = steel.ramp(steel.math("ADD", frost_n, steel.math("MULTIPLY", steel.pos("Z"), 0.10)), [(0.575, 0.0), (0.72, 0.50)])
    base = steel.mix(frost, steel.col, (0.42, 0.48, 0.52))
    red = (0.085, 0.0008, 0.0012) if fresh else (0.022, 0.0016, 0.0014)
    steel.wire("Base Color", steel.mix(blood, base, red))
    steel.wire("Roughness", steel.mix(blood, steel.mix(frost, steel.rgh, (0.85,) * 3), (0.07,) * 3 if fresh else (0.25,) * 3))
    steel.wire("Metallic", steel.math("SUBTRACT", 0.8, steel.math("MULTIPLY", steel.math("MAXIMUM", blood, frost), 0.8), True))

    # blade: v 0 at the shoulder, 1 at the tip
    nv, nu = 90, 80
    v = np.linspace(0, 1, nv)[:, None]
    u = np.linspace(-1, 1, nu)[None, :]
    wv = 0.47 * np.where(v < 0.42, 1.0 - 0.05 * (0.42 - v) / 0.42, np.sqrt(np.clip(1 - (np.clip(v - 0.42, 0, 1) / 0.585) ** 2.3, 0, 1)))
    x = u * wv
    zz = 1.30 * (1 - v) + 0.02 * np.abs(u) ** 3 * (v < 0.1)
    y = 0.16 * (np.abs(x) / 0.47) ** 2 * (1 - 0.6 * v) - 0.10 * np.sin(v * math.pi) * 0.6 - 0.05 * v
    y = y + 0.05 * np.exp(-((x / 0.05) ** 2)) * np.clip(1 - v * 1.5, 0, 1) * -1
    y = y + 0.008 * wobble(x * 9, zz * 9, 3)
    blade = grid("blade", np.stack([x, y * np.ones_like(x), zz * np.ones_like(x)], -1), steel.m, coll)
    s = blade.modifiers.new("s", "SOLIDIFY")
    s.thickness, s.offset = 0.022, 0
    # rolled step on the shoulders
    for sx in (-1, 1):
        tube("step", [(sx * 0.10, -0.02, 1.30), (sx * 0.28, 0.06, 1.305), (sx * 0.445, 0.14, 1.295)], 0.022, steel.m, coll)
    tube("socket", [(0, -0.03, 0.92), (0, -0.045, 1.2), (0, -0.02, 1.5), (0, 0.0, 1.92)], [0.02, 0.055, 0.07, 0.068], steel.m, coll)

    wood = textured("shaft", "rough_wood", (1.6, 1.6, 0.5), (0.42, 0.33, 0.25), 0.6, 0.01, (0.1, 0.8))
    stain = wood.ramp(wood.math("ADD", wood.pos("Z"), wood.noise(6.0)), [(0.0, 1.0), (0.80, 0.0)])
    wood.wire("Base Color", wood.mix(stain, wood.col, (0.03, 0.006, 0.005)))
    pts = [(0.01 * math.sin(i * 0.9), 0.006 * math.cos(i), 1.86 + i * 0.235) for i in range(9)]
    tube("handle", pts, [0.058, 0.060, 0.057, 0.055, 0.056, 0.058, 0.060, 0.064, 0.060], wood.m, coll, res=12)

    # icicles and drips on the lower edge
    b = blood_mat("drip", fresh)
    for i, (dx, ln) in enumerate([(-0.20, 0.10), (-0.07, 0.17), (0.11, 0.12)] if fresh else [(-0.09, 0.08)]):
        z0 = 1.30 * (1 - 0.42) - 0.42 + 0.02 * i
        tube("drip", [(dx, -0.10, z0 + 0.05), (dx, -0.115, z0 - ln * 0.6), (dx, -0.115, z0 - ln)], [0.006, 0.010, 0.016], b.m, coll)

    for ob in list(coll.objects):
        ob.rotation_euler = (math.radians(-6), math.radians(9), math.radians(-12))
        ob.location = (-0.30, 0.02, 0.03)

    # stethoscope hung over the shaft
    rubber = Mat("rubber", (0.012, 0.013, 0.015), 0.32)
    chrome = Mat("chrome", (0.75, 0.76, 0.78), 0.16, 1.0)
    fz = rubber.noise(40.0, 8, 0.7)
    rubber.wire("Base Color", rubber.mix(rubber.ramp(fz, [(0.56, 0.0), (0.72, 0.7)]), (0.012, 0.013, 0.015), (0.55, 0.6, 0.64)))
    tx, ty, tz = 0.22, -0.02, 3.18
    left = [(tx - 0.10, ty - 0.09, tz - 0.95), (tx - 0.13, ty - 0.10, tz - 0.5), (tx - 0.10, ty - 0.10, tz - 0.12), (tx - 0.02, ty - 0.03, tz + 0.05), (tx + 0.07, ty - 0.03, tz + 0.02), (tx + 0.16, ty - 0.10, tz - 0.25), (tx + 0.24, ty - 0.13, tz - 0.75), (tx + 0.27, ty - 0.14, tz - 1.15), (tx + 0.23, ty - 0.15, tz - 1.5)]
    tube("steth", left, 0.024, rubber.m, coll)
    ball("chest-ring", (tx + 0.215, ty - 0.17, tz - 1.62), (0.115, 0.032, 0.115), chrome.m, coll)
    ball("chest-face", (tx + 0.215, ty - 0.192, tz - 1.62), (0.088, 0.022, 0.088), Mat("diaphragm", (0.35, 0.36, 0.36), 0.3).m, coll)
    x0, y0, z0 = tx - 0.10, ty - 0.09, tz - 0.95
    ball("yoke", (x0, y0, z0), (0.034, 0.034, 0.05), chrome.m, coll)
    for sx in (-1, 1):
        tube("ear", [(x0, y0, z0), (x0 + sx * 0.05, y0 - 0.01, z0 - 0.12), (x0 + sx * 0.13, y0 - 0.02, z0 - 0.30), (x0 + sx * 0.12, y0 - 0.02, z0 - 0.48), (x0 + sx * 0.045, y0 - 0.03, z0 - 0.55)], 0.013, chrome.m, coll)
        ball("tip", (x0 + sx * 0.035, y0 - 0.03, z0 - 0.555), 0.028, rubber.m, coll)

    pool = blood_mat("pool", fresh)
    if fresh:
        puddle("pool", coll, pool.m, -0.12, -0.16, 0.52, 0.27, 4, 0.014, 0.3)
        puddle("pool2", coll, pool.m, 0.52, -0.30, 0.09, 0.05, 6, 0.008)
    else:
        puddle("pool", coll, pool.m, -0.14, -0.14, 0.40, 0.19, 4, 0.006, 0.35)


# ----------------------------------------------------------- 2. Та хоёр
def knit_hat(coll, mat, loc, rot, seed):
    """A ribbed hat with a folded brim and a burn hole over the left ear."""
    nth, nv, ribs = 1500, 460, 46
    th = np.linspace(0, math.tau, nth, endpoint=False)[None, :]

    def layer(name, prof, rows, amp, hole_at=None):
        s = np.linspace(0, 1, len(prof))
        t = np.linspace(0, 1, nv if hole_at else nv // 2)[:, None]
        r = np.interp(t, s, [p[0] for p in prof])
        z = np.interp(t, s, [p[1] for p in prof])
        for _ in range(14):  # soften the profile
            r[1:-1] = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4
            z[1:-1] = (z[:-2] + 2 * z[1:-1] + z[2:]) / 4
        ph = th * ribs / 2
        rib = np.abs(np.cos(ph)) ** 0.55
        half = np.sin(ph * 2)
        stitch = 0.5 + 0.5 * np.sin(t * rows * math.tau + 2.2 * half)
        k = np.clip(r / 0.36, 0.0, 1) ** 0.8
        d = amp * k * (rib * 1.0 + 0.32 * stitch * rib) + 0.010 * wobble(th * 2, t * 7, seed)
        R = r + d
        P = np.stack([R * np.cos(th), R * np.sin(th), z + 0.012 * wobble(th * 1.5, t * 3, seed + 5)], -1)
        keep = burn = None
        if hole_at:
            # -y is the face, +x the hat's left ear
            q = P - np.array(hole_at)
            dist = np.sqrt((q**2).sum(-1)) + 0.012 * wobble(th * 60, t * 60, 11)
            keep = dist > 0.058
            burn = 1 - smoothstep(0.055, 0.135, dist)
        ob = grid(name, P, mat, coll, close_u=True, keep=keep, attrs={"burn": burn if burn is not None else np.zeros(P.shape[:2])})
        sol = ob.modifiers.new("s", "SOLIDIFY")
        sol.thickness, sol.offset = 0.012, -1
        ob.location, ob.rotation_euler = loc, rot
        return ob

    a = math.radians(-26)
    hole = (0.435 * math.cos(a), 0.435 * math.sin(a), 0.40)
    layer("hat", [(0.375, 0.0), (0.392, 0.15), (0.40, 0.32), (0.393, 0.45), (0.372, 0.56), (0.332, 0.665), (0.272, 0.755), (0.196, 0.820), (0.108, 0.858), (0.012, 0.870)], 46, 0.026, hole)
    layer("brim", [(0.40, -0.02), (0.432, 0.0), (0.440, 0.13), (0.436, 0.265), (0.405, 0.285)], 17, 0.030)


def wool(name, col, wet=False):
    m = Mat(name, col, 0.9 if not wet else 0.55)
    m.set("Sheen Weight", 0.03)
    m.set("Sheen Roughness", 0.4)
    m.b.inputs["Sheen Tint"].default_value = (*[min(1, c * 3 + 0.1) for c in col], 1)
    f = m.noise(90.0, 4, 0.6)
    base = m.mix(m.ramp(f, [(0.3, 0.0), (0.7, 1.0)]), tuple(c * 0.72 for c in col), tuple(min(1, c * 1.15) for c in col))
    if wet:  # ice crystals caught in the yarn
        fr = m.ramp(m.math("ADD", m.noise(38.0, 10, 0.8), m.math("MULTIPLY", m.noise(4.0), 0.35)), [(0.74, 0.0), (0.88, 0.7)])
        base = m.mix(fr, base, (0.30, 0.36, 0.42))
    base = m.mix(m.attr("burn"), base, (0.006, 0.005, 0.005))
    m.wire("Base Color", base)
    m.wire("Normal", m.bump(m.noise(160.0, 3, 0.7), 0.35, 0.006))
    return m


def hats(coll, state):
    wood = textured("block", "rough_wood", 0.9, (0.34, 0.27, 0.21), 0.3, 0.004, (0.1, 0.7))
    chest = textured("chest", "wood_cabinet_worn_long", 0.55, (0.17, 0.155, 0.15), 0.6, 0.012, (0.05, 0.8))
    iron = textured("iron", "rust_coarse_01", 1.2, (0.22, 0.18, 0.15), 0.6, 0.01, (0.1, 0.7), metal=0.7)
    H = 1.12
    box("chest", (1.74, 0.80, H - 0.14), (0, 0.04, (H - 0.14) / 2), chest.m, coll, 0.018)
    box("lid", (1.82, 0.88, 0.14), (0, 0.04, H - 0.07), chest.m, coll, 0.03)
    for sx in (-1, 1):
        for z in (0.09, H - 0.24):
            box("corner", (0.17, 0.012, 0.17), (sx * 0.79, -0.366, z), iron.m, coll, 0.006)
    box("plate", (0.20, 0.014, 0.24), (0, -0.368, H - 0.30), iron.m, coll, 0.03)
    tube("ring", [(0.07 * math.cos(a), -0.39 - 0.012 * math.sin(a), H - 0.36 + 0.07 * math.sin(a)) for a in np.linspace(0, math.tau, 16, endpoint=False)], 0.011, iron.m, coll, cyclic=True)

    bright = wool("wool-a", (0.105, 0.0006, 0.0010))
    icy = wool("wool-b", (0.040, 0.0007, 0.0014), wet=True)
    order = [bright, icy] if state == "a" else [icy, bright]
    for i, (sx, mat) in enumerate(zip((-1, 1), order)):
        x, y = sx * 0.462, -0.02 + 0.05 * i
        yaw = math.radians(-20 if sx < 0 else -26)
        lathe("stand", [(0.0, 0.0), (0.21, 0.0), (0.215, 0.03), (0.19, 0.055), (0.075, 0.075), (0.062, 0.12), (0.085, 0.24), (0.10, 0.34)], wood.m, coll, loc=(x, y, H))
        ball("head", (x, y, H + 0.67), (0.335, 0.375, 0.45), wood.m, coll, 96, (0, 0, yaw))
        ball("jaw", (x + 0.03 * math.sin(yaw), y - 0.06, H + 0.52), (0.235, 0.26, 0.27), wood.m, coll, 64, (0, 0, yaw))
        knit_hat(coll, mat.m, (x, y, H + 0.70), (math.radians(4), math.radians(1.5 * sx), yaw), 21 + i)


# -------------------------------------------------------- 3. Дулаан дээл
def deel(coll, state):
    iron = textured("hook", "rust_coarse_01", 1.0, (0.25, 0.22, 0.2), 0.5, 0.01, (0.05, 0.6), metal=0.8)
    zt = 4.00
    box("peg-plate", (0.16, 0.03, 0.34), (0, 0.50, zt + 0.02), iron.m, coll, 0.012)
    tube("peg", [(0, 0.50, zt + 0.02), (0, 0.30, zt - 0.02), (0, 0.12, zt - 0.05), (0, 0.05, zt + 0.02), (0, 0.045, zt + 0.12)], [0.028, 0.026, 0.024, 0.022, 0.030], iron.m, coll)
    water = Mat("water", (0.006, 0.008, 0.009), 0.015)
    water.set("Coat Weight", 1.0)
    water.set("Coat Roughness", 0.01)
    if state == "b":
        puddle("puddle", coll, water.m, 0.02, -0.02, 0.62, 0.30, 12, 0.012, 0.30)
        for x, y, r, s in ((0.66, -0.26, 0.07, 3), (-0.60, -0.30, 0.10, 5), (0.24, -0.41, 0.05, 8)):
            puddle("drop", coll, water.m, x, y, r, r * 0.6, s, 0.007)
        return
    puddle("puddle", coll, water.m, 0.12, -0.06, 0.20, 0.09, 12, 0.008, 0.3)

    L = 3.24  # collar to hem
    z0 = zt - 0.27
    silk = textured("silk", "quatrefoil_jacquard_fabric", 1.5, (0.16, 0.24, 0.62), 0.25, 0.004, (0.0, 0.62))
    silk.set("Sheen Weight", 0.5)
    silk.set("Sheen Roughness", 0.35)
    grey = silk.node("ShaderNodeRGBToBW")
    silk.link(silk.image(silk.b and __import__("common").TEX / "quatrefoil_jacquard_fabric" / "Diffuse.jpg", silk.vec), grey.inputs[0])
    pat = silk.ramp(grey.outputs[0], [(0.05, (0.0035, 0.009, 0.015)), (0.22, (0.012, 0.025, 0.036))])
    damp = silk.ramp(silk.math("ADD", silk.math("MULTIPLY", silk.pos("Z"), 0.8), silk.noise(3.0)), [(0.55, 0.35), (1.25, 1.0)])
    silk.wire("Base Color", silk.mix(1.0, pat, damp, "MULTIPLY"))
    trim = textured("trim", "quatrefoil_jacquard_fabric", 3.0, (0.5, 0.5, 0.5), 0.3, 0.003, (0.1, 0.5))
    trim.wire("Base Color", trim.ramp(trim.noise(30.0), [(0.3, (0.17, 0.105, 0.035)), (0.7, (0.30, 0.19, 0.07))]))
    trim.set("Metallic", 0.35)
    lining = Mat("lining", (0.05, 0.042, 0.035), 0.95)

    T = [0, 0.03, 0.075, 0.13, 0.22, 0.38, 0.60, 0.82, 1.0]
    A = [0.135, 0.165, 0.27, 0.375, 0.43, 0.46, 0.53, 0.60, 0.65]
    B = [0.10, 0.115, 0.135, 0.150, 0.165, 0.175, 0.195, 0.215, 0.23]

    def body(th, t, off=0.0):
        a, b = np.interp(t, T, A), np.interp(t, T, B)
        ct, st = np.cos(th), np.sin(th)
        amp = 0.062 * np.clip((t - 0.10) / 0.9, 0, 1) ** 1.15
        fold = np.sin(11 * th + 1.8 * np.sin(2 * th + 0.7) + 0.9 * t) + 0.55 * np.sin(17 * th + 2.1 + 1.5 * np.sin(3 * t))
        # cloth pulled towards the hook leaves diagonal creases on the chest
        crease = 0.012 * np.sin(26 * (np.abs(ct) * 0.55 - t * 0.9)) * np.exp(-(((t - 0.16) / 0.11) ** 2))
        k = 1 + off
        sq = np.sign(ct) * np.abs(ct) ** 0.80
        x = (a + amp * fold * 0.55) * sq * k + 0.02 * np.sin(3 * t + 1) * t
        y = (b + amp * fold + crease) * st * k - 0.02 * np.sin(4 * t)
        y = y - off * np.sign(st) * 0.1
        z = z0 - L * t + 0.02 * np.sin(5 * th) * t**4 + 0.055 * np.abs(ct) ** 2 * smoothstep(0.16, 0.0, t)
        return np.stack(np.broadcast_arrays(x, y, z), -1)

    th = np.linspace(0, math.tau, 900, endpoint=False)[None, :]
    t = np.linspace(0.005, 1, 420)[:, None]
    ob = grid("coat", body(-th, t), silk.m, coll, close_u=True)
    s = ob.modifiers.new("s", "SOLIDIFY")
    s.thickness, s.offset = 0.016, -1
    ob.data.materials.append(lining.m)
    s.material_offset = 1

    def ribbon(path, w, mat, off=0.085):
        """Band that follows the cloth. path: (theta, t) points."""
        p = np.array(path, dtype=float)
        s_ = np.linspace(0, len(p) - 1, 260)
        q = np.stack([np.interp(s_, range(len(p)), p[:, 0]), np.interp(s_, range(len(p)), p[:, 1])], -1)
        for _ in range(40):
            q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
        d = np.gradient(q, axis=0)
        sc = np.array([0.42, L])
        dn = d * sc
        nrm = np.stack([-dn[:, 1], dn[:, 0]], -1)
        nrm /= np.linalg.norm(nrm, axis=1)[:, None] + 1e-9
        k = np.linspace(-w / 2, w / 2, 9)
        Q = q[:, None, :] + nrm[:, None, :] * k[None, :, None] / sc
        o = grid("band", body(Q[..., 0], Q[..., 1], off), mat, coll)
        so = o.modifiers.new("s", "SOLIDIFY")
        so.thickness, so.offset = 0.012, 0

    front = -math.pi / 2
    # the flap: from the throat, across the chest to the wearer's right, then down
    ribbon([(front + 0.05, 0.028), (front - 0.10, 0.075), (front - 0.42, 0.135), (front - 0.80, 0.185), (front - 1.02, 0.25), (front - 1.06, 0.42), (front - 1.05, 0.7), (front - 1.04, 0.985)], 0.075, trim.m)
    ribbon([(front + 0.05, 0.052), (front - 0.10, 0.099), (front - 0.40, 0.160), (front - 0.74, 0.212), (front - 0.93, 0.27), (front - 0.965, 0.42), (front - 0.955, 0.7), (front - 0.95, 0.96)], 0.022, trim.m)
    ribbon([(front - 1.04, 0.978), (front - 0.4, 0.978), (front + 0.4, 0.978), (front + 1.2, 0.978)], 0.075, trim.m)
    # standing collar
    a = np.linspace(0, math.tau, 200, endpoint=False)[None, :]
    h = np.linspace(0, 1, 14)[:, None]
    gap = 0.012 * np.exp(-(((a - 1.5 * math.pi) / 0.25) ** 2))
    P = np.stack(np.broadcast_arrays((0.145 + 0.012 * h) * np.cos(a), (0.115 + 0.01 * h - gap * 3) * np.sin(a), z0 - 0.03 + 0.15 * h - 0.05 * h * np.exp(-(((a - 1.5 * math.pi) / 0.7) ** 2)) + 0.02 * np.cos(a) ** 2), -1)
    c = grid("collar", P, trim.m, coll, close_u=True)
    c.modifiers.new("s", "SOLIDIFY").thickness = 0.02
    tube("loop", [(-0.04, 0.10, z0 + 0.08), (-0.03, 0.08, zt - 0.01), (0, 0.075, zt + 0.0), (0.03, 0.08, zt - 0.01), (0.04, 0.10, z0 + 0.08)], 0.008, trim.m, coll)
    # knot buttons
    for ang, tt in ((front + 0.0, 0.045), (front - 0.40, 0.142), (front - 0.98, 0.232), (front - 1.02, 0.33)):
        q = body(np.array([[ang]]), np.array([[tt]]), 0.12)[0, 0]
        ball("button", tuple(q + np.array([0, -0.008, 0])), 0.026, trim.m, coll, 24)
        q2 = body(np.array([[ang + 0.16]]), np.array([[tt + 0.004]]), 0.10)[0, 0]
        tube("frog", [tuple(q), tuple(q2)], 0.008, trim.m, coll, kind="POLY")

    # sleeves hang close to the body
    for sx in (-1, 1):
        n, m = 300, 120
        s_ = np.linspace(0, 1, n)[:, None]
        ph = np.linspace(0, math.tau, m, endpoint=False)[None, :]
        cx = sx * np.interp(s_, [0, 0.08, 0.2, 0.55, 1], [0.27, 0.40, 0.505, 0.60, 0.625])
        cy = np.interp(s_, [0, 0.3, 0.7, 1], [0.0, -0.03, -0.05, -0.06])
        cz = z0 - 0.20 - np.interp(s_, [0, 0.08, 0.2, 1], [0, 0.09, 0.32, 2.02])
        for arr in (cx, cy, cz):
            for _ in range(60):
                arr[1:-1] = (arr[:-2] + 2 * arr[1:-1] + arr[2:]) / 4
        rad = np.interp(s_, [0, 0.1, 0.5, 0.86, 0.87, 1.0], [0.14, 0.165, 0.15, 0.135, 0.15, 0.17])
        wr = 0.016 * np.sin(30 * s_ + 2.0 * np.sin(ph + sx) + 1.2 * np.cos(2 * ph)) * np.exp(-(((s_ - 0.50) / 0.2) ** 2))
        wr = wr + 0.018 * np.sin(4 * ph + 5 * s_ + sx) + 0.008 * wobble(ph * 2, s_ * 14, 31 + sx)
        r = rad + wr
        P = np.stack(np.broadcast_arrays(cx + r * np.cos(ph), cy + r * 0.72 * np.sin(ph), cz + 0.25 * r * np.cos(ph) * -sx * smoothstep(0.25, 0.0, s_)), -1)
        cut = int(n * 0.865)
        o = grid("sleeve", P[: cut + 1], silk.m, coll, close_u=True)
        o.modifiers.new("s", "SOLIDIFY").thickness = 0.014
        o = grid("cuff", P[cut:], trim.m, coll, close_u=True)
        o.modifiers.new("s", "SOLIDIFY").thickness = 0.02


# ----------------------------------------------------- 4. Хөгжимт хайрцаг
def dancer(coll, yaw, z=0.0):
    p = Mat("porcelain", (0.46, 0.42, 0.36), 0.25)
    p.set("Subsurface Weight", 0.25)
    p.b.inputs["Subsurface Radius"].default_value = (0.05, 0.02, 0.01)
    p.set("Coat Weight", 0.6)
    crack = p.node("ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE")
    crack.inputs["Scale"].default_value = 9
    p.link(p.coords(), crack.inputs["Vector"])
    p.wire("Base Color", p.mix(p.ramp(crack.outputs[0], [(0.0, 1.0), (0.012, 0.0)]), (0.46, 0.42, 0.36), (0.10, 0.07, 0.05)))
    hair = Mat("hair", (0.02, 0.012, 0.008), 0.35)
    before = set(coll.objects)
    lean = 0.0
    tube("leg", [(0, 0, 0.02), (0.004, 0, 0.12), (0.012, 0.0, 0.25), (0.006, 0, 0.36), (0.0, 0, 0.50)], [0.012, 0.020, 0.030, 0.028, 0.042], p.m, coll)
    # the other foot rests on the knee
    tube("leg2", [(0.0, 0, 0.50), (0.09, -0.03, 0.44), (0.155, -0.05, 0.375), (0.10, -0.035, 0.29), (0.03, -0.02, 0.235)], [0.042, 0.036, 0.027, 0.024, 0.012], p.m, coll)
    tube("torso", [(0, 0, 0.48), (0, 0.0, 0.55), (0, -0.004, 0.62), (0, -0.006, 0.70), (0, 0.0, 0.755), (0, 0.0, 0.80), (0, -0.004, 0.84)], [0.062, 0.052, 0.045, 0.060, 0.050, 0.020, 0.020], p.m, coll)
    ball("head", (0, -0.008, 0.90), (0.046, 0.052, 0.060), p.m, coll, 48)
    ball("hair", (0, 0.012, 0.915), (0.050, 0.050, 0.055), hair.m, coll, 48)
    ball("bun", (0, 0.050, 0.955), 0.026, hair.m, coll, 32)
    ball("nose", (0, -0.060, 0.895), (0.006, 0.010, 0.010), p.m, coll, 16)
    dark = Mat("eye", (0.01, 0.008, 0.006), 0.3)
    for sx in (-1, 1):
        ball("eye", (sx * 0.017, -0.0545, 0.906), (0.0085, 0.004, 0.005), dark.m, coll, 16)
        tube("arm", [(sx * 0.055, 0, 0.745), (sx * 0.125, -0.02, 0.80), (sx * 0.135, -0.04, 0.92), (sx * 0.075, -0.05, 1.02), (sx * 0.020, -0.05, 1.055)], [0.018, 0.016, 0.014, 0.011, 0.007], p.m, coll)
    ball("mouth", (0, -0.0565, 0.873), (0.010, 0.004, 0.003), Mat("lip", (0.35, 0.02, 0.02), 0.3).m, coll, 16)
    # tutu
    lace = Mat("lace", (0.58, 0.50, 0.42), 0.85)
    lace.set("Subsurface Weight", 0.3)
    a = np.linspace(0, math.tau, 720, endpoint=False)[None, :]
    for i, (r1, dz) in enumerate(((0.235, 0.0), (0.225, -0.018), (0.205, -0.034))):
        s = np.linspace(0, 1, 24)[:, None]
        r = 0.045 + (r1 - 0.045) * s
        z_ = 0.535 + dz * s - 0.03 * s**2 + 0.016 * s**1.4 * np.sin(26 * a + i * 2) + 0.006 * s * np.sin(61 * a + i)
        P = np.stack(np.broadcast_arrays(r * np.cos(a), r * np.sin(a), z_), -1)
        grid("tutu", P, lace.m, coll, close_u=True)
    for ob in set(coll.objects) - before:
        x, y, _ = ob.location
        ob.location = (x * math.cos(yaw) - y * math.sin(yaw), x * math.sin(yaw) + y * math.cos(yaw), ob.location.z + z)
        ob.rotation_euler = (0, 0, yaw)


def vine(coll, mat, w, h, place, seed):
    """Gilded branches with small blossoms, drawn on a panel w x h."""
    r = np.random.default_rng(seed)
    for sx in (-1, 1):
        p, d = np.array([sx * w * 0.46, -h * 0.36]), np.array([-sx * 0.9, 0.55])
        pts = [p.copy()]
        for i in range(16):
            d = d + r.normal(0, 0.28, 2) + np.array([-sx * 0.05, -pts[-1][1] * 1.4])
            d /= np.linalg.norm(d)
            p = p + d * w * 0.034
            pts.append(p.copy())
        tube("vine", [place(*q) for q in pts], np.linspace(0.0085, 0.0035, len(pts)), mat, coll, res=2)
        for i in range(2, len(pts), 2):
            q, side = pts[i], (-1) ** (i // 2)
            nrm = np.array([-(pts[i] - pts[i - 1])[1], (pts[i] - pts[i - 1])[0]])
            nrm = nrm / np.linalg.norm(nrm) * side
            c = q + nrm * r.uniform(0.025, 0.05)
            tube("twig", [place(*q), place(*c)], 0.0030, mat, coll, res=1, kind="POLY")
            for k in range(5):
                a = k * math.tau / 5 + r.uniform(0, 1)
                o = place(c[0] + 0.018 * math.cos(a), c[1] + 0.018 * math.sin(a))
                ball("petal", o, 0.0125, mat, coll, 10)


def musicbox(coll, state, yaw=None):
    # a small round table under a heavy cloth
    cloth = textured("cloth", "quatrefoil_jacquard_fabric", 2.2, (0.10, 0.13, 0.11), 0.25, 0.004, (0.25, 0.7))
    cloth.wire("Base Color", cloth.mix(cloth.noise(3.0), (0.0035, 0.007, 0.0058), (0.010, 0.016, 0.013)))
    cloth.set("Sheen Weight", 0.10)
    H = 1.42
    a_ = np.linspace(0, math.tau, 900, endpoint=False)[None, :]
    q = np.linspace(0, 1, 260)[:, None]
    rr = np.interp(q, [0, 0.27, 0.30, 0.34, 1.0], [0.0, 0.66, 0.69, 0.70, 0.76])
    zz = np.interp(q, [0, 0.27, 0.30, 0.34, 1.0], [H, H, H - 0.012, H - 0.07, 0.015])
    k_ = smoothstep(0.30, 0.75, q)
    fd = 0.052 * k_ * (np.sin(13 * a_ + 1.6 * np.sin(2 * a_)) + 0.45 * np.sin(23 * a_ + 1.0 + 2 * q))
    P = np.stack(np.broadcast_arrays((rr + fd) * np.cos(a_), (rr * 0.66 + fd * 0.7) * np.sin(a_), zz + 0.0 * a_), -1)
    grid("cloth", P[1:], cloth.m, coll, close_u=True)
    lac = textured("lacquer", "lacquered_cherry_wood", 0.7, (0.06, 0.045, 0.040), 0.1, 0.002, (0.02, 0.30), coat=1.0)
    gold = Mat("gold", (0.70, 0.46, 0.18), 0.42, 0.75)
    velvet = Mat("velvet", (0.16, 0.006, 0.012), 0.95)
    velvet.set("Sheen Weight", 0.8)
    W, D, B = 1.22, 0.72, 0.44
    z0 = H + 0.05
    for sx in (-1, 1):
        for y in (-D / 2 + 0.08, D / 2 - 0.08):
            ball("foot", (sx * (W / 2 - 0.09), y, H + 0.03), (0.045, 0.045, 0.035), gold.m, coll, 24)
    th = 0.045
    box("bottom", (W, D, th), (0, 0, z0 + th / 2), lac.m, coll, 0.014)
    box("front", (W, th, B), (0, -D / 2 + th / 2, z0 + B / 2), lac.m, coll, 0.014)
    box("back", (W, th, B), (0, D / 2 - th / 2, z0 + B / 2), lac.m, coll, 0.014)
    for sx in (-1, 1):
        box("side", (th, D, B), (sx * (W / 2 - th / 2), 0, z0 + B / 2), lac.m, coll, 0.014)
    box("tray", (W - 2 * th, D - 2 * th, 0.03), (0, 0, z0 + B - 0.07), velvet.m, coll, 0.004)
    for z in (z0 + 0.035, z0 + B - 0.035):
        box("line", (W - 0.06, 0.004, 0.006), (0, -D / 2 - 0.001, z), gold.m, coll, 0)
    for sx in (-1, 1):
        box("line", (0.006, 0.004, B - 0.076), (sx * (W / 2 - 0.033), -D / 2 - 0.001, z0 + B / 2), gold.m, coll, 0)
    vine(coll, gold.m, W - 0.10, B, lambda x, z: (x, -D / 2 - 0.003, z0 + B / 2 + z), 5)
    # lid, open a little past upright, with a clouded mirror
    tilt = math.radians(14)
    py, pz = D / 2 - 0.01, z0 + B
    LH = 0.80

    def on_lid(x, h, out=0.0):
        return (x, py + h * math.sin(tilt) - out * math.cos(tilt), pz + h * math.cos(tilt) + out * math.sin(tilt))

    box("lid", (W, 0.06, LH), on_lid(0, LH / 2, -0.03), lac.m, coll, 0.016, (-tilt, 0, 0))
    mir = Mat("mirror", (0.62, 0.64, 0.62), 0.05, 1.0)
    sp = mir.ramp(mir.noise(9.0, 10, 0.75), [(0.40, (0.20, 0.21, 0.20)), (0.58, (0.012, 0.011, 0.010))])
    mir.wire("Base Color", sp)
    mir.wire("Roughness", mir.ramp(mir.noise(9.0, 10, 0.75), [(0.40, 0.10), (0.60, 0.6)]))
    box("mirror", (W - 0.24, 0.006, LH - 0.22), on_lid(0, LH / 2, 0.004), mir.m, coll, 0, (-tilt, 0, 0))
    for h, w_ in ((0.10, W - 0.22), (LH - 0.10, W - 0.22)):
        box("rim", (w_, 0.014, 0.014), on_lid(0, h, 0.006), gold.m, coll, 0.004, (-tilt, 0, 0))
    for sx in (-1, 1):
        box("rim", (0.014, 0.014, LH - 0.19), on_lid(sx * (W / 2 - 0.115), LH / 2, 0.006), gold.m, coll, 0.004, (-tilt, 0, 0))
    # winding key
    kx, kz = W / 2 + 0.02, z0 + 0.20
    tube("key-stem", [(kx - 0.02, -0.10, kz), (kx + 0.13, -0.10, kz)], 0.014, gold.m, coll, kind="POLY")
    for s in (-1, 1):
        tube("key-wing", [(kx + 0.13 + 0.040 * (1 - math.cos(a)), -0.10 - 0.02 * s, kz + s * (0.045 + 0.045 * math.sin(a))) for a in np.linspace(0, math.tau, 14, endpoint=False)], 0.011, gold.m, coll, cyclic=True)
    lathe("stage", [(0.0, 0.0), (0.12, 0.0), (0.12, 0.02), (0.10, 0.03), (0.0, 0.03)], gold.m, coll, loc=(0, -0.02, z0 + B - 0.055))
    before = set(coll.objects)
    if yaw is None:
        yaw = math.radians(205) if state == "a" else 0.0
    dancer(coll, yaw, 0)
    for ob in set(coll.objects) - before:
        ob.scale = [v * 1.22 for v in ob.scale]
        ob.location = (ob.location.x * 1.22, ob.location.y * 1.22 - 0.02, ob.location.z * 1.22 + z0 + B - 0.035)
        ob["dancer"] = 1


# ------------------------------------------------------- 5. Шүүгээ зарна
def flower(coll, mat, cx, cz, R, frame):
    """Carved blossom with leaves, in relief."""

    def petals(n, r, s, lift, off):
        for k in range(n):
            a = off + k * math.tau / n
            x, z = cx + r * math.cos(a), cz + r * math.sin(a)
            o = ball("petal", frame(x, z, lift), s, mat, coll, 28)
            o.rotation_euler = (0, -a, frame.yaw)

    petals(8, R * 0.62, (R * 0.40, R * 0.16, R * 0.23), 0.000, 0.0)
    petals(8, R * 0.42, (R * 0.30, R * 0.15, R * 0.17), 0.012, math.pi / 8)
    petals(5, R * 0.20, (R * 0.17, R * 0.13, R * 0.12), 0.024, 0.3)
    ball("heart", frame(cx, cz, 0.03), (R * 0.12, R * 0.12, R * 0.12), mat, coll, 24)


class Leaf:
    """Coordinates on a hinged door: x along the door, z up, out towards the viewer."""

    def __init__(self, hx, hy, w, side, ang):
        self.hx, self.hy, self.w, self.side = hx, hy, w, side
        self.yaw = ang if side < 0 else -ang
        self.yaw = -self.yaw

    def __call__(self, x, z, out=0.0):
        # x runs 0 (hinge) .. w (meeting edge)
        dx = -self.side * x
        c, s = math.cos(self.yaw), math.sin(self.yaw)
        return (self.hx + dx * c + out * s, self.hy + dx * s - out * c, z)


def wardrobe(coll, state):
    wood = textured("cab", "dark_wood", (0.55, 0.55, 0.55), (0.30, 0.25, 0.20), 0.35, 0.006, (0.05, 0.60), coat=0.25)
    # grain should run upwards
    wood.nt.nodes[[n.name for n in wood.nt.nodes if n.type == "MAPPING"][0]].inputs["Rotation"].default_value = (0, math.pi / 2, 0)
    black = Mat("inside", (0.0022, 0.002, 0.002), 1.0)
    brass = Mat("brass", (0.45, 0.29, 0.10), 0.34, 1.0)
    W, D, Z0, ZT = 1.60, 0.76, 0.24, 3.30
    y0 = -D / 2 + 0.06
    for sx in (-1, 1):
        box("side", (0.06, D, ZT - Z0), (sx * (W / 2 - 0.03), 0.06, (ZT + Z0) / 2), wood.m, coll, 0.01)
        for y in (y0 + 0.07, y0 + D - 0.08):
            lathe("foot", [(0.0, 0.0), (0.05, 0.0), (0.075, 0.05), (0.085, 0.11), (0.06, 0.17), (0.075, 0.20), (0.075, Z0)], wood.m, coll, 48, (sx * (W / 2 - 0.09), y, 0))
    box("back", (W, 0.03, ZT - Z0), (0, 0.06 + D / 2, (ZT + Z0) / 2), black.m, coll, 0)
    box("floor", (W, D, 0.06), (0, 0.06, Z0 + 0.03), wood.m, coll, 0.01)
    box("inner", (W - 0.13, D - 0.06, 0.004), (0, 0.08, Z0 + 0.064), black.m, coll, 0)
    for sx in (-1, 1):
        box("innerside", (0.004, D - 0.05, ZT - Z0), (sx * (W / 2 - 0.063), 0.08, (ZT + Z0) / 2), black.m, coll, 0)
    box("top", (W + 0.02, D + 0.02, 0.06), (0, 0.06, ZT), wood.m, coll, 0.01)
    box("plinth", (W + 0.03, 0.05, 0.14), (0, y0 - 0.005, Z0 + 0.05), wood.m, coll, 0.012)
    box("cornice1", (W + 0.10, D + 0.08, 0.07), (0, 0.04, ZT + 0.06), wood.m, coll, 0.022)
    box("cornice2", (W + 0.20, D + 0.14, 0.05), (0, 0.02, ZT + 0.12), wood.m, coll, 0.018)
    # arched crest with a carved blossom
    n, m = 80, 10
    x = np.linspace(-1, 1, n)[None, :]
    s = np.linspace(0, 1, m)[:, None]
    top = 0.10 + 0.24 * np.cos(x * math.pi / 2) ** 1.3
    P = np.stack(np.broadcast_arrays(x * (W / 2 + 0.04), np.full_like(x, y0 - 0.02), ZT + 0.14 + s * top), -1)
    c = grid("crest", P, wood.m, coll)
    c.modifiers.new("s", "SOLIDIFY").thickness = 0.06
    tube("crest-rim", [(a * (W / 2 + 0.04), y0 - 0.05, ZT + 0.14 + 0.10 + 0.24 * math.cos(a * math.pi / 2) ** 1.3) for a in np.linspace(-1, 1, 24)], 0.024, wood.m, coll)

    class Flat:
        yaw = 0.0

        def __call__(self, x, z, out=0.0):
            return (x, y0 - 0.055 - out, z)

    flower(coll, wood.m, 0, ZT + 0.30, 0.13, Flat())
    for sx in (-1, 1):
        ball("leaf", (sx * 0.27, y0 - 0.055, ZT + 0.255), (0.13, 0.02, 0.040), wood.m, coll, 28, (0, sx * 0.25, 0))
        ball("leaf", (sx * 0.46, y0 - 0.055, ZT + 0.215), (0.10, 0.018, 0.030), wood.m, coll, 28, (0, sx * 0.35, 0))

    zb, zt = Z0 + 0.13, ZT - 0.04
    dw = W / 2 - 0.035
    for side in (-1, 1):
        ang = 0.0
        if side > 0:
            ang = math.radians(15 if state == "a" else 34)
        leaf = Leaf(side * (W / 2 - 0.03), y0, dw, side, ang)
        yaw = leaf.yaw
        cxy = lambda x, z, out=0.0, lf=leaf: lf(x, z, out)
        box("door", (dw, 0.05, zt - zb), cxy(dw / 2, (zb + zt) / 2, 0.0), wood.m, coll, 0.01, (0, 0, yaw))
        # stiles and rails
        for xx in (0.055, dw - 0.055):
            box("stile", (0.11, 0.03, zt - zb), cxy(xx, (zb + zt) / 2, 0.035), wood.m, coll, 0.010, (0, 0, yaw))
        for zz, hh in ((zb + 0.07, 0.14), (zt - 0.07, 0.14), (zb + 1.04, 0.11)):
            box("rail", (dw - 0.2, 0.03, hh), cxy(dw / 2, zz, 0.035), wood.m, coll, 0.010, (0, 0, yaw))
        box("panel", (dw - 0.30, 0.03, 0.74), cxy(dw / 2, zb + 0.565, 0.026), wood.m, coll, 0.03, (0, 0, yaw))
        zc = (zb + 1.10 + zt - 0.14) / 2
        flower(coll, wood.m, dw / 2, zc + 0.26, 0.27, leaf)
        stem = [(dw / 2, zc + 0.05), (dw / 2 + 0.05, zc - 0.18), (dw / 2 - 0.03, zc - 0.40), (dw / 2 + 0.01, zc - 0.62)]
        tube("stem", [leaf(a, b, 0.035) for a, b in stem], [0.013, 0.016, 0.017, 0.013], wood.m, coll)
        for dx, dz, a, s_ in ((0.10, -0.12, 0.7, 0.10), (-0.10, -0.24, -0.7, 0.11), (0.10, -0.40, 0.8, 0.10), (-0.10, -0.52, -0.8, 0.09), (-0.09, -0.03, -0.9, 0.07)):
            o = ball("leaf", leaf(dw / 2 + dx, zc + dz, 0.03), (s_, 0.020, 0.036), wood.m, coll, 28)
            o.rotation_euler = (0, -a, yaw)
        for dx, dz in ((-0.17, 0.60), (0.17, 0.60), (0.18, -0.66), (-0.18, -0.66)):
            ball("dot", leaf(dw / 2 + dx, zc + dz, 0.03), 0.028, wood.m, coll, 20)
        ball("knob", leaf(dw - 0.055, zb + 1.33, 0.085), 0.032, brass.m, coll, 28)
        lathe("rose", [(0.0, 0.0), (0.045, 0.0), (0.045, 0.01), (0.0, 0.012)], brass.m, coll, 32, leaf(dw - 0.055, zb + 1.33, 0.05)).rotation_euler = (math.pi / 2, 0, yaw)

    if state == "b":  # someone is holding the door from inside
        skin = Mat("skin", (0.115, 0.105, 0.092), 0.55)
        skin.set("Subsurface Weight", 0.2)
        nail = Mat("nail", (0.10, 0.07, 0.07), 0.3)
        leaf = Leaf(W / 2 - 0.03, y0, dw, 1, math.radians(34))
        for i, z in enumerate((1.66, 1.715, 1.768, 1.815)):
            ln = (0.085, 0.105, 0.10, 0.078)[i]
            a = leaf(dw + 0.012, z - 0.006, -0.075)
            b = leaf(dw + 0.026, z, 0.0)
            c_ = leaf(dw + 0.012, z + 0.003, 0.050)
            d_ = leaf(dw - ln * 0.62, z - 0.004, 0.064)
            tube("finger", [a, b, c_, d_], [0.021, 0.023, 0.021, 0.015], skin.m, coll)
            ball("nail", leaf(dw - ln * 0.55, z - 0.003, 0.077), (0.017, 0.006, 0.011), nail.m, coll, 16, (0, 0, leaf.yaw))


# ------------------------------------------------------------ Ус ирлээ
def picture(name, coll, path, w, loc, glow, light=0.0, gain=(1, 1, 1)):
    """A cut-out picture standing upright, facing the visitor. w is the width of the whole picture."""
    img = bpy.data.images.load(str(path), check_existing=True)
    h = w * img.size[1] / img.size[0]
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, h), (-w / 2, 0, h)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="uv")
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    m = Mat(name, rough=0.55)
    t = m.node("ShaderNodeTexImage")
    t.image = img
    col = m.mix(1.0, t.outputs[0], gain, "MULTIPLY")
    m.wire("Base Color", m.mix(1.0, col, (light,) * 3, "MULTIPLY"))
    m.wire("Emission Color", col)
    m.set("Emission Strength", glow)
    m.set("Specular IOR Level", 0.0)
    m.wire("Alpha", t.outputs[1])
    me.materials.append(m.m)
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    return link(ob, coll)


CAN_GLOW = 0.60


def jerrycan(coll, state):
    src = pathlib.Path(__file__).resolve().parent.parent / "source/us-irlee"
    W = 1.90                                     # 1024 px, the can itself fills 885 of them
    px = W / 1024
    picture("can", coll, src / "sav-cut.png", W, (0.0, -0.14, -(1536 - 1478) * px), CAN_GLOW, 0.30, (0.94, 1.0, 0.98))
    # an unseen body, so that the can stands on the stone and throws a shadow
    body = Mat("body", (0.10, 0.07, 0.01), 0.6)
    c = lambda x, y: ((x - 512) * px, y)
    base = [c(100, 0.02), c(725, -0.12), c(935, 0.30), c(330, 0.46)]
    top = 1200 * px
    me = bpy.data.meshes.new("body")
    me.from_pydata([(x, y, 0.004) for x, y in base] + [(x, y, top) for x, y in base], [],
                   [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    me.materials.append(body.m)
    ob = link(bpy.data.objects.new("body", me), coll)
    ob.visible_camera = ob.visible_glossy = False
    if state == "b":                             # the same hand, now on the wall behind it
        picture("hand", coll, src / "sav-hand.png", 0.50, (0.33, 0.575, 2.72), 0.01, 0.55, (0.8, 0.45, 0.45))


BUILD = {1: shovel, 2: hats, 3: jerrycan, 4: deel, 5: musicbox, 6: wardrobe}
