import { useStore } from "../context/StoreContext";
import { roleLabel } from "../lib/adminRoles";
import { shortDate } from "../lib/format";
import { dayKey } from "./dayIssues";

export const isLogin = (e) => e.target?.type === "login";
const clock = (t) => new Date(t).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });
const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Everyone on the team and what they did in `entries` (audit log entries of the days picked). Busiest first. */
export function teamOn(db, entries) {
  const people = new Map(db.team.filter((m) => m.status === "active").map((m) => [m.id, { id: m.id, name: m.name || m.email, role: m.role, logins: [], acts: [] }]));
  for (const e of [...entries].sort((a, b) => a.at - b.at)) {
    const id = e.by || "?";
    if (!people.has(id)) people.set(id, { id, name: e.byName || "Admin", role: e.role, logins: [], acts: [] }); // since removed, or we can't see the team
    people.get(id)[isLogin(e) ? "logins" : "acts"].push(e);
  }
  return [...people.values()].map((p) => ({ ...p, came: p.logins.length + p.acts.length > 0 })).sort((a, b) => b.acts.length - a.acts.length || b.came - a.came || a.name.localeCompare(b.name));
}

/** When they came in: "Logged in 9:02 and 14:10", or the days they were in when several are picked. */
function cameIn(p, one) {
  if (!p.came) return "Didn't log in";
  if (!one) return `In on ${plural(new Set([...p.logins, ...p.acts].map((e) => dayKey(e.at))).size, "day")}`;
  const times = p.logins.filter((e) => e.action === "Logged in").map((e) => clock(e.at));
  if (times.length) return `Logged in ${times.length > 3 ? `${times.length} times, first at ${times[0]}` : times.join(" and ")}`;
  return p.logins.length ? `Opened the admin ${clock(p.logins[0].at)}, already logged in` : "Already logged in";
}

/** One card for each person: when they came in, how much they did and what. Pressing one picks them. */
export function TeamCards({ entries, one = true, who, onPick }) {
  const { db } = useStore();
  return (
    <ul className="ad-team-day">
      {teamOn(db, entries).map((p) => {
        const kinds = Object.entries(p.acts.reduce((m, e) => ({ ...m, [e.action]: (m[e.action] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
        const last = p.acts[p.acts.length - 1];
        return (
          <li key={p.id}>
            <button type="button" className={(p.came ? "" : "off") + (who === p.id ? " on" : "")} aria-pressed={who === p.id} onClick={() => onPick(p.id)}>
              <span className="ad-team-day-who">
                <span className="ad-ava sm" aria-hidden="true">
                  {p.name.slice(0, 1).toUpperCase()}
                </span>
                <span>
                  <b>{p.name}</b>
                  <small>{roleLabel(p.role)}</small>
                </span>
              </span>
              <span className="ad-team-day-in">
                <i className={p.came ? "ok" : ""} aria-hidden="true" />
                {cameIn(p, one)}
              </span>
              <span className="ad-team-day-n">
                {p.acts.length ? plural(p.acts.length, "action") : p.came ? "No actions" : "–"}
                {last && <small>last {one ? `at ${clock(last.at)}` : `on ${shortDate(last.at)}`}</small>}
              </span>
              {kinds.length > 0 && (
                <span className="ad-team-day-did">
                  {kinds.slice(0, 4).map(([k, n]) => (
                    <span key={k}>
                      {k} <b>{n}</b>
                    </span>
                  ))}
                  {kinds.length > 4 && <span>+{kinds.length - 4} more</span>}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
