"""A boot print in frost, for the pages of «Та хоёр».  python art/print.py public/art/traces/print.webp"""
import sys

import cv2
import numpy as np

W, H, K = 112, 200, 4
r = np.random.default_rng(24)
m = np.zeros((H * K, W * K), np.float32)
c = lambda x, y: (int(x * K), int(y * K))
cv2.ellipse(m, c(57, 66), c(31, 50), 4, 0, 360, 1, -1, cv2.LINE_AA)  # ball of the foot
cv2.ellipse(m, c(53, 160), c(23, 30), 0, 0, 360, 1, -1, cv2.LINE_AA)  # heel
cv2.fillPoly(m, [np.array([c(31, 96), c(78, 100), c(70, 128), c(35, 128)])], 1, cv2.LINE_AA)
sole = m.copy()
for i, y in enumerate(range(24, 192, 11)):  # the tread stays a little deeper
    if 112 < y < 134:
        continue
    for s in (-1, 1):
        x = 55
        cv2.line(m, c(x + s * 2, y + 3), c(x + s * 34, y - 6), 0.42, int(4.2 * K), cv2.LINE_AA)
m = np.minimum(m, sole)
n = sum(cv2.resize(r.random((H // d, W // d), np.float32), (W * K, H * K), interpolation=cv2.INTER_CUBIC) * a for d, a in ((22, 0.45), (8, 0.3), (3, 0.25)))
edge = cv2.GaussianBlur(sole, (0, 0), 2.6 * K)
a = cv2.GaussianBlur(m, (0, 0), 0.9 * K) * np.clip((n - 0.26) * 2.6, 0.12, 1)
rim = np.clip(edge * (1 - sole) * 1.6, 0, 1) * np.clip((n - 0.34) * 3, 0, 1)
a = cv2.resize(np.clip(a * 0.72 + rim * 0.5, 0, 1), (W, H), interpolation=cv2.INTER_AREA)
out = np.dstack([np.full_like(a, 214), np.full_like(a, 200), np.full_like(a, 178), a * 255]).astype(np.uint8)
cv2.imwrite(sys.argv[1], out, [cv2.IMWRITE_WEBP_QUALITY, 90])
