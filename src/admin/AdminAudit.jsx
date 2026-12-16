import { useMemo, useState } from "react";
import { useStore } from "../context/StoreContext";
import { roleLabel } from "../lib/adminRoles";
import { naira } from "../lib/format";
import { DayPicker, useDays } from "./DayPicker";
import { dayKey } from "./dayIssues";
import { TeamCards, isLogin, teamOn } from "./TeamDay";
import { AdminHead, ExportBtn, Search, Tabs, usePages } from "./parts";

const groupOf = (e) => {
  const t = e.target?.type;
  if (t === "login") return "logins";
  if (t === "video") return "videos";
  if (t === "campaign") return "campaigns";
  if (t === "complaint") return "complaints";
  if (t === "issue") return "issues";
  if (t === "member" || t === "settings") return "team";
  if (/wallet|transfer/i.test(e.action)) return "money";
  return "accounts";
};
const GROUPS = [
  ["all", "Everything"],
  ["logins", "Log-ins"],
  ["videos", "Videos"],
  ["campaigns", "Campaigns"],
  ["money", "Money"],
  ["accounts", "Accounts"],
  ["complaints", "Complaints"],
  ["issues", "Marked as done"],
  ["team", "Team & settings"],
];
const when = (t) => new Date(t).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Who logged in, who did what and every change, a day at a time. Nothing in here can be edited or deleted. */
export function AdminAudit({ params }) {
  const { db } = useStore();
  const days = useDays();
  const { from, to, one } = days;
  const all = useMemo(() => (db.audit || []).map((e) => ({ ...e, day: dayKey(e.at) })), [db.audit]);
  const perDay = useMemo(() => all.reduce((m, e) => (isLogin(e) ? m : { ...m, [e.day]: (m[e.day] || 0) + 1 }), {}), [all]);
  const badge = (d) => (perDay[d] ? { tone: "count", text: perDay[d], says: `${perDay[d]} action${perDay[d] === 1 ? "" : "s"}` } : { tone: "none", text: "–", says: "no actions" });
  const picked = all.filter((e) => e.day >= from && e.day <= to);
  const actions = picked.filter((e) => !isLogin(e)).length;
  const came = teamOn(db, picked).filter((p) => p.came).length;
  const [group, setGroup] = useState("all");
  const [who, setWho] = useState(params?.who || "all");
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const mine = picked.filter((e) => who === "all" || (e.by || "?") === who);
  const whoName = mine[0]?.byName || db.team.find((m) => m.id === who)?.name || db.team.find((m) => m.id === who)?.email;
  const list = mine
    .filter((e) => group === "all" || groupOf(e) === group)
    .filter((e) => !needle || [e.action, e.target?.label, e.detail, e.byName].some((x) => (x || "").toLowerCase().includes(needle)));
  const [items, pager] = usePages(list, 20, group + who + needle + from + to);

  return (
    <div className="cd-page ad-page">
      <AdminHead
        label="Admin · Audit log"
        title="Audit log"
        actions={
          <ExportBtn
            filename={`createarn-audit-${days.file}.csv`}
            rows={list}
            cols={[
              ["When", (e) => new Date(e.at).toISOString()],
              ["Who", (e) => e.byName],
              ["Role", (e) => roleLabel(e.role)],
              ["Action", (e) => e.action],
              ["On", (e) => e.target?.label || ""],
              ["Details", (e) => e.detail || ""],
              ["Amount (NGN)", (e) => (e.amount == null ? "" : Math.round(e.amount))],
            ]}
          />
        }
      >
        Who logged in to the admin, what each person did, and every action they took. Entries can't be edited or deleted.
      </AdminHead>

      <DayPicker days={days} badge={badge}>
        <p aria-live="polite">
          {came ? `${came} ${came === 1 ? "person" : "people"} in` : "Nobody logged in"} · {actions} action{actions === 1 ? "" : "s"}
        </p>
      </DayPicker>

      <section className="ad-col">
        <h2 className="cd-h2">Who was in</h2>
        <TeamCards entries={picked} one={one} who={who} onPick={(id) => setWho(who === id ? "all" : id)} />
      </section>

      <h2 className="cd-h2">{who === "all" ? "Everything that was done" : `What ${whoName} did`}</h2>

      <div className="ad-tools">
        <Search value={q} onChange={setQ} placeholder="Search actions, names or details" />
        {who !== "all" && (
          <button type="button" className="cd-btn ghost sm" onClick={() => setWho("all")}>
            Show everyone
          </button>
        )}
        <Tabs label="Kind of change" value={group} onChange={setGroup} tabs={GROUPS.map(([k, l]) => [k, l, k === "all" ? mine.length : mine.filter((e) => groupOf(e) === k).length])} />
      </div>

      {list.length ? (
        <>
          <div className="ad-table">
            <table className="stack">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Who</th>
                  <th>Action</th>
                  <th>Details</th>
                  <th className="r">Amount</th>
                </tr>
              </thead>
              <tbody>
                {items.map((e) => (
                  <tr key={e.id}>
                    <td className="ad-nowrap">{when(e.at)}</td>
                    <td>
                      <b>{e.byName}</b>
                      {e.role && <div className="mute small">{roleLabel(e.role)}</div>}
                    </td>
                    <td>
                      <span className={"ad-act " + groupOf(e)}>{e.action}</span>
                      <div className="mute small">{e.target?.label}</div>
                    </td>
                    <td>
                      <span className="mute small">{e.detail || "–"}</span>
                    </td>
                    <td className={"r ad-amt " + (e.amount == null ? "" : e.amount < 0 ? "neg" : "pos")}>
                      {e.amount == null ? "–" : (e.amount < 0 ? "−" : "+") + naira(Math.abs(e.amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pager}
        </>
      ) : (
        <p className="ad-empty">{mine.length ? "Nothing matches." : one ? "Nothing was done on this day." : "Nothing was done on these days."}</p>
      )}
    </div>
  );
}
