"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { clamp, smooth, useMedia, useReducedMotion } from "@/lib/media";
import { Chapters, type Heading } from "../Chapters";
import { follow, resume, scrollTo, type Page } from "../follow";
import { Pictures, type PicturesHandle } from "../Pictures";
import type { Placed } from "../place";
import { Furrow, STEP, type Point } from "../traces/furrow";
import s from "./slope.module.css";

type Props = { id: string; title: string; voice: string; chapters: Heading[]; pictures: Placed[] };
const FRAMES = 36;

/**
 * Хорио: a frozen head rolls down the page itself. The text keeps to one side in every chapter, and
 * between two chapters the head crosses the whole screen and leaves its blood there.
 */
export function Slope({ id, title, voice, chapters, pictures }: Props) {
  const still = useReducedMotion();
  const roomy = useMedia("(min-width: 1000px)");
  const hill = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const pics = useRef<PicturesHandle>(null);
  const [now, setNow] = useState(0);
  const [on, setOn] = useState(false);
  // the picture stands on the side that the text left free
  const place = useMemo(() => pictures.map((p) => (Number(p.at.split(".")[0]) % 2 ? ("left" as const) : ("right" as const))), [pictures]);

  useEffect(() => {
    const text = document.getElementById("unshih");
    const box = hill.current;
    const ball = head.current;
    if (!text || !box || !ball) return;
    const parts = Array.from(text.querySelectorAll<HTMLElement>("[data-chapter]"));
    const furrow = new Furrow(box);
    let path: Point[] = [];
    let top = 0; // of the hill, in the document
    let D = 84;
    let y = -1;

    const measure = (page: Page) => {
      const W = box.clientWidth;
      top = box.getBoundingClientRect().top + window.scrollY;
      D = ball.offsetWidth;
      const lane = parseFloat(getComputedStyle(box).getPropertyValue("--lane-x")) || 90;
      const rows = parts.map((e, i) => {
        const r = e.getBoundingClientRect();
        const a = r.top + window.scrollY - top;
        return { a, b: a + r.height, x: i % 2 ? lane : W - lane };
      });
      const end = box.clientHeight;
      const wave = Math.min(15, lane * 0.16);
      const xAt = (v: number) => {
        let x = rows[0].x;
        for (let i = 0; i < rows.length; i++) {
          const next = rows[i + 1];
          const from = rows[i].b + 24;
          const to = next ? next.a - 20 : end - D * 1.1;
          x += ((next ? next.x : W / 2) - rows[i].x) * smooth(from, to, v);
        }
        return x + Math.sin(v * 0.0105 + 0.6) * wave + Math.sin(v * 0.027) * wave * 0.3;
      };
      path = [];
      let s0 = 0;
      for (let v = 0; v <= end - D * 0.7; v += STEP) {
        const x = xAt(v);
        const q = path[path.length - 1];
        if (q) s0 += Math.hypot(x - q.x, v - q.y);
        path.push({ x, y: v, s: s0 });
      }
      // one strip for every chapter, one wide piece for every crossing
      const cuts = rows.flatMap((r, i) => [{ from: i ? r.a - 20 : 0, to: r.b + 24 }, { from: r.b + 24, to: rows[i + 1] ? rows[i + 1].a - 20 : end }]);
      furrow.lay(path, cuts, D, page.vh);
      y = -1;
    };

    const stop = follow(text, {
      id,
      title,
      many: true,
      still,
      measure,
      frame(m, page) {
        setNow(m.chapter);
        setOn(m.see);
        pics.current?.frame(m, page);
        const goal = clamp(m.off + page.vh * 0.52 - top, D * 0.6, Math.max(D, (path.length - 1) * STEP));
        if (y < 0 || still || Math.abs(goal - y) > page.vh * 2) y = goal;
        else y += (goal - y) * (1 - Math.exp(-m.dt / 0.17));
        const i = Math.min(path.length - 2, Math.max(1, Math.floor(y / STEP)));
        const [a, b] = [path[i], path[i + 1]];
        const k = clamp((y - a.y) / STEP);
        const x = a.x + (b.x - a.x) * k;
        const lean = Math.atan2(path[Math.min(path.length - 1, i + 3)].x - path[Math.max(0, i - 3)].x, STEP * 6);
        const roll = (a.s + (b.s - a.s) * k) / (Math.PI * D * 0.86);
        const f = ((Math.round(roll * FRAMES) % FRAMES) + FRAMES) % FRAMES;
        ball.style.transform = `translate3d(${(x - D / 2).toFixed(1)}px,${(y - D / 2).toFixed(1)}px,0) rotate(${(-lean).toFixed(3)}rad)`;
        ball.style.backgroundPosition = `${(f % 6) * 20}% ${Math.floor(f / 6) * 20}%`;
        const busy = furrow.reveal(x, y, lean, m.off - top, page.vh);
        return busy || Math.abs(goal - y) > 0.4;
      },
    });
    const back = resume(id, scrollTo);
    return () => {
      stop();
      back();
      furrow.free();
    };
  }, [id, still, title]);

  return (
    <>
      {roomy && <Pictures ref={pics} pictures={pictures} skin="snow" place={place} />}
      <div className={s.hill} ref={hill} aria-hidden>
        <div className={s.head} ref={head} />
      </div>
      <Chapters items={chapters} now={now} on={on} voice={voice} />
    </>
  );
}
