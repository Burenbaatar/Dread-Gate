"""Standing people in winter clothes, made from MakeHuman bodies (CC0). Used by rooms.py for those who are only seen against the light.

Needs the MPFB extension (BLENDER_USER_RESOURCES).
"""
import importlib
import math

import addon_utils
import bpy
import numpy as np
from mathutils import Matrix

import common as C
from common import Mat

addon_utils.enable("bl_ext.user_default.mpfb", default_set=False)
svc = lambda n, c: getattr(importlib.import_module(f"bl_ext.user_default.mpfb.services.{n}"), c)
Human, Target = svc("humanservice", "HumanService"), svc("targetservice", "TargetService")


# ------------------------------------------------------------------ geometry
def soften(co, faces, n, keep=None, k=0.5):
    """Laplacian smoothing; keep marks points that stay."""
    e = np.unique(np.sort(np.concatenate([np.stack([f, np.roll(f, -1)], 1) for f in faces]), 1), axis=0)
    deg = np.bincount(e.reshape(-1), minlength=len(co)).astype(float)[:, None]
    deg[deg == 0] = 1
    for _ in range(n):
        s = np.zeros_like(co)
        np.add.at(s, e[:, 0], co[e[:, 1]])
        np.add.at(s, e[:, 1], co[e[:, 0]])
        new = co + (s / deg - co) * k
        if keep is not None:
            new[keep] = co[keep]
        co = new
    return co


def normals(co, faces):
    n = np.zeros_like(co)
    for f in faces:
        p = co[f]
        v = np.cross(p[2 % len(f)] - p[0], p[-1] - p[1])
        n[f] += v
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


class Person:
    def __init__(self, coll, gender, weight=0.5, age=0.5, muscle=0.5, height=0.5):
        d = Target.get_default_macro_info_dict()
        d.update(gender=gender, weight=weight, age=age, muscle=muscle, height=height)
        d["race"] = {"asian": 1.0, "caucasian": 0.0, "african": 0.0}
        self.coll = coll
        self.base = b = Human.create_human(macro_detail_dict=d)
        self.rig = Human.add_builtin_rig(b, "cmu_mb")
        self.rig.location = (0, 0, 0)
        if b.data.shape_keys:
            b.shape_key_add(name="all", from_mix=True)
            kb = b.data.shape_keys.key_blocks["all"].data
        else:
            kb = b.data.vertices
        self.co = np.array([v.co[:] for v in kb])
        self.faces = [np.array(p.vertices[:]) for p in b.data.polygons]
        self.groups = [g.name for g in b.vertex_groups]
        self.w = np.zeros((len(self.co), len(self.groups)), np.float32)
        for v in b.data.vertices:
            for g in v.groups:
                self.w[v.index, g.group] = g.weight
        self.bones = [x.name for x in self.rig.data.bones]
        self.bw = self.w[:, [self.groups.index(n) for n in self.bones]]
        self.parts = []
        rb = self.rig.data.bones
        self.rest = {b.name: np.array(b.matrix_local.to_3x3()) for b in rb}
        self.head = {b.name: np.array(b.head_local) for b in rb}
        self.dir = {b.name: np.array(b.tail_local - b.head_local) for b in rb}
        self.up = {b.name: b.parent.name if b.parent else None for b in rb}
        self.leg = np.linalg.norm(self.dir["LeftLeg"]) + np.linalg.norm(self.dir["LeftUpLeg"])

    def inside(self, *names):
        return self.w[:, [self.groups.index(n) for n in names]].max(1) > 0.5

    def share(self, *bones):
        return self.bw[:, [self.bones.index(n) for n in bones]].sum(1)

    def piece(self, name, mask, mat, shape=None, sub=2, thick=0.0):
        """A new mesh made of the marked part of the body, moved with the same bones."""
        mask = np.asarray(mask)
        F = [f for f in self.faces if mask[f].all()]
        used = np.unique(np.concatenate(F))
        back = np.full(len(mask), -1)
        back[used] = np.arange(len(used))
        F = [back[f] for f in F]
        co = self.co[used].copy()
        if shape:
            co = shape(co, F, used)
        me = bpy.data.meshes.new(name)
        me.from_pydata(co.tolist(), [], [f.tolist() for f in F])
        for p in me.polygons:
            p.use_smooth = True
        me.materials.append(getattr(mat, "m", mat))
        ob = bpy.data.objects.new(name, me)
        self.coll.objects.link(ob)
        for i, b in enumerate(self.bones):
            col = self.bw[used, i]
            ix = np.nonzero(col > 0.001)[0]
            if len(ix):
                g = ob.vertex_groups.new(name=b)
                for j in ix:
                    g.add([int(j)], float(col[j]), "REPLACE")
        self.dress(ob, sub, thick)
        return ob

    def dress(self, ob, sub=0, thick=0.0):
        ob.parent = self.rig
        m = ob.modifiers.new("arm", "ARMATURE")
        m.object = self.rig
        m.use_deform_preserve_volume = True
        if sub:
            s = ob.modifiers.new("sub", "SUBSURF")
            s.levels = s.render_levels = sub
        if thick:
            t = ob.modifiers.new("thick", "SOLIDIFY")
            t.thickness, t.offset = thick, -1
        self.parts.append(ob)

    def hang(self, ob, bone):
        """Something stiff that rides on one bone; ob is modelled in the rest pose."""
        g = ob.vertex_groups.new(name=bone)
        g.add(range(len(ob.data.vertices)), 1.0, "REPLACE")
        self.dress(ob)
        return ob

    def done(self):
        self.base.hide_render = True
        for pb in self.rig.pose.bones:
            pb.rotation_mode = "QUATERNION"


# ---------------------------------------------------------------------- pose
def unit(v):
    return v / max(np.linalg.norm(v), 1e-9)


def aim(u, v):
    """The shortest turn that takes u to v."""
    u, v = unit(np.asarray(u, float)), unit(np.asarray(v, float))
    c, x = float(u @ v), np.cross(u, v)
    if c > 0.999999:
        return np.eye(3)
    if c < -0.9999:
        o = unit(np.cross(u, [1, 0, 0]) if abs(u[0]) < 0.9 else np.cross(u, [0, 1, 0]))
        return 2 * np.outer(o, o) - np.eye(3)
    K = np.array([[0, -x[2], x[1]], [x[2], 0, -x[0]], [-x[1], x[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


def axis(ax, deg):
    return np.array(Matrix.Rotation(math.radians(deg), 3, ax))


def clean(m):
    u, _, v = np.linalg.svd(m)
    return u @ v


def standing(p, arms=8.0, slump=6.0, knees=5.0, yaw=0.0):
    """Quiet standing, facing +x and then turned by yaw degrees."""
    Y = axis("Z", 90 + yaw)
    r = {b: Y.copy() for b in p.bones}
    for s, k in (("Left", 1), ("Right", -1)):
        down = np.array([k * math.sin(math.radians(arms)), 0.02, -1])
        r[s + "Arm"] = Y @ aim(p.dir[s + "Arm"], down)
        r[s + "ForeArm"] = Y @ aim(p.dir[s + "ForeArm"], down + [-k * 0.05, -0.22, 0])
        for q in ("Hand", "FingerBase", "HandFinger1"):
            r[s + q] = r[s + "ForeArm"]
        r[("L" if k > 0 else "R") + "Thumb"] = r[s + "ForeArm"]
        r[s + "UpLeg"] = Y @ aim(p.dir[s + "UpLeg"], [k * 0.05, -math.sin(math.radians(knees)), -1])
        r[s + "Leg"] = Y @ aim(p.dir[s + "Leg"], [k * 0.04, math.sin(math.radians(knees)), -1])
    for i, b in enumerate(("LowerBack", "Spine", "Spine1", "Neck", "Neck1", "Head")):
        r[b] = Y @ axis("X", slump * min(1.0, (i + 1) / 3))
    return r


def joints(p, r):
    """Joint places relative to the hips."""
    pos = {}
    for b in p.bones:
        u = p.up[b]
        pos[b] = np.zeros(3) if u is None else pos[u] + r[u] @ (p.head[b] - p.head[u])
    return pos


def apply(p, r, hip, at=(0, 0)):
    """hip: height of the hips in metres."""
    M = {}
    for b in p.bones:
        want = r[b] @ p.rest[b]
        u = p.up[b]
        if u is None:
            basis = p.rest[b].T @ want
            loc = p.rest[b].T @ (np.array([at[0], at[1], hip]) - p.head[b])
        else:
            local = p.rest[u].T @ p.rest[b]
            basis = local.T @ M[u].T @ want
            loc = np.zeros(3)
        M[b] = want
        pb = p.rig.pose.bones[b]
        pb.rotation_quaternion = Matrix(clean(basis).tolist()).to_quaternion()
        pb.location = loc


def feet(p, r):
    """How far the lowest part of a foot is under the hips."""
    pos = joints(p, r)
    return -min((pos[s + "Foot"] + r[s + "Foot"] @ (np.array(q) - p.head[s + "Foot"]))[2]
                for s, k in (("Left", 1), ("Right", -1))
                for q in (p.head[s + "ToeBase"] * [1, 1, 0], p.head[s + "Foot"] * [1, 1, 0] + [0, 0.05, 0]))


# ------------------------------------------------------------------- clothes
def wool(name, col, scale=60.0, folds=0.5):
    m = Mat(name, col, 0.95)
    big = m.noise(4.0, 5, 0.6)
    m.wire("Base Color", m.mix(1.0, m.ramp(m.math("ADD", m.math("MULTIPLY", big, 0.7), m.math("MULTIPLY", m.noise(scale, 3), 0.3)), [(0.32, 0.45), (0.68, 1.35)]), col, "MULTIPLY"))
    creases = m.noise(1.0, 4, 0.55, m.coords((9, 9, 3.2)))
    m.wire("Normal", m.bump(m.noise(scale * 2, 3), 0.25, 0.003, m.bump(creases, folds, 0.035)))
    m.set("Sheen Weight", 0.35)
    m.set("Sheen Roughness", 0.5)
    return m


def shell(col, rough=0.55):
    """The cloth of a padded jacket."""
    m = Mat("shell", col, rough)
    m.wire("Base Color", m.mix(1.0, m.ramp(m.noise(7.0, 6, 0.65), [(0.3, 0.5), (0.7, 1.25)]), col, "MULTIPLY"))
    m.wire("Normal", m.bump(m.noise(1.0, 5, 0.6, m.coords((22, 22, 10))), 0.55, 0.02))
    m.set("Sheen Weight", 0.15)
    return m


def knit(col):
    m = Mat("knit", col, 0.95)
    t = m.node("ShaderNodeTexCoord")
    x = m.node("ShaderNodeSeparateXYZ")
    m.link(t.outputs["Object"], x.inputs[0])
    ang = m.math("ARCTAN2", x.outputs[1], x.outputs[0])
    rib = m.math("ABSOLUTE", m.math("SINE", m.math("MULTIPLY", ang, 26.0)))
    m.wire("Normal", m.bump(m.math("ADD", rib, m.math("MULTIPLY", m.noise(160.0, 2), 0.5)), 0.9, 0.006))
    m.wire("Base Color", m.mix(1.0, m.ramp(rib, [(0.0, 0.45), (0.8, 1.15)]), col, "MULTIPLY"))
    m.set("Sheen Weight", 0.5)
    return m


ARMS = [s + b for s in ("Left", "Right") for b in ("Arm", "ForeArm")]
HANDS = [s + b for s in ("Left", "Right") for b in ("Hand", "FingerBase", "HandFinger1")] + ["LThumb", "RThumb"]
LEGS = [s + b for s in ("Left", "Right") for b in ("UpLeg", "Leg", "Foot", "ToeBase")]


def along_arm(p, co):
    """0 at the shoulder, 1 at the wrist."""
    A, W = p.head["LeftArm"], p.head["LeftHand"]
    q = co.copy()
    q[:, 0] = np.abs(q[:, 0])
    return (q - A) @ (W - A) / ((W - A) @ (W - A))


def jacket(p, mat, puff=0.040, quilt=0.010, smooth=10, hem=0.80, rows=17.0, sleeve=1.0):
    tights = p.inside("helper-tights")
    z = p.co[:, 2] / p.co[:, 2].max()
    t = along_arm(p, p.co)
    arm = p.share(*ARMS) + p.share("LeftHand", "RightHand") > 0.5
    keep = tights & (((z > hem * 0.6) & ~arm & (p.share(*LEGS) < 0.92)) | (arm & (t < sleeve)))

    def shape(co, F, used):
        co = soften(co, F, smooth)
        n = normals(co, F)
        s = along_arm(p, co)
        onarm = arm[used]
        phase = np.where(onarm, s * 6.5, co[:, 2] * rows)
        edge = np.where(onarm, C.smoothstep(1.02, 0.93, s), 1.0)
        d = (puff * np.where(onarm, 0.80, 1.0) + quilt * (np.abs(np.sin(phase * math.pi)) ** 0.6 * 2 - 1)) * (0.45 + 0.55 * edge)
        return co + n * d[:, None]

    return p.piece("jacket", keep, mat, shape, 2, 0.012)


def trousers(p, mat, loose=0.018):
    z = p.co[:, 2] / p.co[:, 2].max()
    keep = p.inside("helper-tights") & (z < 0.60) & (z > 0.06) & (p.share(*ARMS, *HANDS) < 0.1)

    def shape(co, F, used):
        co = soften(co, F, 6)
        k = 1 + 0.5 * C.smoothstep(0.45, 0.12, co[:, 2] / p.co[:, 2].max())
        return co + normals(co, F) * (loose * k)[:, None]

    return p.piece("trousers", keep, mat, shape)


def boots(p, mat, top=0.17, fat=0.020):
    z = p.co[:, 2] / p.co[:, 2].max()
    keep = p.inside("helper-tights") & (z < top) & (p.share(*ARMS, *HANDS) < 0.1)

    def shape(co, F, used):
        co = soften(co, F, 5)
        co = co + normals(co, F) * fat
        co[:, 2] = np.maximum(co[:, 2], -0.004)
        return co

    return p.piece("boots", keep, mat, shape, 2, 0.01)


def skirt(p, mat, hem=0.30, wide=1.25, waist=0.62, folds=0.10, smooth=4):
    """The lower half of a long coat, from the shape MakeHuman keeps for skirts."""
    z = p.co[:, 2] / p.co[:, 2].max()
    keep = p.inside("helper-skirt") & (z > hem)

    def shape(co, F, used):
        co = soften(co, F, smooth)
        zz = co[:, 2] / p.co[:, 2].max()
        u = np.clip((waist - zz) / (waist - hem), 0, 1)
        th = np.arctan2(co[:, 1], co[:, 0])
        k = 1 + (wide - 1) * u + folds * u**1.3 * (np.sin(th * 7 + 0.6) * 0.6 + np.sin(th * 12 + 2.0) * 0.4)
        co[:, 0] *= k
        co[:, 1] = (co[:, 1] - 0.01) * k + 0.01
        return co + normals(co, F) * 0.030

    return p.piece("skirt", keep, mat, shape, 2, 0.012)


def hands(p, mat, fat=0.0):
    keep = p.inside("body") & (p.share(*HANDS) > 0.3)
    return p.piece("hands", keep, mat, (lambda co, F, used: soften(co, F, 3) + normals(co, F) * fat) if fat else None, 1)


def beanie(p, mat, line=0.925, fat=0.016, tall=1.12):
    top = p.co[p.inside("body")][:, 2].max()
    z = p.co[:, 2] / top
    keep = p.inside("body") & (p.share("Head") > 0.5) & (z > line + (p.co[:, 1] - p.head["Head"][1]) * -0.10)

    def shape(co, F, used):
        co = soften(co, F, 26)
        n = normals(co, F)
        low = co[:, 2].min()
        co = co + n * fat
        co[:, 2] = low + (co[:, 2] - low) * tall
        return co

    return p.piece("hat", keep, mat, shape, 2, 0.010)


def scarf(p, mat, r=0.066, fat=0.030, z=0.0):
    c = p.head["Neck"] + np.array([0, 0.004, 0.020 + z])
    th = np.linspace(0, math.tau, 48, endpoint=False)
    ph = np.linspace(0, math.tau, 20, endpoint=False)
    T, H = np.meshgrid(th, ph, indexing="ij")
    f = fat * (1 + 0.16 * np.sin(T * 5 + H * 2) + 0.10 * np.sin(T * 11))
    P = np.stack([c[0] + (r + f * np.cos(H)) * np.cos(T), c[1] + (r * 1.12 + f * np.cos(H)) * np.sin(T), c[2] + f * 1.15 * np.sin(H) + 0.014 * np.sin(T)], -1)
    return p.hang(C.grid("scarf", P, mat, p.coll, close_u=True, close_v=True), "Neck")


def person(coll, coat, hat=None, long=True, yaw=0.0, at=(0, 0), arms=9.0, slump=6.0, **body):
    """Somebody who stands and does not move."""
    p = Person(coll, body.pop("gender", 0.5), **body)
    trousers(p, wool("trousers", (0.02, 0.022, 0.026)))
    boots(p, wool("boots", (0.018, 0.016, 0.014)))
    jacket(p, coat, 0.046, 0.006)
    if long:
        skirt(p, coat, 0.16, 1.3)
    hands(p, wool("glove", (0.02, 0.02, 0.024)), 0.008)
    scarf(p, wool("scarf", (0.03, 0.03, 0.034)), 0.074, 0.034)
    keep = p.inside("body") & (p.share("Head", "Neck", "Neck1") > 0.25)
    p.piece("head", keep, Mat("skin", (0.12, 0.09, 0.075), 0.6), None, 1)
    beanie(p, hat or wool("hat", (0.02, 0.019, 0.02)), 0.90, 0.020)
    p.done()
    r = standing(p, arms, slump, yaw=yaw)
    apply(p, r, feet(p, r), at)
    return p
