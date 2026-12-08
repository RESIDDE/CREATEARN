import { useRef } from "react";
import { Scramble } from "./Scramble";

const HOVER_COLORS = ["#ee93bd", "#f7a823", "#8a3ce0", "#fbf3e4", "#ff6a3d", "#ffffff", "#9fc3d4"];

/**
 * Stacked hero words. Each line rises out of a mask from a faded white, then its underline
 * appears as a short dash and stretches to the full word.
 * lines: [[text, indent]]
 */
export function HeroTitle({ lines, as: Tag = "h1" }) {
  return (
    <Tag className="mk-hero-title" aria-label={lines.map(([t]) => t).join(" ")}>
      {lines.map(([text, indent = 0], i) => (
        <span className="mk-hl" style={{ "--i": i, "--indent": indent }} key={i} aria-hidden="true">
          <span className="mk-hl-in">{text}</span>
          <span className="mk-hl-bar" />
        </span>
      ))}
    </Tag>
  );
}

/**
 * Title set in black blocks, one per line. On hover every letter takes a random colour
 * from the palette and keeps reshuffling as the pointer moves; on leave they fade back.
 */
export function BlockTitle({ lines, as: Tag = "h2", align = "center", size, onClick, invert }) {
  const root = useRef(null);
  const lastShuffle = useRef(0);
  const shuffle = (force) => {
    const now = performance.now();
    if (!force && now - lastShuffle.current < 140) return;
    lastShuffle.current = now;
    root.current?.querySelectorAll(".mk-ch").forEach((el) => {
      el.style.color = HOVER_COLORS[(Math.random() * HOVER_COLORS.length) | 0];
    });
  };
  const reset = () => root.current?.querySelectorAll(".mk-ch").forEach((el) => (el.style.color = ""));

  const label = lines.join(" ");
  const body = lines.map((line, i) => (
    <span className="mk-bl" key={i} aria-hidden="true">
      {[...line].map((ch, j) => (
        <span className="mk-ch" key={j}>
          {ch === " " ? " " : ch}
        </span>
      ))}
    </span>
  ));
  const cls = `mk-block ${align}${invert ? " invert" : ""}${onClick ? " is-link" : ""}`;
  const handlers = {
    onPointerEnter: () => shuffle(true),
    onPointerMove: () => shuffle(false),
    onPointerLeave: reset,
    onFocus: (e) => e.target.matches(":focus-visible") && shuffle(true),
    onBlur: reset,
  };
  return (
    <Tag
      ref={root}
      className={cls}
      style={{ ...(size ? { fontSize: size } : null), "--len": Math.max(...lines.map((l) => l.length)) }}
      aria-label={onClick ? undefined : label}
      {...handlers}
    >
      {onClick ? (
        <button className="mk-block-btn" onClick={onClick} aria-label={label}>
          {body}
        </button>
      ) : (
        body
      )}
    </Tag>
  );
}

/** Small uppercase caption whose letters flicker in. One entry per line. */
export function Caps({ lines, dash, className = "", delay = 0 }) {
  return (
    <p className={"mk-caps " + className}>
      {dash && <span className="mk-dash" aria-hidden="true" />}
      {lines.map((l, i) => (
        <span className="mk-caps-line" key={i}>
          <Scramble text={l} delay={delay + i * 90} />
        </span>
      ))}
    </p>
  );
}
