export const image = (src: string) => {
  const i = new Image();
  i.decoding = "async";
  i.src = src;
  return i;
};
export const ready = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;

/** The same "random" numbers every time, so a trace does not change when you scroll back. */
export const dice = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s & 0xfffff) / 0xfffff;
  };
};

/** Soft irregular stains, painted once and stamped many times. */
export const stains = (rgb: string, n = 6) => {
  const r = dice(311);
  return Array.from({ length: n }, () => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    for (let i = 0; i < 70; i++) {
      const a = r() * 6.3;
      const d = 22 * Math.pow(r(), 0.8);
      const q = 1 + 9 * r() * (1 - d / 30);
      const x = 32 + Math.cos(a) * d;
      const y = 32 + Math.sin(a) * d;
      const f = g.createRadialGradient(x, y, 0, x, y, q);
      f.addColorStop(0, `rgba(${rgb},0.42)`);
      f.addColorStop(0.6, `rgba(${rgb},0.30)`);
      f.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = f;
      g.fillRect(x - q, y - q, q * 2, q * 2);
    }
    return c;
  });
};

/** A strip of real snow with soft sides, tinted, drawn once per size. */
export class Ground {
  private c: HTMLCanvasElement | null = null;
  private key = "";
  private img = image("/art/traces/ground.webp");
  constructor(
    private tint: string,
    private alpha: number,
    private width: number,
  ) {}
  get ready() {
    return ready(this.img);
  }
  draw(g: CanvasRenderingContext2D, w: number, h: number, cx = w / 2, slim = false) {
    if (!ready(this.img)) return;
    const key = `${w}x${h}`;
    if (key !== this.key) {
      this.key = key;
      const c = (this.c = document.createElement("canvas"));
      const k = Math.min(2, window.devicePixelRatio || 1);
      c.width = w * k;
      c.height = h * k;
      const x = c.getContext("2d")!;
      x.scale(k, k);
      const iw = Math.max(w, 130);
      const ih = (iw / this.img.naturalWidth) * this.img.naturalHeight;
      for (let y = 0, i = 0; y < h; y += ih, i++) {
        x.save();
        x.translate(0, i % 2 ? y + ih : y);
        x.scale(1, i % 2 ? -1 : 1); // mirrored, so the seam does not show
        x.drawImage(this.img, (w - iw) / 2, 0, iw, ih);
        x.restore();
      }
      x.globalCompositeOperation = "multiply";
      x.fillStyle = this.tint;
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = "destination-in";
      const half = slim ? w * 0.5 : this.width / 2;
      const f = x.createLinearGradient(cx - half, 0, cx + half, 0);
      f.addColorStop(0, "transparent");
      f.addColorStop(0.3, "#000");
      f.addColorStop(0.7, "#000");
      f.addColorStop(1, "transparent");
      x.fillStyle = f;
      x.fillRect(0, 0, w, h);
      const v = x.createLinearGradient(0, 0, 0, h);
      v.addColorStop(0, "transparent");
      v.addColorStop(0.14, "#000");
      v.addColorStop(0.9, "#000");
      v.addColorStop(1, "transparent");
      x.fillStyle = v;
      x.fillRect(0, 0, w, h);
    }
    g.globalAlpha = this.alpha;
    g.drawImage(this.c!, 0, 0, w, h);
    g.globalAlpha = 1;
  }
}
