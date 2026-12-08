import { useEffect, useRef } from "react";

/**
 * Soft circles anchored in place that dent inward like rubber when the cursor comes near,
 * plus small dots that pop in, drift for a few seconds and pop out again.
 * The whole layer lags behind the scroll (parallax) and is clipped by its panel.
 *
 * anchors: [{ x, y, r }]  x = fraction of panel width, y and r = fractions of panel height.
 */
const TAU = Math.PI * 2;
const VERTS = 72;

function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const backOut = (t) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/* ------------------------------------------------------------------ */
/* Icons printed inside the bubbles: TikTok, Instagram, a like and a   */
/* view counter. Each is sized to its bubble's radius.                 */
/* ------------------------------------------------------------------ */
const ICON_ORDER = ["tiktok", "instagram", "heart", "tiktok", "views", "instagram", "heart", "views"];
const IG_STOPS = [
  [0, "#feda75"],
  [0.25, "#fa7e1e"],
  [0.5, "#d62976"],
  [0.75, "#962fbf"],
  [1, "#4f5bd5"],
];
// TikTok note (24×24 box)
export const TIKTOK_PATH =
  "M12.53.02C13.84 0 15.14.01 16.44 0c.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z";
let tiktokPath = null;

function igGradient(ctx, x, y, s) {
  // Instagram's radial gradient, warm from the bottom-left corner
  const g = ctx.createRadialGradient(x - s * 0.2, y + s * 0.55, 0, x - s * 0.2, y + s * 0.55, s * 1.25);
  for (const [o, c] of IG_STOPS) g.addColorStop(o, c);
  return g;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function heart(ctx, x, y, s) {
  // s = width; centred on (x, y)
  const h = s * 0.9;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.42);
  ctx.bezierCurveTo(x - s * 0.62, y - h * 0.02, x - s * 0.42, y - h * 0.62, x, y - h * 0.26);
  ctx.bezierCurveTo(x + s * 0.42, y - h * 0.62, x + s * 0.62, y - h * 0.02, x, y + h * 0.42);
  ctx.closePath();
}

/** Draws `kind` inside a bubble of radius r centred on (x, y), then restores the bubble colour. */
function drawIcon(ctx, kind, x, y, r, alpha, bubble) {
  if (r < 9) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (kind === "tiktok") {
    if (!tiktokPath) tiktokPath = new Path2D(TIKTOK_PATH);
    const s = (r * 1.05) / 24; // icon spans ~1.05r
    const o = Math.max(0.6, r * 0.045) / s; // offset of the cyan/red ghosts, in icon units
    ctx.translate(x - 12 * s, y - 12 * s);
    ctx.scale(s, s);
    ctx.translate(-0.6, 0);
    ctx.fillStyle = "#25f4ee";
    ctx.translate(-o, -o);
    ctx.fill(tiktokPath);
    ctx.fillStyle = "#fe2c55";
    ctx.translate(2 * o, 2 * o);
    ctx.fill(tiktokPath);
    ctx.fillStyle = "#ffffff";
    ctx.translate(-o, -o);
    ctx.fill(tiktokPath);
  } else if (kind === "instagram") {
    // the app icon: gradient squircle, white camera outline
    const s = r * 1.1;
    const x0 = x - s / 2;
    const y0 = y - s / 2;
    roundRect(ctx, x0, y0, s, s, s * 0.28);
    ctx.fillStyle = igGradient(ctx, x, y, s);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = Math.max(1, s * 0.075);
    const c = s * 0.6;
    roundRect(ctx, x - c / 2, y - c / 2, c, c, c * 0.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, c * 0.24, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.fillStyle = "#fff";
    ctx.arc(x + c * 0.3, y - c * 0.3, Math.max(0.8, s * 0.045), 0, TAU);
    ctx.fill();
  } else if (kind === "heart") {
    // a like, filled with Instagram's colours
    const s = r * 1.15;
    heart(ctx, x, y + s * 0.04, s);
    ctx.fillStyle = igGradient(ctx, x, y, s);
    ctx.fill();
  } else if (kind === "views") {
    // TikTok's view counter: an outlined play triangle
    const s = r * 0.95;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = Math.max(1.2, s * 0.11);
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x - s * 0.3, y - s * 0.42);
    ctx.lineTo(x + s * 0.42, y);
    ctx.lineTo(x - s * 0.3, y + s * 0.42);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = bubble;
}

export function Blobs({ color = "#151515", anchors = [], floaters = 12, speed = 0.55, seed = 1, delay = 0, icons = false, avoid }) {
  const canvas = useRef(null);

  useEffect(() => {
    const cv = canvas.current;
    const host = cv.parentElement;
    const ctx = cv.getContext("2d");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = rng(seed);
    let W = 0;
    let H = 0;
    let U = 0;
    let active = floaters;
    let dotScale = 1;
    let raf = 0;
    let last = 0;
    let visible = true;
    let born = 0; // time the panel was first seen
    // during the first-visit intro, hold the shapes back until the red fill lands
    const wait = delay + Math.max(0, (window.__mkIntroUntil || 0) - Date.now() - 350);
    const pointer = { x: -1e5, y: -1e5 };

    const blobs = anchors.map((a, i) => ({
      ...a,
      phase: rand() * TAU,
      disp: new Float32Array(VERTS),
      vel: new Float32Array(VERTS),
      delay: i * 90,
      icon: icons ? ICON_ORDER[i % ICON_ORDER.length] : null,
    }));

    const dots = Array.from({ length: floaters }, () => spawn({}, true));
    function spawn(d, initial) {
      d.x = rand();
      d.y = rand();
      d.r = icons ? 0.014 + Math.pow(rand(), 2) * 0.05 : 0.006 + Math.pow(rand(), 2.2) * 0.03; // mostly small, a few bigger
      d.icon = icons ? ICON_ORDER[(rand() * ICON_ORDER.length) | 0] : null;
      d.vx = (rand() - 0.5) * 0.012;
      d.vy = (rand() - 0.5) * 0.012;
      d.life = 4 + rand() * 6;
      d.age = initial ? rand() * d.life : 0;
      // jelly wobble: w2 squashes along angle wa, w3 adds a softer three-lobed ripple
      d.w2 = d.v2 = d.w3 = d.v3 = d.wa = 0;
      return d;
    }

    function resize() {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = w * dpr;
      cv.height = h * dpr;
      cv.style.width = w + "px";
      cv.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      W = w;
      H = h;
      // sizes follow the short side so phones (tall, narrow) aren't crowded
      U = Math.min(H, W * 0.8);
      // phones: a few fewer floaters than desktop, but each one bigger
      active = W < 700 ? Math.max(6, Math.ceil(floaters * 0.7)) : floaters;
      dotScale = W < 700 ? 1.5 : 1;
      if (reduce) draw(performance.now());
    }

    // Smooth closed curve through points (quadratic curves through midpoints).
    function smoothPath(pts) {
      const n = pts.length;
      ctx.beginPath();
      let mx = (pts[n - 1][0] + pts[0][0]) / 2;
      let my = (pts[n - 1][1] + pts[0][1]) / 2;
      ctx.moveTo(mx, my);
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const q = pts[(i + 1) % n];
        ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      }
      ctx.closePath();
    }

    function draw(now, dt = 0) {
      const rect = host.getBoundingClientRect();
      // parallax: content moves at `speed` of the panel's own speed
      const shift = reduce ? 0 : -rect.left * (1 - speed);
      const px = pointer.x - rect.left;
      const py = pointer.y - rect.top;
      const t = now / 1000;
      const since = born ? now - born - wait : -1;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = color;

      for (const b of blobs) {
        const grow = reduce ? 1 : backOut(clamp01((since - b.delay) / 900));
        b.rr = 0;
        if (grow <= 0) continue;
        const r = b.r * U * grow;
        const cx = b.x * W + shift + Math.sin(t * 0.35 + b.phase) * U * 0.008;
        const cy = b.y * H + Math.cos(t * 0.3 + b.phase) * U * 0.008;
        b.cx = cx;
        b.cy = cy;
        b.rr = r;
        if (cx + r < 0 || cx - r > W) continue;
        if (r < 30 || reduce) {
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(0, r), 0, TAU);
          ctx.fill();
        } else {
          // rubber dent: each edge vertex springs away from the pointer
          const reach = Math.min(220, r * 0.9);
          const depth = Math.min(90, r * 0.32);
          const pts = new Array(VERTS);
          for (let i = 0; i < VERTS; i++) {
            const a = (i / VERTS) * TAU;
            const ex = cx + Math.cos(a) * r;
            const ey = cy + Math.sin(a) * r;
            const d = Math.hypot(ex - px, ey - py);
            const target = d < reach ? -Math.pow(1 - d / reach, 2) * depth : 0;
            b.vel[i] = (b.vel[i] + (target - b.disp[i]) * 0.14) * 0.8;
          }
          for (let i = 0; i < VERTS; i++) {
            // neighbour smoothing keeps the dent round instead of spiky
            const avg = (b.disp[(i + VERTS - 1) % VERTS] + b.disp[(i + 1) % VERTS]) / 2;
            b.disp[i] += b.vel[i] + (avg - b.disp[i]) * 0.2;
            const a = (i / VERTS) * TAU;
            const rr = r + b.disp[i];
            pts[i] = [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
          }
          smoothPath(pts);
          ctx.fill();
        }
        if (b.icon) drawIcon(ctx, b.icon, cx, cy, r, 1, color);
      }

      const live = dots.slice(0, active);
      const dotShift = shift * 1.15;
      // screen-space positions and current radii
      for (const d of live) {
        d.k = reduce
          ? 1
          : since < 0
            ? 0
            : Math.min(backOut(clamp01(d.age / 0.7)), 1 - Math.pow(clamp01((d.age - d.life + 0.5) / 0.5), 2));
        d.sx = d.x * W + dotShift;
        d.sy = d.y * H;
        d.sr = d.r * U * dotScale * Math.max(0, d.k);
      }
      if (!reduce && since > 0) {
        // like atoms: bubbles never touch. Closer than their radii plus a gap, they push apart.
        const push = (d, nx, ny, overlap) => {
          const o = Math.min(overlap, 60);
          const a = o * 38 * dt; // px/s gained this frame
          d.vx += (nx * a) / W;
          d.vy += (ny * a) / H;
          // the bump squashes the bubble along the line of contact; it then jiggles back
          d.wa = Math.atan2(ny, nx);
          const kick = (o / Math.max(6, d.sr)) * dt;
          d.v2 = Math.max(-6, d.v2 - kick * 150);
          d.v3 = Math.min(3, d.v3 + kick * 60);
        };
        let box = null;
        const av = avoid && host.querySelector(avoid);
        if (av) {
          const r = av.getBoundingClientRect();
          box = { l: r.left - rect.left, r: r.right - rect.left, t: r.top - rect.top, b: r.bottom - rect.top };
        }
        for (let i = 0; i < live.length; i++) {
          const a = live[i];
          if (a.sr <= 0) continue;
          for (let j = i + 1; j < live.length; j++) {
            const b = live[j];
            if (b.sr <= 0) continue;
            const dx = b.sx - a.sx;
            const dy = b.sy - a.sy;
            const dist = Math.hypot(dx, dy) || 0.01;
            const min = (a.sr + b.sr) * 1.25 + 10;
            if (dist < min) {
              push(a, -dx / dist, -dy / dist, min - dist);
              push(b, dx / dist, dy / dist, min - dist);
            }
          }
          // keep clear of the text block (e.g. the headline and caption)
          if (box) {
            const m = a.sr + 14;
            const inX = a.sx > box.l - m && a.sx < box.r + m;
            const inY = a.sy > box.t - m && a.sy < box.b + m;
            if (inX && inY) {
              const dl = a.sx - (box.l - m);
              const dr = box.r + m - a.sx;
              const dt_ = a.sy - (box.t - m);
              const db = box.b + m - a.sy;
              const least = Math.min(dl, dr, dt_, db);
              if (least === dl) push(a, -1, 0, dl);
              else if (least === dr) push(a, 1, 0, dr);
              else if (least === dt_) push(a, 0, -1, dt_);
              else push(a, 0, 1, db);
            }
          }
          for (const c of blobs) {
            if (!c.rr) continue;
            const dx = a.sx - c.cx;
            const dy = a.sy - c.cy;
            const dist = Math.hypot(dx, dy) || 0.01;
            const min = c.rr + a.sr + 12;
            if (dist < min) {
              push(a, dx / dist, dy / dist, (min - dist) * 1.4);
              // the big circle gives a little where it was bumped
              if (c.rr >= 30) {
                const at = Math.round(((Math.atan2(dy, dx) + TAU) % TAU) / TAU * VERTS);
                const f = Math.min(min - dist, 40) * 0.05;
                for (let k = -3; k <= 3; k++) c.vel[(at + k + VERTS) % VERTS] -= f * (1 - Math.abs(k) / 4);
              }
            }
          }
        }
        for (const d of live) {
          // damped springs for the wobble (about 4 and 6 wiggles a second)
          // integrated in small fixed steps so a dropped frame can't make it overshoot
          const n = Math.ceil(dt / 0.004);
          const h = dt / n;
          for (let k = 0; k < n; k++) {
            d.v2 += (-620 * d.w2 - 6.5 * d.v2) * h;
            d.w2 += d.v2 * h;
            d.v3 += (-1400 * d.w3 - 9 * d.v3) * h;
            d.w3 += d.v3 * h;
          }
          if (Math.abs(d.w2) > 0.17) {
            d.w2 = Math.sign(d.w2) * 0.17;
            d.v2 *= 0.5;
          }
          if (Math.abs(d.w3) > 0.07) {
            d.w3 = Math.sign(d.w3) * 0.07;
            d.v3 *= 0.5;
          }
          d.age += dt;
          if (d.age > d.life) spawn(d, false);
          const dx = d.sx - px;
          const dy = d.sy - py;
          const dist = Math.hypot(dx, dy);
          if (dist < 140 && dist > 0.1) {
            d.vx += (dx / dist) * dt * 0.08;
            d.vy += (dy / dist) * dt * 0.08;
          }
          // keep it lively but never frantic
          const sp = Math.hypot(d.vx * W, d.vy * H);
          const damp = sp > 140 ? 140 / sp : 0.992;
          d.vx *= damp;
          d.vy *= damp;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
        }
      }
      for (const d of live) {
        if (d.sr <= 0) continue;
        const x = d.x * W + dotShift;
        const y = d.y * H;
        const w2 = d.w2 || 0;
        const w3 = d.w3 || 0;
        if (Math.abs(w2) + Math.abs(w3) < 0.004) {
          ctx.beginPath();
          ctx.arc(x, y, d.sr, 0, TAU);
          ctx.fill();
          if (d.icon) drawIcon(ctx, d.icon, x, y, d.sr, 1, color);
          continue;
        }
        // wobbling outline: radius varies around the edge, keeping roughly the same area
        const n = 32;
        const pts = new Array(n);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          const rr = d.sr * (1 + w2 * Math.cos(2 * (a - d.wa)) + w3 * Math.cos(3 * (a - d.wa)));
          pts[i] = [x + Math.cos(a) * rr, y + Math.sin(a) * rr];
        }
        smoothPath(pts);
        ctx.fill();
        if (d.icon) {
          // the icon squashes with its bubble
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(d.wa);
          ctx.scale(1 + w2, 1 - w2);
          ctx.rotate(-d.wa);
          drawIcon(ctx, d.icon, 0, 0, d.sr, 1, color);
          ctx.restore();
          ctx.fillStyle = color;
        }
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!visible) {
        last = now;
        return;
      }
      if (!born) born = now;
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      draw(now, dt);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);
    const onMove = (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };
    const onLeave = () => {
      pointer.x = pointer.y = -1e5;
    };
    window.addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("pointerleave", onLeave);
    if (!reduce) raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
    // anchors are static per panel; stringify so inline arrays don't restart the effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [color, JSON.stringify(anchors), floaters, speed, seed, delay, icons, avoid]);

  return <canvas ref={canvas} className="mk-blobs" aria-hidden="true" />;
}
