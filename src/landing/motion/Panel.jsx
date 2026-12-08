import { useEffect, useRef } from "react";

/**
 * One full-height screen on the track. When a quarter of it (or half the screen) is visible it gets data-in,
 * which starts every entrance animation inside it (see .mk-up, .mk-block, .mk-hero-title).
 */
export function Panel({ w = "100vw", bg, fg, tone = "dark", className = "", label, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const io = new IntersectionObserver(
      ([e]) => {
        // A quarter of the panel, or half the screen for panels much wider than the screen (phones).
        if (e.isIntersecting && (e.intersectionRatio >= 0.25 || e.intersectionRect.width >= window.innerWidth * 0.5)) {
          el.dataset.in = "";
          io.disconnect();
        }
      },
      { threshold: [0, 0.05, 0.1, 0.15, 0.2, 0.25] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section
      ref={ref}
      className={"mk-panel " + className}
      data-tone={tone}
      style={{ "--w": w, "--bg": bg, "--fg": fg }}
      aria-label={label}
    >
      {children}
    </section>
  );
}
