import { createContext, useCallback, useContext, useRef } from "react";

/**
 * Page transition: the old page's text fades out, then the next page's colour floods the
 * screen as a huge circle growing from where you clicked (from the corner for keyboard use).
 * The route changes under the cover and the colour fades away to reveal the new page,
 * whose hero is the same colour, so the hand-over is seamless.
 *
 * `navigate(route, event, color)` — or pass a function as route to run any action under the cover.
 */
const Ctx = createContext((target) => (typeof target === "function" ? target() : undefined));
export const useNavigate = () => useContext(Ctx);

const frames = (n = 2) => new Promise((r) => (function f(i) { requestAnimationFrame(() => (i ? f(i - 1) : r())); })(n));

export function TransitionProvider({ go, children }) {
  const cover = useRef(null);
  const busy = useRef(false);

  const navigate = useCallback(
    async (target, e, color = "#efede6") => {
      const run = () => (typeof target === "function" ? target() : go(target));
      if (busy.current) return;
      const el = cover.current;
      if (!el?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return run();
      busy.current = true;
      const fromPointer = e && e.detail !== 0 && (e.clientX || e.clientY);
      const x = fromPointer ? e.clientX : 0;
      const y = fromPointer ? e.clientY : innerHeight;
      const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.05;
      const root = document.documentElement;
      root.dataset.leaving = "";
      el.style.background = color;
      el.style.display = "block";
      try {
        await el.animate(
          [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }],
          { duration: 820, delay: 140, easing: "cubic-bezier(.75,0,.2,1)", fill: "forwards" },
        ).finished;
        delete root.dataset.leaving;
        run();
        await frames(3);
        await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: "ease-out", fill: "forwards" }).finished;
      } finally {
        delete root.dataset.leaving;
        el.getAnimations().forEach((a) => a.cancel());
        el.style.display = "none";
        busy.current = false;
      }
    },
    [go],
  );

  return (
    <Ctx.Provider value={navigate}>
      {children}
      <div ref={cover} className="mk-cover" aria-hidden="true" />
    </Ctx.Provider>
  );
}
