import { Arrivals } from "@/features/arrivals/Arrivals";
import { Catalog } from "@/features/catalog/Catalog";
import { Exhibit } from "@/features/exhibit/Exhibit";
import { Nav } from "@/features/nav/Nav";
import { Footer } from "@/features/nav/Footer";
import { COLLECTION, EXHIBITS, PARTS, STORIES } from "@/content/stories";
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
        <Arrivals items={STORIES.map((s) => ({ slug: s.slug, title: s.title, facts: facts(s), hook: s.hook, href: `/zohiol/${s.slug}`, door: s.door }))} />
        <Catalog
          rows={STORIES.map((s) => ({
            slug: s.slug,
            title: s.title,
            facts: facts(s),
            parts: s.slug === COLLECTION ? PARTS.map((p, i) => ({ slug: p.slug, title: chapters(COLLECTION)[i].title, genre: p.genre })) : undefined,
          }))}
        />
      </main>
      <Footer />
    </>
  );
}
