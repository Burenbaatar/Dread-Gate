"""Shared helpers for the Midnight Library renders (Blender 5, Cycles)."""
import math
import os
import pathlib

import bpy
import numpy as np

TEX = pathlib.Path(os.environ["ML_TEX"])


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles(samples=96, transparent=False):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    sc.cycles.device = "GPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.015
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces = 6
    sc.cycles.sample_clamp_indirect = 4
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1)


# ---------------------------------------------------------------- meshes
def link(ob, coll=None):
    (coll or bpy.context.scene.collection).objects.link(ob)
    return ob


def grid(name, P, mat=None, coll=None, close_u=False, close_v=False, keep=None, attrs=None, smooth=True):
    """P is an array [rows, cols, 3]. Optional keep mask drops faces."""
    P = np.asarray(P, dtype=np.float32)
    nr, nc, _ = P.shape
    r = np.arange(nr if close_v else nr - 1)
    c = np.arange(nc if close_u else nc - 1)
    R, C = np.meshgrid(r, c, indexing="ij")
    a = R * nc + C
    b = R * nc + (C + 1) % nc
    d = ((R + 1) % nr) * nc + C
    e = ((R + 1) % nr) * nc + (C + 1) % nc
    F = np.stack([a, b, e, d], -1).reshape(-1, 4)
    if keep is not None:
        k = np.asarray(keep).reshape(-1)
        F = F[k[F].all(1)]
    me = bpy.data.meshes.new(name)
    me.vertices.add(nr * nc)
    me.vertices.foreach_set("co", P.reshape(-1))
    me.loops.add(F.size)
    me.loops.foreach_set("vertex_index", F.reshape(-1).astype(np.int32))
    me.polygons.add(len(F))
    me.polygons.foreach_set("loop_start", np.arange(0, F.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    if smooth:
        me.polygons.foreach_set("use_smooth", np.ones(len(F), dtype=bool))
    for k, v in (attrs or {}).items():
        at = me.attributes.new(k, "FLOAT", "POINT")
        at.data.foreach_set("value", np.asarray(v, dtype=np.float32).reshape(-1))
    ob = bpy.data.objects.new(name, me)
    if mat:
        me.materials.append(getattr(mat, "m", mat))
    return link(ob, coll)


def box(name, size, loc, mat=None, coll=None, bevel=0.012, rot=(0, 0, 0)):
    x, y, z = (s / 2 for s in size)
    v = [(sx * x, sy * y, sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    ob = bpy.data.objects.new(name, me)
    ob.location, ob.rotation_euler = loc, rot
    if mat:
        me.materials.append(getattr(mat, "m", mat))
    if bevel:
        m = ob.modifiers.new("b", "BEVEL")
        m.width, m.segments = bevel, 3
        m.limit_method = "ANGLE"
    return link(ob, coll)


def tube(name, pts, r, mat=None, coll=None, res=8, cyclic=False, kind="NURBS"):
    """Bevelled curve. r is a number or one radius per point."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 1.0
    cu.bevel_resolution = res
    cu.use_fill_caps = True
    sp = cu.splines.new(kind)
    sp.points.add(len(pts) - 1)
    rs = r if hasattr(r, "__len__") else [r] * len(pts)
    for p, q, rr in zip(sp.points, pts, rs):
        p.co = (*q, 1)
        p.radius = rr
    if kind == "NURBS":
        sp.order_u = min(4, len(pts))
        sp.use_endpoint_u = True
        sp.resolution_u = 10
    sp.use_cyclic_u = cyclic
    ob = bpy.data.objects.new(name, cu)
    if mat:
        cu.materials.append(getattr(mat, "m", mat))
    return link(ob, coll)


def ball(name, loc, scale, mat=None, coll=None, n=48, rot=(0, 0, 0)):
    t = np.linspace(0, math.pi, n // 2 + 1)[:, None]
    p = np.linspace(0, 2 * math.pi, n, endpoint=False)[None, :]
    P = np.stack([np.sin(t) * np.cos(p), np.sin(t) * np.sin(p), np.cos(t) * np.ones_like(p)], -1)
    s = scale if hasattr(scale, "__len__") else (scale,) * 3
    ob = grid(name, P * np.array(s), mat, coll, close_u=True)
    ob.location, ob.rotation_euler = loc, rot
    return ob


def lathe(name, prof, mat=None, coll=None, n=96, loc=(0, 0, 0)):
    """prof: list of (radius, z)."""
    pr = np.array(prof, dtype=float)
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    P = np.stack([pr[:, :1] * np.cos(a), pr[:, :1] * np.sin(a), np.repeat(pr[:, 1:], n, 1)], -1)
    ob = grid(name, P, mat, coll, close_u=True)
    ob.location = loc
    return ob


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------- materials
class Mat:
    """A Principled material with tiny helpers for wiring nodes."""

    def __init__(self, name, color=(0.5, 0.5, 0.5), rough=0.5, metal=0.0, **kw):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.nt = self.m.node_tree
        self.b = self.nt.nodes["Principled BSDF"]
        self.set("Base Color", (*color, 1))
        self.set("Roughness", rough)
        self.set("Metallic", metal)
        for k, v in kw.items():
            self.set(k.replace("_", " "), v)

    def set(self, k, v):
        self.b.inputs[k].default_value = v
        return self

    def node(self, t, **kw):
        n = self.nt.nodes.new(t)
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.nt.links.new(a, b)

    def coords(self, scale=1.0, offset=(0, 0, 0), kind="Object"):
        t = self.node("ShaderNodeTexCoord")
        mp = self.node("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = scale if hasattr(scale, "__len__") else (scale,) * 3
        mp.inputs["Location"].default_value = offset
        self.link(t.outputs[kind], mp.inputs[0])
        return mp.outputs[0]

    def image(self, path, vec, data=False):
        n = self.node("ShaderNodeTexImage", projection="BOX", projection_blend=0.25)
        n.image = bpy.data.images.load(str(path), check_existing=True)
        if data:
            n.image.colorspace_settings.name = "Non-Color"
        self.link(vec, n.inputs[0])
        return n.outputs[0]

    def noise(self, scale, detail=6, rough=0.55, vec=None, kind="Object"):
        n = self.node("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough
        self.link(vec if vec is not None else self.coords(kind=kind), n.inputs["Vector"])
        return n.outputs[0]

    def ramp(self, fac, stops):
        n = self.node("ShaderNodeValToRGB")
        el = n.color_ramp.elements
        while len(el) < len(stops):
            el.new(0.5)
        for e, (p, c) in zip(el, stops):
            e.position = p
            e.color = (*c, 1) if hasattr(c, "__len__") else (c, c, c, 1)
        self.link(fac, n.inputs[0])
        return n.outputs[0]

    def mix(self, fac, a, b, mode="MIX"):
        n = self.node("ShaderNodeMix", data_type="RGBA", blend_type=mode)
        for sock, v in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
            if hasattr(v, "links") or isinstance(v, bpy.types.NodeSocket):
                self.link(v, sock)
            else:
                sock.default_value = (*v, 1) if hasattr(v, "__len__") and len(v) == 3 else v
        return n.outputs[2]

    def math(self, op, a, b=0.0, clamp=False):
        n = self.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if isinstance(v, bpy.types.NodeSocket):
                self.link(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]

    def attr(self, name):
        n = self.node("ShaderNodeAttribute", attribute_name=name)
        return n.outputs["Fac"]

    def pos(self, axis="Z", kind="Object"):
        t = self.node("ShaderNodeTexCoord")
        s = self.node("ShaderNodeSeparateXYZ")
        self.link(t.outputs[kind], s.inputs[0])
        return s.outputs[axis]

    def normal(self, axis="Z"):
        g = self.node("ShaderNodeNewGeometry")
        s = self.node("ShaderNodeSeparateXYZ")
        self.link(g.outputs["Normal"], s.inputs[0])
        return s.outputs[axis]

    def bump(self, height, strength=0.4, dist=0.02, normal=None):
        n = self.node("ShaderNodeBump")
        n.inputs["Strength"].default_value = strength
        n.inputs["Distance"].default_value = dist
        self.link(height, n.inputs["Height"])
        if normal is not None:
            self.link(normal, n.inputs["Normal"])
        return n.outputs[0]

    def wire(self, key, sock):
        self.link(sock, self.b.inputs[key])
        return self


def textured(name, folder, scale=0.5, tint=(1, 1, 1), bump=0.5, dist=0.02, rough=(0.0, 1.0), offset=(0, 0, 0), coat=0.0, metal=0.0):
    """Material from a Poly Haven folder. rough = (add, multiply)."""
    m = Mat(name, metal=metal)
    v = m.coords(scale, offset)
    col = m.image(TEX / folder / "Diffuse.jpg", v)
    m.col = m.mix(1.0, col, tint, "MULTIPLY")
    m.vec = v
    m.wire("Base Color", m.col)
    r = m.image(TEX / folder / "Rough.jpg", v, True)
    m.rgh = m.math("ADD", m.math("MULTIPLY", r, rough[1]), rough[0], True)
    m.wire("Roughness", m.rgh)
    h = m.image(TEX / folder / "Displacement.jpg", v, True)
    m.hgt = h
    m.wire("Normal", m.bump(h, bump, dist))
    if coat:
        m.set("Coat Weight", coat)
        m.set("Coat Roughness", 0.08)
    return m


def area(name, loc, target, size, power, color, coll=None):
    from mathutils import Vector

    li = bpy.data.lights.new(name, "AREA")
    li.shape = "RECTANGLE"
    li.size, li.size_y = size
    li.energy = power
    li.color = color
    ob = bpy.data.objects.new(name, li)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    ob.visible_camera = False
    ob.visible_glossy = False
    return link(ob, coll)


def point(name, loc, power, color, radius=0.05, coll=None):
    li = bpy.data.lights.new(name, "POINT")
    li.energy, li.color, li.shadow_soft_size = power, color, radius
    ob = bpy.data.objects.new(name, li)
    ob.location = loc
    ob.visible_camera = False
    ob.visible_glossy = False
    return link(ob, coll)


def render(path, w, h, border=None):
    """border = (x0, y0, x1, y1) in 0..1, y from the top; the result is cropped."""
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = int(w), int(h)
    sc.render.resolution_percentage = 100
    sc.render.use_border = border is not None
    sc.render.use_crop_to_border = border is not None
    if border:
        x0, y0, x1, y1 = border
        sc.render.border_min_x, sc.render.border_max_x = x0, x1
        sc.render.border_min_y, sc.render.border_max_y = 1 - y1, 1 - y0
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
