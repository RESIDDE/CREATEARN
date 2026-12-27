import { useEffect, useMemo, useState } from "react";
import { useStore } from "../context/StoreContext";
import { naira, shortDate } from "../lib/format";
import { ledger, platformTotals, revenue, riskyCreators } from "./adminData";
import { moneyIssues } from "./dayIssues";
import { DayBoard, ViewTabs, useDayView } from "./DayBoard";
import { AdminHead, ExportBtn, Search, Tabs, useAdmin, usePages } from "./parts";
import { GuardBtn } from "./Guard";
import { Kpi, MoneyChart, RevenueChart } from "./charts";

const TYPES = [
  ["all", "All"],
  ["topup", "Top-ups"],
  ["funding", "Campaign funding"],
  ["withdrawal", "Withdrawals"],
  ["refund", "Refunds"],
  ["adjust", "Adjustments"],
  ["failed", "Failed"],
];
const LABEL = { topup: "Top-up", funding: "Funding", withdrawal: "Withdrawal", refund: "Refund", adjust: "Adjustment", failed: "Failed transfer" };

/** The bank sent it back: put the money in the creator's wallet again. */
function MarkFailed({ l }) {
  const { adminFailWithdrawal, toast } = useStore();
  const { can } = useAdmin();
  if (l.type !== "withdrawal" || !can("money")) return null;
  return (
    <GuardBtn
      rule="withdrawal-failed"
      facts={[
        ["Creator", l.who],
        ["Amount", naira(-l.amount)],
        ["Reference", l.ref || "–"],
      ]}
      onConfirm={() => {
        adminFailWithdrawal(l.id);
        toast(`${naira(-l.amount)} is back in ${l.who}'s wallet.`);
      }}
    >
      Mark failed
    </GuardBtn>
  );
}

/** What went in and out on the days picked. */
const inAndOut = (list) => {
  const sum = (test) => list.filter((x) => test(x.row)).reduce((a, x) => a + Math.abs(x.amount), 0);
  // Moving wallet money into a campaign isn't new money.
  return `${naira(sum((l) => l.type === "topup" || (l.type === "funding" && l.source !== "wallet")))} paid in by businesses · ${naira(sum((l) => l.type === "withdrawal"))} withdrawn by creators`;
};

/** One movement, opened from the day view. */
function MoneyDetail({ l }) {
  const { db } = useStore();
  const bank = l.withdrawal && db.creators.find((c) => c.id === l.withdrawal.creatorId)?.bank;
  return (
    <>
      <dl className="ad-kv">
        <div>
          <dt>Type</dt>
          <dd>{LABEL[l.type]}</dd>
        </div>
        <div>
          <dt>Amount</dt>
          <dd>{naira(Math.abs(l.amount))}</dd>
        </div>
        <div>
          <dt>Reference</dt>
          <dd>{l.ref || "–"}</dd>
        </div>
        {l.withdrawal && (
          <div>
            <dt>Bank</dt>
            <dd>{bank ? `${bank.bank} ····${String(bank.accountNumber || "").slice(-4)}` : "Not added"}</dd>
          </div>
        )}
      </dl>
      <MarkFailed l={l} />
    </>
  );
}

/** Every naira that moved on the platform. */
export function AdminMoney({ go, params = {} }) {
  const { db } = useStore();
  const t = platformTotals(db);
  const rev = revenue(db);
  const vsLast = rev.lastMonth ? Math.round(((rev.thisMonth - rev.lastMonth) / rev.lastMonth) * 100) : null;
  const monthName = new Date().toLocaleDateString("en-NG", { month: "long" });
  const [view, setView] = useDayView(params);
  const all = useMemo(() => ledger(db), [db]);
  const issues = useMemo(() => {
    const doubts = db.creators.filter((c) => c.suspended || c.standing).map((c) => c.id);
    return moneyIssues(db, all, new Set([...doubts, ...riskyCreators(db).map((r) => r.cr.id)]));
  }, [db, all]);
  const [type, setType] = useState("all");
  const [q, setQ] = useState(params.q || "");
  useEffect(() => {
    if (params.q != null) setQ(params.q);
  }, [params.q]);
  const needle = q.trim().toLowerCase();
  const list = all.filter((l) => type === "all" || l.type === type).filter((l) => !needle || [l.who, l.what, l.ref].some((x) => (x || "").toLowerCase().includes(needle)));
  const [items, pager] = usePages(list, 15, type + needle);

  return (
    <div className="cd-page ad-page">
      <AdminHead
        label="Admin · Money"
        title="Money"
        actions={
          view === "all" && <ExportBtn
            filename={`createarn-money-${new Date().toISOString().slice(0, 10)}.csv`}
            rows={list}
            cols={[
              ["Date", (l) => new Date(l.at).toISOString()],
              ["Type", (l) => LABEL[l.type]],
              ["Who", (l) => l.who],
              ["What", (l) => l.what],
              ["Reference", (l) => l.ref || ""],
              ["Amount (NGN)", (l) => Math.round(l.amount)],
            ]}
          />
        }
      >
        {view === "days"
          ? "Money in and out each day, with the failed transfers and withdrawals someone needs to check."
          : "What Createarn has earned, the money it's holding for businesses and creators, and every top-up, funding, refund and withdrawal."}
      </AdminHead>
      <ViewTabs view={view} setView={setView} all={["Totals and all movements"]} />
      {view === "days" ? (
        <DayBoard page="money" noun="Who" issues={issues} search="Search by name or reference" sum={inAndOut} detail={(x) => <MoneyDetail l={x.row} />} />
      ) : (
      <>
      <section className="ad-rev" aria-labelledby="rev-h">
        <div className="ad-rev-hero">
          <span className="ad-rev-label" id="rev-h">
            Createarn revenue so far
          </span>
          <b>{naira(rev.net)}</b>
          <p>
            Service fees kept from {naira(t.funded)} funded into campaigns · {rev.takeRate.toFixed(1)}% on average. Before Paystack charges and VAT.
          </p>
        </div>
        <div className="ad-kpis">
          <Kpi
            label={`This month (${monthName})`}
            value={naira(rev.thisMonth)}
            note={vsLast == null ? `${naira(rev.lastMonth)} last month` : `${vsLast >= 0 ? "▲" : "▼"} ${Math.abs(vsLast)}% vs last month (${naira(rev.lastMonth)})`}
            tone={vsLast == null ? "" : vsLast >= 0 ? "up" : "down"}
          />
          <Kpi label="Last 30 days" value={naira(rev.last30)} note="Fees on money funded in the last 30 days" />
          <Kpi label="Fees charged" value={naira(rev.gross)} note="Before refunds" />
          <Kpi label="Fees refunded" value={naira(rev.refundedFees)} note="Given back when campaigns ended early" />
        </div>
        <div className="ad-row a">
          <RevenueChart events={rev.events} />
          <section className="ad-card">
            <div className="ad-card-head">
              <div>
                <h2>Revenue by business</h2>
                <p>Who Createarn earns the most from</p>
              </div>
            </div>
            {rev.byBusiness.length ? (
              <ol className="ad-rank">
                {rev.byBusiness.slice(0, 6).map((r) => (
                  <li key={r.b.id}>
                    <button type="button" onClick={() => go("businesses", { q: r.b.name, open: r.b.id })}>
                      <span className="ad-rank-main">
                        <b>{r.b.name}</b>
                        <small>
                          {r.campaigns} funded campaign{r.campaigns === 1 ? "" : "s"}
                        </small>
                        <span className="ad-meter" aria-hidden="true">
                          <span style={{ width: (rev.net ? Math.round((r.amount / rev.net) * 100) : 0) + "%" }} />
                        </span>
                      </span>
                      <span className="ad-rank-val">
                        {naira(r.amount)}
                        <small>{rev.net ? Math.round((r.amount / rev.net) * 100) : 0}% of revenue</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="ad-empty">No revenue yet. Fees come in when businesses fund campaigns.</p>
            )}
          </section>
        </div>
      </section>

      <h2 className="ad-section">Money Createarn is holding</h2>
      <div className="ad-kpis">
        <Kpi label="In business wallets" value={naira(t.wallets)} note="Not yet in a campaign" />
        <Kpi label="In campaign pools" value={naira(t.inPools)} note="Waiting for views" />
        <Kpi label="Set aside for creators" value={naira(t.held)} note="Paid once 7 days of views are counted" tone="warn" />
        <Kpi label="Refunded to businesses" value={naira(t.refunds)} note="Unspent budgets sent back to wallets" />
      </div>
      <MoneyChart db={db} />
      <h2 className="ad-section">Every money movement</h2>
      <div className="ad-tools">
        <Search value={q} onChange={setQ} placeholder="Search by name, campaign or reference" />
        <Tabs label="Money type" value={type} onChange={setType} tabs={TYPES.map(([k, l]) => [k, l, k === "all" ? all.length : all.filter((x) => x.type === k).length])} />
      </div>
      {list.length ? (
        <>
          <div className="ad-table">
            <table className="stack">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Who</th>
                  <th>What</th>
                  <th>Reference</th>
                  <th className="r">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((l) => (
                  <tr key={l.type + l.id}>
                    <td>{shortDate(l.at)}</td>
                    <td>
                      <b>{l.who}</b>
                    </td>
                    <td>
                      {l.what}
                      <div className="mute small">{LABEL[l.type]}</div>
                    </td>
                    <td className="mute small">{l.ref || "–"}</td>
                    <td className={"r ad-amt " + (l.type === "failed" ? "" : l.amount < 0 ? "neg" : "pos")}>
                      {l.amount < 0 ? "−" : "+"}
                      {naira(Math.abs(l.amount))}
                    </td>
                    <td className="r">
                      <MarkFailed l={l} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pager}
        </>
      ) : (
        <p className="gf-none">Nothing here.</p>
      )}
      </>
      )}
    </div>
  );
}
