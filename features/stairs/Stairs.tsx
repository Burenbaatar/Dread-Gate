"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "@/lib/media";
import { useProgress } from "@/lib/progress";
import { FOOT } from "./climb";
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

type Climb = { size: (w: number, h: number) => void; go: (i: number) => void; hint: (i: number) => void; run: (on: boolean) => void; free: () => void };

/** The stairs are drawn beside the page where that is possible. */
function start(c: HTMLCanvasElement, scene: Scene, say: (m: FromStairs) => void): Climb {
  if (typeof Worker === "undefined" || !("transferControlToOffscreen" in c)) {
    const x = new Staircase(c, scene, say);
    return { size: (w, h) => x.size(w, h), go: (i) => x.go(i), hint: (i) => x.hint(i), run: (on) => x.run(on), free: () => x.free() };
  }
  const w = new Worker(new URL("./staircase.worker.ts", import.meta.url), { type: "module" });
  const tell = (m: ToStairs, move: Transferable[] = []) => w.postMessage(m, move);
  const canvas = c.transferControlToOffscreen();
  w.onmessage = (e: MessageEvent<FromStairs>) => say(e.data);
  w.onerror = () => say({ failed: true });
  tell({ canvas, scene }, [canvas]);
  return { size: (x, y) => tell({ w: x, h: y }), go: (go) => tell({ go }), hint: (hint) => tell({ hint }), run: (on) => tell({ on }), free: () => w.terminate() };
}

/**
 * All the stories. On the ground floor every one of them has a door in one long wall: choose a name and you
 * glide straight to its door, past all the others. The premium ones are one floor up, behind the gate; it is
 * the first of the items. Names are shown ten at a time.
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
  const names = useRef<(HTMLElement | null)[]>([]);
  const titles = useRef<(HTMLHeadingElement | null)[]>([]);
  const flat = still || failed;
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
    const measure = () => {
      const [W, H] = [box.clientWidth, box.clientHeight || 1];
      const k = Math.min(window.devicePixelRatio || 1, 2, 2000 / Math.max(W, H));
      w.size(Math.round(W * k), Math.round(H * k));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    const io = new IntersectionObserver(([e]) => w.run(e.isIntersecting));
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
      climb.current = null;
      w.free();
      c.remove();
      setReady(false);
      setGoal(FOOT);
      setAt(FOOT);
    };
  }, [near, flat, doors]);

  const go = useCallback(
    (i: number) => {
      if (i === FOOT) requestAnimationFrame(() => names.current[goal]?.focus({ preventScroll: true }));
      setGoal(i);
      climb.current?.go(i);
      const top = root.current?.getBoundingClientRect().top ?? 0;
      if (Math.abs(top) > 4) window.scrollTo({ top: window.scrollY + top, behavior: "smooth" });
    },
    [goal],
  );

  // whoever came by keyboard goes on from the name on the wall
  useEffect(() => {
    if (at !== null && at >= 0) titles.current[at]?.focus({ preventScroll: true });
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
    <section id="zohioluud" ref={root} className={s.section} data-flat={flat || undefined} data-ready={ready} aria-labelledby="zohioluud-t">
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
                  <li key={x.slug} data-on={on} inert={!on}>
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
