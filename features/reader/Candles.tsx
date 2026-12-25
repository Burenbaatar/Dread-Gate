"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { useProgress } from "@/lib/progress";
import s from "./candles.module.css";

type Item = { slug: string; title: string; genre: string; minutes: number; words: number };

/** Sixteen candles. The longer the story, the taller the candle; the ones you have read stay lit. */
export function Candles({ base, id, items }: { base: string; id: string; items: Item[] }) {
  const { done } = useProgress();
  const min = Math.min(...items.map((x) => x.words));
  const max = Math.max(...items.map((x) => x.words));
  return (
    <ol className={s.shelf}>
      {items.map((x, i) => {
        const lit = done.includes(`${id}/${x.slug}`);
        return (
          <li key={x.slug}>
            <Link href={`${base}/${x.slug}`} data-lit={lit} style={{ "--tall": ((x.words - min) / (max - min)).toFixed(2), "--i": i } as CSSProperties}>
              <span className={s.stand} aria-hidden>
                <span className={s.candle}>
                  <span className={s.flame} />
                </span>
              </span>
              <span className={s.name} data-voice={id}>
                {x.title}
              </span>
              <span className={s.genre}>
                {x.genre}
                {lit && <span className="sr">, уншсан</span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
