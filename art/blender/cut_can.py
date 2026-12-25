"""Cuts the yellow water can out of the author's picture (art/source/us-irlee/sav.png).

python art/blender/cut_can.py        needs opencv-python-headless
writes sav-cut.png (can with alpha) and sav-hand.png (only the handprint, alpha)
"""
import pathlib

import cv2
import numpy as np

DIR = pathlib.Path(__file__).resolve().parent.parent / "source/us-irlee"
im = cv2.imdecode(np.fromfile(DIR / "sav.png", np.uint8), cv2.IMREAD_COLOR)
h, w = im.shape[:2]
# rough outlines by hand; GrabCut finds the real edge in a narrow band around them
OUTER = [(150,290),(178,190),(235,115),(300,95),(420,98),(560,86),(625,120),(645,140),(655,100),(700,84),(810,84),(862,112),(872,190),(880,228),(930,262),(955,320),(950,420),(945,900),(948,1210),(945,1320),(900,1385),(830,1430),(752,1494),(715,1474),(560,1474),(130,1420),(112,1440),(85,1370),(66,1290),(66,900),(68,480),(68,370),(90,310),(125,270)]
HOLE = [(318,196),(400,184),(520,176),(536,196),(530,225),(505,246),(400,250),(300,268),(306,232)]
k = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
full, hole = np.zeros((h, w), np.uint8), np.zeros((h, w), np.uint8)
cv2.fillPoly(full, [np.array(OUTER, np.int32)], 255)
cv2.fillPoly(hole, [np.array(HOLE, np.int32)], 255)
m = np.full((h, w), cv2.GC_BGD, np.uint8)
m[cv2.dilate(full, k(16)) > 0] = cv2.GC_PR_BGD
m[full > 0] = cv2.GC_PR_FGD
m[cv2.erode(full, k(20)) > 0] = cv2.GC_FGD
m[cv2.dilate(hole, k(14)) > 0] = cv2.GC_PR_FGD
m[hole > 0] = cv2.GC_PR_BGD
m[cv2.erode(hole, k(12)) > 0] = cv2.GC_BGD
cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
a = np.where((m == 1) | (m == 3), 255, 0).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(a)
a = np.where(lab == 1 + np.argmax(st[1:, 4]), 255, 0).astype(np.uint8)
soft = cv2.GaussianBlur(cv2.erode(a, k(1)), (0, 0), 1.1)
# colours just outside the edge come from inside, so no bright rim is left
core = cv2.erode(a, k(3))
fill = cv2.inpaint(cv2.resize(im, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA),
                   cv2.resize(cv2.subtract(cv2.dilate(a, k(8)), core), None, fx=.5, fy=.5, interpolation=cv2.INTER_NEAREST), 4, cv2.INPAINT_TELEA)
fill = cv2.resize(fill, (w, h), interpolation=cv2.INTER_CUBIC)
g = cv2.GaussianBlur(core, (0, 0), 1.2)[..., None] / 255.0
col = im * g + fill * (1 - g)
save = lambda name, img: cv2.imencode(".png", img)[1].tofile(DIR / name)
save("sav-cut.png", np.dstack([col, soft]).clip(0, 255).astype(np.uint8))

# the handprint: much darker and redder than the plastic around it
x0, y0, x1, y1 = 330, 360, 790, 1110
c = im[y0:y1, x0:x1].astype(np.float32)
base = cv2.GaussianBlur(cv2.dilate(im, k(24)), (0, 0), 30)[y0:y1, x0:x1].astype(np.float32)
d = 1 - c[..., 1] / np.maximum(base[..., 1], 1)
red = 1 - c[..., 1] / np.maximum(c[..., 2], 1)          # ridges and frost are dark too, but not red
al = np.clip((d - 0.52) / 0.22, 0, 1) * np.clip((cv2.GaussianBlur(red, (0, 0), 3) - 0.40) / 0.10, 0, 1)
yy, xx = np.mgrid[0:y1 - y0, 0:x1 - x0]
edge = np.minimum.reduce([xx, x1 - x0 - 1 - xx, yy, y1 - y0 - 1 - yy]) / 26.0
al = cv2.GaussianBlur((al * np.clip(edge, 0, 1)).astype(np.float32), (0, 0), 0.8)
save("sav-hand.png", np.dstack([c * 0.8, al * 255]).clip(0, 255).astype(np.uint8))
print("cut", w, h)
