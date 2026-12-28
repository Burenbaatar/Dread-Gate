/**
 * The ways of the house. The stories live on the ground floor, door beside door in one long wall; you look at
 * the wall and glide along it sideways. Where the wall begins, stairs go up to the premium gate.
 * One number, p, says where you are: 0 at the foot of the stairs, more along the wall, less up the stairs.
 * All lengths are in metres; x runs along the wall, z goes into it, the wall itself is at z = 0.
 */
import { clamp, lerp, smooth } from "@/lib/math";

export const SEG = 6; // from door to door, and from lamp to lamp
export const TALL = 2.9;
export const DEEP = 3.6; // the floor in front of the wall
export const DOOR = { w: 1.06, h: 2.16 };
/** The stairs, as in art/blender/stairs.py. */
export const WELL = { half: 1.3, foot: 0.5, steps: 16, run: 0.3, up: 0.17, landing: 2, lintel: 2.74 };
export const RISE = WELL.steps * WELL.up;
export const TOP = WELL.foot + WELL.steps * WELL.run;
export const GATE = TOP + WELL.landing;

/** The foot of the stairs: from here the list is read and the gate is seen. */
export const FOOT = -1;
/** The first of the doors is the gate up the stairs. */
export const PREMIUM = 0;

export const doorX = (i: number) => SEG * i;

export const slope = (z: number) => clamp((z - WELL.foot) / WELL.run, 0, WELL.steps) * WELL.up;
/** Feet feel every edge, the head does not. */
const level = (z: number) => [-0.8, -0.4, 0, 0.4, 0.8].reduce((s, d) => s + slope(z + d) / 5, 0);

const BACK = -3.5; // how far from the wall you stand at the foot
const NEAR = 1.95; // and in front of a door
const UP = GATE - 2.95; // where you stand before the gate
const CLIMB = UP - BACK;

const upright = (aspect: number) => aspect < 0.95;
/** How far beside a door you stop, so that there is room for its name on the wall. */
const aside = (aspect: number) => (upright(aspect) ? 0 : NEAR * 0.56 * Math.min(aspect, 2) * 0.47);
/** What is behind the door hangs where you look, not straight behind it. */
export const behind = (deep: number, aspect: number) => (aside(aspect) * deep * 0.86) / NEAR;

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
  /** 1 at the foot of the stairs, where the list is; 1 where a name is to be read; 1 before the gate. */
  foot: number;
  words: number;
  gate: number;
};

const PULL = 13; // how hard you start and stop
const FAST = 17;

export class Climber {
  goal = FOOT;
  speed = 0;
  /** How far every door is open, 0..1. For the gate: how awake it is. */
  open: number[];
  private p = 0;
  private eye = 0;
  private near = 0;
  private lean = 0;
  private aspect = 1.6;

  constructor(private n: number) {
    this.open = Array(n).fill(0);
  }

  private stand(i: number) {
    return i === FOOT ? 0 : i === PREMIUM ? -CLIMB : doorX(i) - aside(this.aspect);
  }

  /** On another screen the same place is a step to the side. */
  size(aspect: number) {
    const there = Math.abs(this.stand(this.goal) - this.p) < 0.01;
    this.aspect = aspect;
    if (there) this.p = this.eye = this.stand(this.goal);
  }

  step(dt: number) {
    const to = this.stand(this.goal);
    const left = to - this.p;
    // stairs are slower than a floor
    const fast = this.p < -0.5 ? 9 : FAST;
    const want = Math.sign(left) * Math.min(fast, Math.sqrt(2 * PULL * Math.abs(left)));
    this.speed = Math.abs(want) < Math.abs(this.speed) && want * this.speed >= 0 ? want : this.speed + clamp(want - this.speed, -PULL * dt, PULL * dt);
    const by = this.speed * dt;
    if (Math.abs(left) < 0.004 || (by * left > 0 && Math.abs(by) >= Math.abs(left))) {
      this.p = to;
      this.speed = 0;
    } else this.p += by;
    this.eye += (this.p - this.eye) * (1 - Math.exp(-dt / 0.1));
    this.lean += (clamp(this.p > 0 ? this.speed / FAST : 0, -1, 1) - this.lean) * (1 - Math.exp(-dt / 0.16));
    const there = this.goal !== FOOT && Math.abs(to - this.p) < 1;
    this.near = clamp(this.near + (there ? dt / 0.9 : -dt / 0.35));
    for (let i = 0; i < this.n; i++) this.open[i] = clamp(this.open[i] + (i === this.goal && there && this.near > 0.35 ? dt / 1.1 : -dt / 0.45));
  }

  /** Where you have arrived; null on the way. */
  at(): number | null {
    if (this.goal === FOOT) return Math.abs(this.eye) < 2 ? FOOT : null;
    return this.near > 0.8 && this.open[this.goal] > 0.3 ? this.goal : null;
  }

  pose(): Pose {
    const up = upright(this.aspect);
    const near = smooth(0, 1, this.near);
    const along = Math.max(0, this.eye);
    const climb = clamp(-this.eye / CLIMB);
    const z = BACK + climb * CLIMB;
    const wall = smooth(0.2, 4.2, along); // away from the stairs, close to the wall
    const foot = (1 - smooth(0.3, 3.2, along)) * (1 - smooth(0.02, 0.3, climb));
    const gate = smooth(0.62, 1, climb);
    const words = Math.max(wall, gate) * near;
    const dist = lerp(2.5, up ? 2.15 : NEAR, near);
    return {
      x: along,
      y: level(z) + lerp(lerp(1.35, 1.27, wall), 1.42, smooth(0.1, 0.6, climb)),
      z: lerp(z, -dist, wall),
      yaw: 0.34 * this.lean * wall,
      pitch: lerp(0.115, 0, wall) + 0.10 * smooth(0, 0.25, climb) * (1 - gate) - 0.115 * gate,
      tan: lerp(lerp(0.6, 0.62, wall), up ? 0.74 : 0.56, near),
      shiftX: up ? 0 : 0.42 * foot + 0.44 * gate,
      shiftY: up ? 0.3 * Math.max(foot, words, gate) : -0.05 * gate,
      foot,
      words,
      gate,
    };
  }
}
