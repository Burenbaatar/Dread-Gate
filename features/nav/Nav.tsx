"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useProgress } from "@/lib/progress";
import s from "./nav.module.css";

const LINKS = [
  { id: "uzesgelen", label: "Үзэсгэлэн" },
  { id: "zohioluud", label: "Бүх зохиол" },
];

/** The address already names this section, so the link alone would not move the page. */
const again = (id: string) => {
  if (window.location.hash === `#${id}`) document.getElementById(id)?.scrollIntoView();
};

/** home: the marker follows the section on screen. reading: hides while scrolling down. */
export function Nav({ mode }: { mode: "home" | "reading" }) {
  const [active, setActive] = useState(mode === "home" ? 0 : -1);
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const pill = useRef<HTMLElement>(null);
  const drop = useRef<HTMLSpanElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const progress = useProgress();
  const last = progress.last ? progress.items[progress.last] : undefined;

  useEffect(() => {
    let y = window.scrollY;
    let raf = 0;
    const run = () => {
      raf = 0;
      const now = window.scrollY;
      setSolid(now > window.innerHeight * (mode === "home" ? 0.6 : 0.2));
      if (mode === "reading") {
        if (now < 120 || now < y - 6) setHidden(false);
        else if (now > y + 6) setHidden(true);
      } else {
        const mid = window.innerHeight * 0.45;
        let k = 0;
        LINKS.forEach((l, i) => {
          const el = document.getElementById(l.id);
          if (el && el.getBoundingClientRect().top <= mid) k = i;
        });
        setActive(k);
      }
      y = now;
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };
    run();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [mode]);

  // the red drop slides under the section you are in
  useEffect(() => {
    const place = () => {
      const a = pill.current?.querySelectorAll("a")[active];
      if (!drop.current) return;
      if (!a) {
        drop.current.style.opacity = "0";
        return;
      }
      drop.current.style.opacity = "1";
      drop.current.style.transform = `translateX(${a.offsetLeft + a.offsetWidth / 2}px)`;
    };
    place();
    document.fonts?.ready.then(place);
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [active]);

  useEffect(() => {
    if (!open) return;
    const back = toggle.current;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", key);
      back?.focus();
    };
  }, [open]);

  const cont = last && (
    <Link className={s.cont} href={`/zohiol/${last.id}#urgeljluuleh`} onClick={() => setOpen(false)}>
      <span className={s.contLead}>Үргэлжлүүлэх</span>
      <span className={s.contWhat}>
        {last.title}
        {last.where && `, ${last.where}`}
      </span>
    </Link>
  );

  return (
    <header className={s.bar} data-hidden={hidden && !open} data-solid={solid} data-open={open}>
      <Link href="/" className={s.brand} onClick={() => setOpen(false)} aria-label="DreadGate, нүүр">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/emblem.webp" alt="" width={46} height={40} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.word} src="/art/name.webp" alt="" width={130} height={26} />
      </Link>

      <nav className={s.pill} ref={pill} aria-label="Үндсэн цэс">
        {LINKS.map((l, i) => (
          <Link key={l.id} href={`/#${l.id}`} aria-current={active === i ? "true" : undefined} onClick={() => again(l.id)}>
            {l.label}
          </Link>
        ))}
        <span className={s.drop} ref={drop} aria-hidden />
      </nav>

      <div className={s.right}>{cont}</div>

      <button ref={toggle} className={s.toggle} aria-expanded={open} aria-controls="tses" onClick={() => setOpen((v) => !v)}>
        {open ? "Хаах" : "Цэс"}
      </button>

      <div className={s.sheet} id="tses" hidden={!open}>
        <nav aria-label="Цэс">
          {LINKS.map((l) => (
            <Link
              key={l.id}
              href={`/#${l.id}`}
              onClick={() => {
                setOpen(false);
                again(l.id);
              }}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        {cont}
      </div>
    </header>
  );
}
