import { useState } from "react";
import { useStore } from "../context/StoreContext";
import { PERMS, ROLES } from "../lib/adminRoles";
import { shortDate } from "../lib/format";
import { AdminHead, ConfirmBtn, NoAccess, useAdmin } from "./parts";

/** Who can use the admin, and what each role is allowed to do. */
export function AdminTeam() {
  const { db, adminInvite, adminSetRole, adminRemoveMember, toast } = useStore();
  const { me, can } = useAdmin();
  const [f, setF] = useState({ name: "", email: "", role: "reviewer" });
  const run = (fn, msg) => {
    try {
      fn();
      if (msg) toast(msg);
      return true;
    } catch (e) {
      toast(e.message, "err");
      return false;
    }
  };
  const team = [...(db.team || [])].sort((a, b) => (a.status === b.status ? a.addedAt - b.addedAt : a.status === "active" ? -1 : 1));

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Team" title="Team">
        Everyone who can use the admin. Each person gets a role, and the role decides what they can change. Every change anyone makes is kept in the Audit log.
      </AdminHead>

      <div className="ad-table">
        <table className="stack">
          <thead>
            <tr>
              <th>Person</th>
              <th>Role</th>
              <th>Status</th>
              <th>Added</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {team.map((m) => {
              const self = m.id === me.id;
              return (
                <tr key={m.id}>
                  <td>
                    <span className="ad-person">
                      <span className="ad-ava sm" aria-hidden="true">
                        {(m.name || m.email || "?").slice(0, 1).toUpperCase()}
                      </span>
                      <span>
                        <b>{m.name || "Invited"}</b>
                        {self && <span className="ad-pill ok">you</span>}
                        <small>{m.email || "—"}</small>
                      </span>
                    </span>
                  </td>
                  <td>
                    {can("team") ? (
                      <select className="ad-select" value={m.role} aria-label={`Role for ${m.name || m.email}`} onChange={(e) => run(() => adminSetRole(m.id, e.target.value), "Role changed.")}>
                        {Object.entries(ROLES).map(([k, r]) => (
                          <option key={k} value={k}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      ROLES[m.role]?.label
                    )}
                  </td>
                  <td>{m.status === "active" ? <span className="ad-pill ok">Active</span> : <span className="ad-pill warn">Invite sent</span>}</td>
                  <td>{shortDate(m.addedAt)}</td>
                  <td className="r">
                    {can("team") && !self && (
                      <ConfirmBtn className="cd-btn sm danger" confirm="Remove – sure?" onConfirm={() => run(() => adminRemoveMember(m.id), `${m.name || m.email} removed.`)}>
                        Remove
                      </ConfirmBtn>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="ad-two">
        <form
          className="ad-panel"
          onSubmit={(e) => {
            e.preventDefault();
            if (run(() => adminInvite(f), `Invite added for ${f.email.trim()}.`)) setF({ name: "", email: "", role: f.role });
          }}
        >
          <h3>Invite someone</h3>
          <p>They'll get an email to set a password and turn on two-step login. Until the admin login is live, no email is sent; they're only added to this list.</p>
          {can("team") ? (
            <>
              <div className="ad-form">
                <label className="field">
                  <span>Name</span>
                  <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Ada Okafor" />
                </label>
                <label className="field">
                  <span>Work email</span>
                  <input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@createarn.com" />
                </label>
                <label className="field">
                  <span>Role</span>
                  <select className="ad-select" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
                    {Object.entries(ROLES).map(([k, r]) => (
                      <option key={k} value={k}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="ad-acts">
                <button className="cd-btn sm">Add to team</button>
              </div>
            </>
          ) : (
            <NoAccess>Only Owners can add people.</NoAccess>
          )}
        </form>

        <section className="ad-panel">
          <h3>What each role can do</h3>
          <div className="ad-matrix" role="table" aria-label="Role permissions">
            <div role="row" className="hd">
              <span role="columnheader" />
              {Object.values(ROLES).map((r) => (
                <span role="columnheader" key={r.label}>
                  {r.label}
                </span>
              ))}
            </div>
            {PERMS.map(([k, label]) => (
              <div role="row" key={k}>
                <span role="rowheader">{label}</span>
                {Object.entries(ROLES).map(([rk, r]) => (
                  <span role="cell" key={rk} className={r.can.includes(k) ? "yes" : "no"} aria-label={r.can.includes(k) ? "Yes" : "No"}>
                    {r.can.includes(k) ? "✓" : "–"}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <p>Everyone can see every page. Roles only limit what they can change.</p>
        </section>
      </div>
    </div>
  );
}
