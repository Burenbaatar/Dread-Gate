"use client";

import { useEffect, useRef } from "react";

/** A little dust, only where the lamps reach. Stops when off screen. */
export function Dust({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g || paused) return;
    let raf = 0;
    let on = true;
    let w = 0;
    let h = 0;
    const bits = Array.from({ length: 46 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      z: 0.4 + Math.random() * 0.9,
      p: i * 1.7,
    }));
    const size = () => {
      w = c.width = c.clientWidth;
      h = c.height = c.clientHeight;
    };
    const draw = (t: number) => {
      raf = on ? requestAnimationFrame(draw) : 0;
      g.clearRect(0, 0, w, h);
      for (const b of bits) {
        b.y -= 0.00009 * b.z;
        b.x += Math.sin(t * 0.00013 + b.p) * 0.00006;
        if (b.y < 0) b.y = 0.72;
        const a = 0.34 * b.z * Math.max(0, Math.sin(t * 0.0004 + b.p)) * Math.min(1, (0.75 - b.y) * 4);
        if (a <= 0.01) continue;
        g.fillStyle = `rgba(214,232,224,${a})`;
        g.beginPath();
        g.arc(b.x * w, b.y * h, b.z * 1.1, 0, 6.3);
        g.fill();
      }
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(c);
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(draw);
    });
    io.observe(c);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [paused]);

  return <canvas ref={ref} aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />;
}
