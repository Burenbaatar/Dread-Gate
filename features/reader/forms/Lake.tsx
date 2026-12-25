"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/media";
import { Chapters, type Heading } from "../Chapters";
import { follow, resume, scrollTo } from "../follow";
import { dice } from "../traces/util";
import s from "./lake.module.css";

type Props = { id: string; title: string; voice: string; chapters: Heading[] };

/** Chapters, counted from 0: from here somebody walks on the other side of the text, from here right next to you, and then not any more. */
const OTHER = 6;
const BESIDE = 8;
const ALONE = 10;

/** Та хоёр: footprints in the snow along the text. One person's, at first. */
export function Lake({ id, title, voice, chapters }: Props) {
  const still = useReducedMotion();
  const snow = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const text = document.getElementById("unshih");
    const box = snow.current;
    if (!text || !box) return;
    const parts = Array.from(text.querySelectorAll<HTMLElement>("[data-chapter]"));
    const figures = Array.from(text.querySelectorAll<HTMLElement>("figure"));
    let prints: { y: number; el: HTMLElement }[] = [];
    let shown = 0;
    let top = 0;
    let ghosts: HTMLElement[] = [];

    const measure = () => {
      box.replaceChildren();
      top = box.getBoundingClientRect().top + window.scrollY;
      const css = getComputedStyle(box);
      const px = (n: string) => parseFloat(css.getPropertyValue(n));
      const [mine, other, beside, wide, step] = [px("--mine"), px("--other"), px("--beside"), px("--wide"), px("--step")];
      const lines = text.getBoundingClientRect();
      const x0 = lines.left - box.getBoundingClientRect().left;
      const x1 = x0 + lines.width;
      const heads = parts.map((e) => e.getBoundingClientRect().top + window.scrollY - top);
      const gaps = figures.map((e) => {
        const r = e.getBoundingClientRect();
        return [r.top + window.scrollY - top - step * 0.4, r.bottom + window.scrollY - top + step * 0.2];
      });
      const r = dice(97);
      const list: { y: number; el: HTMLElement }[] = [];
      const put = (x: number, y: number, side: number, rot: number, late = false) => {
        const el = document.createElement("i");
        el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(3)}rad) scaleX(${side})`;
        if (late) el.dataset.late = "";
        return el;
      };
      const end = box.clientHeight - step;
      for (let y = step, i = 0; y < end; y += step, i++) {
        const [a, b, c] = [r() - 0.5, r() - 0.5, r() - 0.5];
        if (gaps.some(([g0, g1]) => y > g0 && y < g1)) continue;
        const k = i % 2 ? 1 : -1;
        const sway = Math.sin(y * 0.0032) * wide * 0.9;
        const ch = heads.findLastIndex((v) => y >= v);
        list.push({ y, el: put(x0 - mine + sway + k * wide + a * 3, y + b * 6, k, 0.1 * k + c * 0.14) });
        if (ch >= OTHER && ch < BESIDE) list.push({ y: y + 1, el: put(x1 + other - sway + k * wide - a * 3, y + c * 6, k, 0.1 * k - b * 0.14, true) });
        if (ch >= BESIDE && ch < ALONE) list.push({ y: y + 1, el: put(x0 - mine + beside + sway + k * wide + c * 3, y + a * 4, k, 0.1 * k - b * 0.12) });
      }
      ghosts = [-1, 1].map((k) => put(0, 0, k, 0));
      ghosts.forEach((g) => (g.dataset.ghost = ""));
      box.append(...list.map((p) => p.el), ...ghosts);
      prints = list;
      shown = 0;
    };

    const stop = follow(text, {
      id,
      title,
      many: true,
      still,
      fps: 60,
      measure,
      frame(m, page) {
        setNow(m.chapter);
        setOn(m.see);
        const y = m.off + page.vh * 0.6 - top;
        while (shown < prints.length && prints[shown].y <= y) prints[shown++].el.dataset.on = "";
        while (shown > 0 && prints[shown - 1].y > y) delete prints[--shown].el.dataset.on;
        // stand still long enough and someone is standing next to you
        const alone = m.chapter < BESIDE || m.chapter >= ALONE;
        const near = !still && alone && shown > 4 && m.idle > 4.5 && m.p < 0.985;
        if (near !== (ghosts[0]?.dataset.on === "")) {
          const last = prints[shown - 1]?.el;
          const at = last && /translate\(([-\d.]+)px,([-\d.]+)px/.exec(last.style.transform);
          ghosts.forEach((g, i) => {
            if (!near || !at) return void delete g.dataset.on;
            const css = getComputedStyle(box);
            const x = Number(at[1]) + parseFloat(css.getPropertyValue("--beside")) + (i ? 1 : -1) * parseFloat(css.getPropertyValue("--wide")) * 0.8;
            g.style.transform = `translate(${x}px,${Number(at[2]) + i * 3}px) rotate(${i ? 0.06 : -0.05}rad) scaleX(${i ? 1 : -1})`;
            g.dataset.on = "";
          });
        }
        return m.idle < 5;
      },
    });
    const back = resume(id, scrollTo);
    return () => {
      stop();
      back();
    };
  }, [id, still, title]);

  return (
    <>
      <div className={s.snow} ref={snow} aria-hidden />
      <Chapters items={chapters} now={now} on={on} voice={voice} />
    </>
  );
}
