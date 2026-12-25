import type { SkinName } from "@/content/stories";
import { Stage, type Goal, type Shot } from "./stage";

export type ToStage =
  | { canvas: OffscreenCanvas; shots: Shot[]; skin: SkinName; still: boolean }
  | { w: number; h: number }
  | { load: number }
  | { goal: Goal };

let s: Stage | null = null;
self.onmessage = ({ data }: MessageEvent<ToStage>) => {
  if ("canvas" in data) s = new Stage(data.canvas, data.shots, data.skin, data.still, (p) => self.postMessage(p));
  else if ("w" in data) s?.size(data.w, data.h);
  else if ("load" in data) s?.load(data.load);
  else s?.set(data.goal);
};
