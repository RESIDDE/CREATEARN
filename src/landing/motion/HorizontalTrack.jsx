import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { useMedia } from "./useMedia";

export const HORIZONTAL_QUERY = "(prefers-reduced-motion: no-preference)";

/**
 * Turns vertical scrolling into a smooth sideways ride through full-height panels.
 * Wheel, trackpad, touch, keyboard and Tab focus all move the track.
 * Elements with data-speed drift at a different pace for parallax.
 * An element with data-melt softens the first panel's right edge into the next one as it leaves.
 * Phones get the same sideways ride (swipe with momentum). With reduced motion it falls back
 * to a normal vertical page.
 */
export const HorizontalTrack = forwardRef(function HorizontalTrack({ children, onProgress, onTone }, ref) {
  const horizontal = useMedia(HORIZONTAL_QUERY);
  const viewport = useRef(null);
  const track = useRef(null);
  const state = useRef({ target: 0, current: 0, max: 0 });

  const panels = () => [...track.current.querySelectorAll(":scope > .mk-panel")];

  useImperativeHandle(
    ref,
    () => ({
      /** Back to the first panel. */
      start() {
        if (horizontal) {
          state.current.target = 0;
          track.current.querySelector(":scope > [data-scroll-y]")?.scrollTo({ top: 0, behavior: "smooth" });
        }
        else window.scrollTo({ top: 0, behavior: "smooth" });
      },
      next() {
        const s = state.current;
        if (horizontal) {
          // A screen with more below it (the phone opening) scrolls down before moving along.
          const here = panels().find((p) => Math.abs(p.offsetLeft - s.target) < 8 && p.matches("[data-scroll-y]"));
          if (here && here.scrollTop + here.clientHeight < here.scrollHeight - 8) return here.scrollTo({ top: here.scrollHeight, behavior: "smooth" });
          if (s.target >= s.max - 2) return (s.target = 0);
          const next = panels().find((p) => p.offsetLeft > s.target + 8);
          s.target = Math.min(s.max, next ? next.offsetLeft : s.max);
        } else {
          const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
          if (atEnd) return window.scrollTo({ top: 0, behavior: "smooth" });
          const next = panels().find((p) => p.getBoundingClientRect().top > 8);
          next?.scrollIntoView({ behavior: "smooth" });
        }
      },
    }),
    [horizontal],
  );

  useEffect(() => {
    if (!horizontal) {
      const onScroll = () => {
        const max = document.documentElement.scrollHeight - innerHeight;
        onProgress?.(max > 0 ? window.scrollY / max : 0);
        const y = innerHeight - 40;
        const under = panels().find((p) => {
          const r = p.getBoundingClientRect();
          return r.top <= y && r.bottom > y;
        });
        if (under) onTone?.(under.dataset.tone);
      };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }

    const vp = viewport.current;
    const tr = track.current;
    const s = state.current;
    s.target = s.current = 0;
    let parallax = [];
    let pops = [];
    let melt = null;
    let list = [];
    let tone = "";
    let raf = 0;
    const clamp = (v) => Math.max(0, Math.min(s.max, v));

    const measure = () => {
      s.max = Math.max(0, tr.scrollWidth - vp.clientWidth);
      s.target = clamp(s.target);
      parallax = [...tr.querySelectorAll("[data-speed]")].map((el) => ({
        el,
        speed: +el.dataset.speed,
        left: el.closest(".mk-panel")?.offsetLeft || 0,
      }));
      pops = [...tr.querySelectorAll("[data-pop]")].map((el) => {
        const p = el.closest(".mk-panel");
        return { el, left: p.offsetLeft, width: p.offsetWidth };
      });
      melt = tr.querySelector("[data-melt]");
      list = panels().map((p) => ({ tone: p.dataset.tone, left: p.offsetLeft, right: p.offsetLeft + p.offsetWidth }));
      apply();
    };

    // Shapes pop in while their panel is near the middle of the screen, out once it's past.
    // The fixed corner text takes the tone of whichever panel is behind it.
    const apply = () => {
      const vw = vp.clientWidth;
      for (const p of pops) {
        const centre = p.left + p.width / 2 - s.current;
        const on = Math.abs(centre - vw / 2) < vw * 0.5 + p.width * 0.18;
        if (on !== ("on" in p.el.dataset)) {
          if (on) p.el.dataset.on = "";
          else delete p.el.dataset.on;
        }
      }
      // No width at rest, then it grows with the scroll, so the next panel never shows a hard edge.
      if (melt) {
        const p = Math.min(1, s.current / (vw * 0.7));
        melt.style.transform = `scaleX(${1 - (1 - p) ** 3})`;
      }
      const x = s.current + 60;
      const under = list.find((p) => p.left <= x && p.right > x);
      if (under && under.tone !== tone) {
        tone = under.tone;
        onTone?.(tone);
      }
    };
    const ro = new ResizeObserver(measure);
    ro.observe(tr);
    ro.observe(vp);
    measure();

    const onWheel = (e) => {
      if (e.ctrlKey) return; // pinch-zoom
      // Let scrollable bits inside a panel (e.g. long FAQ) scroll first.
      const inner = e.target.closest?.("[data-scroll-y], .mk-pad");
      if (inner && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        const canDown = inner.scrollTop + inner.clientHeight < inner.scrollHeight - 1;
        const canUp = inner.scrollTop > 0;
        if (inner.scrollHeight > inner.clientHeight + 1 && ((e.deltaY > 0 && canDown) || (e.deltaY < 0 && canUp))) return;
      }
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? vp.clientWidth : 1;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      s.target = clamp(s.target + d * unit);
    };

    // Touch: the track follows the finger (sideways or up/down swipes both work),
    // then a flick keeps it gliding and the easing settles it, like the reference.
    let touch = null;
    const innerScroller = (el) => el.closest?.("[data-scroll-y], .mk-pad");
    const onTouchStart = (e) => {
      if (e.target.closest?.('input[type="range"]')) return (touch = null); // dragging a slider, not the page
      const t = e.touches[0];
      // a deck that turns with sideways swipes keeps them; up/down swipes still move the page
      const own = !!e.target.closest?.("[data-own-swipe]");
      touch = { x: t.clientX, y: t.clientY, start: s.target, axis: null, own, inner: innerScroller(e.target), samples: [] };
    };
    const onTouchMove = (e) => {
      if (!touch) return;
      const t = e.touches[0];
      const dx = touch.x - t.clientX;
      const dy = touch.y - t.clientY;
      if (!touch.axis && Math.hypot(dx, dy) > 6) touch.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (!touch.axis || (touch.own && touch.axis === "x")) return;
      // a vertical swipe inside a section that can still scroll scrolls that section first
      if (touch.axis === "y" && touch.inner) {
        const el = touch.inner;
        const canScroll = el.scrollHeight > el.clientHeight + 1;
        const atTop = el.scrollTop <= 0 && dy < 0;
        const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && dy > 0;
        if (canScroll && !atTop && !atEnd) {
          touch.start = s.target;
          touch.y = t.clientY;
          return;
        }
      }
      e.preventDefault();
      const d = touch.axis === "x" ? dx : dy * 1.4;
      s.target = clamp(touch.start + d);
      const now = performance.now();
      touch.samples.push([now, touch.axis === "x" ? t.clientX : t.clientY * 1.4]);
      while (touch.samples.length > 2 && now - touch.samples[0][0] > 100) touch.samples.shift();
    };
    const onTouchEnd = () => {
      if (!touch) return;
      const sm = touch.samples;
      if (sm.length > 1) {
        const [t0, p0] = sm[0];
        const [t1, p1] = sm[sm.length - 1];
        const v = (p0 - p1) / Math.max(16, t1 - t0); // px per ms, positive = forward
        if (performance.now() - t1 < 80) s.target = clamp(s.target + v * 240);
      }
      touch = null;
    };

    const onKey = (e) => {
      if (document.body.dataset.menu === "open") return;
      if (e.target.closest?.("input,textarea,select,[contenteditable]")) return;
      if (e.key === " " && e.target.closest?.("button,summary,a")) return;
      const page = vp.clientWidth * 0.85;
      const moves = {
        ArrowRight: 120,
        ArrowDown: 120,
        ArrowLeft: -120,
        ArrowUp: -120,
        PageDown: page,
        PageUp: -page,
        " ": e.shiftKey ? -page : page,
      };
      if (e.key === "Home") s.target = 0;
      else if (e.key === "End") s.target = s.max;
      else if (e.key in moves) s.target = clamp(s.target + moves[e.key]);
      else return;
      e.preventDefault();
    };

    // Keyboard users: bring whatever gets focus into view.
    const onFocus = (e) => {
      vp.scrollLeft = 0; // browsers try to scroll overflow:hidden boxes on focus
      const r = e.target.getBoundingClientRect();
      if (r.left < 0 || r.right > vp.clientWidth) {
        const panel = e.target.closest(".mk-panel");
        s.target = clamp(panel ? panel.offsetLeft : s.target + r.left - 80);
      }
    };

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const diff = s.target - s.current;
      if (Math.abs(diff) < 0.05) {
        if (s.current === s.target) return;
        s.current = s.target;
      } else s.current += diff * 0.085;
      tr.style.transform = `translate3d(${-s.current}px,0,0)`;
      for (const p of parallax) p.el.style.translate = `${(s.current - p.left) * p.speed}px 0`;
      apply();
      onProgress?.(s.max ? s.current / s.max : 0);
    };
    raf = requestAnimationFrame(frame);
    onProgress?.(0);

    vp.addEventListener("wheel", onWheel, { passive: false });
    vp.addEventListener("touchstart", onTouchStart, { passive: true });
    vp.addEventListener("touchmove", onTouchMove, { passive: false });
    vp.addEventListener("touchend", onTouchEnd);
    vp.addEventListener("touchcancel", onTouchEnd);
    vp.addEventListener("focusin", onFocus);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      vp.removeEventListener("wheel", onWheel);
      vp.removeEventListener("touchstart", onTouchStart);
      vp.removeEventListener("touchmove", onTouchMove);
      vp.removeEventListener("touchend", onTouchEnd);
      vp.removeEventListener("touchcancel", onTouchEnd);
      vp.removeEventListener("focusin", onFocus);
      window.removeEventListener("keydown", onKey);
      tr.style.transform = "";
      for (const p of parallax) p.el.style.translate = "";
    };
  }, [horizontal, onProgress, onTone]);

  return (
    <div ref={viewport} className={"mk-viewport" + (horizontal ? " is-h" : " is-v")}>
      <div ref={track} className="mk-track">
        {children}
      </div>
    </div>
  );
});
