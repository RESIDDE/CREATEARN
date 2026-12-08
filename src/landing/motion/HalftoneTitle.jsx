import { useEffect, useRef } from "react";
import { Caps } from "./Type";

/**
 * Hero title printed as a field of halftone dots (adapted from the 21st.dev
 * "Halftone Wordmark Footer"). Each dot is sized by how much of the letter covers
 * its cell. On arrival the dots fly in and assemble the words; the pointer pushes
 * them aside on springs (they warm in colour while displaced) and a click sends a
 * shock ring through the words.
 *
 * The real text is laid out in the DOM (invisible, but read by screen readers and
 * used for positioning), and the canvas prints the dots exactly where it sits.
 * lines: [text, ...]
 */

// ---- pure helpers from the original component ----
function hex(h) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((h || "").trim());
  if (!m) return null;
  const s = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}
/** Area-true dot radius for a cell coverage in [0, 1]. */
const dotRadius = (cov, gap) => Math.sqrt(Math.max(0, Math.min(1, cov))) * gap * 0.56;
/** One spring step home plus the push from a pointer at (px, py) within r. */
function step(x, y, vx, vy, hx, hy, px, py, r) {
  const dx = x - px;
  const dy = y - py;
  const d2 = dx * dx + dy * dy;
  if (r > 0 && d2 < r * r) {
    const d = Math.sqrt(d2) + 0.001;
    const f = (1 - d / r) * 2.6;
    vx += (dx / d) * f;
    vy += (dy / d) * f;
  }
  vx = (vx + (hx - x) * 0.05) * 0.84;
  vy = (vy + (hy - y) * 0.05) * 0.84;
  return [x + vx, y + vy, vx, vy];
}
const warmth = (x, y, hx, hy, span) => Math.min(1, Math.hypot(x - hx, y - hy) / span);

const F = 8; // floats per dot: x, y, vx, vy, hx, hy, r, start delay

export function HalftoneTitle({ lines, caption, ink = "#ffffff", warm = "#ffd23c", gap = 6, radius = 90 }) {
  const copy = useRef(null);
  const canvas = useRef(null);

  useEffect(() => {
    const cv = canvas.current;
    const host = cv.parentElement;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const INK = hex(ink) || [255, 255, 255];
    const WARM = hex(warm) || [255, 210, 60];
    let w = 0;
    let h = 0;
    let dpr = 1;
    let dots = new Float32Array(0);
    let count = 0;
    let raf = 0;
    let visible = true;
    let awake = true;
    let px = -1e5;
    let py = -1e5;
    let ring = { x: 0, y: 0, t: -1 };
    let startAt = -1; // when the dots begin to assemble (-1 = not yet scheduled)
    let assembled = reduce;

    const layout = () => {
      const hr = host.getBoundingClientRect();
      w = host.clientWidth;
      h = host.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = w + "px";
      cv.style.height = h + "px";

      // Print the words (and their underlines) on a 1x mask where the DOM has them.
      const mask = document.createElement("canvas");
      mask.width = w;
      mask.height = h;
      const m = mask.getContext("2d", { willReadFrequently: true });
      m.fillStyle = "#000";
      m.textBaseline = "alphabetic";
      let G = gap; // finer dots for smaller text so the letters stay crisp on phones
      let minX = w;
      let minY = h;
      let maxX = 0;
      let maxY = 0;
      copy.current.querySelectorAll(".mk-ht-line").forEach((line) => {
        const text = line.querySelector(".mk-ht-text");
        const bar = line.querySelector(".mk-ht-bar");
        const cs = getComputedStyle(text);
        const fs = parseFloat(cs.fontSize);
        G = Math.max(3, Math.min(gap, Math.round(fs / 26)));
        const r = text.getBoundingClientRect();
        m.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
        if ("fontStretch" in m) m.fontStretch = "condensed";
        const box = m.measureText(text.textContent);
        const asc = box.fontBoundingBoxAscent || fs * 0.9;
        const desc = box.fontBoundingBoxDescent || fs * 0.22;
        const x = r.left - hr.left;
        const base = r.top - hr.top + (r.height - (asc + desc)) / 2 + asc;
        m.save();
        m.translate(x, base);
        m.scale(box.width ? r.width / box.width : 1, 1); // match the DOM's condensed width exactly
        m.fillText(text.textContent, 0, 0);
        m.restore();
        const b = bar.getBoundingClientRect();
        m.fillRect(b.left - hr.left, b.top - hr.top, b.width, b.height);
        minX = Math.min(minX, x);
        minY = Math.min(minY, r.top - hr.top);
        maxX = Math.max(maxX, x + r.width);
        maxY = Math.max(maxY, b.bottom - hr.top);
      });

      // Sample coverage on a grid, only around the title.
      const x0 = Math.max(0, Math.floor((minX - G) / G) * G);
      const y0 = Math.max(0, Math.floor((minY - G) / G) * G);
      const x1 = Math.min(w, maxX + G);
      const y1 = Math.min(h, maxY + G);
      if (x1 <= x0 || y1 <= y0) return;
      const img = m.getImageData(0, 0, w, h).data;
      const out = [];
      for (let gy = y0; gy < y1; gy += G) {
        for (let gx = x0; gx < x1; gx += G) {
          let sum = 0;
          for (let sy = 0; sy < 3; sy++)
            for (let sx = 0; sx < 3; sx++) {
              const X = Math.min(w - 1, Math.floor(gx + ((sx + 0.5) * G) / 3));
              const Y = Math.min(h - 1, Math.floor(gy + ((sy + 0.5) * G) / 3));
              sum += img[(Y * w + X) * 4 + 3];
            }
          const cov = sum / (9 * 255);
          if (cov < 0.06) continue;
          const hx = gx + G / 2;
          const hy = gy + G / 2;
          // Before assembly, dots wait scattered below and to the sides; they sweep in left to right.
          const sx = assembled ? hx : hx + (Math.random() - 0.5) * 260;
          const sy = assembled ? hy : hy + 140 + Math.random() * 320;
          const delay = ((hx - minX) / Math.max(1, maxX - minX)) * 520 + Math.random() * 160;
          out.push(sx, sy, 0, 0, hx, hy, dotRadius(cov, G), delay);
        }
      }
      dots = new Float32Array(out);
      count = out.length / F;
    };

    const draw = (now) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (!assembled && (startAt < 0 || now < startAt)) {
        awake = startAt >= 0;
        return;
      }
      const t = assembled ? Infinity : now - startAt;
      const r = reduce ? 0 : radius;
      const ringAge = ring.t < 0 ? 1e9 : now - ring.t;
      const ringR = ringAge * 0.9;
      let moving = false;
      let waiting = false;
      for (let i = 0; i < count; i++) {
        const j = i * F;
        if (t < dots[j + 7]) {
          waiting = true;
          continue;
        }
        let x = dots[j];
        let y = dots[j + 1];
        let vx = dots[j + 2];
        let vy = dots[j + 3];
        const hx = dots[j + 4];
        const hy = dots[j + 5];
        if (!reduce) {
          if (ringAge < 900) {
            const dx = hx - ring.x;
            const dy = hy - ring.y;
            const d = Math.sqrt(dx * dx + dy * dy) + 0.001;
            const band = 1 - Math.min(1, Math.abs(d - ringR) / 26);
            if (band > 0) {
              const f = band * 3.2 * (1 - ringAge / 900);
              vx += (dx / d) * f;
              vy += (dy / d) * f;
            }
          }
          [x, y, vx, vy] = step(x, y, vx, vy, hx, hy, px, py, r);
          if (Math.abs(vx) + Math.abs(vy) > 0.02 || Math.abs(x - hx) + Math.abs(y - hy) > 0.05) moving = true;
          else {
            x = hx;
            y = hy;
            vx = vy = 0;
          }
          dots[j] = x;
          dots[j + 1] = y;
          dots[j + 2] = vx;
          dots[j + 3] = vy;
        }
        const k = warmth(x, y, hx, hy, 28);
        ctx.fillStyle =
          k > 0.02
            ? `rgb(${Math.round(INK[0] + (WARM[0] - INK[0]) * k)},${Math.round(INK[1] + (WARM[1] - INK[1]) * k)},${Math.round(INK[2] + (WARM[2] - INK[2]) * k)})`
            : ink;
        ctx.beginPath();
        ctx.arc(x, y, dots[j + 6], 0, 6.2832);
        ctx.fill();
      }
      if (!assembled && !waiting && !moving) assembled = true;
      awake = moving || waiting || ringAge < 900 || px > -1e4;
    };

    const loop = (now) => {
      raf = 0;
      if (!visible) return;
      draw(now);
      if (awake) raf = requestAnimationFrame(loop);
    };
    const wake = () => {
      awake = true;
      if (!raf && visible) raf = requestAnimationFrame(loop);
    };

    const local = (e) => {
      const b = cv.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    };
    const onMove = (e) => {
      [px, py] = local(e);
      wake();
    };
    const onLeave = () => {
      px = py = -1e5;
      wake();
    };
    const onDown = (e) => {
      if (reduce || e.target.closest?.("a,button")) return;
      const [x, y] = local(e);
      ring = { x, y, t: performance.now() };
      wake();
    };

    layout();
    wake();
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointerdown", onDown);
    const ro = new ResizeObserver(() => {
      layout();
      wake();
    });
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && startAt < 0) {
        // during the first-visit loader, wait until the colour has filled the screen
        const wait = Math.max(0, (window.__mkIntroUntil || 0) - Date.now() - 300);
        startAt = performance.now() + wait + 120;
      }
      if (visible) wake();
    });
    io.observe(host);
    let alive = true;
    document.fonts?.ready.then(() => {
      if (!alive) return;
      layout();
      wake();
    });

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointerdown", onDown);
    };
  }, [ink, warm, gap, radius, lines.join("|")]);

  return (
    <>
      <canvas ref={canvas} className="mk-ht-canvas" aria-hidden="true" />
      <div className="mk-ht" ref={copy}>
        <h1 className="mk-ht-title">
          {lines.map((l) => (
            <span className="mk-ht-line" key={l}>
              <span className="mk-ht-text">{l}</span>
              <span className="mk-ht-bar" aria-hidden="true" />
            </span>
          ))}
        </h1>
        {caption && <Caps lines={caption} className="mk-ht-caps" delay={900} />}
      </div>
    </>
  );
}
