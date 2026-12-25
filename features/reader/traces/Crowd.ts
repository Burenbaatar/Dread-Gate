import type { MakeTrace } from "./types";
import { Ground, dice, image, ready } from "./util";

/** How many are behind the truck when each chapter ends. In the last one the street is empty. */
const COUNT = [3, 8, 13, 18, 26, 38, 74, 0];

/**
 * Ус ирлээ: the street from above. The water truck goes down the snow with you, and the ones who heard
 * it come after. While you read on they stay behind; when you stop, they catch up.
 */
export const Crowd: MakeTrace = () => {
  const truck = image("/art/traces/truck.webp");
  const snow = new Ground("#8599a5", 0.64, 192);
  const r = dice(1907);
  const people = Array.from({ length: 74 }, (_, i) => ({
    side: (r() * 2 - 1) * (0.55 + 0.45 * r()),
    back: 14 + (i / 74) * 210 * (0.5 + r() * 0.8),
    lag: 0.25 + r() * 1.5,
    size: 0.82 + r() * 0.36,
    coat: ["#141a1f", "#1b2126", "#20262a", "#171412", "#2a2522", "#0f1418"][Math.floor(r() * 6)],
    pale: r() > 0.72,
    y: -1e4,
    turn: r() * 6.3,
    step: r() * 6.3,
  }));
  let gather = 0;

  return {
    ready: () => ready(truck) && snow.ready,
    draw({ g, w, h, y, top, bottom, slim, chapter, within, speed, idle, t, dt, still }) {
      const cx = slim ? w / 2 : w * 0.46;
      const k = slim ? 0.44 : 1;
      const TW = 40 * k;
      const TL = TW * 2.5;
      snow.draw(g, w, h, cx, slim);
      const road = (v: number) => cx + Math.sin((v - top) * 0.006 + 0.4) * 9 * k;

      // two ruts behind the wheels
      for (const dx of [-TW * 0.36, TW * 0.36]) {
        for (const [o, width, style] of [
          [-0.9, 6.2 * k, "rgba(210,228,238,0.12)"],
          [0.5, 5 * k, "rgba(6,12,16,0.46)"],
        ] as const) {
          g.beginPath();
          for (let v = 0; v <= y - TL * 0.1; v += 6) g[v ? "lineTo" : "moveTo"](road(v) + dx + o, v);
          g.lineWidth = width;
          g.strokeStyle = style;
          g.stroke();
        }
      }

      // the well: two yellow cans are waiting
      const wy = Math.min(h - 26 * k, bottom + 44 * k);
      for (const [dx, a] of [
        [-9, -0.12],
        [8, 0.2],
      ]) {
        g.save();
        g.translate(road(wy) + dx * k * 1.2, wy);
        g.rotate(a);
        g.fillStyle = "rgba(2,6,9,0.5)";
        g.fillRect(-5 * k, -3 * k, 14 * k, 11 * k);
        g.fillStyle = "#d29a1d";
        g.beginPath();
        g.roundRect(-6 * k, -4.4 * k, 12 * k, 8.8 * k, 2 * k);
        g.fill();
        g.strokeStyle = "#8b6410";
        g.lineWidth = 1.2 * k;
        g.beginPath();
        g.moveTo(-3 * k, 0);
        g.lineTo(2 * k, 0);
        g.stroke();
        g.restore();
      }

      const last = COUNT[chapter - 1] ?? 0;
      const count = last + ((COUNT[chapter] ?? 0) - last) * within;
      gather += ((idle > 0.5 || still ? 1 : 0) - gather) * Math.min(1, dt * (idle > 0.5 ? 0.55 : 3));
      const rear = y - TL * 0.55;
      const shown = people.slice(0, Math.ceil(people.length));
      for (let i = 0; i < shown.length; i++) {
        const q = shown[i];
        const alpha = Math.max(0, Math.min(1, count - i));
        // when gathered they press against the tank and along its sides
        const near = 4 + (i % 12) * 7 + Math.floor(i / 12) * 5;
        const back = (q.back * (1 - gather) + near * 0.62 * gather) * k;
        const goal = rear - back + (gather * (i % 5 === 0 ? TL * 0.55 : 0));
        if (q.y < -9e3 || Math.abs(goal - q.y) > 600) q.y = goal;
        const was = q.y;
        q.y += (goal - q.y) * (still ? 1 : Math.min(1, dt / (0.12 + q.lag * 0.5)));
        if (alpha <= 0.01 || q.y < -20) continue;
        const moving = Math.min(1, Math.abs(q.y - was) / (dt * 26 + 0.001));
        if (!still) q.step += dt * (2 + moving * 9);
        const wide = (slim ? 0.42 : 0.40) * w;
        const press = gather * Math.max(0, 1 - Math.abs(q.y - y) / (TL * 0.6));
        let x = road(q.y) + q.side * wide * (1 - 0.35 * gather);
        const clear = TW * 0.72;
        if (press > 0.05 && Math.abs(x - road(q.y)) < clear) x = road(q.y) + Math.sign(q.side || 1) * clear;
        x += Math.sin(q.step * 0.5 + q.turn) * 0.9 * k;
        person(g, x, q.y, 1.0 * k * q.size, q.coat, q.pale, Math.sin(q.step) * (0.35 + moving), alpha, gather, (road(y) - x) * 0.012);
      }

      // headlights, then the truck itself
      const x = road(y);
      const a = Math.atan2(road(y + 5) - road(y - 5), 10);
      g.save();
      g.translate(x, y);
      g.rotate(-a);
      g.globalCompositeOperation = "lighter";
      for (const dx of [-TW * 0.3, TW * 0.3]) {
        g.save();
        g.translate(dx * 1.25, TL * 0.86);
        g.scale(0.44, 1);
        const f = g.createRadialGradient(0, -TL * 0.24, 0, 0, 0, TL * 0.62);
        f.addColorStop(0, "rgba(255,226,166,0.44)");
        f.addColorStop(0.5, "rgba(255,212,136,0.17)");
        f.addColorStop(1, "rgba(255,206,120,0)");
        g.fillStyle = f;
        // only what lies in front of the bumper; a clip here would cost a pause at the first turn
        g.fillRect(-TL, -TL * 0.39, TL * 2, TL * 1.39);
        g.restore();
      }
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "rgba(2,5,8,0.5)";
      g.beginPath();
      g.roundRect(-TW * 0.38, -TL * 0.44, TW, TL * 0.98, 5 * k);
      g.fill();
      if (ready(truck)) {
        const shake = still || Math.abs(speed) < 4 ? 0 : Math.sin(t * 46) * 0.35 * k;
        g.drawImage(truck, -TW / 2 + shake, -TL / 2, TW, TL);
      }
      g.restore();
    },
  };
};

/** Someone seen from above: a shadow thrown by a low moon, shoulders, arms, a head. */
function person(g: CanvasRenderingContext2D, x: number, y: number, s: number, coat: string, pale: boolean, swing: number, alpha: number, reach: number, turn: number) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.fillStyle = "rgba(2,7,11,0.42)";
  g.beginPath();
  g.ellipse(7 * s, 8 * s, 12 * s, 3.6 * s, 0.86, 0, 6.3);
  g.fill();
  g.rotate(-turn);
  g.scale(s, s);
  g.strokeStyle = coat;
  g.lineCap = "round";
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(-5, 0.5);
  g.lineTo(-4.4 + swing * 0.4, 4 + reach * 4.5 + swing * 2);
  g.moveTo(5, 0.5);
  g.lineTo(4.4 + swing * 0.4, 4 + reach * 4.5 - swing * 2);
  g.stroke();
  g.fillStyle = coat;
  g.beginPath();
  g.ellipse(0, 0, 6.2, 3.7, swing * 0.10, 0, 6.3);
  g.fill();
  g.strokeStyle = "rgba(176,204,218,0.34)";
  g.lineWidth = 0.8;
  g.beginPath();
  g.ellipse(0, 0, 6, 3.5, swing * 0.10, Math.PI * 1.02, Math.PI * 1.7);
  g.stroke();
  g.fillStyle = pale ? "#7e8a8e" : "#0b0d0f";
  g.beginPath();
  g.arc(0.2, 1.1, 2.9, 0, 6.3);
  g.fill();
  if (pale) {
    g.fillStyle = "#101315";
    g.beginPath();
    g.arc(0, 0.2, 2.7, Math.PI, 0);
    g.fill();
  }
  g.restore();
}
