import type { CSSProperties } from "react";
import type { Block, Chapter } from "@/lib/text";
import type { Placed } from "./place";
import s from "./reader.module.css";

const small = (src: string) => src.replace(/\.webp$/, "-800.webp");
/** wide: the picture may be as wide as the screen, so the browser picks its size. */
const source = (p: Placed, wide?: boolean) => (wide ? { src: small(p.src), srcSet: `${small(p.src)} 800w, ${p.src} 1600w`, sizes: "100vw" } : { src: small(p.tall ?? p.src) });

function Words({ b }: { b: Block }) {
  return b.inline.map((x, i) => ("br" in x ? <br key={i} /> : x.em ? <em key={i}>{x.t}</em> : x.t));
}

/** A picture in the text: it ends in mist, and what lives in it moves (see Living). */
function Shot({ p, n, wide }: { p: Placed; n: number; wide?: boolean }) {
  const tall = !!p.tall && !wide;
  const box = { "--r": tall ? 0.8 : p.ratio, "--fx": p.focus[0], "--fy": p.focus[1] } as CSSProperties;
  return (
    <figure className={s.inline} data-upright={tall || undefined} data-mist={wide ? "wide" : n % 2 ? "b" : "a"}>
      <span className={s.shot} style={box}>
        <span className={s.full}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...source(p, wide)} alt={p.alt} loading="lazy" decoding="async" />
          {!tall && p.life.map(([kind, x, y, size], i) => <i key={i} data-life={kind} style={{ left: `${x * 100}%`, top: `${y * 100}%`, "--s": size } as CSSProperties} />)}
        </span>
        {p.snow && <i className={s.flakes} />}
        {p.lamp && <i className={s.dim} />}
      </span>
      <i className={s.smoke} />
    </figure>
  );
}

/** The author's words, exactly as written. Pictures stand before their paragraph; a form that shows them elsewhere hides these. */
export function Text({ chapters, pictures, voice, single, wide }: { chapters: Chapter[]; pictures: Placed[]; voice: string; single?: boolean; wide?: boolean }) {
  return (
    <article id="unshih" className={s.text}>
      {chapters.map((c) => (
        <section key={c.n} id={single ? undefined : `b${c.n}`} data-chapter={c.n} aria-labelledby={single ? undefined : `b${c.n}-t`}>
          {!single && (
            <h2 id={`b${c.n}-t`} data-voice={voice}>
              <span>{c.n}</span>
              <b>{c.title}</b>
            </h2>
          )}
          {c.blocks.map((b, i) => {
            const at = `${c.n}.${i}`;
            const pic = pictures.find((p) => p.at === at);
            const Tag = b.kind === "quote" ? "blockquote" : "p";
            return (
              <div key={i} className={s.block}>
                {pic && <Shot p={pic} n={pictures.indexOf(pic)} wide={wide} />}
                <Tag data-i={at} data-kind={b.kind} data-say={b.plain.startsWith("—") || undefined}>
                  <Words b={b} />
                </Tag>
              </div>
            );
          })}
        </section>
      ))}
    </article>
  );
}
