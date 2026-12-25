"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import type { Exhibit as Item } from "@/content/stories";
import { useMedia, useReducedMotion } from "@/lib/media";
import { Dust } from "./Dust";
import { TALL, WIDE, type Rect } from "./geometry";
import s from "./exhibit.module.css";

type Props = { items: (Item & { minutes: number })[] };

const DANCER_FRAMES = 36;
/** Things that look different once you have been there. The coat always hangs in its place. */
const CHANGES = (id: string) => id !== "deel";
const VISITED = "midnight-library-visited";

/* Which niches were already looked into, for as long as the tab lives. */
let visitedCache: number[] | null = null;
const visitedSubs = new Set<() => void>();
const NONE: number[] = [];
function visitedRead(): number[] {
  if (!visitedCache) {
    try {
      visitedCache = JSON.parse(sessionStorage.getItem(VISITED) ?? "[]") as number[];
    } catch {
      visitedCache = [];
    }
  }
  return visitedCache;
}
function visitedAdd(i: number) {
  const v = visitedRead();
  if (v.includes(i)) return;
  visitedCache = [...v, i];
  try {
    sessionStorage.setItem(VISITED, JSON.stringify(visitedCache));
  } catch {
    /* nothing to keep it in */
  }
  visitedSubs.forEach((f) => f());
}
const visitedSubscribe = (f: () => void) => {
  visitedSubs.add(f);
  return () => {
    visitedSubs.delete(f);
  };
};

const place = ([l, t, r, b]: Rect, o: Rect): CSSProperties => ({
  left: `calc(var(--u) * ${l - o[0]})`,
  top: `calc(var(--u) * ${t - o[1]})`,
  width: `calc(var(--u) * ${r - l})`,
  height: `calc(var(--u) * ${b - t})`,
});

export function Exhibit({ items }: Props) {
  const router = useRouter();
  const still = useReducedMotion();
  const tall = useMedia("(max-aspect-ratio: 11/10)");
  const touch = useMedia("(hover: none)");
  const F = tall ? TALL : WIDE;
  const L = tall ? "tall" : "wide";

  const root = useRef<HTMLElement>(null);
  const camera = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const hits = useRef<(HTMLButtonElement | null)[]>([]);
  const title = useRef<HTMLHeadingElement>(null);

  const [open, setOpen] = useState<number | null>(null);
  const [shown, setShown] = useState(0); // the panel keeps its text while it fades out
  const [phase, setPhase] = useState<"idle" | "in" | "swap" | "out" | "enter">("idle");
  const [near, setNear] = useState<number | null>(null);
  const [ready, setReady] = useState(false); // close-ups may be loaded
  const [blink, setBlink] = useState<number | null>(null);
  const [turn, setTurn] = useState(0); // fingers do not hover: there the lamps take turns
  const [tease, setTease] = useState<number | null>(null); // a lamp that tries to come on by itself
  const timers = useRef<number[]>([]);

  const visited = useSyncExternalStore(visitedSubscribe, visitedRead, () => NONE);
  // the niche being looked into for the first time keeps its first state until the lamp blinks
  const [fresh, setFresh] = useState<number | null>(null);
  const pending = useRef<number | null>(null);

  const later = useCallback((f: () => void, ms: number) => {
    timers.current.push(window.setTimeout(f, ms));
  }, []);

  const commit = useCallback((i: number) => {
    pending.current = null;
    visitedAdd(i);
    setFresh(null);
  }, []);

  // the close-ups are fetched after the hall itself is on screen
  useEffect(() => {
    const go = () => later(() => setReady(true), 900);
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    const list = timers;
    return () => {
      window.removeEventListener("load", go);
      list.current.forEach(clearTimeout);
    };
  }, [later]);

  // the hall is dark until somebody comes near a niche
  const lit = open ?? near ?? (touch ? turn : null);
  useEffect(() => {
    if (open !== null || near !== null || still) return;
    let k = 0;
    const id = window.setInterval(
      () => {
        if (document.hidden || (root.current?.getBoundingClientRect().bottom ?? 0) < 200) return;
        if (touch) setTurn((v) => (v + 1) % items.length);
        else setTease([2, 0, 3, 1, 4][k++ % 5]);
      },
      touch ? 3400 : 5200,
    );
    return () => clearInterval(id);
  }, [items.length, near, open, still, touch]);

  // the "after" picture is fetched while you look, so the change is instant
  useEffect(() => {
    if (open === null || !CHANGES(items[open].id)) return;
    for (const k of ["niche", "object"]) new Image().src = `/art/hall/${L}-${open + 1}b-${k}.webp`;
  }, [L, items, open]);

  const aim = useCallback(
    (i: number | null, extra = 1) => {
      const cam = camera.current;
      const el = root.current;
      const pl = plate.current;
      if (!cam || !el || !pl) return;
      if (i === null) {
        cam.style.transform = "none";
        return;
      }
      const W = el.clientWidth;
      const H = el.clientHeight;
      const u = pl.offsetWidth / (F.plate[2] - F.plate[0]);
      const [l, t, r, b] = F.niches[i];
      const w = (r - l) * u;
      const h = (b - t) * u;
      const cx = pl.offsetLeft + ((l + r) / 2 - F.plate[0]) * u;
      const cy = pl.offsetTop + ((t + b) / 2 - F.plate[1]) * u;
      const side = W >= 700 && W > H * 0.9;
      const S = (side ? Math.min((0.34 * W) / w, (0.84 * H) / h) : Math.min((0.62 * W) / w, (0.46 * H) / h)) * extra;
      const X = side ? 0.7 * W : 0.5 * W;
      const Y = side ? 0.53 * H : 0.335 * H;
      cam.style.transform = `translate(${X - cx * S}px, ${Y - cy * S}px) scale(${S})`;
    },
    [F],
  );

  // resizing: keep the same niche framed, without a flight
  useLayoutEffect(() => {
    const on = () => {
      const cam = camera.current;
      if (!cam) return;
      cam.style.transitionDuration = "0ms";
      aim(open);
      requestAnimationFrame(() => {
        cam.style.transitionDuration = "";
      });
    };
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aim]);

  const show = useCallback(
    (i: number) => {
      if (phase === "enter") return;
      const first = open === null;
      timers.current.forEach(clearTimeout);
      timers.current = [];
      if (pending.current !== null) commit(pending.current);
      if (open !== null && open !== i) commit(open); // it changes while its lamp is off
      setFresh(visited.includes(i) ? null : i);
      setReady(true);
      setShown(i);
      setNear(null);
      setBlink(null);
      setPhase(first ? "in" : "swap");
      setOpen(i);
      aim(i);
      later(() => title.current?.focus({ preventScroll: true }), still ? 0 : 700);
      const top = root.current?.getBoundingClientRect().top ?? 0;
      if (Math.abs(top) > 4) window.scrollTo({ top: window.scrollY + top, behavior: still ? "auto" : "smooth" });
    },
    [aim, commit, later, open, phase, still, visited],
  );

  const close = useCallback(() => {
    if (open === null || phase === "enter") return;
    const i = open;
    const again = visited.includes(i);
    pending.current = i;
    setPhase("out");
    setOpen(null);
    aim(null);
    hits.current[i]?.focus({ preventScroll: true });
    later(
      () => {
        if (again) {
          pending.current = null;
          setPhase("idle");
          return;
        }
        // one slow blink of that lamp; when it is back, something is different
        setBlink(i);
        later(() => commit(i), 420);
        later(() => {
          setBlink(null);
          setPhase((p) => (p === "out" ? "idle" : p));
        }, 760);
      },
      still ? 0 : 1300,
    );
  }, [aim, commit, later, open, phase, still, visited]);

  const step = useCallback((d: number) => open !== null && show((open + d + items.length) % items.length), [items.length, open, show]);

  useEffect(() => {
    if (open === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close, open, step]);

  // leaving the hall by scrolling lets the picture go
  useEffect(() => {
    if (open === null || !root.current) return;
    const io = new IntersectionObserver(([e]) => !e.isIntersecting && close(), { threshold: 0.35 });
    io.observe(root.current);
    return () => io.disconnect();
  }, [close, open]);

  const enter = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || open === null) return;
    e.preventDefault();
    visitedAdd(open);
    setPhase("enter");
    aim(open, 2.1);
    later(() => router.push(href), still ? 0 : 720);
  };

  const it = items[shown];
  const O = F.plate;

  return (
    <section
      ref={root}
      id="uzesgelen"
      className={s.hall}
      data-phase={phase}
      data-open={open !== null}
      aria-label="Үзэсгэлэн"
    >
      <div className={s.camera} ref={camera}>
        <div className={s.plate} ref={plate}>
          <picture>
            <source media="(max-aspect-ratio: 11/10)" srcSet="/art/hall/tall-960.webp 960w, /art/hall/tall-1440.webp 1440w, /art/hall/tall-2048.webp 2048w" sizes="max(164vw, 76vh)" />
            <img
              className={s.wall}
              src="/art/hall/wide-1920.webp"
              srcSet="/art/hall/wide-1440.webp 1440w, /art/hall/wide-1920.webp 1920w, /art/hall/wide-2880.webp 2880w"
              sizes="100vw"
              alt="Харанхуй танхимын хананд таван тавцан. Нойтон хар шалан дээр тусгал."
              fetchPriority="high"
            />
          </picture>

          {/* somebody stands in the reflection; after your first look, not where you left them */}
          {ready && visited.length > 0 && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={s.reflection} data-on={open === null && blink === null} src={`/art/hall/${L}-moved.webp`} alt="" />
          )}

          {items.map((x, i) => {
            const b = CHANGES(x.id) && visited.includes(i) && fresh !== i;
            const live = open === i || b;
            const v = b ? "b" : "a";
            return (
              <div key={x.id} className={s.niche} style={place(F.crops[i], O)} data-open={open === i} data-live={live}>
                {ready && (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className={s.back} src={`/art/hall/${L}-${i + 1}${v}-niche.webp`} alt="" decoding="async" />
                    <div className={s.object}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/art/hall/${L}-${i + 1}${v}-object.webp`} alt="" decoding="async" />
                      {x.id === "hairtsag" && (
                        <span
                          className={s.dancer}
                          data-spin={open === i && !b}
                          style={{
                            ...inside(F.dancer, F.crops[i]),
                            backgroundImage: `url(/art/hall/${L}-dancer.webp)`,
                            backgroundSize: `${DANCER_FRAMES * 100}% 100%`,
                            // the sheet starts with her back to you; frame 16 faces you
                            backgroundPosition: b ? `${(16 / (DANCER_FRAMES - 1)) * 100}% 0` : "0% 0",
                          }}
                        />
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}

          {F.cells.map((c, i) => (
            <span
              key={i}
              className={s.lamp}
              data-n={i}
              data-lit={(lit === i || (touch && still && open === null)) && blink !== i}
              data-tease={tease === i && lit === null}
              style={place(c, O)}
              aria-hidden
            />
          ))}
          {items.map((x, i) => (
            <button
              key={x.id}
              ref={(el) => {
                hits.current[i] = el;
              }}
              className={s.hit}
              style={place(F.niches[i], O)}
              tabIndex={open === null ? 0 : -1}
              aria-label={`${x.title}. ${x.object}`}
              onClick={() => (open === i ? undefined : show(i))}
              onPointerEnter={(e) => e.pointerType === "mouse" && setNear(i)}
              onPointerLeave={() => setNear((n) => (n === i ? null : n))}
              onFocus={() => setNear(i)}
              onBlur={() => setNear((n) => (n === i ? null : n))}
            >
              <span className={s.label} data-on={near === i && open === null}>
                {x.title}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className={s.dust} data-on={lit !== null}>
        <Dust paused={still || lit === null} />
      </div>
      <div className={s.shade} aria-hidden />

      <div className={s.copy} inert={open !== null}>
        <h1>Харанхуйд хэн нэгэн байна.</h1>
        <p className={s.byMouse}>Хулганаа ойртуулахад гэрэл асна. Дарвал дотогш орно.</p>
        <p className={s.byTouch}>Тавцан дээрх зүйлийг дарж, ойртож хараарай.</p>
      </div>

      <div className={s.panel} aria-live="polite" inert={open === null}>
        <div key={shown} className={s.panelIn}>
          <p className={s.kind}>{it.kind}</p>
          <h2 ref={title} tabIndex={-1} data-voice={it.slug}>
            {it.title}
          </h2>
          <p className={s.hook}>{it.hook}</p>
          <p className={s.facts}>
            {it.age}, {it.minutes} минут уншина
            {it.part && ". «Гэрлээ бүү унтраа» түүврээс"}
          </p>
          <div className={s.acts}>
            <Link className="cta" href={it.href} onClick={(e) => enter(e, it.href)}>
              Унших
            </Link>
            <button className="quiet" onClick={close}>
              Буцах
            </button>
          </div>
        </div>
      </div>

      <div className={s.arrows} inert={open === null}>
        <button onClick={() => step(-1)} aria-label="Өмнөх тавцан">
          <Arrow flip />
        </button>
        <button onClick={() => step(1)} aria-label="Дараагийн тавцан">
          <Arrow />
        </button>
      </div>
      <div className={s.black} aria-hidden />
    </section>
  );
}

const inside = (r: Rect, o: Rect): CSSProperties => {
  const w = o[2] - o[0];
  const h = o[3] - o[1];
  return {
    left: `${((r[0] - o[0]) / w) * 100}%`,
    top: `${((r[1] - o[1]) / h) * 100}%`,
    width: `${((r[2] - r[0]) / w) * 100}%`,
    height: `${((r[3] - r[1]) / h) * 100}%`,
  };
};

function Arrow({ flip }: { flip?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M3 11h15M12.5 5.5 18 11l-5.5 5.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
