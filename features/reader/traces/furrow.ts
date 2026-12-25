import { dice, image, ready, stains } from "./util";

export type Point = { x: number; y: number; s: number };
export const STEP = 4;
/** snow lies there before anybody comes; mark is what the head leaves in it. */
type Piece = { from: number; to: number; x: number; y: number; w: number; h: number; snow: HTMLCanvasElement; mark: HTMLCanvasElement; done: boolean; state: string };

/** What a rolling head leaves in the snow: a broken hollow, pushed-out snow, blood once in every turn. Painted once, uncovered as it passes. */
export class Furrow {
  private pieces: Piece[] = [];
  private path: Point[] = [];
  private D = 84;
  private brush = { hollow: stains("7,13,18"), lump: stains("176,196,208"), old: stains("66,8,12"), wet: stains("112,11,17") };

  private ground = image("/art/traces/ground.webp");
  private tile: HTMLCanvasElement | null = null;

  constructor(private box: HTMLElement) {}

  lay(path: Point[], cuts: { from: number; to: number }[], D: number, vh: number) {
    this.free();
    this.path = path;
    this.D = D;
    for (const { from, to } of cuts) {
      // a long chapter is cut again, so that no canvas grows too tall
      const n = Math.max(1, Math.ceil((to - from) / Math.max(900, vh * 1.4)));
      for (let i = 0; i < n; i++) {
        const a = Math.round(from + ((to - from) * i) / n);
        const b = Math.round(from + ((to - from) * (i + 1)) / n);
        const reach = D * 1.3;
        const xs = path.slice(Math.max(0, Math.floor((a - reach) / STEP)), Math.ceil((b + reach) / STEP) + 1).map((p) => p.x);
        if (!xs.length) continue;
        const x = Math.max(0, Math.min(...xs) - D * 1.5);
        const p: Piece = { from: a, to: b, x, y: Math.max(0, a - D), w: Math.min(this.box.clientWidth, Math.max(...xs) + D * 1.5) - x, h: b - a + D * 2, snow: document.createElement("canvas"), mark: document.createElement("canvas"), done: false, state: "" };
        for (const c of [p.snow, p.mark]) Object.assign(c.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` });
        p.mark.style.visibility = "hidden";
        p.snow.width = p.mark.width = 0;
        this.box.prepend(p.snow, p.mark);
        this.pieces.push(p);
      }
    }
  }

  /** Uncovers everything behind the head. Returns true while a piece near the screen still has to be painted. */
  reveal(x: number, y: number, lean: number, view: number, vh: number): boolean {
    let painted = false;
    let left = false;
    const D = this.D;
    for (const p of this.pieces) {
      const near = p.y < view + vh * 2 && p.y + p.h > view - vh * 0.7;
      if (p.done && (p.y > view + vh * 4 || p.y + p.h < view - vh * 3)) {
        p.done = false;
        p.snow.width = p.mark.width = 0;
      }
      if (!p.done && near) {
        // one piece a frame, so nothing stutters
        if (painted || !(ready(this.ground) || this.ground.complete)) left = true;
        else {
          this.paint(p);
          painted = true;
        }
      }
      let state: string;
      if (y < p.from) state = "none";
      else if (y > p.to + D) state = "all";
      else {
        // everything on the near side of a line through the head
        const [tx, ty] = [Math.sin(lean), Math.cos(lean)];
        const [cx, cy] = [x - p.x, y - p.y];
        const L = 4000;
        const pt = (n: number, t: number) => `${(cx + ty * n - tx * t).toFixed(1)}px ${(cy - tx * n - ty * t).toFixed(1)}px`;
        state = `polygon(${pt(L, 0)},${pt(-L, 0)},${pt(-L, L)},${pt(L, L)})`;
      }
      if (state === p.state) continue;
      p.state = state;
      p.mark.style.visibility = state === "none" ? "hidden" : "visible";
      p.mark.style.clipPath = state === "all" || state === "none" ? "" : state;
    }
    return left;
  }

  free() {
    for (const p of this.pieces) {
      p.snow.width = p.mark.width = 0;
      p.snow.remove();
      p.mark.remove();
    }
    this.pieces = [];
  }

  /** A strip of real snow along the way, gone at its sides. */
  private cover(p: Piece, k: number) {
    const g = p.snow.getContext("2d");
    if (!g || !ready(this.ground)) return;
    const D = this.D;
    const line = this.path.filter((q, i) => i % 3 === 0 && q.y > p.from - D * 1.4 && q.y < p.to + D * 1.4);
    // stamped soft spots instead of a blurred line: the same look for a tenth of the work
    const spot = document.createElement("canvas");
    spot.width = spot.height = 96;
    const f = spot.getContext("2d")!;
    const fade = f.createRadialGradient(48, 48, 0, 48, 48, 48);
    fade.addColorStop(0, "rgba(0,0,0,0.30)");
    fade.addColorStop(0.45, "rgba(0,0,0,0.16)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    f.fillStyle = fade;
    f.fillRect(0, 0, 96, 96);
    g.scale(k, k);
    g.translate(-p.x, -p.y);
    // the next piece begins exactly where this one ends
    g.beginPath();
    g.rect(p.x, p.from, p.w, p.to - p.from);
    g.clip();
    let s = -1e9;
    for (const q of line) {
      if (q.s - s < D * 0.16) continue;
      s = q.s;
      const w = D * 2.5;
      g.drawImage(spot, q.x - w / 2, q.y - w / 2, w, w);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-in";
    const tile = g.createPattern(this.mirrored(), "repeat");
    if (!tile) return;
    const z = (k * D * 3.4) / this.ground.naturalWidth;
    tile.setTransform(new DOMMatrix([z, 0, 0, z, -p.x * k, -p.y * k]));
    g.fillStyle = tile;
    g.fillRect(0, 0, p.snow.width, p.snow.height);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = "rgba(14,24,33,0.62)";
    g.fillRect(0, 0, p.snow.width, p.snow.height);
  }

  /** The snow, turned over twice, so that it repeats without a seam. */
  private mirrored() {
    if (this.tile) return this.tile;
    const c = (this.tile = document.createElement("canvas"));
    const [w, h] = [this.ground.naturalWidth, this.ground.naturalHeight];
    c.width = w * 2;
    c.height = h * 2;
    const g = c.getContext("2d")!;
    for (const [sx, sy] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      g.setTransform(sx, 0, 0, sy, sx < 0 ? w * 2 : 0, sy < 0 ? h * 2 : 0);
      g.drawImage(this.ground, 0, 0);
    }
    return c;
  }

  private paint(p: Piece) {
    p.done = true;
    const k = p.w > 600 ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
    for (const c of [p.snow, p.mark]) {
      c.width = Math.round(p.w * k);
      c.height = Math.round(p.h * k);
    }
    this.cover(p, k);
    const g = p.mark.getContext("2d");
    if (!g) return;
    g.scale(k, k);
    g.translate(-p.x, -p.y);
    const { D, path } = this;
    const { hollow, lump, old, wet } = this.brush;
    const r = dice(41 + Math.round(p.from));
    const at = (s: number) => {
      // the path is short enough for a plain search
      let [a, b] = [0, path.length - 1];
      while (b - a > 1) {
        const m = (a + b) >> 1;
        if (path[m].s < s) a = m;
        else b = m;
      }
      const [q, z] = [path[a], path[b]];
      const len = Math.hypot(z.x - q.x, z.y - q.y) || 1;
      return { x: q.x, y: q.y, nx: (z.y - q.y) / len, ny: -(z.x - q.x) / len, turn: Math.atan2(z.x - q.x, z.y - q.y) };
    };
    const i0 = Math.max(0, Math.floor(p.from / STEP));
    const s0 = path[i0]?.s ?? 0;
    const s1 = path[Math.min(path.length - 1, Math.floor(p.to / STEP))].s;
    const stamp = (img: HTMLCanvasElement, x: number, y: number, w: number, h: number, a: number, rot: number) => {
      g.globalAlpha = a;
      g.setTransform(k, 0, 0, k, (x - p.x) * k, (y - p.y) * k);
      g.rotate(-rot);
      g.drawImage(img, -w / 2, -h / 2, w, h);
    };
    for (let s = s0; s < s1; s += D * 0.026) {
      const q = at(s + r() * D * 0.3);
      const c = r() * 2 - 1;
      const v = r();
      const pick = Math.floor(v * 5.99);
      if (r() < 0.6) {
        const w = D * (0.42 + 0.22 * v);
        stamp(hollow[pick], q.x + q.nx * D * c * 0.1, q.y + q.ny * D * c * 0.1, w, w, 0.26, q.turn);
      } else {
        const side = c < 0 ? -1 : 1;
        const w = D * (0.05 + 0.2 * v * v * v);
        const o = side * D * (0.34 + 0.05 * r() + 0.26 * Math.abs(c) ** 3);
        stamp(lump[pick], q.x + q.nx * o, q.y + q.ny * o, w * 1.3, w, side < 0 ? 0.42 : 0.2, r() * 6.3);
      }
    }
    // heavy where the neck touched, once in every turn
    const turn = Math.PI * D * 0.86;
    for (let s = s0; s < s1; s += D * 0.05) {
      const q = at(s + r() * 4);
      const v = r();
      const n = r();
      const beat = 0.5 + 0.5 * Math.cos((s / turn) * Math.PI * 2 + 2.6);
      if (beat < 0.16 && n < 0.8) continue;
      const w = D * (0.05 + 0.5 * v * v * beat);
      const o = (r() * 2 - 1) * D * (0.08 + 0.17 * n);
      const pick = Math.floor(n * 5.99);
      stamp(old[pick], q.x + q.nx * o, q.y + q.ny * o, w, w * (1.1 + 1.5 * n * beat), 0.3 + 0.45 * beat, q.turn);
      if (v > 0.45) stamp(wet[pick], q.x + q.nx * o, q.y + q.ny * o, w * 0.7, w * (0.8 + n * beat), 0.4 * beat, q.turn);
    }
  }
}
