import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COLLECTION, PARTS, storyBySlug } from "@/content/stories";
import { Nav } from "@/features/nav/Nav";
import { Book } from "@/features/reader/forms/Book";
import { place } from "@/features/reader/place";
import { Actions } from "@/features/reader/Resume";
import { Living } from "@/features/reader/Living";
import { Text } from "@/features/reader/Text";
import { Veil } from "@/features/reader/Veil";
import s from "@/features/reader/reader.module.css";
import { chapters, minutes } from "@/lib/text";

type Props = { params: Promise<{ slug: string; part: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => PARTS.map((p) => ({ slug: COLLECTION, part: p.slug }));

const find = async (params: Props["params"]) => {
  const { slug, part } = await params;
  const i = slug === COLLECTION ? PARTS.findIndex((p) => p.slug === part) : -1;
  return i < 0 ? null : { i, p: PARTS[i], c: chapters(COLLECTION)[i] };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const x = await find(params);
  return x ? { title: x.c.title, description: x.p.hook } : {};
}

export default async function PartPage({ params }: Props) {
  const x = await find(params);
  if (!x) notFound();
  const book = storyBySlug(COLLECTION)!;
  const { p, c, i } = x;
  const pics = place([c], p.pictures ?? []);
  const id = `${COLLECTION}/${p.slug}`;
  const after = PARTS[i + 1];

  return (
    <div className={s.story} data-skin="candle" data-form="book">
      <Nav mode="reading" />
      <main id="main">
        <header className={s.top} data-short data-form="book">
          <Veil skin="candle" centre />
          <div className={s.lead}>
            <p className={s.genre}>{p.genre}</p>
            <h1 data-voice={COLLECTION}>{c.title}</h1>
            <div className={s.synopsis}>
              <p>{p.hook}</p>
            </div>
            <Actions id={id} />
          </div>
          <div className={s.side}>
            <div className={s.age}>
              <strong>{book.age}</strong>
              <p>
                <span className="sr">Насны хязгаар. </span>
                {book.warning}
              </p>
            </div>
            <p className={s.from}>
              <Link className="quiet" href={`/zohiol/${COLLECTION}`}>
                Гэрлээ бүү унтраа
              </Link>
              <br />
              {p.n} дэх өгүүллэг, {minutes([c])} минут
            </p>
          </div>
        </header>
        <Book id={id} title={c.title}>
          <Text chapters={[c]} pictures={pics} voice={COLLECTION} single />
          <Living />
        </Book>
        <nav className={s.next} aria-label="Дараагийн өгүүллэг">
          {after && (
            <Link href={`/zohiol/${COLLECTION}/${after.slug}`}>
              <span>{after.genre}</span>
              <strong data-voice={COLLECTION}>{chapters(COLLECTION)[i + 1].title}</strong>
            </Link>
          )}
          <Link className="quiet" href={`/zohiol/${COLLECTION}`}>
            Арван зургаан лаа
          </Link>
        </nav>
      </main>
    </div>
  );
}
