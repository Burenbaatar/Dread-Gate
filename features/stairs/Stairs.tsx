"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { clamp } from "@/lib/math";
import { useReducedMotion } from "@/lib/media";
import { useProgress } from "@/lib/progress";
import { FOOT, PREMIUM, length, placeAt, rest, sideOf, stopAt } from "./climb";
import { Staircase, type Scene } from "./staircase";
import type { FromStairs, ToStairs } from "./staircase.worker";
import { TEN, Tens } from "./Tens";
import s from "./stairs.module.css";

export type Door = {
  slug: string;
  title: string;
  facts: string;
  hook: string;
  /** Which door it has, by its number in the file names; 0 is the gate up the stairs. */
  door: number;
  /** Nothing to read behind it yet when this is missing. */
  href?: string;
  fresh?: boolean;
  parts?: { slug: string; title: string }[];
};

type Climb = {
  size: (w: number, h: number) => void;
  to: (q: number, straight: boolean) => void;
  rise: () => void;
  hint: (i: number) => void;
  run: (on: boolean) => void;
  free: () => void;
};

/** The stairs are drawn beside the page where that is possible. */
function start(c: HTMLCanvasElement, scene: Scene, say: (m: FromStairs) => void): Climb {
  if (typeof Worker === "undefined" || !("transferControlToOffscreen" in c)) {
    const x = new Staircase(c, scene, say);
    return { size: (w, h) => x.size(w, h), to: (q, straight) => x.to(q, straight), rise: () => x.rise(), hint: (i) => x.hint(i), run: (on) => x.run(on), free: () => x.free() };
  }
  const w = new Worker(new URL("./staircase.worker.ts", import.meta.url), { type: "module" });
  const tell = (m: ToStairs, move: Transferable[] = []) => w.postMessage(m, move);
  const canvas = c.transferControlToOffscreen();
  w.onmessage = (e: MessageEvent<FromStairs>) => say(e.data);
  w.onerror = () => say({ failed: true });
  tell({ canvas, scene }, [canvas]);
  return { size: (x, y) => tell({ w: x, h: y }), to: (q, straight) => tell({ q, straight }), rise: () => tell({ rise: true }), hint: (hint) => tell({ hint }), run: (on) => tell({ on }), free: () => w.terminate() };
}

/**
 * All the stories. On the ground floor every one of them has a door in a long corridor. Scrolling walks through
 * it; let go and you walk on to the next door by yourself. Or choose a name, and you walk straight to its door,
 * past all the others. The premium ones are one floor up, behind the gate; it is the first of the items.
 * Names are shown ten at a time.
 */
export function Stairs({ items }: { items: Door[] }) {
  const still = useReducedMotion();
  const progress = useProgress();
  const [failed, setFailed] = useState(false);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [goal, setGoal] = useState(FOOT);
  const [at, setAt] = useState<number | null>(FOOT);
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const climb = useRef<Climb | null>(null);
  const walk = useRef<(i: number) => void>(() => {});
  const chosen = useRef(false); // this door was asked for, not scrolled to
  const names = useRef<(HTMLElement | null)[]>([]);
  const titles = useRef<(HTMLHeadingElement | null)[]>([]);
  const flat = still || failed;
  const n = items.length;
  const doors = items.map((x) => x.door).join();
  const [premium, ...stories] = items;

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
    climb.current = w;

    const all = length(n);
    let top = 0;
    let H = 0;
    let dir = 1;
    let y = window.scrollY;
    let last = 0; // how far the page was, in screens, before it began and after it ended too
    let place = FOOT;
    let up = false; // at the gate, while the page is at the hall
    let idle = 0;
    let raf = 0;
    let mine = -1; // where the walk itself has put the page
    let aim = false; // the page is only on its way to the stage
    let held = false;
    const here = () => (window.scrollY - top) / H;
    const put = (q: number) => window.scrollTo({ top: top + q * H, behavior: "instant" });

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      mine = -1;
      aim = false;
    };
    const glide = (to: number, then?: () => void) => {
      const from = here();
      const far = Math.abs(to - from);
      if (far < 0.004) return;
      const ms = 520 + 1500 * Math.min(1.6, far);
      const t0 = performance.now();
      const step = (t: number) => {
        // somebody took the scrollbar
        if (mine >= 0 && Math.abs(window.scrollY - mine) > 4) return stop();
        const k = clamp((t - t0) / ms);
        put(from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2));
        mine = window.scrollY;
        if (k < 1) raf = requestAnimationFrame(step);
        else {
          stop();
          then?.();
        }
      };
      raf = requestAnimationFrame(step);
    };
    const settle = () => {
      const q = here();
      if (raf || held || q <= 0 || q >= all) return;
      glide(rest(q, dir, n));
    };
    const later = () => {
      clearTimeout(idle);
      idle = window.setTimeout(settle, 130);
    };
    const scroll = () => {
      // the screen has got another shape: that has moved the page, not a hand
      if (box.clientHeight !== H) return measure();
      const now = window.scrollY;
      if (Math.abs(now - y) > 0.5) dir = now > y ? 1 : -1;
      y = now;
      const was = clamp(last, 0, all);
      last = here();
      const q = clamp(last, 0, all);
      if (!aim && !(up && q < 0.02)) {
        up = false;
        // a link or a key can throw the page far away: then you do not look at every door
        w.to(q, Math.abs(q - was) > 0.9);
        const at = placeAt(q, n);
        if (at !== place) {
          place = at;
          chosen.current = false;
          setGoal(at);
        }
      }
      if (!raf) later();
    };
    const push = () => {
      stop();
      later();
    };
    const key = (e: KeyboardEvent) => e.key !== "Escape" && push();
    const hold = () => {
      held = true;
      stop();
    };
    const drop = () => {
      held = false;
      later();
    };
    // straight to a door: the stage does not move, so the page can already be where the walk will end
    walk.current = (i) => {
      const q = stopAt(i, n);
      const p = here();
      const land = () => {
        last = q;
        put(q);
      };
      stop();
      clearTimeout(idle);
      place = i;
      chosen.current = true;
      setGoal(i);
      up = i === PREMIUM;
      if (up) w.rise();
      else w.to(q, true);
      if (p > -0.004 && p < all + 0.004) return land();
      aim = true;
      glide(p < 0 ? 0 : all, land);
    };
    const measure = () => {
      const was = H;
      top = el.getBoundingClientRect().top + window.scrollY;
      H = box.clientHeight || 1;
      // on a screen of another shape you still stand at the same door
      if (was && was !== H && last > -0.004 && last < all + 0.004) put(last);
      const k = Math.min(window.devicePixelRatio || 1, 2, 2000 / Math.max(box.clientWidth, H));
      w.size(Math.round(box.clientWidth * k), Math.round(H * k));
      last = here();
      y = window.scrollY;
      const q = clamp(last, 0, all);
      if (!up && !aim) w.to(q, false);
      if (!was) setGoal((place = placeAt(q, n)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    ro.observe(document.body);
    const io = new IntersectionObserver(([e]) => w.run(e.isIntersecting));
    io.observe(el);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("wheel", push, { passive: true });
    window.addEventListener("keydown", key);
    window.addEventListener("touchstart", hold, { passive: true });
    window.addEventListener("touchend", drop);
    window.addEventListener("touchcancel", drop);
    return () => {
      stop();
      clearTimeout(idle);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("wheel", push);
      window.removeEventListener("keydown", key);
      window.removeEventListener("touchstart", hold);
      window.removeEventListener("touchend", drop);
      window.removeEventListener("touchcancel", drop);
      climb.current = null;
      walk.current = () => {};
      w.free();
      c.remove();
      setReady(false);
      setGoal(FOOT);
      setAt(FOOT);
    };
  }, [near, flat, n, doors]);

  const go = useCallback(
    (i: number) => {
      if (i === FOOT) requestAnimationFrame(() => names.current[goal]?.focus({ preventScroll: true }));
      walk.current(i);
    },
    [goal],
  );

  // whoever came by keyboard goes on from the name on the wall
  useEffect(() => {
    if (at !== null && at >= 0 && chosen.current) titles.current[at]?.focus({ preventScroll: true });
  }, [at]);

  useEffect(() => {
    if (goal === FOOT) return;
    const key = (e: KeyboardEvent) => {
      const r = root.current?.getBoundingClientRect();
      if (e.key !== "Escape" || !r || r.bottom < 0 || r.top > window.innerHeight) return;
      e.preventDefault();
      go(FOOT);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, goal]);

  const alive = ready && !flat;
  const list = goal === FOOT;
  const hint = (i: number) => climb.current?.hint(i);

  const name = (x: Door, i: number) => {
    const words = (
      <>
        <span className={s.title} data-voice={x.slug} data-text={x.title}>
          {x.title}
        </span>
        <span className={s.facts}>
          {x.fresh && <em>Шинэ</em>}
          {x.facts}
        </span>
      </>
    );
    const on = {
      ref: (el: HTMLElement | null) => {
        names.current[i] = el;
      },
      className: s.name,
      onPointerEnter: () => hint(i),
      onPointerLeave: () => hint(FOOT),
      onFocus: () => hint(i),
      onBlur: () => hint(FOOT),
    };
    if (!x.href)
      return (
        <button {...on} disabled={!alive} onClick={() => go(i)}>
          {words}
        </button>
      );
    return (
      <Link
        {...on}
        href={x.href}
        onNavigate={(e) => {
          if (!alive) return; // no house to walk through: straight to the story
          e.preventDefault();
          go(i);
        }}
      >
        {words}
      </Link>
    );
  };
  const mark = (x: Door, i: number) => (
    <button key={x.slug} aria-label={x.title} aria-current={goal === i || undefined} onClick={() => go(i)}>
      <span className={s.leaf} />
      <span className={s.word}>{x.title}</span>
    </button>
  );

  return (
    <section id="zohioluud" ref={root} className={s.section} style={{ "--len": length(n) } as CSSProperties} data-flat={flat || undefined} data-ready={ready} aria-labelledby="zohioluud-t">
      <div ref={stage} className={s.stage}>
        <div className={s.list} data-on={list} inert={!list} style={{ "--rows": Math.min(stories.length, TEN) + 1 } as CSSProperties}>
          <h2 id="zohioluud-t">Бүх зохиол</h2>
          <div data-row={premium.slug} className={s.row}>
            {name(premium, 0)}
          </div>
          <Tens label="Зохиолууд">
            {stories.map((x, i) => (
              <div key={x.slug} data-row={x.slug} className={s.row}>
                {name(x, i + 1)}
                {x.parts && (
                  <Tens label={x.title} className={s.parts}>
                    {x.parts.map((p, k) => (
                      <Link key={p.slug} href={`${x.href}/${p.slug}`} data-done={progress.done.includes(`${x.slug}/${p.slug}`)}>
                        <span aria-hidden>{k + 1}</span>
                        {p.title}
                      </Link>
                    ))}
                  </Tens>
                )}
              </div>
            ))}
          </Tens>
        </div>

        {!flat && (
          <>
            <ol className={s.doors}>
              {items.map((x, i) => {
                const on = at === i && goal === i;
                return (
                  <li key={x.slug} data-on={on} data-side={i === PREMIUM || sideOf(i) > 0 ? "left" : "right"} inert={!on}>
                    <h3
                      ref={(el) => {
                        titles.current[i] = el;
                      }}
                      tabIndex={-1}
                      data-voice={x.slug}
                    >
                      {x.title}
                    </h3>
                    <p className={s.about}>{x.facts}</p>
                    <p className={s.hook}>{x.hook}</p>
                    <div className={s.acts}>
                      {x.href && (
                        <Link className="cta" href={x.href} aria-label={`${x.title}. Унших`}>
                          Унших
                        </Link>
                      )}
                      <button className="quiet" onClick={() => go(FOOT)}>
                        Бүх зохиол
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className={s.last} data-on={at === n && goal === n}>
              Дараагийнх нь бичигдэж байна.
            </p>
            <p className={s.cue} data-on={list}>
              Доош гүйлгээд коридороор алхаарай.
            </p>
            <nav className={s.marks} data-on={!list} inert={list} aria-label="Хаалганууд">
              {mark(premium, 0)}
              <Tens label="Зохиолууд" at={goal - 1}>
                {stories.map((x, i) => mark(x, i + 1))}
              </Tens>
            </nav>
          </>
        )}
      </div>
    </section>
  );
}
