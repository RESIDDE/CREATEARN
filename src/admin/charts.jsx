import { useLayoutEffect, useRef, useState } from "react";
import { DAY, naira } from "../lib/format";

/** One headline number: label, big value, a note under it. Clickable when `onClick` is given. */
export function Kpi({ label, value, note, tone = "", icon, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag className={"ad-kpi " + tone} onClick={onClick} type={onClick ? "button" : undefined}>
      <span className="ad-kpi-top">
        <span>{label}</span>
        {icon && <i aria-hidden="true">{icon}</i>}
      </span>
      <b>{value}</b>
      {note && <small>{note}</small>}
    </Tag>
  );
}

const short = (n) => {
  const a = Math.abs(n);
  if (a >= 1e6) return "₦" + (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "m";
  if (a >= 1e3) return "₦" + Math.round(n / 1e3) + "k";
  return "₦" + Math.round(n);
};
const day = (t) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const label = (t, long) => new Date(t).toLocaleDateString("en-NG", long ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" });

/** Paystack money coming in and bank transfers going out, per day. */
export function moneyByDay(db, days, now = Date.now()) {
  const end = day(now);
  const start = end - (days - 1) * DAY;
  const rows = Array.from({ length: days }, (_, i) => ({ t: start + i * DAY, in: 0, out: 0 }));
  const add = (at, key, amt) => {
    const i = Math.round((day(at) - start) / DAY);
    if (i >= 0 && i < days) rows[i][key] += amt;
  };
  (db.topups || []).filter((t) => !t.kind).forEach((t) => add(t.at, "in", t.amount));
  db.fundings.filter((f) => f.source !== "wallet").forEach((f) => add(f.at, "in", f.amount));
  db.withdrawals.filter((w) => w.status !== "failed").forEach((w) => add(w.at, "out", w.amount));
  return rows;
}

/** Createarn's fee income per day (refunded fees come off on the day of the refund). */
export function revenueByDay(events, days, now = Date.now()) {
  const end = day(now);
  const start = end - (days - 1) * DAY;
  const rows = Array.from({ length: days }, (_, i) => ({ t: start + i * DAY, rev: 0 }));
  events.forEach((e) => {
    const i = Math.round((day(e.at) - start) / DAY);
    if (i >= 0 && i < days) rows[i].rev += e.amount;
  });
  return rows;
}

const FLOW = [
  ["in", "Paid in with Paystack"],
  ["out", "Withdrawn to banks"],
];

/** Paystack money in and bank transfers out, per day. */
export function MoneyChart({ db }) {
  return (
    <DayChart
      title="Money in and out"
      series={FLOW}
      rows={(days) => moneyByDay(db, days)}
      summary={(rows) => (
        <>
          <b>{naira(rows.reduce((a, r) => a + r.in, 0))}</b> in · <b>{naira(rows.reduce((a, r) => a + r.out, 0))}</b> out
        </>
      )}
    />
  );
}

/** What Createarn earned per day. */
export function RevenueChart({ events }) {
  return (
    <DayChart
      title="Revenue per day"
      series={[["rev", "Createarn revenue"]]}
      ranges={[7, 30, 90]}
      start={30}
      rows={(days) => revenueByDay(events, days)}
      summary={(rows) => (
        <>
          <b>{naira(rows.reduce((a, r) => a + r.rev, 0))}</b> earned
        </>
      )}
    />
  );
}

/** Bars per day (one or two series side by side), a date-range switch, and a hover/tap tooltip. */
function DayChart({ title, series, rows: build, summary, ranges = [7, 14, 30], start = 14 }) {
  const [days, setDays] = useState(start);
  const [hover, setHover] = useState(null);
  const box = useRef(null);
  const [w, setW] = useState(600);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const rows = build(days);
  const keys = series.map(([k]) => k);
  const H = 220;
  const pad = { l: 44, r: 6, t: 10, b: 26 };
  const iw = w - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const max = Math.max(1, ...rows.flatMap((r) => keys.map((k) => r[k])));
  // A round top value so the grid lines land on readable numbers.
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const m = max / step > 5 ? 2 : 1;
  const top = Math.ceil(max / step / m) * step * m;
  const y = (v) => pad.t + ih - (Math.max(0, v) / top) * ih;
  const slot = iw / rows.length;
  const n = keys.length;
  const bw = Math.max(2, Math.min(n === 1 ? 22 : 14, (slot - 6) / n - (n - 1)));
  const every = Math.ceil(rows.length / Math.max(2, Math.floor(iw / 64)));
  const bar = (x, v) => {
    const h = Math.max(0, pad.t + ih - y(v));
    if (h < 0.5) return "";
    const r = Math.min(4, bw / 2, h);
    const b = pad.t + ih;
    return `M${x},${b}V${b - h + r}Q${x},${b - h} ${x + r},${b - h}H${x + bw - r}Q${x + bw},${b - h} ${x + bw},${b - h + r}V${b}Z`;
  };
  const hv = hover != null ? rows[hover] : null;

  return (
    <section className="ad-card ad-chart">
      <div className="ad-card-head">
        <div>
          <h2>{title}</h2>
          <p>
            Last {days} days · {summary(rows)}
          </p>
        </div>
        <div className="ad-seg" role="group" aria-label="Date range">
          {ranges.map((d) => (
            <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}>
              {d}d
            </button>
          ))}
        </div>
      </div>
      {n > 1 && (
        <ul className="ad-legend">
          {series.map(([k, l]) => (
            <li key={k}>
              <i className={k} aria-hidden="true" />
              {l}
            </li>
          ))}
        </ul>
      )}
      <div className="ad-plot" ref={box} onMouseLeave={() => setHover(null)}>
        <svg width={w} height={H} role="img" aria-label={`Bar chart: ${title.toLowerCase()} over the last ${days} days`}>
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line x1={pad.l} x2={w - pad.r} y1={y(top * f)} y2={y(top * f)} className={f ? "grid" : "base"} />
              <text x={pad.l - 8} y={y(top * f)} dy="0.32em" textAnchor="end" className="tick">
                {short(top * f)}
              </text>
            </g>
          ))}
          {rows.map((r, i) => {
            const x0 = pad.l + i * slot + (slot - (bw * n + 2 * (n - 1))) / 2;
            return (
              <g key={r.t}>
                {hover === i && <rect x={pad.l + i * slot} y={pad.t} width={slot} height={ih} className="hl" />}
                {keys.map((k, j) => (
                  <path key={k} d={bar(x0 + j * (bw + 2), r[k])} className={k} />
                ))}
                {(i % every === 0 || i === rows.length - 1) && (rows.length - 1 - i >= every || i === rows.length - 1) && (
                  <text x={pad.l + i * slot + slot / 2} y={H - 6} textAnchor="middle" className="tick">
                    {i === rows.length - 1 ? "Today" : label(r.t)}
                  </text>
                )}
                <rect x={pad.l + i * slot} y={0} width={slot} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(hover === i ? null : i)} />
              </g>
            );
          })}
        </svg>
        {hv && (
          <div className="ad-tip" style={{ left: Math.min(Math.max(pad.l + hover * slot + slot / 2, 90), w - 90) }} role="status">
            <b>{label(hv.t, true)}</b>
            {series.map(([k, l]) => (
              <span key={k}>
                <i className={k} aria-hidden="true" />
                {l}
                <em>{(hv[k] < 0 ? "−" : "") + naira(Math.abs(hv[k]))}</em>
              </span>
            ))}
          </div>
        )}
      </div>
      {/* In a box of its own: a table ignores the 1px width and would widen the page. */}
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
          <thead>
            <tr>
              <th>Day</th>
              {series.map(([k, l]) => (
                <th key={k}>{l}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.t}>
                <td>{label(r.t, true)}</td>
                {keys.map((k) => (
                  <td key={k}>{naira(r[k])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
