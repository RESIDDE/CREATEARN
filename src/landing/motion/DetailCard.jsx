import { Children, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMedia } from "./useMedia";
import { createPortal } from "react-dom";

/**
 * The section's main shape swells, then settles into a big card with a folded corner.
 * A framed preview slides in beside it and the card's text fades up. Closing runs it backwards
 * into the shape again. Renders into <body> so it isn't caught inside the moving track.
 *
 * getShape(): returns the element the card grows out of (and shrinks back into).
 */
const EASE = "cubic-bezier(.7,0,.2,1)";

function targetRect() {
  const vw = innerWidth;
  const vh = innerHeight;
  if (vw < 820) return { left: 10, top: 10, width: vw - 20, height: vh - 20 };
  return { left: vw * 0.565, top: vh * 0.03, width: vw * 0.41, height: vh * 0.94 };
}
const box = (r, radius) => ({
  left: r.left + "px",
  top: r.top + "px",
  width: r.width + "px",
  height: r.height + "px",
  borderRadius: radius,
});

export function DetailCard({ open, onClose, getShape, color, media, label, children }) {
  const [mounted, setMounted] = useState(open);
  const [phase, setPhase] = useState("closed"); // opening | open | closing
  const morph = useRef(null);
  const closeBtn = useRef(null);
  const returnFocus = useRef(null);

  useEffect(() => {
    if (open) {
      returnFocus.current = document.activeElement;
      setMounted(true);
    }
  }, [open]);

  // Opening
  useLayoutEffect(() => {
    if (!open || !mounted) return;
    const el = morph.current;
    const from = getShape()?.getBoundingClientRect();
    const to = targetRect();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.body.dataset.menu = "open";
    setPhase("opening");
    if (!from || reduce || !el.animate) {
      Object.assign(el.style, box(to, "0px"));
      setPhase("open");
      return;
    }
    const big = Math.max(to.width, to.height) * 1.25;
    const mid = {
      left: to.left + to.width / 2 - big / 2,
      top: to.top + to.height / 2 - big / 2,
      width: big,
      height: big,
    };
    Object.assign(el.style, box(to, "0px"));
    const a = el.animate([box(from, "50%"), { ...box(mid, "50%"), offset: 0.55 }, box(to, "0px")], {
      duration: 1050,
      easing: EASE,
    });
    a.finished.then(() => setPhase("open")).catch(() => {});
    return () => a.cancel();
  }, [open, mounted, getShape]);

  // If the page changes while the card is open, release the keyboard lock.
  useEffect(() => () => void delete document.body.dataset.menu, []);

  useEffect(() => {
    if (phase === "open") closeBtn.current?.focus({ preventScroll: true });
  }, [phase]);

  // Closing
  useEffect(() => {
    if (open || !mounted) return;
    const el = morph.current;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPhase("closing");
    const finish = () => {
      setMounted(false);
      setPhase("closed");
      delete document.body.dataset.menu;
      returnFocus.current?.focus?.({ preventScroll: true });
    };
    const from = getShape()?.getBoundingClientRect();
    if (!from || reduce || !el?.animate) return finish();
    const to = targetRect();
    const big = Math.max(to.width, to.height) * 1.25;
    const mid = { left: to.left + to.width / 2 - big / 2, top: to.top + to.height / 2 - big / 2, width: big, height: big };
    const a = el.animate([box(to, "0px"), { ...box(mid, "50%"), offset: 0.45 }, box(from, "50%")], {
      duration: 950,
      delay: 180,
      easing: EASE,
      fill: "forwards",
    });
    a.finished.then(finish).catch(() => {});
    return () => a.cancel();
  }, [open, mounted, getShape]);

  useEffect(() => {
    if (!mounted) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mounted, onClose]);

  // Phones: the card fills the screen, so the preview goes inside it, under the title.
  const small = useMedia("(max-width: 820px)");
  let body = children;
  if (small && media) {
    const [first, ...rest] = Children.toArray(children);
    body = [first, <div className="mk-detail-media-in" key="media">{media}</div>, ...rest];
  }

  if (!mounted) return null;
  return createPortal(
    <div className={`mk-detail is-${phase}`} role="dialog" aria-modal="true" aria-label={label} style={{ "--c": color }}>
      <div className="mk-detail-back" onClick={onClose} />
      <div ref={morph} className="mk-detail-morph" />
      {!small && <div className="mk-detail-media">{media}</div>}
      <div className="mk-detail-body">{body}</div>
      <button ref={closeBtn} className="mk-detail-close" onClick={onClose} aria-label="Close">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 7l10 10M17 7 7 17" />
        </svg>
      </button>
    </div>,
    document.body,
  );
}
