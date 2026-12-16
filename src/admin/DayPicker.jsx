import { useEffect, useRef, useState } from "react";
import { addDays, dayKey } from "./dayIssues";

const STRIP = 14;
const fmt = (key, opts) => new Date(key + "T12:00:00").toLocaleDateString("en-NG", opts);

/** The days being looked at: one day (today, to start with) or a run of them. */
export function useDays() {
  const today = dayKey(Date.now());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const pick = (a, b = a) => {
    const last = b > today ? today : b;
    setFrom(a > last ? last : a);
    setTo(last);
  };
  const one = from === to;
  const name = !one
    ? `${fmt(from, { day: "numeric", month: "short" })} – ${fmt(to, { day: "numeric", month: "short", year: "numeric" })}`
    : (from === today ? "Today, " : from === addDays(today, -1) ? "Yesterday, " : "") + fmt(from, { weekday: "long", day: "numeric", month: "long", ...(from.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }) });
  return { today, from, to, one, pick, name, has: (t) => dayKey(t) >= from && dayKey(t) <= to, file: one ? from : `${from}-to-${to}` };
}

/**
 * The card for choosing days: a strip of 14, quick ranges and dates.
 *   days      from useDays
 *   badge(d)  what to show under a day: { tone: "todo" | "done" | "count" | "none", text, says }
 *   children  what happened on the days picked, under their name
 */
export function DayPicker({ days, badge, children }) {
  const { today, from, to, one, pick, name } = days;
  const [end, setEnd] = useState(today); // the last day on the strip
  useEffect(() => {
    if (to > end || to <= addDays(end, -STRIP)) setEnd(addDays(to, 3) > today ? today : addDays(to, 3));
  }, [to]); // eslint-disable-line react-hooks/exhaustive-deps

  // On phones only a few days fit: keep the picked one in sight.
  const strip = useRef(null);
  useEffect(() => {
    const el = strip.current;
    const on = [...(el?.querySelectorAll(".on") || [])].pop();
    if (el) el.scrollLeft = on ? on.offsetLeft - el.offsetLeft - el.clientWidth + on.offsetWidth * 1.5 : el.scrollWidth;
  }, [from, to, end]);

  const quick = [
    ["Today", today, today],
    ["Yesterday", addDays(today, -1), addDays(today, -1)],
    ["Last 7 days", addDays(today, -6), today],
    ["Last 30 days", addDays(today, -29), today],
  ];
  return (
    <section className="ad-days" aria-label="Pick a day">
      <div className="ad-days-head">
        <div>
          <h2>{name}</h2>
          {children}
        </div>
        {one && (
          <div className="ad-days-step">
            <button type="button" className="gf-pg" onClick={() => pick(addDays(from, -1))} aria-label="Previous day">
              ←
            </button>
            <button type="button" className="gf-pg" onClick={() => pick(addDays(from, 1))} disabled={from === today} aria-label="Next day">
              →
            </button>
          </div>
        )}
      </div>
      <div className="ad-strip">
        <button type="button" className="ad-strip-nav" onClick={() => setEnd(addDays(end, -7))} aria-label="Show earlier days">
          ‹
        </button>
        <div className="ad-strip-days" ref={strip}>
          {Array.from({ length: STRIP }, (_, i) => addDays(end, i - STRIP + 1)).map((d) => {
            const b = badge(d);
            const on = d >= from && d <= to;
            return (
              <button type="button" key={d} className={(on ? "on" : "") + (d === today ? " today" : "")} aria-pressed={on} onClick={() => pick(d)} aria-label={`${fmt(d, { weekday: "long", day: "numeric", month: "long" })}, ${b.says}`}>
                <small>{fmt(d, { weekday: "short" })}</small>
                <b>{Number(d.slice(8))}</b>
                <small>{fmt(d, { month: "short" })}</small>
                <em className={b.tone}>{b.text}</em>
              </button>
            );
          })}
        </div>
        <button type="button" className="ad-strip-nav" onClick={() => setEnd(addDays(end, 7) > today ? today : addDays(end, 7))} disabled={end === today} aria-label="Show later days">
          ›
        </button>
      </div>
      <div className="ad-range">
        {quick.map(([l, a, b]) => (
          <button type="button" key={l} className={"gf-cat" + (from === a && to === b ? " on" : "")} aria-pressed={from === a && to === b} onClick={() => pick(a, b)}>
            {l}
          </button>
        ))}
        <label>
          From <input type="date" value={from} max={today} onChange={(e) => e.target.value && pick(e.target.value, e.target.value > to ? e.target.value : to)} />
        </label>
        <label>
          To <input type="date" value={to} max={today} onChange={(e) => e.target.value && pick(e.target.value < from ? e.target.value : from, e.target.value)} />
        </label>
      </div>
    </section>
  );
}
