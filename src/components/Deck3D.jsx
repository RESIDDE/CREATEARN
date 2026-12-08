import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import "./deck.css";

/**
 * A looping stack of 3D cards (adapted from the 21st.dev "3D Card Carousel").
 * The front card faces you; its neighbours fold away along the axis like a rolodex and flip
 * to show their backs. Scroll, drag, arrow keys or the ref's next/prev/goTo turn it, and the
 * front card tilts toward the pointer. Only listens inside its own box, so page scrolling
 * elsewhere is never hijacked.
 *
 * items          array of anything; one card each
 * renderFront    (item, i) => node
 * renderBack     (item, i) => node
 * axis           "y" (cards stack top to bottom) or "x" (left to right)
 * aspect         card width / height
 * fill           how much of the stage the front card may take (0–1) along its short side
 * autoplay       ms between automatic turns while idle (0 = off)
 * onActive(i)    called when the front card changes
 * onSelect(i)    called when the front card is tapped or clicked (not dragged), or Enter is pressed
 * faceClass      extra class for the front and back faces
 * axisSmall, fillSmall   used instead of axis / fill when the stage is narrower than 600px (phones).
 *                Sideways decks let a vertical swipe scroll the page, so phones should use "x".
 */
const LAYERS = [-1.47, -0.73, 0, 0.73, 1.47];
const D = 1350;
const smooth = (t) => t * t * (3 - 2 * t);

export const Deck3D = forwardRef(function Deck3D(
  { items, renderFront, renderBack, axis: axisWide = "y", aspect = 1.5925, fill: fillWide = 0.42, axisSmall, fillSmall, maxW = 420, autoplay = 0, wheel = true, onActive, onSelect, faceClass = "", label = "Cards", className = "" },
  ref,
) {
  const n = items.length;
  const stage = useRef(null);
  const els = useRef([]);
  const [size, setSize] = useState({ w: 300, h: 190, along: 600, small: false });
  const axis = size.small && axisSmall ? axisSmall : axisWide;
  const st = useRef({ p: 0, target: 0, lastInput: 0, drag: false, dragAt: null, mx: 0, my: 0, tmx: 0, tmy: 0 });
  const onActiveRef = useRef(onActive);
  onActiveRef.current = onActive;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const nRef = useRef(n);
  nRef.current = n;
  const frontIndex = () => ((Math.round(st.current.target) % nRef.current) + nRef.current) % nRef.current;

  const touch = () => (st.current.lastInput = performance.now());
  useImperativeHandle(ref, () => ({
    next: () => ((st.current.target = Math.round(st.current.target) + 1), touch()),
    prev: () => ((st.current.target = Math.round(st.current.target) - 1), touch()),
    goTo: (i) => {
      const s = st.current;
      const cur = Math.round(s.target);
      let d = (((i - cur) % n) + n) % n;
      if (d > n / 2) d -= n;
      s.target = cur + d;
      touch();
    },
  }));

  // Card size follows the stage.
  useEffect(() => {
    const el = stage.current;
    const fit = () => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      const small = W < 600;
      const ax = small && axisSmall ? axisSmall : axisWide;
      const fill = small && fillSmall ? fillSmall : fillWide;
      // The front card sits 400px toward the viewer, so it looks MAG times its real size.
      const MAG = D / (D - 400);
      let w;
      if (ax === "y") w = Math.min(maxW, (W * 0.88) / MAG, H * fill * aspect);
      else w = Math.min(maxW, W * fill, ((H * 0.92) / MAG) * aspect);
      w = Math.max(140, Math.round(w));
      setSize({ w, h: Math.round(w / aspect), along: ax === "y" ? H : W, small });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [axisWide, axisSmall, aspect, fillWide, fillSmall, maxW]);

  // Input, scoped to the stage.
  useEffect(() => {
    const el = stage.current;
    const s = st.current;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pos = (e) => (axis === "y" ? e.clientY : e.clientX);
    const onMove = (e) => {
      if (s.drag) {
        s.target -= (pos(e) - s.dragAt) * (axis === "y" ? 0.0045 : 0.004);
        s.dragAt = pos(e);
        touch();
        return;
      }
      if (reduce || e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      s.tmx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      s.tmy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    };
    const onLeave = () => {
      s.tmx = 0;
      s.tmy = 0;
    };
    const onWheel = (e) => {
      e.preventDefault();
      let d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (e.deltaMode === 1) d *= 32;
      else if (e.deltaMode === 2) d *= el.clientHeight;
      s.target += d * 0.0018;
      touch();
    };
    let down = null;
    const onDown = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, t: performance.now() };
      s.drag = true;
      s.dragAt = pos(e);
      touch();
      el.setPointerCapture(e.pointerId);
    };
    const onUp = (e) => {
      s.drag = false;
      touch();
      // A tap (barely moved, quickly released) selects the front card.
      if (e.type === "pointerup" && down && onSelectRef.current) {
        const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
        if (moved < 8 && performance.now() - down.t < 450) onSelectRef.current(frontIndex());
      }
      down = null;
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    // wheel: false lets the page scroll over the deck (e.g. on the sideways-scrolling landing page)
    if (wheel) el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
  }, [axis]);

  // Render loop.
  useEffect(() => {
    if (!n) return;
    const s = st.current;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cardL = axis === "y" ? size.h : size.w; // card length along the axis
    const L = size.along;
    let raf = 0;
    let shown = -1;
    const frame = () => {
      const now = performance.now();
      if (autoplay && !reduce && !s.drag && now - s.lastInput > autoplay && !document.hidden) {
        s.target = Math.round(s.target) + 1;
        s.lastInput = now;
      }
      if (!s.drag && now - s.lastInput > 180) s.target += (Math.round(s.target) - s.target) * (reduce ? 1 : 0.08);
      s.p += (s.target - s.p) * (reduce ? 1 : 0.1);
      s.mx += (s.tmx - s.mx) * 0.08;
      s.my += (s.tmy - s.my) * 0.08;

      const front = ((Math.round(s.p) % n) + n) % n;
      if (front !== shown) {
        shown = front;
        onActiveRef.current?.(front);
      }

      for (let i = 0; i < n; i++) {
        const card = els.current[i];
        if (!card) continue;
        let off = i - s.p;
        while (off > n / 2) off -= n;
        while (off < -n / 2) off += n;
        const a = Math.abs(off);
        const sign = Math.sign(off);
        if (a > 3) {
          card.style.visibility = "hidden";
          continue;
        }
        card.style.visibility = "visible";
        const gap = 30;
        const peek = -40;
        const y2 = (L / 2 - peek) / (D / (D + 60)) - cardL / 2;
        let d, z, rot;
        if (a <= 1) {
          const t = smooth(a);
          d = t * (cardL + gap);
          z = 400 - t * 180;
          rot = t * 132;
        } else if (a <= 2) {
          const t = smooth(a - 1);
          d = cardL + gap + t * (y2 - cardL - gap);
          z = 220 - t * 280;
          rot = 132 + t * 43;
        } else {
          const t = smooth(Math.min(a - 2, 1));
          const y3 = (L / 2 + 100) / (D / (D + 250)) + cardL / 2;
          d = y2 + t * (y3 - y2);
          z = -60 - t * 190;
          rot = 175 + t * 20;
        }
        d *= sign;
        const c = Math.max(0, 1 - a);
        const tx = -s.my * 12 * c;
        const ty = s.mx * 15 * c;
        card.style.zIndex = String(Math.round(z));
        card.style.transform =
          axis === "y"
            ? `translateY(${d.toFixed(2)}px) translateZ(${z.toFixed(2)}px) rotateX(${(sign * rot + tx).toFixed(2)}deg) rotateY(${ty.toFixed(2)}deg) rotateZ(-3deg)`
            : `translateX(${d.toFixed(2)}px) translateZ(${z.toFixed(2)}px) rotateY(${(-sign * rot + ty).toFixed(2)}deg) rotateX(${tx.toFixed(2)}deg) rotateZ(2deg)`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [size, n, axis, autoplay]);

  const back = axis === "y" ? "rotateX(180deg)" : "rotateY(180deg)";
  return (
    <div
      ref={stage}
      className={"dk-stage " + className}
      style={{ touchAction: axis === "x" ? "pan-y" : "none" }}
      tabIndex={0}
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={(e) => {
        const fwd = axis === "y" ? ["ArrowDown", "PageDown"] : ["ArrowRight"];
        const bwd = axis === "y" ? ["ArrowUp", "PageUp"] : ["ArrowLeft"];
        if (e.key === "Enter" && onSelectRef.current) {
          e.preventDefault();
          onSelectRef.current(frontIndex());
        } else if (fwd.includes(e.key)) {
          e.preventDefault();
          st.current.target = Math.round(st.current.target) + 1;
          touch();
        } else if (bwd.includes(e.key)) {
          e.preventDefault();
          st.current.target = Math.round(st.current.target) - 1;
          touch();
        }
      }}
    >
      <div className="dk-deck" style={{ width: size.w, height: size.h }}>
        {items.map((it, i) => (
          <div key={i} ref={(el) => (els.current[i] = el)} className="dk-card">
            {LAYERS.map((zz, li) =>
              li === LAYERS.length - 1 ? (
                <div key={li} className={"dk-face " + faceClass} style={{ transform: `translateZ(${zz}px)` }}>
                  {renderFront(it, i)}
                </div>
              ) : li === 0 ? (
                <div key={li} className={"dk-face " + faceClass} style={{ transform: `translateZ(${zz}px) ${back}` }}>
                  {renderBack(it, i)}
                </div>
              ) : (
                <div key={li} className="dk-face dk-edge" style={{ transform: `translateZ(${zz}px)` }} />
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
});
