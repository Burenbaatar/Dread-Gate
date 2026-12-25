import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COLLECTION, PARTS, STORIES, storyBySlug } from "@/content/stories";
import { Nav } from "@/features/nav/Nav";
import { Candles } from "@/features/reader/Candles";
import { Lake } from "@/features/reader/forms/Lake";
import { Road } from "@/features/reader/forms/Road";
import { Slope } from "@/features/reader/forms/Slope";
import { place } from "@/features/reader/place";
import { Actions } from "@/features/reader/Resume";
import { Living } from "@/features/reader/Living";
import { Text } from "@/features/reader/Text";
import { Veil } from "@/features/reader/Veil";
import s from "@/features/reader/reader.module.css";
import { chapters, minutes } from "@/lib/text";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => STORIES.map((x) => ({ slug: x.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const x = storyBySlug((await params).slug);
  return x ? { title: x.title, description: x.hook } : {};
}

/** Every story is read in its own way. The short stories have pages of their own. */
const FORMS = { road: Road, slope: Slope, lake: Lake, book: Lake };

export default async function StoryPage({ params }: Props) {
  const x = storyBySlug((await params).slug);
  if (!x) notFound();
  const chs = chapters(x.slug);
  const many = x.slug === COLLECTION;
  const pics = many ? [] : place(chs, x.pictures);
  const Form = FORMS[x.form];
  const next = STORIES[(STORIES.indexOf(x) + 1) % STORIES.length];

  return (
    <div className={s.story} data-skin={x.skin} data-form={x.form}>
      <Nav mode="reading" />
      <main id="main">
        <header className={s.top} data-many={many} data-form={x.form}>
          <Veil skin={x.skin} />
          <div className={s.lead}>
            <div className={s.name}>
              <p className={s.genre}>{x.genre}</p>
              <h1 data-voice={x.slug} data-title={x.title}>
                {x.title}
              </h1>
            </div>
            <div>
              <div className={s.synopsis}>
                {x.synopsis.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </div>
              {!many && <Actions id={x.slug} />}
            </div>
          </div>
          <div className={s.side}>
            <div className={s.age}>
              <strong>{x.age}</strong>
              <p>
                <span className="sr">Насны хязгаар. </span>
                {x.warning}
              </p>
            </div>
            {!many && (
              <nav aria-label="Агуулга" className={s.toc}>
                <p>
                  {chs.length} бүлэг, {minutes(chs)} минут
                </p>
                <ol>
                  {chs.map((c) => (
                    <li key={c.n}>
                      <a href={`#b${c.n}`}>
                        <span>{c.n}</span>
                        {c.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}
          </div>
        </header>

        {many ? (
          <Candles base={`/zohiol/${COLLECTION}`} id={COLLECTION} items={PARTS.map((p, i) => ({ slug: p.slug, title: chs[i].title, genre: p.genre, minutes: minutes([chs[i]]), words: chs[i].words }))} />
        ) : (
          <div className={s.body}>
            <Text chapters={chs} pictures={pics} voice={x.slug} wide={x.form === "lake"} />
            <Living />
            <Form id={x.slug} title={x.title} voice={x.slug} chapters={chs.map((c) => ({ n: c.n, title: c.title }))} pictures={pics} />
          </div>
        )}

        <nav className={s.next} aria-label="Дараагийн зохиол">
          <Link href={`/zohiol/${next.slug}`}>
            <span>{next.genre}</span>
            <strong data-voice={next.slug}>{next.title}</strong>
          </Link>
          <Link className="quiet" href="/#zohioluud">
            Бүх зохиол
          </Link>
        </nav>
      </main>
    </div>
  );
}
