import { Exhibit } from "@/features/exhibit/Exhibit";
import { Nav } from "@/features/nav/Nav";
import { Footer } from "@/features/nav/Footer";
import { Stairs } from "@/features/stairs/Stairs";
import { COLLECTION, EXHIBITS, PARTS, PREMIUM, STORIES } from "@/content/stories";
import { chapters, minutes } from "@/lib/text";

export default function Home() {
  const exhibits = EXHIBITS.map((x) => {
    const c = chapters(x.slug);
    return { ...x, minutes: minutes(x.part ? [c[x.part - 1]] : c) };
  });
  const facts = (s: (typeof STORIES)[number]) => {
    const c = chapters(s.slug);
    return s.slug === COLLECTION ? `${c.length} өгүүллэг, ${s.age}` : `${s.genre}, ${s.age}, ${minutes(c)} минут`;
  };
  return (
    <>
      <Nav mode="home" />
      <main id="main">
        <Exhibit items={exhibits} />
        <Stairs
          items={[
            PREMIUM,
            ...STORIES.map((s, i) => ({
              slug: s.slug,
              title: s.title,
              facts: facts(s),
              hook: s.hook,
              door: s.door,
              href: `/zohiol/${s.slug}`,
              fresh: i === 0,
              parts: s.slug === COLLECTION ? PARTS.map((p, k) => ({ slug: p.slug, title: chapters(COLLECTION)[k].title })) : undefined,
            })),
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
