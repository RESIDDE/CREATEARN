import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { Caps } from "./Type";

/**
 * Hero title as a stack of words on alternating skewed faces, so the column reads
 * like a folded ribbon (adapted from the 21st.dev "Layered Text" component, rewritten
 * for this codebase's plain CSS). Each row holds two words; on hover (or a tap on
 * touch screens) every row slides up one line, so each word moves onto the next face.
 *
 * words: the chain of words, top to bottom. Row i shows words[i - 1] and slides to words[i].
 * label: the real heading for screen readers (the stack itself is decorative).
 */
export function LayeredText({ words, label, caption }) {
  const root = useRef(null);
  const rows = [null, ...words].map((top, i) => ({ top: top ?? " ", bottom: words[i] ?? " " }));
  const mid = Math.floor(rows.length / 2);

  useEffect(() => {
    const el = root.current;
    const faces = el.querySelectorAll(".mk-lt-word");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tl = gsap.timeline({ paused: true }).to(faces, {
      yPercent: -100,
      duration: reduce ? 0 : 0.8,
      ease: "power2.out",
      stagger: reduce ? 0 : 0.08,
    });

    let on = false;
    const set = (v) => {
      on = v;
      v ? tl.play() : tl.reverse();
    };
    const enter = (e) => e.pointerType === "mouse" && set(true);
    const leave = (e) => e.pointerType === "mouse" && set(false);
    const tap = (e) => e.pointerType !== "mouse" && set(!on);

    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerup", tap);
    return () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerup", tap);
      tl.kill();
    };
  }, [words.join("|")]);

  return (
    <div className="mk-lt">
      <h1 className="mk-sr">{label}</h1>
      <ul className="mk-lt-stack" ref={root} aria-hidden="true">
        {rows.map((r, i) => (
          <li key={i} className={i % 2 ? "mk-lt-row is-odd" : "mk-lt-row"} style={{ "--i": i - mid }}>
            <p className="mk-lt-word">{r.top}</p>
            <p className="mk-lt-word">{r.bottom}</p>
          </li>
        ))}
      </ul>
      {caption && <Caps lines={caption} className="mk-lt-caps" delay={700} />}
    </div>
  );
}
