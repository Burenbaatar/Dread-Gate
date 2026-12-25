import { clamp } from "@/lib/media";
import { finish, save, savedFor } from "@/lib/progress";

/** Where things are on the page, in document pixels. Measured only when the layout changes. */
export type Page = {
  vw: number;
  vh: number;
  /** Scroll positions where the story starts and ends. */
  from: number;
  to: number;
  /** Tops of the paragraphs and of the chapters. */
  ys: number[];
  heads: number[];
  /** The chapters again, as parts of the whole. */
  cs: number[];
};
export type Moment = {
  dt: number;
  t: number;
  off: number;
  /** 0..1 of the story. */
  p: number;
  /** Chapter being read, counted from 0, and how far into it. */
  chapter: number;
  within: number;
  /** Pixels per second, signed and smoothed. */
  speed: number;
  /** Seconds since the last movement. */
  idle: number;
  /** The text is on screen. */
  see: boolean;
};

type Options = {
  id: string;
  title: string;
  many: boolean;
  still: boolean;
  /** Frames per second, at most. */
  fps?: number;
  measure?: (p: Page) => void;
  /** Return true to be called again although nobody scrolls. */
  frame: (m: Moment, p: Page) => boolean | void;
};

export const RESUME = "#urgeljluuleh";

/** Calls frame() while the reader moves, and remembers where the reader stopped. Nothing runs when nothing changes. */
export function follow(text: HTMLElement, o: Options): () => void {
  const paras = Array.from(text.querySelectorAll<HTMLElement>("[data-i]"));
  const chapters = Array.from(text.querySelectorAll<HTMLElement>("[data-chapter]"));
  const page: Page = { vw: 1, vh: 1, from: 0, to: 1, ys: [], heads: [], cs: [] };
  const quick = 1000 / (o.fps ?? 120) - 1.2;
  let raf = 0;
  let timer = 0;
  let saver = 0;
  let last = 0;
  let t = 0;
  let sy = window.scrollY;
  let speed = 0;
  let idle = 9;
  let kept = "";
  let ended = false;
  let gone = false;

  const measure = () => {
    const off = window.scrollY;
    page.vw = document.documentElement.clientWidth;
    page.vh = window.innerHeight;
    const r = text.getBoundingClientRect();
    page.from = r.top + off - page.vh * 0.42;
    page.to = Math.max(page.from + 1, r.bottom + off - page.vh * 0.7);
    page.ys = paras.map((e) => e.getBoundingClientRect().top + off);
    page.heads = chapters.map((e) => e.getBoundingClientRect().top + off);
    page.cs = page.heads.map((y) => clamp((y - page.vh * 0.42 - page.from) / (page.to - page.from)));
    o.measure?.(page);
    wake();
  };

  const keep = () => {
    saver = 0;
    const off = window.scrollY;
    const p = clamp((off - page.from) / (page.to - page.from));
    if (p <= 0.004 || ended) return;
    if (p > 0.985) {
      ended = true;
      finish(o.id);
      return;
    }
    const mid = off + page.vh * 0.36;
    let i = page.ys.findIndex((v) => v > mid) - 1;
    if (i < -1) i = page.ys.length - 1;
    const at = paras[Math.max(0, i)]?.dataset.i ?? "1.0";
    if (at === kept) return;
    kept = at;
    remember(o, at, p);
  };

  const frame = (ms: number) => {
    raf = 0;
    if (gone) return;
    // a fast screen asks up to 240 times a second; that much is not needed
    if (ms - last < quick) return wake();
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016);
    last = ms;
    const off = window.scrollY;
    const d = off - sy;
    sy = off;
    idle = Math.abs(d) > 0.3 ? 0 : idle + dt;
    speed += (d / dt - speed) * Math.min(1, dt * 9);
    if (Math.abs(speed) < 2) speed = 0;
    if (!o.still) t += dt;
    const p = clamp((off - page.from) / (page.to - page.from));
    let chapter = 0;
    page.cs.forEach((v, i) => {
      if (p >= v - 0.0005) chapter = i;
    });
    const a = page.cs[chapter] ?? 0;
    const b = page.cs[chapter + 1] ?? 1;
    const more = o.frame({ dt, t, off, p, chapter, within: clamp((p - a) / Math.max(1e-4, b - a)), speed, idle, see: off > page.from - page.vh * 0.35 }, page);
    if (idle < 0.3) wake();
    else if (more && !timer) {
      timer = window.setTimeout(() => {
        timer = 0;
        wake();
      }, 24);
    }
  };
  const wake = () => {
    if (!raf && !gone && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const scroll = () => {
    if (!saver) saver = window.setTimeout(keep, 900);
    wake();
  };

  measure();
  const ro = new ResizeObserver(measure);
  ro.observe(text);
  window.addEventListener("resize", measure);
  window.addEventListener("scroll", scroll, { passive: true });
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("pagehide", keep);
  return () => {
    keep();
    gone = true;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    clearTimeout(saver);
    ro.disconnect();
    window.removeEventListener("resize", measure);
    window.removeEventListener("scroll", scroll);
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("pagehide", keep);
  };
}

/** at: "chapter.paragraph" */
export function remember(o: { id: string; title: string; many: boolean }, at: string, p: number) {
  const [chapter, block] = at.split(".").map(Number);
  save({ id: o.id, title: o.title, where: o.many ? `${chapter}-р бүлэг` : "", chapter, block, p, at: Date.now() });
}

/** Goes back to the paragraph where the reader stopped, now and whenever the link is used again. */
export function resume(id: string, show: (el: HTMLElement) => void): () => void {
  let gone = false;
  let timer = 0;
  const go = async () => {
    if (window.location.hash !== RESUME) return;
    const x = savedFor(id);
    history.replaceState(history.state, "", window.location.pathname);
    if (!x) return;
    await document.fonts?.ready;
    if (gone) return;
    const el = document.querySelector<HTMLElement>(`[data-i="${x.chapter}.${x.block}"]`);
    if (!el) return;
    show(el);
    el.dataset.here = "true";
    timer = window.setTimeout(() => delete el.dataset.here, 3200);
  };
  go();
  window.addEventListener("hashchange", go);
  return () => {
    gone = true;
    clearTimeout(timer);
    window.removeEventListener("hashchange", go);
  };
}

/** For a text that simply scrolls. */
export const scrollTo = (el: HTMLElement) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.34, behavior: "instant" });
