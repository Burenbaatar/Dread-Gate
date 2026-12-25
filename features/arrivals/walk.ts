/**
 * The way through the corridor. One number, how far the page has been scrolled (in screen heights),
 * says where you stand, where you look and how far the doors are open. All lengths are in metres.
 */
import { lerp, smooth } from "@/lib/math";

export const SEG = 6; // a piece of the corridor with one lamp in its middle
export const HALF = 1.3; // half its width
export const TALL = 2.9;
export const DOOR = { w: 1.06, h: 2.16 };
/** How much scrolling the beginning, one door and the end take. */
const START = 0.3;
const EACH = 1.4;
const END = 0.95;
/** Where in its stretch a door stands open and waits. */
const HOLD = 0.88;

export const length = (n: number) => START + n * EACH + END;
export const doorZ = (i: number) => SEG * (i + 1.5);
export const sideOf = (i: number) => (i % 2 ? -1 : 1);
export const wallZ = (n: number) => SEG * (n + 2);

/** How far beside a door you stop, so that there is room for its name on the wall. */
const aside = (dist: number, aspect: number) => (aspect < 0.95 ? 0 : dist * 0.56 * Math.min(aspect, 2) * 0.47);
const CLOSE = 1.95;
/** What is behind the door hangs where you look, not straight behind it. */
export const behind = (deep: number, aspect: number) => (aside(CLOSE, aspect) * deep * 0.86) / CLOSE;

/** Far enough to see what is written on the last door. */
export const atEnd = (p: number, n: number) => p > length(n) - 0.32;

/** The places where the walk comes to rest: the beginning, every door, the end. */
export const stops = (n: number) => [0, ...Array.from({ length: n }, (_, i) => START + (i + HOLD) * EACH), length(n)];

export type Pose = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Tangent of half the height of the view, and where the middle of it is moved to. */
  tan: number;
  shift: number;
  /** The door you are looking at, and how much. */
  door: number;
  turn: number;
  open: number[];
};

export function pose(p: number, n: number, aspect: number): Pose {
  const upright = aspect < 0.95;
  const a = p - START;
  const q = (i: number) => (a - i * EACH) / EACH;

  let door = -1;
  let turn = 0;
  let near = 0;
  const open: number[] = [];
  for (let i = 0; i < n; i++) {
    const v = q(i);
    const t = smooth(0.34, 0.62, v) * (1 - smooth(0.96, 1.17, v));
    open.push(smooth(0.56, 0.84, v) * (1 - smooth(1.5, 1.7, v)));
    if (t > turn) {
      turn = t;
      door = i;
      near = smooth(0.6, HOLD, v) * (1 - smooth(0.95, 1.15, v));
    }
  }
  const tan = lerp(upright ? 0.78 : 0.6, upright ? 0.74 : 0.56, turn);
  const dist = lerp(2.25, upright ? 2.1 : CLOSE, near);
  const at = (i: number) => doorZ(i) + aside(2.25, aspect);

  let z = 0.9;
  for (let i = 0; i < n; i++) z += (at(i) - (i ? at(i - 1) : 0.9)) * smooth(i ? 0 : -START / EACH, 0.5, q(i));
  z += (wallZ(n) - 2.7 - at(n - 1)) * smooth(0.02, END / EACH, q(n));
  if (door >= 0) z -= (aside(2.25, aspect) - aside(dist, aspect)) * turn;
  const s = door >= 0 ? sideOf(door) : 1;
  return {
    x: s * (HALF - dist) * turn,
    y: lerp(1.5, 1.27, turn),
    z,
    yaw: s * (Math.PI / 2 + (upright ? 0 : 0.07)) * turn,
    tan,
    shift: upright ? 0.3 * turn : 0,
    door,
    turn,
    open,
  };
}

/** Which place the walk goes on to when the hand lets go: onwards, unless it hardly moved. */
export function rest(p: number, dir: number, n: number): number {
  const all = stops(n);
  if (dir > 0) return all.find((v) => v > p - 0.012) ?? p;
  return all.findLast((v) => v < p + 0.012) ?? p;
}
