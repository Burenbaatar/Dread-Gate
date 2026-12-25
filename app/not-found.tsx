import Link from "next/link";
import { Nav } from "@/features/nav/Nav";

export default function NotFound() {
  return (
    <>
      <Nav mode="reading" />
      <main id="main" className="lost">
        <h1>Энд ийм өрөө байхгүй.</h1>
        <p>Хаяг буруу байна, эсвэл зохиол өөр газар шилжсэн.</p>
        <Link className="cta" href="/">
          Үзэсгэлэн рүү буцах
        </Link>
      </main>
    </>
  );
}
