import { Corridor, type Scene } from "./corridor";

export type ToCorridor = { canvas: OffscreenCanvas; scene: Scene } | { w: number; h: number } | { p: number } | { on: boolean };
export type FromCorridor = { at?: number; ready?: true; failed?: true };

let c: Corridor | null = null;
self.onmessage = ({ data }: MessageEvent<ToCorridor>) => {
  if ("canvas" in data) c = new Corridor(data.canvas, data.scene, (m) => self.postMessage(m));
  else if ("w" in data) c?.size(data.w, data.h);
  else if ("p" in data) c?.set(data.p);
  else c?.run(data.on);
};
