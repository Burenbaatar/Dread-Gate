"use client";

import { useEffect, useRef, useState } from "react";
import s from "./reader.module.css";

export type Heading = { n: number; title: string };

/** Says which chapter this is, and opens the list of all of them. */
export function Chapters({ items, now, on, voice }: { items: Heading[]; now: number; on: boolean; voice: string }) {
  const [open, setOpen] = useState(false);
  const tap = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const back = tap.current;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      back?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <>
      <button ref={tap} className={s.where} data-on={on} aria-expanded={open} aria-label={`Бүлгүүд. Одоо: ${items[now].n}. ${items[now].title}`} onClick={() => setOpen(true)} tabIndex={on ? 0 : -1}>
        <strong key={now}>{items[now].n}</strong>
        <span>/ {items[items.length - 1].n}</span>
      </button>
      {open && (
        <div className={s.sheet} role="dialog" aria-modal="true" aria-label="Бүлгүүд" onClick={() => setOpen(false)}>
          <ol data-voice={voice}>
            {items.map((c, i) => (
              <li key={c.n}>
                <a href={`#b${c.n}`} aria-current={now === i ? "true" : undefined} ref={i === now ? (e) => e?.focus({ preventScroll: true }) : undefined}>
                  <span>{c.n}</span>
                  {c.title}
                </a>
              </li>
            ))}
          </ol>
          <button className={s.close}>Хаах</button>
        </div>
      )}
    </>
  );
}
