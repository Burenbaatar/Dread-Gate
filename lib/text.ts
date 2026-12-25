import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Picture } from "@/content/stories";

export type Inline = { t: string; em?: true } | { br: true };
export type Block = {
  kind: "p" | "quote" | "note" | "end";
  /** Plain text, used to find a paragraph. */
  plain: string;
  inline: Inline[];
};
export type Chapter = { n: number; title: string; genre?: string; blocks: Block[]; words: number };

const WORDS_PER_MINUTE = 200;

function inline(src: string): Inline[] {
  const out: Inline[] = [];
  src.split("\\\n").forEach((line, i) => {
    if (i) out.push({ br: true });
    line.split(/(\*[^*]+\*)/).forEach((bit) => {
      if (!bit) return;
      if (bit.startsWith("*") && bit.endsWith("*")) out.push({ t: bit.slice(1, -1), em: true });
      else out.push({ t: bit });
    });
  });
  return out;
}

function block(src: string): Block {
  const quote = src.startsWith("> ");
  const body = quote ? src.slice(2) : src;
  const parts = inline(body);
  const plain = parts.map((p) => ("t" in p ? p.t : " ")).join("");
  const allEm = parts.every((p) => "br" in p || p.em || !p.t.trim());
  const kind = quote ? "quote" : /төгсөв\.?$/i.test(plain) && plain.length < 40 ? "end" : allEm ? "note" : "p";
  return { kind, plain, inline: parts };
}

const cache = new Map<string, Chapter[]>();

export function chapters(slug: string): Chapter[] {
  const hit = cache.get(slug);
  if (hit) return hit;
  const raw = readFileSync(path.join(process.cwd(), "content/stories", slug, "text.md"), "utf8").replaceAll("\r\n", "\n");
  const collection = slug === "gerlee-buu-untraa";
  const out: Chapter[] = [];
  for (const b of raw.trim().split("\n\n")) {
    if (b.startsWith("## ")) {
      const m = /^## (\d+)\. ([\s\S]+)$/.exec(b);
      if (!m) throw new Error(`Бүлгийн гарчиг танигдсангүй: ${b}`);
      out.push({ n: Number(m[1]), title: m[2], blocks: [], words: 0 });
      continue;
    }
    const ch = out[out.length - 1];
    const parsed = block(b);
    // In the collection the line right after the title names the genre.
    if (collection && !ch.genre && ch.blocks.length === 0) {
      ch.genre = parsed.plain;
      continue;
    }
    ch.blocks.push(parsed);
    ch.words += parsed.plain.split(/\s+/).length;
  }
  cache.set(slug, out);
  return out;
}

export function minutes(chs: Chapter[]): number {
  return Math.max(1, Math.round(chs.reduce((n, c) => n + c.words, 0) / WORDS_PER_MINUTE));
}

/** Finds the paragraph of every picture and fails the build if one is missing. */
export function placePictures(chs: Chapter[], pictures: Picture[]) {
  return pictures.map((picture) => {
    for (const c of chs) {
      const i = c.blocks.findIndex((b) => b.plain.startsWith(picture.at));
      if (i >= 0) return { picture, chapter: c.n, block: i };
    }
    throw new Error(`Зургийн догол мөр олдсонгүй: ${picture.at}`);
  });
}
