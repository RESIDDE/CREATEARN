import { Fragment, useState } from "react";
import { useStore } from "../context/StoreContext";
import { CampaignChip } from "../components/Chips";
import { MoneyInput } from "../components/MoneyInput";
import { categoryLabel } from "../lib/categories";
import { compact, naira, shortDate } from "../lib/format";
import { campaignMoney } from "../lib/payouts";
import { businessRow, creatorRow } from "./adminData";
import { AdminHead, AdminVideoTable, ConfirmBtn, Search, Tabs, usePages } from "./parts";

const matches = (needle, ...xs) => !needle || xs.some((x) => (x || "").toLowerCase().includes(needle));

function SuspendBtn({ kind, x }) {
  const { adminSuspend, toast } = useStore();
  return x.suspended ? (
    <button
      type="button"
      className="cd-btn sm"
      onClick={() => {
        adminSuspend(kind, x.id, false);
        toast(`${x.name} is restored.`);
      }}
    >
      Restore account
    </button>
  ) : (
    <ConfirmBtn
      className="cd-btn sm danger"
      confirm={`Suspend ${x.name}?`}
      onConfirm={() => {
        adminSuspend(kind, x.id, true);
        toast(`${x.name} is suspended.`, "err");
      }}
    >
      Suspend
    </ConfirmBtn>
  );
}

/** Add or take money out of a business wallet, with a note that shows on their statement. */
function WalletAdjust({ b, balance }) {
  const { adminAdjustWallet, toast } = useStore();
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  const run = (sign) => {
    try {
      adminAdjustWallet(b.id, sign * amount, note.trim() || (sign > 0 ? "Credit from Createarn" : "Removed by Createarn"));
      toast(sign > 0 ? `${naira(amount)} added to ${b.name}'s wallet.` : `${naira(amount)} taken out of ${b.name}'s wallet.`);
      setAmount(0);
      setNote("");
    } catch (e) {
      toast(e.message, "err");
    }
  };
  return (
    <div className="ad-panel">
      <h3>Wallet · {naira(balance)}</h3>
      <p>The note shows on the business's wallet statement.</p>
      <div className="ad-inline">
        <MoneyInput value={amount} onChange={setAmount} aria-label="Amount" />
        <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note, e.g. Goodwill credit" aria-label="Note" />
      </div>
      <div className="ad-acts">
        <button type="button" className="cd-btn sm" disabled={!amount} onClick={() => run(1)}>
          Add to wallet
        </button>
        <ConfirmBtn className="cd-btn sm danger" disabled={!amount} confirm={`Take ${naira(amount)}?`} onConfirm={() => run(-1)}>
          Take out
        </ConfirmBtn>
      </div>
    </div>
  );
}

export function AdminBusinesses({ go }) {
  const { db } = useStore();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("all");
  const [open, setOpen] = useState(null);
  const needle = q.trim().toLowerCase();
  const rows = db.businesses
    .map((b) => businessRow(db, b))
    .filter((r) => (tab === "all" ? true : tab === "suspended" ? r.b.suspended : r.live > 0))
    .filter((r) => matches(needle, r.b.name, r.b.email, r.b.area));
  const [items, pager] = usePages(rows, 10, tab + needle);

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Businesses" title="Businesses">
        Every business, its wallet and its campaigns. Credit or debit a wallet, or suspend a business to hide all its gigs.
      </AdminHead>
      <div className="ad-tools">
        <Search value={q} onChange={setQ} placeholder="Search by name, email or area" />
        <Tabs
          label="Business filter"
          value={tab}
          onChange={setTab}
          tabs={[
            ["all", "All", db.businesses.length],
            ["live", "Running campaigns", db.businesses.filter((b) => db.campaigns.some((c) => c.businessId === b.id && c.status === "active")).length],
            ["suspended", "Suspended", db.businesses.filter((b) => b.suspended).length],
          ]}
        />
      </div>
      {rows.length ? (
        <>
          <div className="ad-table">
            <table className="stack">
              <thead>
                <tr>
                  <th>Business</th>
                  <th>Category</th>
                  <th className="r">Campaigns</th>
                  <th className="r">Funded</th>
                  <th className="r">Wallet</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => {
                  const on = open === r.b.id;
                  const toggle = () => setOpen(on ? null : r.b.id);
                  return (
                    <Fragment key={r.b.id}>
                      <tr className={"click" + (on ? " on" : "")} tabIndex={0} aria-expanded={on} onClick={toggle} onKeyDown={(e) => e.key === "Enter" && toggle()}>
                        <td>
                          <b>{r.b.name}</b>
                          {r.b.suspended && <span className="ad-pill bad">suspended</span>}
                          <div className="mute small">{[r.b.area, r.b.email].filter(Boolean).join(" · ")}</div>
                        </td>
                        <td>{categoryLabel(r.b.category)}</td>
                        <td className="r">
                          {r.camps.length}
                          {r.live > 0 && <span className="ad-pill ok">{r.live} live</span>}
                        </td>
                        <td className="r">{naira(r.funded)}</td>
                        <td className="r">{naira(r.balance)}</td>
                      </tr>
                      {on && (
                        <tr className="detail">
                          <td colSpan={5}>
                            <div className="ad-detail">
                              <dl className="ad-kv">
                                <div>
                                  <dt>Paid in with Paystack</dt>
                                  <dd>{naira(r.paidIn)}</dd>
                                </div>
                                <div>
                                  <dt>Refunds and credits</dt>
                                  <dd>{naira(r.credits)}</dd>
                                </div>
                                <div>
                                  <dt>Paid to creators</dt>
                                  <dd>{naira(r.spent)}</dd>
                                </div>
                                <div>
                                  <dt>Fees paid</dt>
                                  <dd>{naira(r.fees)}</dd>
                                </div>
                                <div>
                                  <dt>Phone</dt>
                                  <dd>{r.b.phone || "–"}</dd>
                                </div>
                              </dl>
                              {r.camps.length > 0 && (
                                <ul className="ad-feed">
                                  {r.camps.map((c) => (
                                    <li key={c.id}>
                                      <i className={c.status === "active" ? "ok" : c.status === "draft" ? "wait" : ""} aria-hidden="true" />
                                      <span>
                                        <button type="button" className="ad-link btnlike" onClick={() => go("a-campaign", { id: c.id })}>
                                          {c.title}
                                        </button>
                                        <small>{naira(campaignMoney(c, db.subs).left)} left in the pool</small>
                                      </span>
                                      <CampaignChip status={c.status} />
                                    </li>
                                  ))}
                                </ul>
                              )}
                              <WalletAdjust b={r.b} balance={r.balance} />
                              <div className="ad-acts">
                                <SuspendBtn kind="businesses" x={r.b} />
                                {!r.b.suspended && <span className="ad-note">Suspending hides all their gigs and locks them out.</span>}
                              </div>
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
      ) : (
        <p className="gf-none">No businesses match.</p>
      )}
    </div>
  );
}

export function AdminCreators() {
  const { db } = useStore();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("all");
  const [open, setOpen] = useState(null);
  const needle = q.trim().toLowerCase();
  const all = db.creators.map((cr) => creatorRow(db, cr));
  const rows = all
    .filter((r) => (tab === "all" ? true : tab === "suspended" ? r.cr.suspended : tab === "flagged" ? r.flagged > 0 : r.available > 0))
    .filter((r) => matches(needle, r.cr.name, r.cr.email, r.cr.state, ...Object.values(r.cr.accounts || {})))
    .sort((a, b) => b.lifetime - a.lifetime);
  const [items, pager] = usePages(rows, 10, tab + needle);

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Creators" title="Creators">
        Every creator, what they've earned and how their videos score. Suspend anyone gaming the system.
      </AdminHead>
      <div className="ad-tools">
        <Search value={q} onChange={setQ} placeholder="Search by name, email, state or handle" />
        <Tabs
          label="Creator filter"
          value={tab}
          onChange={setTab}
          tabs={[
            ["all", "All", all.length],
            ["ready", "Money to withdraw", all.filter((r) => r.available > 0).length],
            ["flagged", "Has flagged videos", all.filter((r) => r.flagged > 0).length],
            ["suspended", "Suspended", all.filter((r) => r.cr.suspended).length],
          ]}
        />
      </div>
      {rows.length ? (
        <>
          <div className="ad-table">
            <table className="stack">
              <thead>
                <tr>
                  <th>Creator</th>
                  <th>State</th>
                  <th className="r">Videos</th>
                  <th className="r">Verified views</th>
                  <th className="r">Earned</th>
                  <th className="r">On hold</th>
                  <th className="r">Can withdraw</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => {
                  const on = open === r.cr.id;
                  const toggle = () => setOpen(on ? null : r.cr.id);
                  const handles = Object.entries(r.cr.accounts || {}).filter(([, h]) => h);
                  return (
                    <Fragment key={r.cr.id}>
                      <tr className={"click" + (on ? " on" : "")} tabIndex={0} aria-expanded={on} onClick={toggle} onKeyDown={(e) => e.key === "Enter" && toggle()}>
                        <td>
                          <b>{r.cr.name}</b>
                          {r.cr.suspended && <span className="ad-pill bad">suspended</span>}
                          <div className="mute small">{handles.map(([p, h]) => `${h} (${p})`).join(" · ") || "No accounts linked"}</div>
                        </td>
                        <td>{r.cr.state || "–"}</td>
                        <td className="r">
                          {r.videos}
                          {r.flagged > 0 && <span className="ad-pill bad">{r.flagged} flagged</span>}
                        </td>
                        <td className="r">{compact(r.views)}</td>
                        <td className="r">{naira(r.lifetime)}</td>
                        <td className="r">{naira(r.held)}</td>
                        <td className="r">{naira(r.available)}</td>
                      </tr>
                      {on && (
                        <tr className="detail">
                          <td colSpan={7}>
                            <div className="ad-detail">
                              <dl className="ad-kv">
                                <div>
                                  <dt>Email</dt>
                                  <dd>{r.cr.email || "–"}</dd>
                                </div>
                                <div>
                                  <dt>Withdrawn</dt>
                                  <dd>{naira(r.withdrawn)}</dd>
                                </div>
                                <div>
                                  <dt>Bank</dt>
                                  <dd>{r.cr.bank ? `${r.cr.bank.bank} ····${String(r.cr.bank.accountNumber || "").slice(-4)}` : "Not added"}</dd>
                                </div>
                                <div>
                                  <dt>Next release</dt>
                                  <dd>{r.nextRelease ? shortDate(r.nextRelease) : "–"}</dd>
                                </div>
                              </dl>
                              <AdminVideoTable subs={r.subs.slice().sort((a, b) => b.submittedAt - a.submittedAt)} empty="No videos yet." />
                              <div className="ad-acts">
                                <SuspendBtn kind="creators" x={r.cr} />
                                {!r.cr.suspended && <span className="ad-note">Suspending locks them out. Payments on hold can still be reversed in their videos.</span>}
                              </div>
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
      ) : (
        <p className="gf-none">No creators match.</p>
      )}
    </div>
  );
}
