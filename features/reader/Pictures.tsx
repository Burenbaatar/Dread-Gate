"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Life, SkinName } from "@/content/stories";
import { clamp, smooth, useReducedMotion } from "@/lib/media";
import type { Moment, Page } from "./follow";
import type { Placed } from "./place";
import { SIZE, Stage, type Goal, type Place } from "./stage";
import type { ToStage } from "./stage.worker";
import s from "./reader.module.css";

/** The same place in the picture that shows more below. */
const lower = ([kind, x, y, size]: Life): Life => [kind, x, y * 0.7934, (size ?? SIZE[kind]) * 0.7934];

type Painter = { size: (w: number, h: number) => void; load: (i: number) => void; set: (g: Goal) => void; free: () => void };

/** Decoding and dissolving happen beside the page, so the text never waits for a picture. */
function start(c: HTMLCanvasElement, pictures: Placed[], skin: SkinName, still: boolean, onPlace: (p: Place) => void): Painter {
  const shots = pictures.map((p) => ({ src: new URL(p.stage ?? p.tall ?? p.src, window.location.href).href, focus: p.focus, lamp: p.lamp, snow: p.snow, life: p.stage ? p.life.map(lower) : p.life }));
  if (typeof Worker === "undefined" || !("transferControlToOffscreen" in c)) {
    const st = new Stage(c, shots, skin, still, onPlace);
    return { size: (w, h) => st.size(w, h), load: (i) => st.load(i), set: (g) => st.set(g), free: () => st.free() };
  }
  const w = new Worker(new URL("./stage.worker.ts", import.meta.url), { type: "module" });
  const tell = (m: ToStage, move: Transferable[] = []) => w.postMessage(m, move);
  const canvas = c.transferControlToOffscreen();
  tell({ canvas, shots, skin, still }, [canvas]);
  w.onmessage = (e: MessageEvent<Place>) => onPlace(e.data);
  const asked = new Set<number>();
  return {
    size: (x, y) => tell({ w: x, h: y }),
    load: (i) => {
      if (asked.has(i)) return;
      asked.add(i);
      tell({ load: i });
    },
    set: (goal) => tell({ goal }),
    free: () => w.terminate(),
  };
}

export type PicturesHandle = { frame: (m: Moment, p: Page) => void };

/** The one fixed picture of a story on wide screens. The form around it says where it stands. */
export function Pictures({ ref, pictures, skin, place }: { ref: Ref<PicturesHandle>; pictures: Placed[]; skin: SkinName; place: Place[] }) {
  const box = useRef<HTMLDivElement>(null);
  const painter = useRef<Painter | null>(null);
  const still = useReducedMotion();
  const [alt, setAlt] = useState("");
  const at = useRef({ pictures, place, tops: [] as number[], ys: null as number[] | null, key: "", say: -1 });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const c = document.createElement("canvas");
    el.append(c);
    const pt = start(c, pictures, skin, still, (p) => (el.dataset.place = p));
    painter.current = pt;
    at.current = { pictures, place, tops: [], ys: null, key: "", say: -1 };
    const ro = new ResizeObserver(() => {
      const [w, h] = [el.clientWidth, el.clientHeight];
      // a picture that dissolves needs no more than this
      const k = Math.min(window.devicePixelRatio || 1, 1400 / Math.max(w, h, 1));
      if (w && h) pt.size(Math.round(w * k), Math.round(h * k));
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      pt.free();
      painter.current = null;
      c.remove();
    };
  }, [pictures, place, skin, still]);

  useImperativeHandle(
    ref,
    () => ({
      frame(m, page) {
        const pt = painter.current;
        const x = at.current;
        if (!pt) return;
        if (x.ys !== page.ys) {
          x.ys = page.ys;
          const ids = Array.from(document.querySelectorAll<HTMLElement>("#unshih [data-i]"), (e) => e.dataset.i);
          x.tops = x.pictures.map((p) => page.ys[ids.indexOf(p.at)] ?? Infinity);
        }
        let want = -1;
        x.tops.forEach((v, i) => {
          const r = (v - m.off) / page.vh;
          if (r < 2.6) pt.load(i);
          if (r < 0.94) want = i;
        });
        let amount = 0;
        let past = 0;
        if (want >= 0) {
          const r = (x.tops[want] - m.off) / page.vh;
          amount = (1 - smooth(0.52, 0.94, r)) * smooth(-1.75, -1.2, r);
          past = clamp((0.94 - r) / 2.7);
        }
        if (amount <= 0.001) want = -1;
        const goal: Goal = { want, amount: Math.round(amount * 500) / 500, past: Math.round(past * 1000) / 1000, see: m.see, place: x.place[want] ?? x.place[0] };
        const key = Object.values(goal).join();
        if (key !== x.key) {
          x.key = key;
          pt.set(goal);
        }
        const say = amount > 0.5 ? want : -1;
        if (say !== x.say) {
          x.say = say;
          setAlt(say < 0 ? "" : x.pictures[say].alt);
        }
      },
    }),
    [],
  );

  return <div ref={box} className={s.stage} data-place={place[0]} role="img" aria-label={alt || undefined} aria-hidden={!alt} />;
}
