import { useGuard } from "./Guard";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useStore } from "../context/StoreContext";
import { shortDate } from "../lib/format";
import { DayPicker, useDays } from "./DayPicker";
import { KINDS, byUrgency, dayKey, isTodo } from "./dayIssues";
import { AdminVideoTable, ExportBtn, Search, Tabs, useAdmin, usePages } from "./parts";

const STATES = [
  ["todo", "To do", isTodo],
  ["done", "Done", (x) => !!x.doneAt],
];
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
 *   kinds      the kinds to filter by, if not the page's own; `file` names its CSV
 *   states     what to filter by besides "Everything": [key, name, test], "todo" first
 *   noun       heading of the first column: what each issue is about
 *   issues     from dayIssues.js
 *   detail(x)  draws an opened issue, below its video if it has one
 *   sum(list)  an extra line on the days picked
 */
export function DayBoard({ page, kinds = KINDS[page], file = page, states = STATES, noun, issues: all, search, detail, sum }) {
  const days = useDays();
  const { today, from, to, one } = days;
  const [q, setQ] = useState("");
  const [state, setState] = useState("all");
  const [kind, setKind] = useState("any");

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

  const badge = (d) => {
    const n = perDay[d] || { todo: 0, done: 0 };
    return n.todo ? { tone: "todo", text: n.todo, says: `${n.todo} to do` } : n.done ? { tone: "done", text: "✓", says: "all done" } : { tone: "none", text: "–", says: "nothing came up" };
  };

  const needle = q.trim().toLowerCase();
  const match = (x) =>
    (kind === "any" || x.kind === kind) &&
    (!needle || [x.who, x.sub, x.title, x.text, ...(x.find || [])].some((v) => (v || "").toLowerCase().includes(needle)));
  const inRange = issues.filter((x) => x.day >= from && x.day <= to && match(x));
  const todo = inRange.filter(isTodo).length;
  const done = inRange.filter((x) => x.doneAt).length;
  const test = states.find(([k]) => k === state)?.[2];
  const list = inRange.filter((x) => !test || test(x)).sort(byUrgency);
  const open = to === today ? issues.filter((x) => isTodo(x) && x.day < from && match(x)) : [];
  // On today's page: what's still open from before, or the earlier ones in the state they picked.
  const older = (!test || state === "todo" ? open : to === today && states !== STATES ? issues.filter((x) => test(x) && x.day < from && match(x)) : []).sort(byUrgency);

  return (
    <>
      <DayPicker days={days} badge={badge}>
        <p aria-live="polite">
          {todo ? `${todo} to do` : "Nothing to do"} · {done} done{open.length > 0 && ` · ${open.length} still open from earlier`}
        </p>
        {sum && <p>{sum(inRange)}</p>}
      </DayPicker>

      <div className="ad-tools ad-daytools">
        <Search value={q} onChange={setQ} placeholder={search} />
        <Tabs
          label="Done or not"
          value={state}
          onChange={setState}
          tabs={[
            ["all", "Everything", inRange.length],
            ...states.map(([k, label, is]) => [k, label, inRange.filter(is).length]),
          ]}
        />
        <select className="ad-select" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind of issue">
          <option value="any">All kinds</option>
          {kinds.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <ExportBtn
          filename={`createarn-${file}-${days.file}.csv`}
          rows={test && state !== "todo" ? [...list, ...older] : list}
          cols={[
            ["When", (x) => new Date(x.at).toISOString()],
            [noun, (x) => x.who],
            ["Issue", (x) => x.title],
            ["Details", (x) => x.text],
            ...(page === "money" ? [["Amount (NGN)", (x) => Math.round(x.amount)]] : []),
            ["Status", (x) => (x.info ? "" : x.doneAt ? x.done || "Done" : "To do")],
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
            {!test || state === "todo" ? "Still open" : states.find(([k]) => k === state)[1]} from earlier days <small>{older.length}</small>
          </h2>
          <IssueTable key={"o" + state + kind} list={older} detail={detail} noun={noun} page={page} />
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
  const [guard, rules] = useGuard();
  if (!x.mark || !isTodo(x) || !can(page)) return null;
  const run = () => {
    try {
      adminIssueDone(page, x, note.trim());
      toast("Marked as done.");
    } catch (e) {
      toast(e.message, "err");
    }
  };
  return (
    <>
      <form
        className="ad-inline ad-markdone"
        onSubmit={(e) => {
          e.preventDefault();
          guard({
            rule: "issue-done",
            facts: [
              ["Who", x.who],
              ["What came up", x.title],
              ["Your note", note.trim() || "None"],
            ],
            run,
          });
        }}
      >
        <input type="text" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Note, e.g. Spoke to them on WhatsApp (optional)" aria-label="Note" />
        <button className="cd-btn sm">Mark as done</button>
      </form>
      {rules}
    </>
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
                      {x.info ? <span className="mute">For information</span> : x.doneAt ? <span className={"ad-pill " + (x.done === "Replied" ? "" : "ok")}>{x.done || "Done"} {shortDate(x.doneAt)}</span> : <span className={"ad-pill " + (days ? "bad" : "warn")}>To do{days ? ` · ${plural(days, "day")} old` : ""}</span>}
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
