"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "@/lib/media";
import { Corridor, type Scene } from "./corridor";
import type { FromCorridor, ToCorridor } from "./corridor.worker";
import { length, rest, sideOf, stops } from "./walk";
import s from "./arrivals.module.css";

export type Arrival = { slug: string; title: string; facts: string; hook: string; href: string; door: number };

type Walker = { size: (w: number, h: number) => void; go: (p: number) => void; run: (on: boolean) => void; free: () => void };

/** The corridor is drawn beside the page where that is possible. */
function start(c: HTMLCanvasElement, scene: Scene, say: (m: FromCorridor) => void): Walker {
  if (typeof Worker === "undefined" || !("transferControlToOffscreen" in c)) {
    const x = new Corridor(c, scene, say);
    return { size: (w, h) => x.size(w, h), go: (p) => x.set(p), run: (on) => x.run(on), free: () => x.free() };
  }
  const w = new Worker(new URL("./corridor.worker.ts", import.meta.url), { type: "module" });
  const tell = (m: ToCorridor, move: Transferable[] = []) => w.postMessage(m, move);
  const canvas = c.transferControlToOffscreen();
  w.onmessage = (e: MessageEvent<FromCorridor>) => say(e.data);
  w.onerror = () => say({ failed: true });
  tell({ canvas, scene }, [canvas]);
  return { size: (x, y) => tell({ w: x, h: y }), go: (p) => tell({ p }), run: (on) => tell({ on }), free: () => w.terminate() };
}

/** Not at a door yet. */
const BEGIN = -1;

/**
 * The new stories: a corridor at night, a door for every story. Scrolling walks; let go and you walk on
 * to the next door by yourself. It turns to you, opens, and the light behind you goes out.
 */
export function Arrivals({ items }: { items: Arrival[] }) {
  const still = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [at, setAt] = useState(BEGIN);
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const walk = useRef<(i: number) => void>(() => {});
  const flat = still || failed;
  const n = items.length;
  const doors = items.map((x) => x.door).join();

  useEffect(() => {
    const el = root.current;
    if (!el || flat) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "110% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [flat]);

  useEffect(() => {
    const el = root.current;
    const box = stage.current;
    if (!el || !box || !near || flat) return;
    const c = document.createElement("canvas");
    box.prepend(c);
    const small = Math.max(window.innerWidth, window.innerHeight) * Math.min(2, window.devicePixelRatio) < 1500;
    const scene: Scene = { dir: new URL(`/art/corridor${small ? "/s" : ""}`, window.location.href).href, doors: doors.split(",").map(Number) };
    const w = start(c, scene, (m) => {
      if (m.failed) setFailed(true);
      if (m.ready) setReady(true);
      if (m.at !== undefined) setAt(m.at);
    });

    let top = 0;
    let H = 1;
    let dir = 1;
    let y = window.scrollY;
    let idle = 0;
    let raf = 0;
    let mine = -1; // where the walk itself has put the page
    let held = false;
    const all = length(n);
    const here = () => (window.scrollY - top) / H;

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      mine = -1;
    };
    const glide = (to: number) => {
      stop();
      const from = here();
      const far = Math.abs(to - from);
      if (far < 0.004) return;
      const ms = 520 + 1500 * Math.min(1.6, far);
      const t0 = performance.now();
      const step = (t: number) => {
        // somebody took the scrollbar
        if (mine >= 0 && Math.abs(window.scrollY - mine) > 4) return stop();
        const k = Math.min(1, Math.max(0, (t - t0) / ms));
        const e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
        window.scrollTo({ top: top + (from + (to - from) * e) * H, behavior: "instant" });
        mine = window.scrollY;
        raf = k < 1 ? requestAnimationFrame(step) : 0;
        if (!raf) mine = -1;
      };
      raf = requestAnimationFrame(step);
    };
    const settle = () => {
      const p = here();
      if (raf || held || p <= 0 || p >= all) return;
      glide(rest(p, dir, n));
    };
    const scroll = () => {
      const now = window.scrollY;
      if (Math.abs(now - y) > 0.5) dir = now > y ? 1 : -1;
      y = now;
      w.go(Math.min(all, Math.max(0, here())));
      if (raf) return;
      clearTimeout(idle);
      idle = window.setTimeout(settle, 130);
    };
    const hold = () => {
      held = true;
      stop();
    };
    const drop = () => {
      held = false;
      clearTimeout(idle);
      idle = window.setTimeout(settle, 130);
    };
    const measure = () => {
      top = el.getBoundingClientRect().top + window.scrollY;
      H = box.clientHeight || 1;
      const k = Math.min(window.devicePixelRatio || 1, 2, 2000 / Math.max(box.clientWidth, H));
      w.size(Math.round(box.clientWidth * k), Math.round(H * k));
      w.go(Math.min(all, Math.max(0, here())));
    };
    walk.current = (i) => glide(stops(n)[i]);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    ro.observe(document.body);
    const io = new IntersectionObserver(([e]) => w.run(e.isIntersecting));
    io.observe(el);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("keydown", stop);
    window.addEventListener("touchstart", hold, { passive: true });
    window.addEventListener("touchend", drop);
    window.addEventListener("touchcancel", drop);
    return () => {
      stop();
      clearTimeout(idle);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("keydown", stop);
      window.removeEventListener("touchstart", hold);
      window.removeEventListener("touchend", drop);
      window.removeEventListener("touchcancel", drop);
      walk.current = () => {};
      w.free();
      c.remove();
      setReady(false);
    };
  }, [near, flat, n, doors]);

  const go = useCallback((i: number) => walk.current(i), []);

  return (
    <section id="shine" ref={root} className={s.section} style={{ "--len": length(n) } as CSSProperties} data-flat={flat || undefined} data-ready={ready} aria-labelledby="shine-t">
      <div ref={stage} className={s.stage}>
        <header className={s.begin} data-on={at === BEGIN}>
          <h2 id="shine-t">Шинээр нэмэгдсэн</h2>
          <p>Доош гүйлгээд коридороор алхаарай.</p>
        </header>
        <ol className={s.doors}>
          {items.map((x, i) => (
            <li key={x.slug} data-on={at === i} data-side={sideOf(i) > 0 ? "left" : "right"} onFocus={() => at !== i && go(i + 1)}>
              <span className={s.window} style={{ backgroundImage: flat ? `url(/art/corridor/s/room-${x.door}.webp)` : undefined }} />
              <h3 data-voice={x.slug}>
                <Link href={x.href}>{x.title}</Link>
              </h3>
              <p className={s.facts}>{x.facts}</p>
              <p className={s.hook}>{x.hook}</p>
              <Link className="cta" href={x.href} aria-label={`${x.title}. Унших`}>
                Унших
              </Link>
            </li>
          ))}
        </ol>
        <p className={s.last} data-on={at === n}>
          Дараагийнх нь бичигдэж байна.
        </p>
        <div className={s.marks}>
          {items.map((x, i) => (
            <button key={x.slug} aria-label={`${x.title}, ${i + 1}-р хаалга`} aria-current={at === i || undefined} onClick={() => go(i + 1)}>
              <span />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
