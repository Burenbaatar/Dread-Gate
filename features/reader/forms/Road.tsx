"use client";

import { useEffect, useRef, useState } from "react";
import { useMedia, useReducedMotion } from "@/lib/media";
import { Chapters, type Heading } from "../Chapters";
import { follow, resume, scrollTo } from "../follow";
import { Pictures, type PicturesHandle } from "../Pictures";
import type { Placed } from "../place";
import { Crowd } from "../traces/Crowd";
import s from "./road.module.css";

type Props = { id: string; title: string; voice: string; chapters: Heading[]; pictures: Placed[] };
const FULL = ["full" as const];

/** Ус ирлээ: the water truck drives along the bottom of the screen, and whoever heard it comes after. */
export function Road({ id, title, voice, chapters, pictures }: Props) {
  const still = useReducedMotion();
  const roomy = useMedia("(min-width: 1000px)");
  const canvas = useRef<HTMLCanvasElement>(null);
  const pics = useRef<PicturesHandle>(null);
  const [now, setNow] = useState(0);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const text = document.getElementById("unshih");
    const c = canvas.current;
    const g = c?.getContext("2d");
    if (!text || !c || !g) return;
    const street = Crowd();
    let W = 0;
    let H = 0;
    let y = -1;
    let old = "";
    let warm = false;
    let fade: CanvasGradient | null = null;
    const stop = follow(text, {
      id,
      title,
      many: true,
      still,
      fps: 60,
      measure() {
        const k = Math.min(2, window.devicePixelRatio || 1);
        W = c.clientWidth;
        H = c.clientHeight;
        c.width = Math.round(W * k);
        c.height = Math.round(H * k);
        // the street is drawn from top to bottom; here it lies on its side, and you drive to the right
        g.setTransform(0, -k, k, 0, 0, H * k);
        fade = g.createLinearGradient(H, 0, 0, 0);
        fade.addColorStop(0.04, "transparent");
        fade.addColorStop(0.46, "#000");
        old = "";
      },
      frame(m, page) {
        setNow(m.chapter);
        setOn(m.see);
        pics.current?.frame(m, page);
        // once unseen and with people in it, while the title is read: the first drawing is the slow one
        const early = !m.see;
        if (early) {
          if (warm) return false;
          if (!street.ready()) return true;
          warm = true;
        }
        const slim = H < 80;
        const top = slim ? 96 : 250;
        const bottom = W - (slim ? 58 : 190);
        const goal = top + m.p * (bottom - top);
        y = y < 0 || still ? goal : y + (goal - y) * (1 - Math.exp(-m.dt / 0.14));
        // nobody is behind yet, or everybody has caught up: the picture stays as it is
        const same = `${Math.round(y * 4)} ${m.idle > 9}`;
        if (same === old && (still || m.idle > 9)) return false;
        old = early ? "" : same;
        g.clearRect(0, 0, H, W);
        street.draw({ g, w: H, h: W, y, top, bottom, p: m.p, chapter: early ? 1 : m.chapter, within: early ? 0.5 : m.within, marks: page.cs.map((v) => top + v * (bottom - top)), speed: m.speed * 0.25, idle: m.idle, t: m.t, dt: m.dt, slim, still });
        // the far side of the street is lost in the dark
        g.globalCompositeOperation = "destination-in";
        g.fillStyle = fade!;
        g.fillRect(0, 0, H, W);
        g.globalCompositeOperation = "source-over";
        return m.see && m.idle < 10;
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
      <div className={s.pane} data-on={on} aria-hidden />
      {roomy && <Pictures ref={pics} pictures={pictures} skin="frost" place={FULL} />}
      <div className={s.road} data-on={on} aria-hidden>
        <canvas ref={canvas} />
      </div>
      <Chapters items={chapters} now={now} on={on} voice={voice} />
    </>
  );
}
