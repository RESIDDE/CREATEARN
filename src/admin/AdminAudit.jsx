import { useState } from "react";
import { useStore } from "../context/StoreContext";
import { roleLabel } from "../lib/adminRoles";
import { naira } from "../lib/format";
import { AdminHead, ExportBtn, Search, Tabs, usePages } from "./parts";

const groupOf = (e) => {
  const t = e.target?.type;
  if (t === "video") return "videos";
  if (t === "campaign") return "campaigns";
  if (t === "issue") return "issues";
  if (t === "member" || t === "settings") return "team";
  if (/wallet|transfer/i.test(e.action)) return "money";
  return "accounts";
};
const GROUPS = [
  ["all", "Everything"],
  ["videos", "Videos"],
  ["campaigns", "Campaigns"],
  ["money", "Money"],
  ["accounts", "Accounts"],
  ["issues", "Marked as done"],
  ["team", "Team & settings"],
];
const when = (t) => new Date(t).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Every change any admin made, newest first. Nothing in here can be edited or deleted. */
export function AdminAudit() {
  const { db } = useStore();
  const all = db.audit || [];
  const [group, setGroup] = useState("all");
  const [who, setWho] = useState("all");
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const people = [...new Map(all.map((e) => [e.by || "?", e.byName])).entries()];
  const list = all
    .filter((e) => group === "all" || groupOf(e) === group)
    .filter((e) => who === "all" || (e.by || "?") === who)
    .filter((e) => !needle || [e.action, e.target?.label, e.detail, e.byName].some((x) => (x || "").toLowerCase().includes(needle)));
  const [items, pager] = usePages(list, 20, group + who + needle);

  return (
    <div className="cd-page ad-page">
      <AdminHead
        label="Admin · Audit log"
        title="Audit log"
        actions={
          <ExportBtn
            filename={`createarn-audit-${new Date().toISOString().slice(0, 10)}.csv`}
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
        Every approval, refund, suspension, wallet change, settings change and team change, with who did it and when. Entries can't be edited or deleted.
      </AdminHead>

      <div className="ad-tools">
        <Search value={q} onChange={setQ} placeholder="Search actions, names or details" />
        {people.length > 1 && (
          <select className="ad-select" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Filter by person">
            <option value="all">Everyone</option>
            {people.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
        <Tabs label="Kind of change" value={group} onChange={setGroup} tabs={GROUPS.map(([k, l]) => [k, l, k === "all" ? all.length : all.filter((e) => groupOf(e) === k).length])} />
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
                    <td className="mute small">{e.detail || "–"}</td>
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
        <p className="ad-empty">{all.length ? "Nothing matches." : "No admin actions yet. Approve a video, change a setting or add a team member, and it shows up here."}</p>
      )}
    </div>
  );
}
