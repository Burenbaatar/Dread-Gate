/**
 * The ways of the house. You stand in a hall. Straight ahead a long corridor goes on, with a door for every
 * story, left and right in turn; beside it stairs go up to the premium gate.
 * There are two ways to walk. Scrolling walks through the corridor: how far the page is, q in screens, says where
 * you stand, where you look and how far the doors are open. Or you name a door and walk to it straight, past every
 * door in between; when you are there, you stand exactly where scrolling would have brought you.
 * One number, p, says where you are: 0 in the hall, more along the corridor, less up the stairs.
 * All lengths are in metres; x is to the right, z straight ahead. The hall ends at z = 0.
 */
import { clamp, lerp, smooth } from "@/lib/math";

export const SEG = 6; // from door to door, and from lamp to lamp
export const HALF = 1.3; // half the width of the corridor, and of the stairs
export const TALL = 2.9;
export const DOOR = { w: 1.06, h: 2.16 };
/** The wall of the hall with its two openings, and the floor in front of it. */
export const HALL = { mid: 1.5, wide: 9, deep: 3.6 };
/** The stairs, as in art/blender/stairs.py; x is their middle. */
export const WELL = { x: 3, foot: 0.5, steps: 16, run: 0.3, up: 0.17, landing: 2 };
export const RISE = WELL.steps * WELL.up;
export const TOP = WELL.foot + WELL.steps * WELL.run;
export const GATE = TOP + WELL.landing;

/** The hall: from here the list is read, and both ways are seen. */
export const FOOT = -1;
/** The first of the doors is the gate up the stairs. */
export const PREMIUM = 0;

export const doorZ = (i: number) => SEG * (i - 0.5);
/** The first door is on the left, away from the stairs. */
export const sideOf = (i: number) => (i % 2 ? -1 : 1);

export const slope = (z: number) => clamp((z - WELL.foot) / WELL.run, 0, WELL.steps) * WELL.up;
/** Feet feel every edge, the head does not. */
const level = (z: number) => [-0.8, -0.4, 0, 0.4, 0.8].reduce((s, d) => s + slope(z + d) / 5, 0);

const BACK = -5; // where you stand in the hall
const CLIMB = GATE - 2.95 - BACK; // from there to the gate
const FAR = 2.25; // how far from a door you turn to it, and how near you come
const CLOSE = 1.95;

/** How much scrolling the hall, one door and the end of the corridor take, in screens. */
const START = 0.3;
const EACH = 1.4;
const END = 0.95;
/** Where in its stretch a door stands open and waits. */
const HOLD = 0.88;

// n is always how many doors there are, the gate among them
export const length = (n: number) => START + (n - 1) * EACH + END;
/** How far the page is when you stand at this door. The gate is reached from the hall; n is the end. */
export const stopAt = (i: number, n: number) => (i <= PREMIUM ? 0 : i >= n ? length(n) : START + (i - 1 + HOLD) * EACH);
/** Which place the page is at: the hall, a door, or the end. */
export const placeAt = (q: number, n: number) => (q < 0.12 ? FOOT : q > length(n) - 0.32 ? n : clamp(Math.floor((q - START) / EACH) + 1, 1, n - 1));
/** Which place the walk goes on to when the hand lets go: onwards, unless it hardly moved. */
export function rest(q: number, dir: number, n: number): number {
  const all = Array.from({ length: n + 1 }, (_, i) => stopAt(i, n));
  if (dir > 0) return all.find((v) => v > q - 0.012) ?? q;
  return all.findLast((v) => v < q + 0.012) ?? q;
}

const ramp = (a: number, b: number, v: number) => clamp((v - a) / (b - a));
const upright = (aspect: number) => aspect < 0.95;
/** How far beside a door you stop, so that there is room for its name on the wall. */
const aside = (dist: number, aspect: number) => (upright(aspect) ? 0 : dist * 0.56 * Math.min(aspect, 2) * 0.47);
/** What is behind the door hangs where you look, not straight behind it. */
export const behind = (deep: number, aspect: number) => (aside(CLOSE, aspect) * deep * 0.86) / CLOSE;

export type Pose = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  /** Tangent of half the height of the view, and where the middle of it is moved to. */
  tan: number;
  shiftX: number;
  shiftY: number;
  /** How far you have turned to a door in the corridor. */
  turn: number;
  /** 1 in the hall, where the list is; 1 where a name is to be read; 1 before the gate. */
  foot: number;
  words: number;
  gate: number;
  /** 1 before the wall at the end. */
  end: number;
};

/** Where you are, the door you are turned to and how much, and how far every door is open. */
type Stand = { p: number; door: number; turn: number; open: number[] };

const PULL = 13; // how hard you start and stop
const FAST = 15;

export class Climber implements Stand {
  p = 0;
  door = FOOT;
  turn = 0;
  /** 0..1 for every door. For the gate: how awake it is. */
  open: number[];
  speed = 0;
  /** The door you walk to straight. */
  goal = FOOT;
  private eye = 0;
  private q = 0;
  private want = 0;
  private fresh = true;
  private straight = false;
  private up = false;
  private aspect = 1.6;

  constructor(private n: number) {
    this.open = Array(n).fill(0);
  }

  size(aspect: number) {
    this.aspect = aspect;
  }

  /** The page is at q. straight: go there without looking at the doors on the way. */
  to(q: number, straight: boolean) {
    this.want = q;
    if (this.fresh) this.q = q;
    else if (straight || this.up) this.straight = true;
    this.fresh = this.up = false;
  }

  /** Up the stairs, to the gate. */
  rise() {
    this.fresh = false;
    this.up = this.straight = true;
  }

  private stand(i: number) {
    if (i === FOOT) return 0;
    if (i === PREMIUM) return -CLIMB;
    return (i < this.n ? doorZ(i) + aside(FAR, this.aspect) : SEG * this.n - 2.7) - BACK;
  }

  /** How you stand when the page is at q. */
  private lay(q: number): Stand {
    const { n } = this;
    const a = (q - START) / EACH;
    const open: number[] = Array(n).fill(0);
    let [p, door, turn] = [0, FOOT, 0];
    for (let i = 1; i < n; i++) {
      const v = a - i + 1;
      p += (this.stand(i) - this.stand(i === 1 ? FOOT : i - 1)) * smooth(i === 1 ? -START / EACH : 0, 0.5, v);
      open[i] = smooth(0.56, 0.84, v) * (1 - smooth(1.5, 1.7, v));
      const look = Math.min(ramp(0.34, 0.62, v), 1 - ramp(0.96, 1.17, v));
      if (look > turn) [door, turn] = [i, look];
    }
    p += (this.stand(n) - this.stand(n - 1)) * smooth(0.02, END / EACH, a - n + 1);
    return { p, door, turn, open };
  }

  step(dt: number) {
    if (!this.straight) {
      const was = this.p;
      this.q += (this.want - this.q) * (1 - Math.exp(-dt / 0.13));
      if (Math.abs(this.want - this.q) < 0.0004) this.q = this.want;
      Object.assign(this, this.lay(this.q));
      this.eye = this.p;
      this.speed = (this.p - was) / dt;
      this.goal = FOOT;
      return;
    }
    const to: Stand = this.up ? { p: -CLIMB, door: PREMIUM, turn: 1, open: this.open.map((_, i) => +(i === PREMIUM)) } : this.lay(this.want);
    this.goal = to.door;
    // first turn away from the door, then walk
    if (this.door !== to.door) {
      this.turn = Math.max(0, this.turn - dt / 0.45);
      if (!this.turn) this.door = to.door;
    }
    const there = this.door === to.door;
    const free = there ? 1 : 1 - smooth(0.1, 0.75, this.turn);
    const left = to.p - this.p;
    const fast = this.p < -1 ? 9 : FAST; // stairs are slower than a floor
    const want = Math.sign(left) * Math.min(fast * free, Math.sqrt(2 * PULL * Math.abs(left)));
    this.speed = Math.abs(want) < Math.abs(this.speed) && want * this.speed >= 0 ? want : this.speed + clamp(want - this.speed, -PULL * dt, PULL * dt);
    const by = this.speed * dt;
    if (Math.abs(left) < 0.004 || (by * left > 0 && Math.abs(by) >= Math.abs(left))) {
      this.p = to.p;
      this.speed = 0;
    } else this.p += by;
    this.eye += (this.p - this.eye) * (1 - Math.exp(-dt / 0.1));
    if (there && this.turn > to.turn) this.turn = Math.max(to.turn, this.turn - dt / 0.45);
    else if (there && Math.abs(to.p - this.p) < 1.7) this.turn = Math.min(to.turn, this.turn + dt / 0.85);
    for (let i = 0; i < this.n; i++) {
      const wide = i === to.door && !(there && this.turn > 0.55) ? 0 : to.open[i];
      this.open[i] += clamp(wide - this.open[i], -dt / 0.45, dt / 1.1);
    }
    // from here on the page leads again
    const same = (a: number, b: number) => Math.abs(a - b) < 0.004;
    if (!this.up && there && !this.speed && same(this.eye, to.p) && same(this.turn, to.turn) && this.open.every((v, i) => same(v, to.open[i]))) {
      this.straight = false;
      this.q = this.want;
    }
  }

  get busy() {
    return this.speed !== 0 || this.at() === null || (!this.straight && this.q !== this.want);
  }

  /** Where you have arrived; null on the way. */
  at(): number | null {
    if (this.door !== FOOT) return this.turn > 0.85 && this.open[this.door] > 0.3 ? this.door : null;
    return Math.abs(this.eye) < 2.5 ? FOOT : this.eye > this.stand(this.n) - 0.9 ? this.n : null;
  }

  pose(): Pose {
    const { aspect, door } = this;
    const up = upright(aspect);
    const near = smooth(0, 1, this.turn);
    const turn = door > PREMIUM ? near : 0;
    const s = sideOf(door);
    const climb = clamp(-this.eye / CLIMB);
    const far = Math.abs(this.eye);
    const foot = (1 - smooth(0.4, 4, far)) * (1 - turn);
    const gate = smooth(0.62, 1, climb);
    const dist = lerp(FAR, up ? 2.1 : CLOSE, door > PREMIUM ? smooth(0, 1, this.open[door]) : 0);
    const z = BACK + far;
    const tan = lerp(lerp(up ? 0.78 : 0.6, up ? 0.78 : 0.56, foot), up ? 0.74 : 0.56, Math.max(turn, gate));
    // in the hall you stand between the two ways; an upright screen has only room for the stairs and a little more
    const x = lerp(this.eye < 0 ? WELL.x : 0, up ? WELL.x - 0.7 : HALL.mid, 1 - smooth(0, 4.6, far));
    return {
      x: x + s * (HALF - dist) * turn,
      y: (climb ? level(z) : 0) + lerp(lerp(1.5, 1.42, gate), 1.15, foot) - 0.23 * turn,
      z: z - (aside(FAR, aspect) - aside(dist, aspect)) * turn,
      yaw: s * (Math.PI / 2 + (up ? 0 : 0.07)) * turn,
      pitch: 0.1 * foot + 0.17 * smooth(0.12, 0.4, climb) * (1 - gate) - 0.02 * (climb ? 0 : (1 - turn) * (1 - foot)),
      tan,
      // the right edge of the stairs stays at the right edge of the screen, whatever its shape
      shiftX: up ? 0 : Math.max(0, 1.02 - 2.9 / (-BACK * 0.56 * aspect)) * foot + 0.44 * gate,
      shiftY: up ? 0.3 * Math.max(foot, turn, gate) : -0.05 * gate,
      turn,
      foot,
      words: Math.max(turn, gate) * near,
      gate,
      end: smooth(-2.4, -0.4, this.eye - this.stand(this.n)),
    };
  }
}
