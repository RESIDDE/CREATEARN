import { useState } from "react";
import { useStore } from "../context/StoreContext";
import { PAGES, isMain, pageLabel, pagesText } from "../lib/adminRoles";
import { shortDate } from "../lib/format";
import { GuardBtn, useGuard } from "./Guard";
import { AdminHead } from "./parts";

/** The pages an admin user can open, as tick boxes. */
function PagePicker({ value, onChange }) {
  const flip = (k) => onChange(PAGES.map(([p]) => p).filter((p) => (p === k ? !value.includes(p) : value.includes(p))));
  return (
    <div className="ad-pages" role="group" aria-label="Pages they can use">
      {PAGES.map(([k, label, note]) => (
        <label key={k} className={value.includes(k) ? "on" : ""}>
          <input type="checkbox" checked={value.includes(k)} onChange={() => flip(k)} />
          <span>
            <b>{label}</b>
            <small>{note}</small>
          </span>
        </label>
      ))}
    </div>
  );
}

/** Only the main admin gets this page: they add admin users and choose each one's pages. */
export function AdminTeam() {
  const { db, adminAddUser, adminSetPages, adminRemoveMember, toast } = useStore();
  const blank = { name: "", email: "", pages: [] };
  const [f, setF] = useState(blank);
  const [edit, setEdit] = useState(null); // { id, pages } while changing someone's pages
  const [guard, rules] = useGuard();
  const names = (pages) => pages.map(pageLabel).join(", ") || "None";
  const ticked = (pages) => {
    if (!pages.length) toast("Tick at least one page for them.", "err");
    return pages.length > 0;
  };
  const run = (fn, msg) => {
    try {
      fn();
      toast(msg);
      return true;
    } catch (e) {
      toast(e.message, "err");
      return false;
    }
  };
  const team = [...(db.team || [])].sort((a, b) => isMain(b) - isMain(a) || a.addedAt - b.addedAt);
  const editing = edit && team.find((m) => m.id === edit.id);

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Team" title="Team">
        You're the main admin: you have every page, and nobody can change or remove you. Add admin users here and tick the pages each one can use.
      </AdminHead>

      <div className="ad-table">
        <table className="stack">
          <thead>
            <tr>
              <th>Person</th>
              <th>Pages</th>
              <th>Status</th>
              <th>Added</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {team.map((m) => (
              <tr key={m.id}>
                <td>
                  <span className="ad-person">
                    <span className="ad-ava sm" aria-hidden="true">
                      {(m.name || m.email || "?").slice(0, 1).toUpperCase()}
                    </span>
                    <span>
                      <b>{m.name || m.email}</b>
                      {isMain(m) && <span className="ad-pill ok">Main admin</span>}
                      {m.name && <small>{m.email}</small>}
                    </span>
                  </span>
                </td>
                <td>{pagesText(m)}</td>
                <td>{m.status === "active" ? <span className="ad-pill ok">Active</span> : <span className="ad-pill warn">Not signed in yet</span>}</td>
                <td>{shortDate(m.addedAt)}</td>
                <td className="r">
                  {!isMain(m) && (
                    <span className="ad-acts">
                      <button type="button" className="cd-btn ghost sm" onClick={() => setEdit({ id: m.id, pages: m.pages || [] })}>
                        Change pages
                      </button>
                      <GuardBtn
                        rule="team-remove"
                        facts={[
                          ["Person", m.name || m.email],
                          ["Pages", pagesText(m)],
                        ]}
                        className="cd-btn sm danger"
                        onConfirm={() => run(() => adminRemoveMember(m.id), `${m.name || m.email} removed.`) && setEdit(null)}>
                        Remove
                      </GuardBtn>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <section className="ad-panel">
          <h3>Pages for {editing.name || editing.email}</h3>
          <PagePicker value={edit.pages} onChange={(pages) => setEdit({ ...edit, pages })} />
          <div className="ad-acts">
            <GuardBtn
              rule="team-pages"
              facts={[
                ["Person", editing.name || editing.email],
                ["Pages now", pagesText(editing)],
                ["Pages after", names(edit.pages)],
              ]}
              ready={() => ticked(edit.pages)}
              className="cd-btn sm"
              onConfirm={() => run(() => adminSetPages(edit.id, edit.pages), "Pages saved.") && setEdit(null)}
            >
              Save pages
            </GuardBtn>
            <button type="button" className="cd-btn ghost sm" onClick={() => setEdit(null)}>
              Cancel
            </button>
          </div>
        </section>
      )}

      <form
        className="ad-panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ticked(f.pages)) return;
          guard({
            rule: "team-add",
            facts: [
              ["Name", f.name.trim() || "–"],
              ["Email", f.email.trim()],
              ["Pages", names(f.pages)],
            ],
            run: () => run(() => adminAddUser(f), `${f.email.trim()} added. Tell them to sign in on this page.`) && setF(blank),
          });
        }}
      >
        <h3>Add an admin user</h3>
        <p>We don't email them when you add them. Send them this page's address; they type their email and get a sign-in link.</p>
        <div className="ad-form">
          <label className="field">
            <span>Name</span>
            <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Ada Okafor" />
          </label>
          <label className="field">
            <span>Email</span>
            <input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@example.com" />
          </label>
        </div>
        <PagePicker value={f.pages} onChange={(pages) => setF({ ...f, pages })} />
        <div className="ad-acts">
          <button className="cd-btn sm">Add admin user</button>
        </div>
      </form>
      {rules}
    </div>
  );
}
