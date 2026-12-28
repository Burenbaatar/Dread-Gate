import { Staircase, type Scene } from "./staircase";

export type ToStairs = { canvas: OffscreenCanvas; scene: Scene } | { w: number; h: number } | { q: number; straight: boolean } | { rise: true } | { hint: number } | { on: boolean };
export type FromStairs = { at?: number | null; ready?: true; failed?: true };

let c: Staircase | null = null;
self.onmessage = ({ data }: MessageEvent<ToStairs>) => {
  if ("canvas" in data) c = new Staircase(data.canvas, data.scene, (m) => self.postMessage(m));
  else if ("w" in data) c?.size(data.w, data.h);
  else if ("q" in data) c?.to(data.q, data.straight);
  else if ("rise" in data) c?.rise();
  else if ("hint" in data) c?.hint(data.hint);
  else c?.run(data.on);
};
