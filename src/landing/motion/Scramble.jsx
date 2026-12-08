import { useEffect, useRef } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+";

/**
 * Text that flickers in letter by letter (random glyphs settling into the real ones)
 * the first time it scrolls into view. `delay` in ms.
 */
export function Scramble({ text, delay = 0, className, as: Tag = "span" }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let timer = 0;
    const chars = [...text];
    const settle = chars.map((_, i) => i * 22 + Math.random() * 260);
    el.textContent = " ";
    const run = () => {
      const start = performance.now();
      const tick = (now) => {
        const t = now - start;
        let done = true;
        el.textContent = chars
          .map((ch, i) => {
            if (ch === " " || t >= settle[i] + 120) return ch;
            done = false;
            if (t < settle[i]) return i * 22 < t ? GLYPHS[(Math.random() * GLYPHS.length) | 0] : " ";
            return GLYPHS[(Math.random() * GLYPHS.length) | 0];
          })
          .join("");
        if (!done) raf = requestAnimationFrame(tick);
        else el.textContent = text;
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        timer = setTimeout(run, delay + (window.__mkIntroUntil ? Math.max(0, window.__mkIntroUntil - Date.now()) : 0));
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      el.textContent = text;
    };
  }, [text, delay]);
  return (
    <Tag ref={ref} className={className} aria-label={text}>
      {text}
    </Tag>
  );
}
