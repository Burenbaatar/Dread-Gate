"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useProgress } from "@/lib/progress";
import s from "./catalog.module.css";

export type Row = { slug: string; title: string; facts: string; parts?: { slug: string; title: string; genre: string }[] };

/** Names only. Every name answers in its own way when you come near. */
export function Catalog({ rows }: { rows: Row[] }) {
  const list = useRef<HTMLUListElement>(null);
  const progress = useProgress();

  // where nothing can hover, the row in the middle of the screen answers
  useEffect(() => {
    const el = list.current;
    if (!el || !window.matchMedia("(hover: none)").matches) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => ((e.target as HTMLElement).dataset.live = String(e.isIntersecting))), { rootMargin: "-42% 0px -42%" });
    el.querySelectorAll("[data-row]").forEach((r) => io.observe(r));
    return () => io.disconnect();
  }, []);

  return (
    <section id="zohioluud" className={s.section} aria-labelledby="zohioluud-t">
      <h2 id="zohioluud-t" className={s.head}>
        Бүх зохиол
      </h2>
      <ul ref={list} className={s.list}>
        {rows.map((r) => (
          <li key={r.slug} data-row={r.slug} className={s.row}>
            <Link href={`/zohiol/${r.slug}`} className={s.link}>
              <h3 data-voice={r.slug} data-text={r.title}>
                {r.title}
              </h3>
              <p>{r.facts}</p>
            </Link>
            {r.parts && (
              <ol className={s.parts}>
                {r.parts.map((p, i) => (
                  <li key={p.slug} data-done={progress.done.includes(`${r.slug}/${p.slug}`)}>
                    <Link href={`/zohiol/${r.slug}/${p.slug}`}>
                      <span aria-hidden>{i + 1}</span>
                      {p.title}
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
