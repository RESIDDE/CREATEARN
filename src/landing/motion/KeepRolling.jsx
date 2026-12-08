import { useEffect, useRef } from "react";

/**
 * Interlude: a big black circle with a line of text and little coloured dots
 * tumbling around inside it. Moving the pointer over it stirs them up.
 */
export function KeepRolling({ text = "Keep rolling", colors }) {
  const canvas = useRef(null);
  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv.getContext("2d");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let S = 0;
    let raf = 0;
    let last = 0;
    let visible = true;
    const dots = colors.flatMap((c, i) => [c, c]).map((c, i) => ({ c, x: 0, y: 0, vx: 0, vy: 0, r: 0, i }));

    const resize = () => {
      const s = cv.parentElement.clientWidth;
      if (!s) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = cv.height = s * dpr;
      cv.style.width = cv.style.height = s + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const first = !S;
      S = s;
      if (first)
        dots.forEach((d) => {
          d.r = S * (0.018 + (d.i % 3) * 0.004);
          d.x = S / 2 + (Math.random() - 0.5) * S * 0.4;
          d.y = S / 2 + (Math.random() - 0.5) * S * 0.4;
          d.vx = (Math.random() - 0.5) * 300;
          d.vy = (Math.random() - 0.5) * 300;
        });
      draw();
    };

    function step(dt) {
      const R = S / 2;
      for (const d of dots) {
        d.vy += 900 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        const dx = d.x - R;
        const dy = d.y - R;
        const dist = Math.hypot(dx, dy);
        const lim = R - d.r - S * 0.02;
        if (dist > lim) {
          const nx = dx / dist;
          const ny = dy / dist;
          d.x = R + nx * lim;
          d.y = R + ny * lim;
          const vn = d.vx * nx + d.vy * ny;
          if (vn > 0) {
            d.vx -= 1.75 * vn * nx;
            d.vy -= 1.75 * vn * ny;
            // a little sideways kick keeps them rolling round the rim
            d.vx += -ny * 40;
            d.vy += nx * 40;
          }
        }
      }
      for (let i = 0; i < dots.length; i++)
        for (let j = i + 1; j < dots.length; j++) {
          const a = dots[i];
          const b = dots[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const min = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || !d2) continue;
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          const push = (min - d) / 2;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rv < 0) {
            a.vx += rv * nx * 0.9;
            a.vy += rv * ny * 0.9;
            b.vx -= rv * nx * 0.9;
            b.vy -= rv * ny * 0.9;
          }
        }
    }
    function draw() {
      ctx.clearRect(0, 0, S, S);
      for (const d of dots) {
        ctx.fillStyle = d.c;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (!visible) return void (last = now);
      const dt = Math.min(1 / 30, (now - (last || now)) / 1000);
      last = now;
      step(dt / 2);
      step(dt / 2);
      draw();
    };
    const onMove = (e) => {
      const r = cv.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      for (const d of dots) {
        const dx = d.x - x;
        const dy = d.y - y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < S * 0.2) {
          d.vx += (dx / dist) * 220;
          d.vy += (dy / dist) * 220 - 120;
        }
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(cv.parentElement);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(cv);
    cv.parentElement.addEventListener("pointermove", onMove);
    if (!reduce) raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      cv.parentElement?.removeEventListener("pointermove", onMove);
    };
  }, [colors]);

  return (
    <div className="mk-roll">
      <canvas ref={canvas} aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}
