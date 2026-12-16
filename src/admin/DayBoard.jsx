import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../context/StoreContext";
import { shortDate } from "../lib/format";
import { KINDS, addDays, byUrgency, dayKey, isTodo } from "./dayIssues";
import { AdminVideoTable, ExportBtn, Search, Tabs, useAdmin, usePages } from "./parts";

const STRIP = 14;
const fmt = (key, opts) => new Date(key + "T12:00:00").toLocaleDateString("en-NG", opts);
const time = (t) => new Date(t).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/**
 * Open on the day view, or on the full list when a search result or a link asked for something
 * (that is, when `params` has anything in it). Returns [view, setView].
 */
export function useDayView(params) {
  const asked = Object.keys(params || {}).length > 0;
  const [view, setView] = useState(asked ? "all" : "days");
  useEffect(() => setView(asked ? "all" : "days"), [params]); // eslint-disable-line react-hooks/exhaustive-deps
  return [view, setView];
}

/** The switch between the two. `all`: what the full list is called, and how many are in it. */
export function ViewTabs({ view, setView, all }) {
  return <Tabs label="View" value={view} onChange={setView} tabs={[["days", "Day by day"], ["all", ...all]]} />;
}

/**
 * One page's work, one day at a time: what came up that day, what's still to do and what was handled.
 * Today also lists anything left open from earlier days, so nothing is forgotten.
 *   page       which page this is (its KINDS, and the permission to mark things as done)
 *   noun       heading of the first column: what each issue is about
 *   issues     from dayIssues.js
 *   detail(x)  draws an opened issue, below its video if it has one
 *   sum(list)  an extra line on the days picked
 */
export function DayBoard({ page, noun, issues: all, search, detail, sum }) {
  const today = dayKey(Date.now());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [end, setEnd] = useState(today); // the last day on the strip
  const [q, setQ] = useState("");
  const [state, setState] = useState("all");
  const [kind, setKind] = useState("any");

  // On phones only a few days fit: keep the picked one in sight.
  const strip = useRef(null);
  useEffect(() => {
    const el = strip.current;
    const on = [...(el?.querySelectorAll(".on") || [])].pop();
    if (el) el.scrollLeft = on ? on.offsetLeft - el.offsetLeft - el.clientWidth + on.offsetWidth * 1.5 : el.scrollWidth;
  }, [from, to, end]);

  const issues = useMemo(() => all.map((x) => ({ ...x, day: dayKey(x.at) })), [all]);
  const perDay = useMemo(() => {
    const m = {};
    for (const x of issues) {
      const d = (m[x.day] ||= { todo: 0, done: 0 });
      if (isTodo(x)) d.todo++;
      else if (x.doneAt) d.done++;
    }
    return m;
  }, [issues]);

  const pick = (a, b = a) => {
    const last = b > today ? today : b;
    const first = a > last ? last : a;
    setFrom(first);
    setTo(last);
    if (last > end || last <= addDays(end, -STRIP)) setEnd(last === today ? today : addDays(last, 3) > today ? today : addDays(last, 3));
  };
  const days = Array.from({ length: STRIP }, (_, i) => addDays(end, i - STRIP + 1));
  const one = from === to;
  const step = (n) => pick(addDays(from, n));

  const needle = q.trim().toLowerCase();
  const match = (x) =>
    (kind === "any" || x.kind === kind) &&
    (!needle || [x.who, x.sub, x.title, x.text, ...(x.find || [])].some((v) => (v || "").toLowerCase().includes(needle)));
  const inRange = issues.filter((x) => x.day >= from && x.day <= to && match(x));
  const todo = inRange.filter(isTodo).length;
  const done = inRange.filter((x) => x.doneAt).length;
  const list = inRange.filter((x) => state === "all" || (state === "todo" ? isTodo(x) : x.doneAt)).sort(byUrgency);
  const older = to === today && state !== "done" ? issues.filter((x) => isTodo(x) && x.day < from && match(x)).sort(byUrgency) : [];

  const name = !one
    ? `${fmt(from, { day: "numeric", month: "short" })} – ${fmt(to, { day: "numeric", month: "short", year: "numeric" })}`
    : (from === today ? "Today, " : from === addDays(today, -1) ? "Yesterday, " : "") + fmt(from, { weekday: "long", day: "numeric", month: "long", ...(from.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }) });
  const quick = [
    ["Today", today, today],
    ["Yesterday", addDays(today, -1), addDays(today, -1)],
    ["Last 7 days", addDays(today, -6), today],
    ["Last 30 days", addDays(today, -29), today],
  ];

  return (
    <>
      <section className="ad-days" aria-label="Pick a day">
        <div className="ad-days-head">
          <div>
            <h2>{name}</h2>
            <p aria-live="polite">
              {todo ? `${todo} to do` : "Nothing to do"} · {done} done{older.length > 0 && ` · ${older.length} still open from earlier`}
            </p>
            {sum && <p>{sum(inRange)}</p>}
          </div>
          {one && (
            <div className="ad-days-step">
              <button type="button" className="gf-pg" onClick={() => step(-1)} aria-label="Previous day">
                ←
              </button>
              <button type="button" className="gf-pg" onClick={() => step(1)} disabled={from === today} aria-label="Next day">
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
            {days.map((d) => {
              const n = perDay[d] || { todo: 0, done: 0 };
              const on = d >= from && d <= to;
              const says = n.todo ? `${n.todo} to do` : n.done ? "all done" : "nothing came up";
              return (
                <button type="button" key={d} className={(on ? "on" : "") + (d === today ? " today" : "")} aria-pressed={on} onClick={() => pick(d)} aria-label={`${fmt(d, { weekday: "long", day: "numeric", month: "long" })}, ${says}`}>
                  <small>{fmt(d, { weekday: "short" })}</small>
                  <b>{Number(d.slice(8))}</b>
                  <small>{fmt(d, { month: "short" })}</small>
                  {n.todo ? <em className="todo">{n.todo}</em> : n.done ? <em className="done">✓</em> : <em className="none">–</em>}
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

      <div className="ad-tools ad-daytools">
        <Search value={q} onChange={setQ} placeholder={search} />
        <Tabs
          label="Done or not"
          value={state}
          onChange={setState}
          tabs={[
            ["all", "Everything", inRange.length],
            ["todo", "To do", todo],
            ["done", "Done", done],
          ]}
        />
        <select className="ad-select" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind of issue">
          <option value="any">All kinds</option>
          {KINDS[page].map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <ExportBtn
          filename={`createarn-${page}-${one ? from : `${from}-to-${to}`}.csv`}
          rows={list}
          cols={[
            ["When", (x) => new Date(x.at).toISOString()],
            [noun, (x) => x.who],
            ["Issue", (x) => x.title],
            ["Details", (x) => x.text],
            ...(page === "money" ? [["Amount (NGN)", (x) => Math.round(x.amount)]] : []),
            ["Status", (x) => (x.info ? "" : x.doneAt ? "Done" : "To do")],
            ["Done on", (x) => (x.doneAt ? new Date(x.doneAt).toISOString() : "")],
          ]}
        />
      </div>

      {list.length ? (
        <IssueTable key={from + to + state + kind} list={list} detail={detail} noun={noun} page={page} />
      ) : (
        <p className="gf-none">{needle || kind !== "any" || state !== "all" ? "Nothing matches on these days." : one ? "Nothing came up on this day." : "Nothing came up on these days."}</p>
      )}

      {older.length > 0 && (
        <section className="ad-older">
          <h2>
            Still open from earlier days <small>{older.length}</small>
          </h2>
          <IssueTable key={"o" + kind} list={older} detail={detail} noun={noun} page={page} />
        </section>
      )}
    </>
  );
}

/** For issues with no decision of their own to make: a note if you like, and it's dealt with. */
function MarkDone({ x, page }) {
  const { adminIssueDone, toast } = useStore();
  const { can } = useAdmin();
  const [note, setNote] = useState("");
  if (!x.mark || !isTodo(x) || !can(page)) return null;
  return (
    <form
      className="ad-inline ad-markdone"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          adminIssueDone(page, x, note.trim());
          toast("Marked as done.");
        } catch (e2) {
          toast(e2.message, "err");
        }
      }}
    >
      <input type="text" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Note, e.g. Spoke to them on WhatsApp (optional)" aria-label="Note" />
      <button className="cd-btn sm">Mark as done</button>
    </form>
  );
}

function IssueTable({ list, detail, noun, page }) {
  const [open, setOpen] = useState(null);
  const [items, pager] = usePages(list, 12, list.length);
  return (
    <>
      <div className="ad-table">
        <table className="stack">
          <thead>
            <tr>
              <th>{noun}</th>
              <th>What came up</th>
              <th>When</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((x) => {
              const on = open === x.id;
              const flip = () => setOpen(on ? null : x.id);
              const days = Math.floor((Date.now() - x.at) / 864e5);
              return (
                <Fragment key={x.id}>
                  <tr className={"click" + (on ? " on" : "")} tabIndex={0} aria-expanded={on} onClick={flip} onKeyDown={(e) => e.key === "Enter" && flip()}>
                    <td>
                      <b>{x.who}</b>
                      <div className="mute small">{x.sub}</div>
                    </td>
                    <td>
                      <b>{x.title}</b>
                      <div className="mute small ad-issue">{x.text}</div>
                    </td>
                    <td className="ad-nowrap">
                      {shortDate(x.at)}
                      <div className="mute small">{time(x.at)}</div>
                    </td>
                    <td className="ad-nowrap">
                      {x.info ? <span className="mute">For information</span> : x.doneAt ? <span className="ad-pill ok">Done {shortDate(x.doneAt)}</span> : <span className={"ad-pill " + (days ? "bad" : "warn")}>To do{days ? ` · ${plural(days, "day")} old` : ""}</span>}
                    </td>
                  </tr>
                  {on && (
                    <tr className="detail">
                      <td colSpan={4}>
                        <div className="ad-detail">
                          {x.video && <AdminVideoTable subs={[x.video]} startOpen />}
                          <MarkDone x={x} page={page} />
                          {detail?.(x)}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {pager}
    </>
  );
}
