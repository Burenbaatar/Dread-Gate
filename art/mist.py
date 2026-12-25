"""Masks that let a picture end in drifting mist instead of at an edge, and a strip of smoke to pass in front of it.

python art/mist.py public/art/mist        writes a.webp b.webp (upright-ish), wide.webp, smoke.webp, flakes.webp
"""
import pathlib
import sys

import cv2
import numpy as np

out = pathlib.Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)


def cloud(w, h, seed, cell, wrap=False):
    r = np.random.default_rng(seed)
    v, amp, tot = np.zeros((h, w), np.float32), 1.0, 0.0
    for o in range(6):
        c = cell / 2**o
        gw, gh = max(2, round(w / c)), max(2, round(h / c))
        g = r.random((gh + 3, gw + 3), np.float32)
        if wrap:
            g[:, gw:] = g[:, :3]
        x, y = np.meshgrid(np.linspace(1, gw + 1, w, endpoint=False), np.linspace(1, gh + 1, h), indexing="xy")
        v += amp * cv2.remap(g, x.astype(np.float32), y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        tot += amp
        amp *= 0.55
    return v / tot


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mask(name, w, h, seed, inset):
    """inset: how much of each side (left, top, right, bottom) belongs to the mist."""
    x, y = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h))
    l, t, r, b = inset
    d = np.minimum.reduce([x / l, y / t, (1 - x) / r, (1 - y) / b])
    asp = w / h
    warp = (cloud(w, h, seed + 9, w * 0.30) - 0.5) * 1.1
    n = (cloud(w, h, seed, w * 0.24) - 0.5) * 1.9 + (cloud(w, h, seed + 3, w * 0.09) - 0.5) * 1.1 + warp
    m = step(0.18, 1.25, d + n * np.clip(1.6 - d * 0.55, 0, 1))
    qx, qy = np.abs(x - 0.5) * 2, np.abs(y - 0.5) * 2
    m *= step(1.12, 0.72, (qx**3 + qy**3) ** (1 / 3) + n * 0.10)  # and never ends in a corner
    m *= step(0.0, 0.30, np.minimum.reduce([x * asp, y, (1 - x) * asp, 1 - y]) * 3.2)  # never cut by the box itself
    a = (cv2.GaussianBlur(m, (0, 0), 2.0) * 255).astype(np.uint8)
    cv2.imwrite(str(out / f"{name}.webp"), np.dstack([a * 0, a * 0, a * 0, a]), [cv2.IMWRITE_WEBP_QUALITY, 60])
    return a


a = mask("a", 720, 600, 4, (0.15, 0.13, 0.15, 0.22))
b = mask("b", 720, 600, 21, (0.15, 0.13, 0.15, 0.22))
c = mask("wide", 1200, 760, 33, (0.13, 0.11, 0.13, 0.20))
s = cloud(1200, 360, 50, 300, True)
y = np.linspace(0, 1, 360)[:, None]
big = np.hstack([s, s, s])
s = s - cv2.GaussianBlur(big, (0, 0), 130)[:, 1200:2400]
s = (s - s.min()) / (s.max() - s.min())
sm = step(0.44, 0.80, s) * step(0, 0.35, y) * step(0, 0.35, 1 - y)
sm = (cv2.GaussianBlur(sm.astype(np.float32), (0, 0), 3) * 225).astype(np.uint8)
tint = lambda al, bgr: np.dstack([np.full_like(al, v) for v in bgr] + [al])
cv2.imwrite(str(out / "smoke.webp"), tint(sm, (74, 62, 52)), [cv2.IMWRITE_WEBP_QUALITY, 55])
r = np.random.default_rng(3)
fl = np.zeros((420, 420), np.float32)
for _ in range(34):
    fx, fy, fr, fa = r.uniform(0, 420), r.uniform(0, 420), r.uniform(0.9, 2.5), r.uniform(0.35, 0.95)
    Y, X = np.mgrid[0:420, 0:420]
    dx, dy = (X - fx + 210) % 420 - 210, (Y - fy + 210) % 420 - 210
    fl = np.maximum(fl, fa * step(fr * 1.7, fr * 0.3, np.hypot(dx, dy)))
fl = (fl * 255).astype(np.uint8)
cv2.imwrite(str(out / "flakes.webp"), tint(fl, (235, 226, 214)), [cv2.IMWRITE_WEBP_QUALITY, 60])
if len(sys.argv) > 2:
    cv2.imwrite(sys.argv[2], np.hstack([cv2.resize(i, (int(i.shape[1] * 400 / i.shape[0]), 400)) for i in (a, b, c, sm)]))
