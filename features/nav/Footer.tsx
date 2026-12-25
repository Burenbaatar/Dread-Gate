import s from "./footer.module.css";

export function Footer() {
  return (
    <footer className={s.foot}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/art/emblem.webp" alt="" width={74} height={56} loading="lazy" />
      <p>Midnight Library</p>
      <p className={s.note}>Хаана зогссоныг тань зөвхөн энэ төхөөрөмж санана.</p>
    </footer>
  );
}
