"""Fern frost on a window pane, grown from the edges. Usage: python art/frost.py out.png"""
import math, random, sys
import cv2
import numpy as np

W, H, K = 1600, 1000, 2
rnd = random.Random(7)
img = np.zeros((H * K, W * K), np.float32)
who = np.zeros((H, W), np.int32)          # which fern owns a pixel

def seg(a, b, v, w):
    layer = (int(a[0] * K * 16), int(a[1] * K * 16)), (int(b[0] * K * 16), int(b[1] * K * 16))
    x0, x1 = sorted((a[0], b[0])); y0, y1 = sorted((a[1], b[1]))
    X0, Y0 = max(0, int(x0 * K) - 6), max(0, int(y0 * K) - 6)
    X1, Y1 = min(W * K, int(x1 * K) + 7), min(H * K, int(y1 * K) + 7)
    if X0 >= X1 or Y0 >= Y1: return
    t = np.zeros((Y1 - Y0, X1 - X0), np.uint8)
    o = (X0 * 16, Y0 * 16)
    cv2.line(t, (layer[0][0] - o[0], layer[0][1] - o[1]), (layer[1][0] - o[0], layer[1][1] - o[1]), 255, w, cv2.LINE_AA, 4)
    np.maximum(img[Y0:Y1, X0:X1], t.astype(np.float32) / 255 * v, out=img[Y0:Y1, X0:X1])

def free(p, me):
    x, y = int(p[0]), int(p[1])
    return not (0 <= x < W and 0 <= y < H) or who[y, x] in (0, me)

def claim(p, me, r=2):
    cv2.circle(who, (int(p[0]), int(p[1])), r, me, -1)

class Fern:
    def __init__(s, me, x, y, a, size):
        s.me, s.p, s.a, s.size, s.n, s.on = me, (x, y), a, size, 0, True
        s.bend = rnd.uniform(-0.010, 0.010)
        s.barbs = []
    def step(s):
        if not s.on: return
        u = s.n * 5 / s.size
        if u >= 1: s.on = False; return
        s.bend = max(-0.02, min(0.02, s.bend + rnd.uniform(-0.003, 0.003)))
        s.a += s.bend
        q = (s.p[0] + 5 * math.cos(s.a), s.p[1] + 5 * math.sin(s.a))
        ahead = (s.p[0] + 12 * math.cos(s.a), s.p[1] + 12 * math.sin(s.a))
        if not free(ahead, s.me): s.on = False; return
        seg(s.p, q, 0.95 - 0.35 * u, 3 if u < 0.5 else 2)
        claim(q, s.me, 3)
        s.p = q; s.n += 1
        long = s.size * 0.36 * (1 - u) ** 0.75 * min(1, 0.35 + u * 4) * rnd.uniform(0.72, 1.12)
        for side in (-1, 1):
            if rnd.random() < 0.9: s.barbs.append([q, s.a + side * rnd.uniform(0.88, 1.06), -side * 0.012, long, 0.0, side])
    def grow(s):
        keep = []
        for b in s.barbs:
            p, a, bend, long, done, side = b
            if done >= long: continue
            u = done / max(long, 1)
            q = (p[0] + 4 * math.cos(a), p[1] + 4 * math.sin(a))
            if not free((p[0] + 7 * math.cos(a), p[1] + 7 * math.sin(a)), s.me): continue
            seg(p, q, 0.70 - 0.38 * u, 1)
            claim(q, s.me, 2)
            tiny = 11 * (1 - u) * rnd.uniform(0.5, 1.2)
            if tiny > 2:
                for sd in (-1, 1):
                    e = (q[0] + tiny * math.cos(a + sd * 0.95), q[1] + tiny * math.sin(a + sd * 0.95))
                    if free(e, s.me): seg(q, e, 0.44 - 0.22 * u, 1)
            keep.append([q, a + bend, bend, long, done + 4, side])
        s.barbs = keep

ferns = []
def add(x, y, a, size): ferns.append(Fern(len(ferns) + 1, x, y, a, size))
for i in range(17): add(W * (i + rnd.uniform(0.2, 0.8)) / 17, -4, math.pi / 2 + rnd.uniform(-0.5, 0.5), rnd.uniform(130, 330))
for i in range(17): add(W * (i + rnd.uniform(0.2, 0.8)) / 17, H + 4, -math.pi / 2 + rnd.uniform(-0.6, 0.6), rnd.uniform(130, 360))
for i in range(11): add(-4, H * (i + rnd.uniform(0.2, 0.8)) / 11, rnd.uniform(-0.6, 0.5), rnd.uniform(150, 390))
for i in range(11): add(W + 4, H * (i + rnd.uniform(0.2, 0.8)) / 11, math.pi + rnd.uniform(-0.5, 0.6), rnd.uniform(150, 390))
def run():
    while any(f.on or f.barbs for f in ferns):
        for f in ferns: f.step(); f.grow()

run()
# smaller ones find the gaps, first along the frame and then from the ferns that are already there
for size in (190, 120, 80):
    for _ in range(70):
        if rnd.random() < 0.5: x, y = rnd.uniform(0, W), rnd.choice((rnd.uniform(0, 150), H - rnd.uniform(0, 150)))
        else: x, y = rnd.choice((rnd.uniform(0, 190), W - rnd.uniform(0, 190))), rnd.uniform(0, H)
        if who[int(min(y, H - 1)), int(min(x, W - 1))]: continue
        add(x, y, math.atan2(H / 2 - y, W / 2 - x) + rnd.uniform(-1.3, 1.3), size * rnd.uniform(0.6, 1.2))
    run()

img = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)
near = cv2.GaussianBlur(img, (0, 0), 2.2)
wide = cv2.GaussianBlur((who > 0).astype(np.float32), (0, 0), 14)
r = np.random.default_rng(3)
grain = cv2.GaussianBlur(r.random((H, W)).astype(np.float32), (0, 0), 0.8)
grain = (grain - grain.mean()) / grain.std()
out = 0.86 * img + 0.55 * near + wide * (0.13 + 0.035 * grain)
cv2.imwrite(sys.argv[1], (np.clip(out, 0, 1) * 255).astype(np.uint8))
