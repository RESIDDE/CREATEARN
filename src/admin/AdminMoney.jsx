import { useState } from "react";
import { useStore } from "../context/StoreContext";
import { StatCard } from "../creators/StatCard";
import { naira, shortDate } from "../lib/format";
import { ledger, platformTotals } from "./adminData";
import { AdminHead, ConfirmBtn, Search, Tabs, usePages } from "./parts";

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

/** Every naira that moved on the platform. */
export function AdminMoney() {
  const { db, adminFailWithdrawal, toast } = useStore();
  const t = platformTotals(db);
  const all = ledger(db);
  const [type, setType] = useState("all");
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const list = all.filter((l) => type === "all" || l.type === type).filter((l) => !needle || [l.who, l.what, l.ref].some((x) => (x || "").toLowerCase().includes(needle)));
  const [items, pager] = usePages(list, 15, type + needle);

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Money" title="Money">
        Every top-up, campaign funding, refund and withdrawal. Mark a bank transfer as failed to put the money back in the creator's wallet.
      </AdminHead>
      <div className="ad-stats">
        <StatCard
          title="Held by Createarn"
          stats={[
            { label: "In business wallets", value: naira(t.wallets), note: "Not yet in a campaign" },
            { label: "In campaign pools", value: naira(t.inPools), note: "Waiting for views" },
          ]}
          pct={t.funded ? (t.inPools / t.funded) * 100 : 0}
          ringLabel="unspent"
        />
        <StatCard
          tone="violet"
          title="Owed to creators"
          stats={[
            { label: "On hold", value: naira(t.held), note: "7-day check" },
            { label: "Refunded", value: naira(t.refunds), note: "Back to businesses" },
          ]}
          pct={t.paidOut ? (t.held / t.paidOut) * 100 : 0}
          ringLabel="on hold"
        />
      </div>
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
                      {l.type === "withdrawal" && (
                        <ConfirmBtn
                          className="cd-btn sm ghost"
                          confirm="Mark failed?"
                          onConfirm={() => {
                            adminFailWithdrawal(l.id);
                            toast(`${naira(-l.amount)} is back in ${l.who}'s wallet.`);
                          }}
                        >
                          Mark failed
                        </ConfirmBtn>
                      )}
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
    </div>
  );
}
