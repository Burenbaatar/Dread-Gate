"use client";

import { useEffect, useRef } from "react";
import type { SkinName } from "@/content/stories";
import { useReducedMotion } from "@/lib/media";
import { air, type Air } from "./air";
import type { ToVeil } from "./air.worker";
import s from "./reader.module.css";

/** Starting WebGL can hold a phone for a second, so the backdrop is painted in a worker where that is possible. */
function start(c: HTMLCanvasElement, skin: SkinName, still: boolean, centre: boolean): (Air & { free: () => void }) | null {
  const frost = new URL("/art/frost.webp", window.location.href).href;
  if (typeof Worker === "undefined" || !("transferControlToOffscreen" in c)) {
    const a = air(c, skin, still, frost, centre);
    return a && { ...a, free: () => a.run(false) };
  }
  const w = new Worker(new URL("./air.worker.ts", import.meta.url), { type: "module" });
  const tell = (m: ToVeil, move: Transferable[] = []) => w.postMessage(m, move);
  const canvas = c.transferControlToOffscreen();
  tell({ canvas, skin, still, frost, centre }, [canvas]);
  return { size: (x, y) => tell({ w: x, h: y }), run: (on) => tell({ on }), free: () => w.terminate() };
}

export function Veil({ skin, centre = false }: { skin: SkinName; centre?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    // a canvas can be handed to a worker only once, so every start gets its own
    const c = document.createElement("canvas");
    box.append(c);
    const a = start(c, skin, still, centre);
    const ro = new ResizeObserver(() => {
      const [w, h] = [box.clientWidth, box.clientHeight];
      const k = Math.min(1, 1280 / Math.max(w, h));
      a?.size(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
    });
    ro.observe(box);
    const io = new IntersectionObserver(([e]) => a?.run(e.isIntersecting));
    io.observe(box);
    return () => {
      ro.disconnect();
      io.disconnect();
      a?.free();
      c.remove();
    };
  }, [skin, still, centre]);
  return <div ref={ref} className={s.veil} aria-hidden />;
}
