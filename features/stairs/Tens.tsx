"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import s from "./stairs.module.css";

export const TEN = 10;

/** Things in pages of ten that pass sideways, from right to left. at: the thing that has to be on screen. */
export function Tens({ children, label, className = "", at = -1 }: { children: ReactNode[]; label: string; className?: string; at?: number }) {
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const pages = Array.from({ length: Math.ceil(children.length / TEN) }, (_, i) => children.slice(i * TEN, (i + 1) * TEN));

  const turn = (i: number) => {
    const el = track.current;
    el?.scrollTo({ left: i * el.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  useEffect(() => {
    if (at >= 0) turn(Math.floor(at / TEN));
  }, [at]);

  return (
    <div className={`${s.tens} ${className}`}>
      <div
        ref={track}
        className={s.track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
      >
        {pages.map((p, i) => (
          <div key={i} className={s.page} inert={i !== page}>
            {p}
          </div>
        ))}
      </div>
      {pages.length > 1 && (
        <div className={s.pager} role="group" aria-label={label}>
          {pages.map((p, i) => (
            <button key={i} aria-current={i === page || undefined} onClick={() => turn(i)}>
              {i * TEN + 1}–{i * TEN + p.length}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
