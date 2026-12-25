import type { MakeTrace } from "./types";
import { dice } from "./util";

/** Гэрлээ бүү унтраа: a candle that burns down as you read. The flame bends when you hurry. */
export const Candle: MakeTrace = () => {
  const r = dice(7);
  const runs = Array.from({ length: 13 }, () => ({ x: r() * 2 - 1, l: 0.05 + r() * 0.30, w: 0.5 + r() * 0.6 }));
  let lean = 0;
  let push = 0;

  return {
    ready: () => true,
    draw({ g, w, h, y, top, bottom, slim, speed, t, dt, still }) {
      const cx = slim ? w / 2 : w * 0.46;
      const W = slim ? 11 : 38;
      const base = Math.min(h - (slim ? 14 : 26), bottom + (slim ? 24 : 46));
      const F = slim ? 20 : 62; // flame height
      // the air moves with the page
      const want = Math.max(-0.9, Math.min(0.9, speed / 420));
      push += (want - lean) * dt * 34 - push * dt * 5.5;
      lean += push * dt * 5;
      if (still) lean = 0;
      const fl = still ? 0 : Math.sin(t * 7.3) * 0.5 + Math.sin(t * 12.1 + 1) * 0.3 + Math.sin(t * 3.1) * 0.4;

      const glow = g.createRadialGradient(cx, y - F * 0.5, 0, cx, y - F * 0.5, Math.min(cx, w - cx) * (slim ? 1.9 : 1));
      const a = 0.34 + fl * 0.02;
      glow.addColorStop(0, `rgba(255,176,84,${a})`);
      glow.addColorStop(0.35, `rgba(214,116,42,${a * 0.34})`);
      glow.addColorStop(1, "rgba(120,50,10,0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, w, h);

      // wax
      const L = cx - W / 2;
      const body = g.createLinearGradient(L, 0, L + W, 0);
      body.addColorStop(0, "#5c4728");
      body.addColorStop(0.22, "#a98a58");
      body.addColorStop(0.5, "#c9ad79");
      body.addColorStop(0.78, "#8a6c40");
      body.addColorStop(1, "#3d2d18");
      g.fillStyle = body;
      g.beginPath();
      g.moveTo(L, base);
      g.lineTo(L, y + W * 0.10);
      g.quadraticCurveTo(L + W * 0.08, y - W * 0.05, L + W * 0.3, y + W * 0.05);
      g.quadraticCurveTo(cx, y + W * 0.14, L + W * 0.72, y + W * 0.03);
      g.quadraticCurveTo(L + W * 0.95, y - W * 0.06, L + W, y + W * 0.14);
      g.lineTo(L + W, base);
      g.closePath();
      g.fill();
      // what already ran down
      for (const d of runs) {
        const x = cx + d.x * W * 0.47;
        const ww = W * 0.12 * d.w;
        const len = Math.min((base - y) * 0.92, d.l * (bottom - top));
        if (len < 4) continue;
        const f = g.createLinearGradient(x - ww, 0, x + ww, 0);
        f.addColorStop(0, "rgba(120,92,54,0.9)");
        f.addColorStop(0.4, "rgba(222,196,146,0.95)");
        f.addColorStop(1, "rgba(92,68,38,0.9)");
        g.fillStyle = f;
        g.beginPath();
        g.moveTo(x - ww * 0.7, y + W * 0.08);
        g.lineTo(x - ww * 0.8, y + len);
        g.arc(x, y + len, ww, Math.PI, 0, true);
        g.lineTo(x + ww * 0.7, y + W * 0.08);
        g.fill();
      }
      // lit from inside near the flame
      const warm = g.createLinearGradient(0, y, 0, y + (slim ? 40 : 130));
      warm.addColorStop(0, "rgba(255,190,104,0.62)");
      warm.addColorStop(1, "rgba(255,150,60,0)");
      g.fillStyle = warm;
      g.fillRect(L, y + W * 0.06, W, Math.max(0, Math.min(slim ? 40 : 130, base - y - W * 0.06)));
      const dark = g.createLinearGradient(0, y + (base - y) * 0.2, 0, base);
      dark.addColorStop(0, "rgba(9,6,4,0)");
      dark.addColorStop(1, "rgba(9,6,4,0.78)");
      g.fillStyle = dark;
      g.fillRect(L - 4, y, W + 8, base - y + 2);
      // a pool at the foot
      g.fillStyle = "#33261a";
      g.beginPath();
      g.ellipse(cx, base, W * 0.92, W * 0.17, 0, 0, 6.3);
      g.fill();

      // wick and flame
      const wy = y + W * 0.05;
      const tip = lean * F * 0.75 + fl * F * 0.035;
      g.strokeStyle = "#160c06";
      g.lineWidth = slim ? 1.2 : 2.4;
      g.beginPath();
      g.moveTo(cx, wy + 2);
      g.quadraticCurveTo(cx, wy - F * 0.12, cx + lean * 3, wy - F * 0.2);
      g.stroke();
      const flame = (k: number, wide: number, lift: number, style: string | CanvasGradient) => {
        const H = F * k * (1 - Math.abs(lean) * 0.22 + fl * 0.03);
        const b = wy - F * lift;
        g.fillStyle = style;
        g.beginPath();
        g.moveTo(cx, b);
        g.bezierCurveTo(cx - W * wide, b - H * 0.10, cx - W * wide * 0.72 + tip * 0.35, b - H * 0.58, cx + tip * k, b - H);
        g.bezierCurveTo(cx + W * wide * 0.72 + tip * 0.35, b - H * 0.58, cx + W * wide, b - H * 0.10, cx, b);
        g.fill();
      };
      const outer = g.createLinearGradient(0, wy, 0, wy - F);
      outer.addColorStop(0, "rgba(60,90,190,0.35)");
      outer.addColorStop(0.18, "rgba(255,140,44,0.80)");
      outer.addColorStop(0.7, "rgba(255,196,96,0.92)");
      outer.addColorStop(1, "rgba(255,150,50,0.30)");
      g.globalCompositeOperation = "lighter";
      flame(1, slim ? 0.52 : 0.40, 0.02, outer);
      flame(0.66, slim ? 0.32 : 0.24, 0.07, "rgba(255,226,160,0.75)");
      flame(0.36, slim ? 0.2 : 0.14, 0.12, "rgba(255,248,226,0.8)");
      g.globalCompositeOperation = "source-over";
    },
  };
};
