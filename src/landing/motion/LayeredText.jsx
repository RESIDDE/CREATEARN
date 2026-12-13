import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { Caps } from "./Type";

const HOLD = 2.4; // seconds each write-up stays before the next wave

/**
 * Hero title as a stack of words on alternating skewed faces, so the column reads
 * like a folded ribbon (adapted from the 21st.dev "Layered Text" component, rewritten
 * for this codebase's plain CSS). Every few seconds a wave runs down the stack and each
 * row slides up to its word in the next write-up, looping. Hover or tap brings the next
 * one straight away. It waits while off screen; with reduced motion only a tap changes it.
 *
 * sets: the write-ups, each a list of words top to bottom, all the same length.
 * label: the real heading for screen readers (the stack itself is decorative).
 */
export function LayeredText({ sets, label, caption }) {
  const root = useRef(null);
  const rows = sets[0].length;
  const mid = Math.floor(rows / 2);

  useEffect(() => {
    const el = root.current;
    const reels = el.querySelectorAll(".mk-lt-reel");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = 100 / (sets.length + 1); // each reel ends with a copy of its first word
    let at = 0;
    let seen = false;
    let wave;
    let wait;

    const queue = (secs = HOLD) => {
      wait?.kill();
      if (seen && !reduce) wait = gsap.delayedCall(secs, next);
    };
    const next = () => {
      if (wave?.isActive()) return;
      wait?.kill();
      at += 1;
      wave = gsap.to(reels, {
        yPercent: -step * at,
        duration: reduce ? 0 : 0.8,
        ease: "power2.out",
        stagger: reduce ? 0 : 0.08,
        onComplete: () => {
          if (at === sets.length) {
            at = 0;
            gsap.set(reels, { yPercent: 0 });
          }
          queue();
        },
      });
    };

    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      const intro = Math.max(0, (window.__mkIntroUntil ?? 0) - Date.now()) / 1000;
      if (!wave?.isActive()) queue(HOLD + intro);
    });
    io.observe(el);

    const enter = (e) => e.pointerType === "mouse" && !reduce && next();
    const tap = (e) => (e.pointerType !== "mouse" || reduce) && next();
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerup", tap);
    return () => {
      io.disconnect();
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerup", tap);
      wait?.kill();
      wave?.kill();
      gsap.set(reels, { yPercent: 0 });
    };
  }, [sets]);

  return (
    <div className="mk-lt">
      <h1 className="mk-sr">{label}</h1>
      <ul className="mk-lt-stack" ref={root} aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className={i % 2 ? "mk-lt-row is-odd" : "mk-lt-row"} style={{ "--i": i - mid }}>
            <div className="mk-lt-reel">
              {[...sets, sets[0]].map((words, s) => (
                <p key={s} className="mk-lt-word">
                  {words[i]}
                </p>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {caption && <Caps lines={caption} className="mk-lt-caps" delay={700} />}
    </div>
  );
}
