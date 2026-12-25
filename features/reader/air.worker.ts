import type { SkinName } from "@/content/stories";
import { air, type Air } from "./air";

export type ToVeil =
  | { canvas: OffscreenCanvas; skin: SkinName; still: boolean; frost: string; centre?: boolean }
  | { w: number; h: number }
  | { on: boolean };

let a: Air | null = null;
self.onmessage = ({ data }: MessageEvent<ToVeil>) => {
  if ("canvas" in data) a = air(data.canvas, data.skin, data.still, data.frost, data.centre);
  else if ("w" in data) a?.size(data.w, data.h);
  else a?.run(data.on);
};
