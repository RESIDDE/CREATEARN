import { EditList } from "../components/EditHistory";
import { editsFor } from "../lib/edits";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useStore } from "../context/StoreContext";
import { CampaignChip } from "../components/Chips";
import { MoneyInput } from "../components/MoneyInput";
import { categoryLabel } from "../lib/categories";
import { compact, naira, realEmail, shortDate } from "../lib/format";
import { campaignMoney } from "../lib/payouts";
import { businessRow, creatorRow } from "./adminData";
import { businessIssues, creatorIssues } from "./dayIssues";
import { GuardBtn } from "./Guard";
import { DayBoard, ViewTabs, useDayView } from "./DayBoard";
import { AccountCheck } from "./AccountCheck";
import { RiskPill, StandingPill } from "./creatorBits";
import { AdminHead, AdminVideoTable, ExportBtn, NoAccess, Search, Tabs, useAdmin, usePages } from "./parts";

const matches = (needle, ...xs) => !needle || xs.some((x) => (x || "").toLowerCase().includes(needle));

function SuspendBtn({ kind, x }) {
  const { adminSuspend, toast } = useStore();
  const { can } = useAdmin();
  if (!can(kind)) return <NoAccess>You can't suspend accounts.</NoAccess>;
  const facts = [[kind === "creators" ? "Creator" : "Business", x.name]];
  return x.suspended ? (
    <GuardBtn
      rule="account-restore"
      facts={facts}
      className="cd-btn sm"
      onConfirm={() => {
        adminSuspend(kind, x.id, false);
        toast(`${x.name} is restored.`);
      }}
    >
      Restore account
    </GuardBtn>
  ) : (
    <GuardBtn
      rule={kind === "creators" ? "creator-suspend" : "business-suspend"}
      facts={facts}
      className="cd-btn sm danger"
      onConfirm={() => {
        adminSuspend(kind, x.id, true);
        toast(`${x.name} is suspended.`, "err");
      }}
    >
      Suspend
    </GuardBtn>
  );
}

/** Add or take money out of a business wallet, with a note that shows on their statement. */
function WalletAdjust({ b, balance }) {
  const { adminAdjustWallet, toast } = useStore();
  const { can } = useAdmin();
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  const noteFor = (sign) => note.trim() || (sign > 0 ? "Credit from Createarn" : "Removed by Createarn");
  const facts = (sign) => [
    ["Business", b.name],
    ["Amount", naira(amount)],
    ["Wallet after", naira(balance + sign * amount)],
    ["The note they'll see", noteFor(sign)],
  ];
  const run = (sign) => {
    try {
      adminAdjustWallet(b.id, sign * amount, noteFor(sign));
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
      {!can("money") ? (
        <NoAccess>You need the Money page to change wallets.</NoAccess>
      ) : (
        <>
      <div className="ad-inline">
        <MoneyInput value={amount} onChange={setAmount} aria-label="Amount" />
        <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note, e.g. Goodwill credit" aria-label="Note" />
      </div>
      <div className="ad-acts">
        <GuardBtn rule="wallet-add" facts={facts(1)} go={`Add ${naira(amount)}`} className="cd-btn sm" disabled={!amount} onConfirm={() => run(1)}>
          Add to wallet
        </GuardBtn>
        <GuardBtn
          rule="wallet-take"
          facts={facts(-1)}
          go={`Take out ${naira(amount)}`}
          className="cd-btn sm danger"
          disabled={!amount}
          ready={() => {
            if (amount > balance) toast(`The wallet only has ${naira(balance)}.`, "err");
            return amount <= balance;
          }}
          onConfirm={() => run(-1)}
        >
          Take out
        </GuardBtn>
      </div>
        </>
      )}
    </div>
  );
}

/** Search results open a row: params.q fills the search box, params.open expands that row. */
function useJump(params, setQ, setTab, setOpen) {
  useEffect(() => {
    if (params?.tab) setTab(params.tab);
    if (params?.q != null) setQ(params.q);
    if (params?.open) {
      setTab("all");
      setOpen(params.open);
    }
  }, [params?.q, params?.open, params?.tab]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** A business's money, campaigns, wallet and account controls. */
function BusinessDetail({ r, go }) {
  const { db } = useStore();
  const edits = editsFor(db, "business", r.b.id);
  return (
    <>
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
      {edits.length > 0 && (
        <details>
          <summary>Profile edits ({edits.length})</summary>
          <EditList edits={edits} />
        </details>
      )}
      <WalletAdjust b={r.b} balance={r.balance} />
      <div className="ad-acts">
        <SuspendBtn kind="businesses" x={r.b} />
        {!r.b.suspended && <span className="ad-note">Suspending hides all their gigs and locks them out.</span>}
      </div>
    </>
  );
}

export function AdminBusinesses({ go, params }) {
  const { db } = useStore();
  const [q, setQ] = useState(params?.q || "");
  const [tab, setTab] = useState("all");
  const [open, setOpen] = useState(params?.open || null);
  useJump(params, setQ, setTab, setOpen);
  const needle = q.trim().toLowerCase();
  const [view, setView] = useDayView(params);
  const all = useMemo(() => db.businesses.map((b) => businessRow(db, b)), [db]);
  const issues = useMemo(() => all.flatMap((r) => businessIssues(db, r)), [all, db]);
  const rows = all
    .filter((r) => (tab === "all" ? true : tab === "suspended" ? r.b.suspended : r.live > 0))
    .filter((r) => matches(needle, r.b.name, r.b.email, r.b.area));
  const [items, pager] = usePages(rows, 10, tab + needle);

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Businesses" title="Businesses">
        {view === "days"
          ? "What came up with businesses each day: videos they left unanswered, money sitting in wallets, and new ones who haven't started."
          : "Every business, its wallet and its campaigns. Credit or debit a wallet, or suspend a business to hide all its gigs."}
      </AdminHead>
      <ViewTabs view={view} setView={setView} all={["All businesses", all.length]} />
      {view === "days" ? (
        <DayBoard page="businesses" noun="Business" issues={issues} search="Search by business" detail={(x) => <BusinessDetail r={x.row} go={go} />} />
      ) : (
      <>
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
                              <BusinessDetail r={r} go={go} />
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
      </>
      )}
    </div>
  );
}

/** Contact, location and bank of a creator, as quiet pairs. */
function CreatorFacts({ r }) {
  return (
    <dl className="ad-kv">
      <div>
        <dt>Email</dt>
        <dd>{realEmail(r.cr.email) || (r.cr.email ? "None, logs in with TikTok" : "–")}</dd>
      </div>
      <div>
        <dt>Location</dt>
        <dd>{r.cr.state || r.cr.city || "–"}</dd>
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
  );
}

export function AdminCreators({ params }) {
  const { db } = useStore();
  const [q, setQ] = useState(params?.q || "");
  const [tab, setTab] = useState(params?.tab || "all");
  const [open, setOpen] = useState(params?.open || null);
  useJump(params, setQ, setTab, setOpen);
  const [view, setView] = useDayView(params);
  const needle = q.trim().toLowerCase();
  const all = useMemo(() => db.creators.map((cr) => creatorRow(db, cr)), [db]);
  const issues = useMemo(() => all.flatMap((r) => creatorIssues(db, r)), [all, db]);
  const TABS = [
    ["all", "All", () => true],
    ["look", "Needs a look", (r) => r.look],
    ["watch", "Flagged", (r) => r.cr.standing === "flagged" && !r.cr.suspended],
    ["restricted", "Restricted", (r) => r.cr.standing === "restricted" && !r.cr.suspended],
    ["suspended", "Suspended", (r) => r.cr.suspended],
    ["ready", "Money to withdraw", (r) => r.available > 0],
  ];
  const test = (TABS.find(([k]) => k === tab) || TABS[0])[2];
  const rows = all
    .filter(test)
    .filter((r) => matches(needle, r.cr.name, r.cr.email, r.cr.state, ...Object.values(r.cr.accounts || {})))
    .sort((a, b) => (tab === "look" ? b.risk.score - a.risk.score : b.lifetime - a.lifetime));
  const [items, pager] = usePages(rows, 10, tab + needle);

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Creators" title="Creators">
        {view === "days"
          ? "What came up with creators each day: videos to decide, flagged videos, risky accounts and failed transfers. Clear today's, or go back to any other day."
          : "Every creator, what they've earned, and an account check for bought followers, views or likes. Flag, restrict or suspend anyone gaming the system."}
      </AdminHead>
      <ViewTabs view={view} setView={setView} all={["All creators", all.length]} />
      {view === "days" ? (
        <DayBoard
          page="creators"
          noun="Creator"
          issues={issues}
          search="Search by creator or campaign"
          detail={({ row: r }) => (
            <>
              <CreatorFacts r={r} />
              <AccountCheck cr={r.cr} risk={r.risk} />
            </>
          )}
        />
      ) : (
      <>
      <div className="ad-tools">
        <Search value={q} onChange={setQ} placeholder="Search by name, email, state or handle" />
        <Tabs
          label="Creator filter"
          value={tab}
          onChange={setTab}
          tabs={TABS.map(([k, l, t]) => [k, l, all.filter(t).length])}
        />
      </div>
      {rows.length ? (
        <>
          <div className="ad-table">
            <table className="stack">
              <thead>
                <tr>
                  <th>Creator</th>
                  <th>Risk</th>
                  <th className="r">Videos</th>
                  <th className="r">Verified views</th>
                  <th className="r">Earned</th>
                  <th className="r">Being counted</th>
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
                          <StandingPill cr={r.cr} />
                          {r.look && <span className="ad-pill warn">needs a look</span>}
                          <div className="mute small">{handles.map(([p, h]) => `${h} (${p})`).join(" · ") || "No accounts linked"}</div>
                        </td>
                        <td>
                          <RiskPill risk={r.risk} />
                        </td>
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
                              <CreatorFacts r={r} />
                              <AccountCheck cr={r.cr} risk={r.risk} />
                              <AdminVideoTable subs={r.subs.slice().sort((a, b) => b.submittedAt - a.submittedAt)} empty="No videos yet." />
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
      </>
      )}
    </div>
  );
}
