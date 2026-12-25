# Part of corridor.py: what stands behind the four doors, and who stands at the end of the corridor.
# A room is a picture 4.8 x 5.7 m, hung 2.6 m behind the wall, seen from 1.7 m in front of it.
from mathutils import Vector  # noqa: E402

EYE = (0, -1.7, 1.5)


def view(w=4.8, h=5.7, mid=0.45, far=4.3):
    lens(EYE, (0, 10, EYE[2]), 36 * far / h, (mid - EYE[2]) / h)
    k = 210 * a.scale
    C.render(out, w * k, h * k)


def fog(density, color=(0.6, 0.75, 0.85), size=(90, 90, 14), loc=(0, 45, 6)):
    m = bpy.data.materials.new("fog")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    v, o = nt.nodes.new("ShaderNodeVolumeScatter"), nt.nodes.new("ShaderNodeOutputMaterial")
    v.inputs["Color"].default_value = (*color, 1)
    v.inputs["Density"].default_value = density
    v.inputs["Anisotropy"].default_value = 0.35
    nt.links.new(v.outputs[0], o.inputs["Volume"])
    ob = C.box("fog", size, loc, None, None, 0.0)
    ob.data.materials.append(m)


def sky_color(c, power=1.0):
    bg = bpy.context.scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value, bg.inputs[1].default_value = (*c, 1), power


def snow(size=60, rough=0.10, seed=1, tint=(0.80, 0.86, 0.92), steps=()):
    """A field of snow; steps are footprints (x, y)."""
    n = 700
    u = np.linspace(-1, 1, n)
    x = np.sign(u) * np.abs(u) ** 2.2 * size / 2
    y = np.linspace(0, 1, n) ** 2.6 * size - 0.4
    X, Y = np.meshgrid(x, y)
    r = np.random.default_rng(seed)
    Z = np.zeros_like(X)
    for k in range(1, 7):
        for _ in range(3):
            p, q, f = r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(0, 6.28)
            Z += rough / k**1.4 * np.sin(X * p * k * 0.9 + Y * q * k * 0.9 + f)
    Z *= C.smoothstep(0.0, 3.0, Y)
    for i, (sx, sy) in enumerate(steps):
        d = np.hypot((X - sx) / 0.075, (Y - sy) / 0.15)
        Z += -0.07 * (1 - C.smoothstep(0.75, 1.0, d)) + 0.018 * np.exp(-((d - 1.25) ** 2) * 9)
    m = C.textured("snow", "snow_02", 0.35, tint, 0.7, 0.03, (0.2, 0.7))
    m.set("Subsurface Weight", 0.12)
    m.set("Subsurface Radius", (0.3, 0.4, 0.5))
    m.set("Subsurface Scale", 0.04)
    return C.grid("snow", np.stack([X, Y, Z - 0.02], -1), m.m)


def shine(name, color, power):
    m = Mat(name, (0, 0, 0), 1.0)
    m.set("Emission Color", (*color, 1))
    m.set("Emission Strength", power)
    return m


def room1():
    """Ус ирлээ: the yellow can, left in the snow under a street lamp."""
    sky_color((0.010, 0.016, 0.026))
    steps = [(0.55 + 0.05 * math.sin(i * 1.3) + (0.09 if i % 2 else -0.09), 2.9 + i * 0.52) for i in range(18)]
    snow(60, 0.05, 3, steps=steps)
    wood = C.textured("fence", "rough_wood", 0.7, (0.30, 0.26, 0.23), 0.7, 0.01, (0.2, 0.8))
    r = np.random.default_rng(2)
    for side in (-1, 1):
        for i in range(26):
            y = 4.6 + i * 0.30
            x = side * (2.5 - 0.03 * i) + r.uniform(-0.03, 0.03)
            C.box("board", (0.04, 0.24, 1.75 + r.uniform(-0.16, 0.12)), (x, y, 0.84), wood.m, None, 0.008, (r.uniform(-0.03, 0.03), r.uniform(-0.04, 0.04), 0))
    iron = Mat("pole", (0.03, 0.03, 0.03), 0.6)
    C.tube("pole", [(-1.25, 6.4, -0.1), (-1.25, 6.4, 4.4)], 0.055, iron.m, None, 6, kind="POLY")
    C.tube("arm", [(-1.25, 6.4, 4.35), (-1.0, 6.2, 4.62), (-0.35, 5.7, 4.60)], 0.03, iron.m, None, 6)
    C.lathe("shade", [(0.03, 0.16), (0.10, 0.12), (0.26, 0.0), (0.25, -0.01)], iron.m, None, 48, (-0.32, 5.66, 4.46))
    C.ball("bulb", (-0.32, 5.66, 4.42), 0.075, shine("bulb", (1.0, 0.72, 0.36), 60).m)
    li = bpy.data.lights.new("lamp", "SPOT")
    li.energy, li.color, li.spot_size, li.spot_blend, li.shadow_soft_size = 1500, (1.0, 0.70, 0.36), math.radians(104), 0.6, 0.08
    ob = bpy.data.objects.new("lamp", li)
    ob.location = (-0.32, 5.66, 4.36)
    ob.rotation_euler = (Vector((0.0, 3.9, 0)) - ob.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    C.area("sky", (0, 2, 8), (0, 6, 0), (10, 10), 130, (0.36, 0.52, 0.75))
    # the can itself is the user's own picture, stood up in the snow
    img = bpy.data.images.load(str(HERE.parent / "source/us-irlee/sav-cut.png"))
    iw, ih = img.size
    m = bpy.data.materials.new("can")
    m.use_nodes = True
    nt = m.node_tree
    t, b = nt.nodes.new("ShaderNodeTexImage"), nt.nodes["Principled BSDF"]
    t.image = img
    nt.links.new(t.outputs[0], b.inputs["Base Color"])
    nt.links.new(t.outputs[1], b.inputs["Alpha"])
    nt.links.new(t.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0.30
    b.inputs["Roughness"].default_value = 0.6
    h = 1.02
    w = h * iw / ih
    me = bpy.data.meshes.new("can")
    me.from_pydata([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, h), (-w / 2, 0, h)], [], [(0, 1, 2, 3)])
    me.uv_layers.new().data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    me.materials.append(m)
    ob = bpy.data.objects.new("can", me)
    ob.location = (-0.10, 3.1, -0.08)
    bpy.context.scene.collection.objects.link(ob)
    fog(0.018, (1.0, 0.86, 0.70))
    view()


def copies(p, places):
    """The same person again, further away: (x, y, turn, size)."""
    deps = bpy.context.evaluated_depsgraph_get()
    made = [(bpy.data.meshes.new_from_object(o.evaluated_get(deps)), o.matrix_world.copy()) for o in p.parts]
    for x, y, turn, size in places:
        M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Scale(size, 4)
        for me, w in made:
            ob = bpy.data.objects.new("again", me)
            ob.matrix_world = M @ w
            bpy.context.scene.collection.objects.link(ob)


def room2():
    """Хорио: they stand in the snow, all of them, and do not move."""
    import figures as F

    global Matrix
    from mathutils import Matrix

    sky_color((0.050, 0.075, 0.100))
    ob = snow(120, 0.22, 7, (0.72, 0.80, 0.88))
    # the land rises behind them
    n = len(ob.data.vertices)
    co = np.empty(n * 3, np.float32)
    ob.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    co[:, 2] += 9 * C.smoothstep(26, 90, co[:, 1]) * (1 + 0.35 * np.sin(co[:, 0] * 0.09 + 1))
    ob.data.vertices.foreach_set("co", co.reshape(-1))
    ob.data.update()
    gz = lambda x, y: float(co[np.argmin((co[:, 0] - x) ** 2 + (co[:, 1] - y) ** 2), 2])
    c = bpy.context.scene.collection
    WORLD[0] = False
    people = [F.person(c, F.wool("deel", (0.030, 0.030, 0.036)), slump=9, arms=6, gender=1.0, weight=0.6),
              F.person(c, F.wool("deel", (0.034, 0.027, 0.026)), slump=22, arms=12, gender=0.3, height=0.4),
              F.person(c, F.shell((0.022, 0.028, 0.036)), long=False, slump=3, arms=16, gender=1.0, weight=0.45)]
    WORLD[0] = True
    bpy.context.view_layer.update()
    r = np.random.default_rng(12)
    spots = [(0.62, 5.6, 0), (-1.15, 7.4, 1), (1.9, 8.8, 2), (-0.25, 11.0, 0), (-2.9, 11.8, 2), (3.4, 13.2, 1), (1.05, 15.0, 1)]
    for i in range(34):
        y = r.uniform(17, 58)
        spots.append((r.uniform(-0.30, 0.30) * y, y, int(r.integers(3))))
    for k, p in enumerate(people):
        copies(p, [(x, y, -math.pi / 2 + r.uniform(-0.5, 0.5), r.uniform(0.94, 1.06)) for x, y, w in spots if w == k])
        for o in p.parts:
            o.hide_render = True
    for o in bpy.data.objects:
        if o.name.startswith("again"):
            x, y, _ = o.matrix_world.translation
            o.location.z += gz(x, y) - 0.10
    C.ball("moon", (7.5, 88, 27), 2.0, shine("moon", (0.80, 0.90, 1.0), 5).m)
    C.area("moonlight", (10, 60, 34), (0, 12, 0), (6, 6), 26000, (0.62, 0.78, 0.95))
    C.area("sky", (0, 6, 18), (0, 16, 0), (22, 22), 900, (0.45, 0.60, 0.78))
    fog(0.020, (0.62, 0.76, 0.88), (160, 100, 40), (0, 50, 10))
    view()


def room3():
    """Та хоёр: two on the ice, seen from behind. The ice shows them again."""
    import figures as F

    sky_color((0.012, 0.022, 0.038))
    m = Mat("ice", (0.010, 0.026, 0.036), 0.10)
    crack = m.ramp(m.math("ABSOLUTE", m.math("SUBTRACT", m.noise(0.55, 9, 0.62), 0.5)), [(0.0, 1.0), (0.010, 0.0)])
    dust = m.ramp(m.math("ADD", m.math("MULTIPLY", m.noise(0.35, 7, 0.6), 0.7), m.math("MULTIPLY", m.noise(3.0, 6), 0.3)), [(0.50, 0.0), (0.66, 1.0)])
    white = m.math("MAXIMUM", m.math("MULTIPLY", crack, 0.55), m.math("MULTIPLY", dust, 0.42))
    m.wire("Base Color", m.mix(white, (0.010, 0.026, 0.036), (0.50, 0.60, 0.68)))
    m.wire("Roughness", m.mix(dust, (0.07,) * 3, (0.75,) * 3))
    m.wire("Normal", m.bump(m.noise(1.2, 5), 0.10, 0.02))
    C.box("ice", (160, 170, 0.1), (0, 84, -0.05), m.m, None, 0.0)
    hill = C.textured("hill", "snow_field_aerial", 0.02, (0.30, 0.36, 0.44), 0.5, 0.5, (0.5, 0.5))
    x = np.linspace(-90, 90, 260)
    r = np.random.default_rng(5)
    for y, h, s in ((100, 9, 1), (120, 15, 2)):
        ridge = sum(np.sin(x * f + r.uniform(0, 6)) / f**0.8 for f in (0.03, 0.07, 0.15, 0.4, 0.9))
        ridge = h * (0.45 + 0.55 * (ridge - ridge.min()) / np.ptp(ridge))
        C.grid("hill", np.stack([np.stack([x, np.full_like(x, y), np.zeros_like(x) - 1], -1), np.stack([x, np.full_like(x, y + 14), ridge], -1)]), hill.m)
    c = bpy.context.scene.collection
    WORLD[0] = False
    red = F.knit((0.34, 0.010, 0.012))
    kids = [F.person(c, F.shell((0.030, 0.050, 0.080)), red, long=False, yaw=90 + t, at=(x0 / 0.70, 0), arms=arm, slump=4, gender=0.2, height=0.3, weight=0.5) for x0, t, arm in ((-0.24, 3, 17), (0.24, -3, 17))]
    WORLD[0] = True
    for p in kids:
        p.rig.scale = (0.70,) * 3
        p.rig.location = (0.02, 4.0, 0)
        for o in p.parts:
            if o.name.startswith("hat"):
                o.scale = (1, 1, 1)
    C.ball("moon", (-9, 96, 31), 1.5, shine("moon", (0.85, 0.93, 1.0), 7).m)
    C.area("moonlight", (-14, 40, 30), (0, 6, 0), (5, 5), 15000, (0.62, 0.78, 0.96))
    C.area("back", (2.5, -0.5, 4.0), (0, 4.0, 0.7), (2, 2), 80, (0.60, 0.74, 0.90))
    fog(0.0085, (0.55, 0.72, 0.86), (180, 130, 40), (0, 65, 18))
    view()


def room4():
    """Гэрлээ бүү унтраа: sixteen candles, one for each story. One has just gone out."""
    plank = C.textured("floor", "dark_wood", 0.55, (0.75, 0.62, 0.52), 0.5, 0.008, (0.05, 0.6))
    C.box("floor", (8, 9, 0.1), (0, 4.0, -0.05), plank.m, None, 0.0)
    back = C.textured("back", "worn_mossy_plasterwall", 0.4, (0.36, 0.28, 0.22), 0.6, 0.012, (0.4, 0.6))
    C.box("back", (8, 0.2, 5), (0, 5.9, 2.5), back.m, None, 0.0)
    step = C.textured("step", "rough_wood", 0.6, (0.42, 0.33, 0.26), 0.6, 0.008, (0.2, 0.7))
    for i in range(3):  # a low altar of crates
        C.box("step", (3.0 - 0.5 * i, 0.62, 0.34 * (i + 1)), (0, 3.5 + 0.60 * i, 0.17 * (i + 1)), step.m, None, 0.012)
    wax = Mat("wax", (0.62, 0.52, 0.36), 0.4)
    wax.set("Subsurface Weight", 0.6)
    wax.set("Subsurface Radius", (0.9, 0.42, 0.16))
    wax.set("Subsurface Scale", 0.05)
    wick = Mat("wick", (0.01, 0.01, 0.01), 0.9)
    hot, core = shine("flame", (1.0, 0.42, 0.09), 26), shine("core", (1.0, 0.78, 0.42), 60)
    r = np.random.default_rng(16)
    spots = [(-1.15, 0), (-0.72, 0), (-0.26, 0), (0.24, 0), (0.70, 0), (1.17, 0), (-0.92, 1), (-0.44, 1), (0.05, 1), (0.52, 1), (0.95, 1), (-0.62, 2), (-0.20, 2), (0.24, 2), (0.64, 2), (-1.5, -1)]
    for i, (x, lv) in enumerate(spots):
        y = 3.5 + 0.60 * lv + r.uniform(-0.12, 0.12) if lv >= 0 else 2.9
        z = 0.34 * (lv + 1)
        h, w = r.uniform(0.16, 0.44), r.uniform(0.032, 0.045)
        lean = r.uniform(-0.03, 0.03)
        C.lathe("candle", [(0, 0), (w * 1.5, 0), (w * 1.15, 0.02), (w, 0.05), (w * 0.98, h - 0.02), (w * 1.05, h), (w * 0.7, h - 0.012), (0, h - 0.018)], wax.m, None, 40, (x, y, z))
        for k in range(5):
            t = r.uniform(0, math.tau)
            C.tube("drip", [(x + w * math.cos(t), y + w * math.sin(t), z + h - 0.005), (x + w * 1.1 * math.cos(t), y + w * 1.1 * math.sin(t), z + h * r.uniform(0.35, 0.75))], [0.007, 0.010], wax.m, None, 4)
        C.tube("wick", [(x, y, z + h - 0.02), (x + lean * 0.3, y, z + h + 0.022)], 0.0035, wick.m, None, 4)
        if i == 13:
            continue
        for mt, s, dz in ((hot, 1.0, 0.0), (core, 0.55, -0.010)):
            C.lathe("flame", [(0, 0), (0.010 * s, 0.010), (0.0145 * s, 0.028), (0.011 * s, 0.055), (0.004 * s, 0.085), (0, 0.102)], mt.m, None, 24, (x + lean * 0.4, y, z + h + 0.012 + dz)).scale = (1, 1, s)
        C.point("light", (x, y - 0.01, z + h + 0.06), 7.5, (1.0, 0.52, 0.18), 0.02)
    fog(0.05, (1.0, 0.7, 0.45), (8, 9, 5), (0, 4.4, 2.4))
    view()


def figure():
    """Somebody at the far end of the corridor; the page shows only the outline."""
    import figures as F

    WORLD[0] = False
    F.person(bpy.context.scene.collection, F.wool("coat", (0.02, 0.02, 0.022)), slump=10, arms=4, yaw=-90, gender=0.4, weight=0.35, height=0.75)
    C.area("rim", (1.6, 2.6, 3.2), (0, 0, 1.0), (1, 1), 120, (0.6, 0.76, 0.82))
    C.area("rim2", (-1.8, 2.2, 2.4), (0, 0, 1.0), (1, 1), 70, (0.6, 0.76, 0.82))
    ortho((0, -6, 0.98), (math.pi / 2, 0, 0), 2.0)
    C.render(out, 500 * a.scale, 1000 * a.scale)


figure() if job[0] == "figure" else {"1": room1, "2": room2, "3": room3, "4": room4}[job[1]]()
