import type { Life, Picture } from "@/content/stories";
import { placePictures, type Chapter } from "@/lib/text";

export type Placed = { src: string; tall?: string; stage?: string; alt: string; focus: [number, number]; lamp: boolean; snow: boolean; life: Life[]; ratio: number; at: string };

export const place = (chs: Chapter[], pictures: Picture[]): Placed[] =>
  placePictures(chs, pictures).map(({ picture: p, chapter, block }) => ({
    src: p.src,
    tall: p.tall,
    stage: p.stage,
    alt: p.alt,
    focus: p.focus ?? [0.5, 0.5],
    lamp: p.effect === "lamp",
    snow: p.effect === "snow",
    life: p.life ?? [],
    ratio: p.ratio ?? 16 / 9,
    at: `${chapter}.${block}`,
  }));
