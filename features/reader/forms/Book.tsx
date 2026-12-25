"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { clamp, useMedia, useReducedMotion } from "@/lib/media";
import { finish } from "@/lib/progress";
import { follow, remember, resume, scrollTo } from "../follow";
import { Candle } from "../traces/Candle";
import s from "./book.module.css";

/** How far to scroll for one page. */
const TURN = 420;

/**
 * Гэрлээ бүү унтраа: an open book with a candle between its pages. Scrolling, the arrows and the keys
 * turn the page. On a phone the same text simply runs down, with the candle at its side.
 */
export function Book({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const still = useReducedMotion();
  const open = useMedia("(min-width: 1000px) and (min-height: 560px)");
  const book = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const turn = useRef<(d: number) => void>(() => {});
  const [at, setAt] = useState({ i: 0, n: 1 });

  useEffect(() => {
    const box = book.current;
    const c = canvas.current;
    const g = c?.getContext("2d");
    const text = document.getElementById("unshih");
    if (!box || !c || !g || !text) return;
    const flame = Candle();
    let W = 0;
    let H = 0;
    let y = -1;
    const fit = () => {
      const k = Math.min(2, window.devicePixelRatio || 1);
      W = c.clientWidth;
      H = c.clientHeight;
      c.width = Math.round(W * k);
      c.height = Math.round(H * k);
      g.setTransform(k, 0, 0, k, 0, 0);
    };
    const draw = (p: number, speed: number, t: number, dt: number, idle: number) => {
      const slim = W < 100;
      const top = slim ? 44 : H * 0.3;
      const bottom = H - (slim ? 52 : 96);
      const goal = top + p * (bottom - top);
      y = y < 0 || still ? goal : y + (goal - y) * (1 - Math.exp(-dt / 0.2));
      g.clearRect(0, 0, W, H);
      flame.draw({ g, w: W, h: H, y, top, bottom, p, chapter: 0, within: p, marks: [], speed, idle, t, dt, slim, still });
      if (glow.current) glow.current.style.transform = `translate3d(0,${(y - H / 2).toFixed(1)}px,0)`;
    };

    if (!open) {
      delete box.dataset.open;
      box.style.height = "";
      const stop = follow(text, {
        id,
        title,
        many: false,
        still,
        fps: 40,
        measure: fit,
        frame(m) {
          c.dataset.on = String(m.see);
          if (!m.see) return;
          draw(m.p, m.speed * 0.25, m.t, m.dt, m.idle);
          return !still;
        },
      });
      const back = resume(id, scrollTo);
      return () => {
        stop();
        back();
      };
    }

    // ---- the open book
    box.dataset.open = "";
    const paras = Array.from(text.querySelectorAll<HTMLElement>("[data-i]"));
    let n = 1;
    let step = 1;
    let shown = -1;
    let top = 0;
    let raf = 0;
    let last = 0;
    let t = 0;
    let sy = window.scrollY;
    let speed = 0;
    let gust = 0;
    let see = false;
    let moving: Animation | null = null;

    const spread = () => clamp(Math.round((window.scrollY - top) / TURN), 0, n - 1);
    const goTo = (i: number, how: ScrollBehavior = "auto") => window.scrollTo({ top: top + clamp(i, 0, n - 1) * TURN, behavior: how });
    const show = (i: number) => {
      if (i === shown) return;
      const d = Math.sign(i - shown);
      const first = shown < 0;
      shown = i;
      setAt({ i, n });
      gust = d * 340;
      moving?.cancel();
      const put = () => (text.scrollLeft = i * step);
      if (first || still) return void put();
      moving = text.animate({ opacity: [1, 0], transform: ["none", `translateX(${-d * 14}px)`] }, { duration: 130, easing: "ease-in", fill: "forwards" });
      moving.onfinish = () => {
        put();
        moving?.cancel();
        moving = text.animate({ opacity: [0, 1], transform: [`translateX(${d * 18}px)`, "none"] }, { duration: 340, easing: "ease-out" });
      };
      const el = paras.find((e) => e.offsetLeft + e.offsetWidth > i * step);
      if (i === n - 1) finish(id);
      else if (el && i > 0) remember({ id, title, many: false }, el.dataset.i!, i / (n - 1));
    };
    const measure = () => {
      const was = paras.find((e) => e.offsetLeft + e.offsetWidth > shown * step);
      fit();
      const gap = parseFloat(getComputedStyle(text).columnGap) || 0;
      step = text.clientWidth + gap;
      // an odd number of columns gets an empty last page, or the last spread would repeat a page
      delete text.dataset.odd;
      const cols = Math.round((text.scrollWidth + gap) / (step / 2));
      if (cols % 2) text.dataset.odd = "";
      n = Math.max(1, Math.ceil(cols / 2));
      box.style.height = `calc(100svh + ${(n - 1) * TURN}px)`;
      top = box.getBoundingClientRect().top + window.scrollY;
      const inside = window.scrollY > top - 10 && shown > 0;
      const keep = inside && was ? Math.floor(was.offsetLeft / step) : spread();
      shown = -1;
      if (inside) goTo(keep, "instant");
      show(keep);
    };
    const frame = (ms: number) => {
      raf = see && !document.hidden ? requestAnimationFrame(frame) : 0;
      if (ms - last < 24) return;
      const dt = Math.min(0.05, (ms - last) / 1000);
      last = ms;
      t += still ? 0 : dt;
      speed += ((window.scrollY - sy) / dt - speed) * Math.min(1, dt * 9);
      sy = window.scrollY;
      gust *= Math.exp(-dt * 3.4);
      draw(clamp((window.scrollY - top) / Math.max(1, (n - 1) * TURN)), speed * 0.12 + gust, t, dt, 0);
      if (still && Math.abs(speed) < 1) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const wake = () => {
      if (!raf && see) raf = requestAnimationFrame(frame);
    };
    const scroll = () => {
      show(spread());
      wake();
    };
    turn.current = (d) => goTo(shown + d);
    const inBook = () => window.scrollY > top - window.innerHeight * 0.4 && window.scrollY < top + (n - 1) * TURN + window.innerHeight * 0.3;
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || !inBook() || (e.target as HTMLElement).closest("a, input, [role=dialog]")) return;
      const on = (e.target as HTMLElement).closest("button");
      const d = e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !e.shiftKey && !on) ? 1 : e.key === "ArrowLeft" || e.key === "PageUp" || (e.key === " " && !on) ? -1 : 0;
      if (!d) return;
      const before = window.scrollY < top - 10;
      if ((d > 0 && shown === n - 1 && !before) || (d < 0 && shown === 0)) return; // out of the book, like any page
      e.preventDefault();
      goTo(before ? 0 : shown + d);
    };
    measure();
    document.fonts?.ready.then(() => box.isConnected && box.dataset.open === "" && measure());
    const ro = new ResizeObserver(measure);
    ro.observe(c);
    const io = new IntersectionObserver(([e]) => {
      see = e.isIntersecting;
      c.dataset.on = String(see);
      wake();
    });
    io.observe(box);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", wake);
    // the browser itself moves the text when something is found with Ctrl+F
    const found = () => {
      const i = Math.round(text.scrollLeft / step);
      if (Math.abs(text.scrollLeft - shown * step) > step * 0.4 && !moving?.pending && moving?.playState !== "running") goTo(i, "instant");
    };
    text.addEventListener("scroll", found, { passive: true });
    const back = resume(id, (el) => {
      goTo(Math.floor(el.offsetLeft / step), "instant");
    });
    return () => {
      back();
      cancelAnimationFrame(raf);
      moving?.cancel();
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", wake);
      text.removeEventListener("scroll", found);
      text.scrollLeft = 0;
      delete box.dataset.open;
      box.style.height = "";
    };
  }, [id, open, still, title]);

  return (
    <div className={s.book} ref={book}>
      <div className={s.leaf}>
        <div className={s.glow} ref={glow} aria-hidden />
        {children}
        <canvas className={s.candle} ref={canvas} aria-hidden />
        <div className={s.foot}>
          <button onClick={() => turn.current(-1)} disabled={at.i === 0} aria-label="Өмнөх нүүр">
            <Arrow flip />
          </button>
          <p aria-live="polite">
            <span className="sr">Нүүр </span>
            {at.i + 1} / {at.n}
          </p>
          <button onClick={() => turn.current(1)} disabled={at.i === at.n - 1} aria-label="Дараагийн нүүр">
            <Arrow />
          </button>
        </div>
      </div>
    </div>
  );
}

function Arrow({ flip }: { flip?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M3 11h15M12.5 5.5 18 11l-5.5 5.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
