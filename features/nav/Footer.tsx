import s from "./footer.module.css";

export function Footer() {
  return (
    <footer className={s.foot}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/art/emblem.webp" alt="" width={56} height={49} loading="lazy" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={s.name} src="/art/name.webp" alt="DreadGate" width={140} height={28} loading="lazy" />
      <p className={s.note}>Хаана зогссоныг тань зөвхөн энэ төхөөрөмж санана.</p>
    </footer>
  );
}
