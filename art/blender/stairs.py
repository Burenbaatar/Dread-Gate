# Part of corridor.py: the ground floor where the stories live, and the stairs that go up to the premium gate.
# On the pictures of the stairs x is the way up: 0.5 m of floor, sixteen steps, a landing of 2 m. The gate closes it.
STEPS, RUN, UP, FOOT = 16, 0.30, 0.17, 0.5
RISE, TOP, LONG = STEPS * UP, FOOT + STEPS * RUN, FOOT + STEPS * RUN + 2.0
BLOOD = (0.060, 0.0022, 0.0028)


def slope(x):
    return min(max((x - FOOT) / RUN, 0.0), STEPS) * UP


def along(self, axis="Z", kind="Object"):
    """Paint, damp and dirt keep their height above the steps, not above the ground."""
    v = pos(self, axis, kind)
    if axis != "Z":
        return v
    x = self.math("MINIMUM", self.math("MAXIMUM", self.math("SUBTRACT", pos(self, "X", kind), FOOT), 0.0), STEPS * RUN)
    return self.math("SUBTRACT", v, self.math("MULTIPLY", x, UP / RUN))


def color_of(m):
    return m.b.inputs["Base Color"].links[0].from_socket


def soot(m, near):
    """near is a socket: 0 where the wall is clean, 1 where the fire was."""
    burnt = m.ramp(m.math("ADD", near, m.math("MULTIPLY", m.math("SUBTRACT", m.noise(2.6, 9, 0.68), 0.5), 0.75)), [(0.25, 1.0), (0.80, 0.05)])
    m.wire("Base Color", m.mix(1.0, color_of(m), burnt, "MULTIPLY"))


def concrete(blood=False, side=0.905):
    """Bare concrete where people walk, oxblood paint along the walls, dirt in every corner.
    With blood: something was dragged up here."""
    m = C.textured("step", "concrete_floor_worn_001", 0.55, (0.86, 0.80, 0.72), 0.7, 0.008, (0.1, 0.75))
    x, y = m.pos("X"), m.pos("Y")
    far = m.math("ABSOLUTE", y)
    rag = m.math("MULTIPLY", m.math("SUBTRACT", m.noise(4.5, 8, 0.66), 0.5), 0.34)
    paint = m.ramp(m.math("ADD", far, rag), [(side - 0.02, 0.0), (side, 1.0)]) if side < 1 else m.math("GREATER_THAN", m.math("ADD", far, rag), side)
    worn = m.ramp(m.math("ADD", far, m.math("MULTIPLY", m.noise(2.2, 6), 0.5)), [(0.25, 1.35), (0.85, 0.72)])
    c = m.mix(1.0, m.col, worn, "MULTIPLY")
    c = m.mix(paint, c, m.mix(1.0, (0.105, 0.030, 0.024), m.ramp(m.noise(7.0, 6), [(0.3, 0.6), (0.7, 1.3)]), "MULTIPLY"))
    blot = m.ramp(m.noise(1.6, 9, 0.7), [(0.36, 0.42), (0.58, 1.0)])
    ao = m.node("ShaderNodeAmbientOcclusion", samples=16)
    ao.inputs["Distance"].default_value = 0.16
    dirt = m.ramp(ao.outputs["AO"], [(0.35, 0.16), (0.92, 1.0)])
    c = m.mix(1.0, m.mix(1.0, c, blot, "MULTIPLY"), dirt, "MULTIPLY")
    if blood:
        mid = m.math("MULTIPLY", m.math("SINE", m.math("MULTIPLY", x, 1.15)), 0.16)
        off = m.math("ABSOLUTE", m.math("SUBTRACT", y, mid))
        body = m.ramp(m.math("ADD", off, m.math("MULTIPLY", m.math("SUBTRACT", m.noise(3.4, 8, 0.7), 0.5), 0.42)), [(0.10, 1.0), (0.27, 0.0)])
        hair = m.ramp(m.noise(1.0, 7, 0.62, m.coords((0.8, 17.0, 2.0))), [(0.40, 0.0), (0.58, 1.0)])
        start = m.ramp(m.math("MULTIPLY", x, 0.2), [(0.04, 0.0), (0.16, 1.0)])
        pool = m.ramp(m.math("ADD", m.math("MULTIPLY", x, 0.1), m.math("MULTIPLY", m.math("SUBTRACT", m.noise(2.0, 6), 0.5), 0.14)), [(0.655, 0.0), (0.675, 1.0)])
        wide = m.ramp(m.math("ADD", off, m.math("MULTIPLY", m.math("SUBTRACT", m.noise(2.6, 6), 0.5), 0.5)), [(0.50, 1.0), (0.54, 0.0)])
        wet = m.math("MAXIMUM", m.math("MULTIPLY", m.math("MULTIPLY", body, hair), start), m.math("MULTIPLY", pool, wide))
        c = m.mix(wet, c, BLOOD)
        m.wire("Roughness", m.mix(wet, m.rgh, (0.34,) * 3))
    m.wire("Base Color", c)
    m.wire("Normal", m.bump(paint, 0.3, 0.003, m.bump(m.hgt, 0.5, 0.006)))
    return m


def steps(mat, seen=True):
    """Every edge is chipped in its own way."""
    n = 620
    y = np.linspace(-W / 2, W / 2, n)
    r = np.random.default_rng(3)
    for i in range(STEPS):
        cut = 0.010 + 0.004 * np.sin(y * r.uniform(5, 9) + r.uniform(0, 6))
        for _ in range(r.integers(3, 7)):  # where a boot has broken it
            c, w, d = r.uniform(-1.1, 1.1), r.uniform(0.02, 0.11), r.uniform(0.008, 0.030)
            cut = cut + d * np.clip(1 - ((y - c) / w) ** 2, 0, 1) ** 0.5
        cut = cut + np.abs(r.normal(0, 0.0012, n))
        x, z = FOOT + i * RUN, i * UP
        rows = [(x + 0 * y, z + 0 * y)]
        for t in np.linspace(0, math.pi / 2, 5):
            rows.append((x + cut * (1 - math.sin(math.pi / 2 - t)), z + UP - cut * (1 - math.sin(t))))
        rows.append((x + RUN + 0.02 + 0 * y, z + UP + 0 * y))
        P = np.stack([np.stack([p, y, q], -1) for p, q in rows])
        C.grid("step", P, mat, smooth=False).visible_camera = seen
    for x0, x1, z in ((-1.0, FOOT, 0.0), (TOP, LONG + 0.2, RISE)):
        C.box("landing", (x1 - x0, W, 0.2), ((x0 + x1) / 2, 0, z - 0.1), mat, None, 0.0).visible_camera = seen


def strip(name, lo, hi, thick, mat):
    """A board that follows the way: lo and hi are its edges above the slope at x."""
    xs = [-0.1, FOOT - 0.06, FOOT + 0.04, TOP - 0.10, TOP, LONG + 0.1]
    P = [[(x, -t, slope(x) + f(x)) for x in xs] for t, f in ((0, hi), (thick, hi), (thick, lo), (0, lo))]
    return C.grid(name, P, mat, smooth=False)


def rail(seen):
    """A varnished rail on iron arms."""
    wood = C.textured("rail", "dark_wood", 1.4, (0.95, 0.62, 0.42), 0.3, 0.002, (0.05, 0.4))
    iron = C.textured("arm", "rust_coarse_01", 1.4, (0.4, 0.38, 0.35), 0.4, 0.003, (0.1, 0.7), metal=0.4)
    k = UP / RUN
    C.tube("rail", [(FOOT + d, -0.09, d * k + 1.03) for d in (0.0, STEPS * RUN / 2, STEPS * RUN)], 0.029, wood.m, None, 12, kind="POLY").visible_camera = seen
    if not seen:
        for d in (0.35, 1.7, 3.1, 4.45):
            x, z = FOOT + d, d * k + 1.03
            C.tube("arm", [(x, 0, z - 0.09), (x, -0.06, z - 0.09), (x, -0.09, z - 0.03)], 0.008, iron.m, None, 8)
            C.box("plate", (0.05, 0.012, 0.09), (x, -0.006, z - 0.09), iron.m, None, 0.004)


def red():
    return Mat("blood", (0.030, 0.0010, 0.0014), 0.55)


def side():
    """The wall beside the steps. The nearer the gate, the blacker."""
    Mat.pos = along
    m = plaster()
    Mat.pos = pos
    soot(m, m.ramp(m.math("MULTIPLY", m.pos("X"), 0.1), [(0.40, 0.0), (0.72, 0.95)]))
    C.box("wall", (LONG + 0.6, 0.3, 7.0), (LONG / 2, 0.15, 3.0), m.m, None, 0.0)
    skirt = C.textured("skirt", "dark_wood", 0.9, (0.5, 0.42, 0.36), 0.4, 0.005, (0.2, 0.6))
    strip("stringer", lambda x: -0.1, lambda x: 0.33 if FOOT < x < TOP - 0.05 else 0.13, 0.034, skirt.m)
    # somebody held on to the wall with four fingers, and was pulled further
    r = np.random.default_rng(4)
    b = red()
    for f in range(4):
        a, e = 1.9 + 0.05 * f, 3.7 + r.uniform(-0.5, 0.4)
        xs = np.linspace(a, e, 26)
        pts = [(x, 0.001, slope(x) + 0.80 - 0.030 * f + 0.05 * math.sin(x * 3.1) + 0.012 * math.sin(x * 9 + f)) for x in xs]
        C.tube("smear", pts, [0.011 * (1 - (i / 25) ** 1.6) * r.uniform(0.55, 1.1) + 0.001 for i in range(26)], b.m, None, 4)
    was = set(bpy.data.objects)
    steps(concrete().m, False)
    for ob in set(bpy.data.objects) - was:
        ob.location.y -= W / 2
    rail(False)
    for x, p in ((0.6, 95), (3.4, 80), (6.3, 70)):
        sky("bulb", (x, -1.25, slope(x) + 2.8), (x, 0.0, slope(x) + 1.0), (0.6, 0.4), p, (0.97, 0.98, 0.88))
    C.area("fill", (LONG / 2, -7, 3), (LONG / 2, 0, 2.8), (8, 5), 330, (0.72, 0.84, 0.86))
    ortho((LONG / 2, -7, (RISE + HT) / 2), (math.pi / 2, 0, 0), LONG)
    C.render(out, LONG * PX, (RISE + HT) * PX)


def shine():
    for x, z in ((-0.4, 2.7), (3.0, 4.1), (6.2, 5.4)):
        C.area("bulb", (x, 0, z), (x, 0, 0), (0.5, 0.35), 90, (0.97, 0.97, 0.87))


def top_view():
    steps(concrete(True).m)
    shine()
    C.area("fill", (LONG / 2 - 1, 0, 8), (LONG / 2, 0, 0), (7, 2.6), 330, (0.62, 0.74, 0.76))
    ortho((LONG / 2, 0, 12), (0, 0, 0), LONG)
    C.render(out, LONG * PX * 0.8, W * PX * 0.8)


def front_view():
    """The faces of all the steps, seen from below."""
    steps(concrete(True).m)
    shine()
    C.area("fill", (-5, 0, 3.0), (2, 0, 1.2), (2.6, 2.6), 230, (0.62, 0.74, 0.76))
    ortho((-8, 0, RISE / 2), (math.pi / 2, 0, -math.pi / 2), max(W, RISE))
    C.render(out, W * PX * 0.8, RISE * PX * 0.8)


def rail_view():
    rail(True)
    x, k = TOP / 2 + FOOT / 2, math.atan2(UP, RUN)
    z = (x - FOOT) * UP / RUN + 1.03
    sky("bulb", (x - 1.2, -0.7, z + 1.5), (x, 0, z), (2.6, 0.3), 90, (0.97, 0.97, 0.87))
    sky("fill", (x, -4, z - 0.3), (x, 0, z), (6, 3), 120, (0.62, 0.74, 0.76))
    long = math.hypot(RISE, STEPS * RUN)
    ortho((x, -4, z), (math.pi / 2, -k, 0), long)
    C.render(out, long * PX, 0.062 * PX)


# ------------------------------------------------------------------ ground floor
def foot():
    """The wall of the entrance hall, 9 m of it: on the left the corridor goes on, on the right the stairs go up."""
    m = plaster()
    wood = C.textured("frame", "rough_wood", 0.8, (0.42, 0.36, 0.30), 0.5, 0.006, (0.15, 0.7))
    iron = C.textured("iron", "rust_coarse_01", 1.1, (0.34, 0.33, 0.31), 0.5, 0.006, (0.1, 0.8), metal=0.2)
    skirt = C.textured("skirt", "dark_wood", 0.9, (0.5, 0.42, 0.36), 0.4, 0.005, (0.2, 0.6))
    side = 4.5 - 2.8
    for sx in (-1, 1):
        C.box("wall", (side, 0.3, HT), (sx * (2.8 + side / 2), 0.15, HT / 2), m.m, None, 0.0)
        C.box("jamb", (0.15, 0.36, HT), (sx * 2.875, 0.13, HT / 2), wood.m, None, 0.012)
        C.box("skirting", (side - 0.15, 0.035, 0.13), (sx * (2.95 + (side - 0.15) / 2), -0.016, 0.065), skirt.m, None, 0.008)
        # the pipes go up through the ceiling before they reach the opening
        for z, rr, d in ((2.62, 0.034, 0.17), (2.52, 0.024, 0.08)):
            e = 2.97 + d
            C.tube("pipe", [(sx * 4.6, -0.085, z), (sx * (e + 0.05), -0.085, z), (sx * e, -0.085, z + 0.05), (sx * e, -0.085, 3.0)], rr, iron.m, None, 8, kind="POLY")
    C.box("post", (0.4, 0.3, HT), (0, 0.15, HT / 2), m.m, None, 0.0)
    for sx in (-1, 1):
        C.box("jamb", (0.09, 0.36, HT), (sx * 0.155, 0.13, HT / 2), wood.m, None, 0.012)
    for x in (-3.0, 0, 3.0):
        sky("bulb", (x, -1.6, 2.8), (x, 0.0, 1.0), (0.6, 0.4), 85, (0.97, 0.98, 0.88))
    sky("fill", (0, -6, 1.5), (0, 0, 1.4), (9, 3), 260, (0.72, 0.84, 0.86))
    ortho((0, -6, HT / 2), (math.pi / 2, 0, 0), 9)
    C.render(out, 9 * PX, HT * PX)


def ground():
    """The floor in front of the long wall, 6 x 3.6 m; the wall is at its upper edge."""
    m = concrete(side=1.52)
    C.box("floor", (L, 3.6, 0.1), (0, 0, -0.05), m.m, None, 0.0)
    C.box("wall", (L + 1, 0.2, 2.0), (0, 1.9, 1.0), m.m, None, 0.0).visible_camera = False
    C.area("bulb", (0, 0.4, 2.86), (0, 0.4, 0), (0.5, 0.35), 95, (0.96, 0.98, 0.86))
    C.area("fill", (0, 0, 6), (0, 0, 0), (6, 3.6), 150, (0.62, 0.74, 0.76))
    ortho((0, 0, 9), (0, 0, 0), L)
    C.render(out, L * PX * 0.7, 3.6 * PX * 0.7)


# ------------------------------------------------------------------ the gate
def bezier(p, n=14):
    t = np.linspace(0, 1, n)[:, None]
    p = np.array(p, float)
    return (1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t**2 * p[2] + t**3 * p[3]


def arch(w, tip, spring=1.30):
    """The outline of the gate in the emblem of the house, from the left foot over the tip to the right foot."""
    k = (tip - spring) / 1.30
    y = lambda v: spring + (v - 1.30) * k
    a = bezier([(w, y(1.30)), (w, y(1.64)), (0.76 * w, y(1.80)), (0.47 * w, y(2.00))])
    b = bezier([(0.47 * w, y(2.00)), (0.22 * w, y(2.17)), (0.05 * w, y(2.36)), (0, y(2.60))])
    right = np.concatenate([[(w, -0.1), (w, 0.6)], a, b[1:]])
    left = right[::-1] * (-1, 1)
    return np.concatenate([left[::-1], right[::-1][1:]])


def lens(cx, cz, long, wide, turn):
    """A cut made by a claw: long, thin, pointed at both ends, a little bent."""
    t = np.linspace(-1, 1, 15)
    up = [(s * long / 2, wide / 2 * (1 - s * s) + 0.05 * long * (1 - s * s)) for s in t]
    lo = [(s * long / 2, -wide / 2 * (1 - s * s) + 0.05 * long * (1 - s * s)) for s in t[::-1][1:-1]]
    c, s = math.cos(turn), math.sin(turn)
    return [(cx + p * c - q * s, cz + p * s + q * c) for p, q in up + lo]


def prism(name, outlines, y0, y1):
    v, f = [], []
    for o in outlines:
        n, b = len(o), len(v)
        v += [(x, y0, z) for x, z in o] + [(x, y1, z) for x, z in o]
        f += [tuple(b + i for i in range(n)), tuple(b + n + i for i in reversed(range(n)))]
        f += [(b + i, b + n + i, b + n + (i + 1) % n, b + (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    return C.link(ob)


def chain(a, b, sag, mat, n):
    from mathutils import Vector

    pts = [Vector(a).lerp(Vector(b), t) + Vector((0, 0, -sag * 4 * t * (1 - t))) for t in np.linspace(0, 1, n)]
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        d = (q - p).normalized()
        out_ = Vector((0, 1, 0))
        flat = d.cross(out_).normalized()
        w = flat if i % 2 else (out_ * 0.8 + flat * 0.6).normalized()
        c, l, r = (p + q) / 2, (q - p).length * 0.70, 0.019
        ring = []
        for t in np.linspace(0, math.tau, 16, endpoint=False):
            x = math.cos(t)
            ring.append(tuple(c + d * (math.copysign(l - r, x) if abs(x) > 1e-6 else 0) + d * r * x + w * r * math.sin(t)))
        C.tube("link", ring, 0.0075, mat, None, 6, True)


def hand(x, z, to, seed, skin, nail):
    """Too long fingers around the edge of a door. to is the side they reach to."""
    r = np.random.default_rng(seed)
    for i in range(4):
        k = (0.88, 1.0, 0.95, 0.74)[i]
        h = z - 0.040 * i
        s = (0.018, 0.006, -0.008, -0.026)[i]
        p = [(x, 0.17, h), (x + to * 0.004, 0.075, h), (x + to * 0.020, 0.022, h + 0.004), (x + to * (0.02 + 0.075 * k), 0.012, h + s * 0.5), (x + to * (0.02 + 0.135 * k), 0.030, h + s), (x + to * (0.02 + 0.178 * k), 0.044, h + s * 1.5 + r.uniform(-0.004, 0.004))]
        C.tube("finger", p, [0.015, 0.0155, 0.0165, 0.0135, 0.0125, 0.0070], skin, None, 10)
        C.ball("nail", (p[-1][0] + to * 0.004, 0.036, p[-1][2]), (0.013, 0.006, 0.0065), nail, None, 20)


def palm(x, z, k, turn, mat):
    """A bloody hand on the wood, and what ran down from it."""
    c, s = math.cos(turn), math.sin(turn)
    at = lambda u, v: (x + (u * c - v * s) * k, 0.047, z + (u * s + v * c) * k)
    for fx, fz, l in ((-0.055, 0.080, 0.075), (-0.020, 0.115, 0.085), (0.015, 0.115, 0.083), (0.048, 0.090, 0.072), (0.078, 0.020, 0.055)):
        C.ball("finger", at(fx, fz), (0.0095 * k, 0.0035, l / 2 * k), mat, None, 20, (0, fx * 3.0 - turn, 0))
    C.ball("palm", at(0, 0), (0.043 * k, 0.0035, 0.042 * k), mat, None, 24)
    r = np.random.default_rng(int(abs(x) * 900 + z * 100))
    for _ in range(8):
        u, ln = r.uniform(-0.05, 0.05) * k, r.uniform(0.10, 0.50)
        C.tube("run", [(x + u, 0.048, z), (x + u + 0.005, 0.048, z - ln * 0.6), (x + u + 0.003, 0.048, z - ln)], [0.006, 0.004, 0.0018], mat, None, 4)


def gate(on):
    """What closes the stairs: the gate of the emblem, burnt, chained from outside, scratched from inside.
    Two pictures: one with the light of the house, one with only the light behind it."""
    m = plaster()
    x, z = m.math("DIVIDE", m.pos("X"), 1.45), m.math("DIVIDE", m.math("SUBTRACT", m.pos("Z"), 1.5), 1.75)
    soot(m, m.math("SUBTRACT", 1.55, m.math("SQRT", m.math("ADD", m.math("MULTIPLY", x, x), m.math("MULTIPLY", z, z)))))
    outer, inner = arch(0.98, 2.84), arch(0.74, 2.52)
    w = W / 2 + 0.05
    me = bpy.data.meshes.new("wall")
    pts = [(-w, -0.1)] + [tuple(p) for p in arch(0.90, 2.74)] + [(w, -0.1), (w, HT + 0.1), (-w, HT + 0.1)]
    me.from_pydata([(p, 0, q) for p, q in pts], [], [tuple(range(len(pts)))])
    me.materials.append(m.m)
    C.link(bpy.data.objects.new("wall", me))
    stone = C.textured("stone", "worn_mossy_plasterwall", 0.8, (0.16, 0.145, 0.135), 1.0, 0.03, (0.1, 0.7))
    ridge = arch(0.86, 2.68)
    rows = [(outer, 0.01), (outer, -0.07), (outer * 0.55 + ridge * 0.45, -0.085), (ridge, -0.12), (ridge * 0.4 + inner * 0.6, -0.075), (inner, -0.065), (inner, 0.22)]
    C.grid("portal", [[(p, d, q) for p, q in o] for o, d in rows], stone.m, smooth=False)
    # planks, burnt through in places
    r = np.random.default_rng(11)
    iron = C.textured("iron", "rust_coarse_01", 1.3, (0.30, 0.25, 0.22), 0.6, 0.006, (0.15, 0.7), metal=0.5)
    cuts = []
    for cx, cz, turn, l in ((-0.33, 1.72, -1.02, 0.62), (0.36, 0.98, 1.12, 0.56), (-0.36, 0.72, -1.25, 0.40)):
        for i in range(4):
            o = (i - 1.5) * 0.066
            cuts.append(lens(cx - o * math.sin(turn), cz + o * math.cos(turn) + r.uniform(-0.03, 0.03), l * (0.72, 1.0, 0.93, 0.62)[i], 0.021, turn + r.uniform(-0.05, 0.05)))
    claw = prism("claw", cuts, -0.2, 0.3)
    claw.hide_render = True
    for sx in (-1, 1):
        for i in range(4):
            wide = 0.182
            x0 = sx * (0.027 + (i + 0.5) * wide)
            wood = C.textured(f"burnt{sx}{i}", "rough_wood", 0.75, (0.085 + 0.03 * r.random(), 0.066, 0.056), 1.0, 0.020, (0.25, 0.7), (i * 1.7 + sx, 0, r.uniform(0, 4)))
            crack = wood.ramp(wood.noise(1.0, 9, 0.7, wood.coords((9.0, 1.0, 1.6))), [(0.46, 0.0), (0.52, 1.0)])
            wood.wire("Base Color", wood.mix(crack, (0.004, 0.0035, 0.003), wood.col))
            wood.wire("Normal", wood.bump(crack, 0.9, 0.012, wood.bump(wood.hgt, 0.9, 0.015)))
            p = C.box("plank", (wide - r.uniform(0.006, 0.016), 0.05, 2.75), (x0, 0.075 + r.uniform(-0.006, 0.006), 1.30), wood.m, None, 0.006, (0, r.uniform(-0.004, 0.004), 0))
            b = p.modifiers.new("cut", "BOOLEAN")
            b.operation, b.object, b.solver = "DIFFERENCE", claw, "EXACT"
        for z0 in (0.36, 1.52):
            C.box("strap", (0.66, 0.014, 0.085), (sx * 0.40, 0.042, z0), iron.m, None, 0.004)
            for i in range(5):
                C.ball("rivet", (sx * (0.12 + i * 0.14), 0.034, z0), (0.014, 0.009, 0.014), iron.m, None, 20)
    link_ = C.textured("chain", "rust_coarse_01", 2.0, (0.42, 0.34, 0.29), 0.5, 0.003, (0.05, 0.6), metal=0.7)
    chain((-0.72, -0.055, 1.62), (0.72, -0.055, 0.98), 0.05, link_.m, 25)
    chain((0.72, -0.050, 1.66), (-0.72, -0.050, 0.92), 0.06, link_.m, 25)
    for p in ((-0.75, 1.63), (0.75, 0.97), (0.75, 1.67), (-0.75, 0.91)):
        C.tube("eye", [(p[0] + 0.035 * math.cos(t), -0.075, p[1] + 0.035 * math.sin(t)) for t in np.linspace(0, math.tau, 14, endpoint=False)], 0.010, iron.m, None, 6, True)
    lz = 1.15
    C.box("lock", (0.135, 0.050, 0.150), (0, -0.095, lz), link_.m, None, 0.014)
    C.tube("shackle", [(-0.045, -0.095, lz + 0.06), (-0.045, -0.095, lz + 0.13), (0, -0.095, lz + 0.168), (0.045, -0.095, lz + 0.13), (0.045, -0.095, lz + 0.06)], 0.012, link_.m, None, 8)
    hole = Mat("hole", (0, 0, 0), 1.0)
    C.ball("key", (0, -0.121, lz + 0.012), (0.013, 0.003, 0.013), hole.m, None, 20)
    C.box("key", (0.010, 0.004, 0.036), (0, -0.121, lz - 0.014), hole.m, None, 0.0)
    skin = Mat("skin", (0.30, 0.255, 0.225), 0.7)
    skin.wire("Base Color", skin.mix(1.0, (0.115, 0.092, 0.080), skin.ramp(skin.noise(22.0, 8, 0.7), [(0.36, 0.12), (0.66, 1.3)]), "MULTIPLY"))
    skin.set("Specular IOR Level", 0.2)
    nail = Mat("nail", (0.022, 0.012, 0.010), 0.3)
    hand(-0.004, 1.93, 1, 1, skin.m, nail.m)
    hand(0.004, 0.70, -1, 2, skin.m, nail.m)
    b = red()
    palm(0.40, 1.80, 1.35, 0.25, b.m), palm(-0.46, 1.16, 1.30, -0.35, b.m), palm(0.20, 0.62, 1.2, 0.1, b.m)
    if on:
        fire = Mat("fire", (0, 0, 0), 1.0)
        fire.set("Emission Color", (1.0, 0.050, 0.012, 1))
        fire.set("Emission Strength", 2.6)
        C.box("fire", (1.9, 0.02, 3.0), (0, 0.55, 1.4), fire.m, None, 0.0)
    else:
        sky("bulb", (0.25, -1.15, 2.84), (0, 0.0, 1.1), (0.5, 0.35), 100, (0.97, 0.95, 0.85))
        C.area("fill", (-1.0, -5, 1.2), (0, 0, 1.4), (3, 3), 130, (0.72, 0.84, 0.86))
    ortho((0, -5, HT / 2), (math.pi / 2, 0, 0), HT)
    C.render(out, W * PX, HT * PX)


{"side": side, "top": top_view, "front": front_view, "rail": rail_view, "foot": foot, "ground": ground, "gate": lambda: gate(False), "fire": lambda: gate(True)}[job[1]]()
