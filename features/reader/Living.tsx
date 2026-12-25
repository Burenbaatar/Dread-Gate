"use client";

import { useEffect } from "react";
import { useReducedMotion } from "@/lib/media";

/**
 * Lets the page breathe while it is read: a paragraph settles as it comes up, a chapter title arrives in the
 * way of its story, and the small things in a picture move only while the picture can be seen.
 * The movement itself is in reader.module.css; here is only the moment for it.
 */
export function Living() {
  const still = useReducedMotion();

  useEffect(() => {
    const text = document.getElementById("unshih");
    if (!text || still) return;
    const seen = new IntersectionObserver((all) => all.forEach((x) => ((x.target as HTMLElement).dataset.in = String(x.isIntersecting))), { rootMargin: "8% 0px" });
    text.querySelectorAll("figure").forEach((e) => seen.observe(e));

    // what is still below the screen is put away first, so nothing that was already visible ever blinks
    const away = new IntersectionObserver(
      (all) =>
        all.forEach(({ target, isIntersecting, boundingClientRect: r }) => {
          if (!isIntersecting) return;
          away.unobserve(target);
          if (r.top < window.innerHeight || text.closest("[data-open]")) return;
          (target as HTMLElement).dataset.wait = "";
          come.observe(target);
        }),
      { rootMargin: "0px 0px 45% 0px" },
    );
    const come = new IntersectionObserver(
      (all) =>
        all.forEach(({ target, isIntersecting }) => {
          if (!isIntersecting) return;
          come.unobserve(target);
          delete (target as HTMLElement).dataset.wait;
          (target as HTMLElement).dataset.come = "";
        }),
      { rootMargin: "0px 0px -6% 0px" },
    );
    const parts = text.querySelectorAll<HTMLElement>("h2, [data-i]");
    parts.forEach((e) => away.observe(e));
    return () => {
      [seen, away, come].forEach((o) => o.disconnect());
      parts.forEach((e) => delete e.dataset.wait);
    };
  }, [still]);

  return null;
}
