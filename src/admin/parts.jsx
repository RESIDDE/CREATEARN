import { Fragment, useEffect, useState } from "react";
import { Reasons } from "../components/Reasons";
import { SubChip } from "../components/Chips";
import { compact, naira, round1, shortDate } from "../lib/format";
import { payFor } from "../lib/payouts";
import { useStore } from "../context/StoreContext";
import "../creators/dash.css";
import "./admin.css";

export { CreatorHead as AdminHead } from "../creators/GigBoard";

/** Search box in the app's pill style. */
export function Search({ value, onChange, placeholder }) {
  return (
    <label className="gf-search ad-search">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

/** A row of lime chips, one picked. tabs: [[key, label, count?]] */
export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div className="gf-cats ad-tabs" role="tablist" aria-label={label}>
      {tabs.map(([k, l, n]) => (
        <button type="button" role="tab" aria-selected={value === k} key={k} className={"gf-cat" + (value === k ? " on" : "")} onClick={() => onChange(k)}>
          {l} {n != null && <small>{n}</small>}
        </button>
      ))}
    </div>
  );
}

/** Slice a list into pages; returns [pageItems, pagerElement]. */
export function usePages(list, per = 10, resetKey) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [resetKey]);
  const pages = Math.max(1, Math.ceil(list.length / per));
  const p = Math.min(page, pages);
  const items = list.slice((p - 1) * per, p * per);
  const pager =
    pages > 1 ? (
      <nav className="gf-pages" aria-label="Pages">
        <button type="button" className="gf-pg" onClick={() => setPage(p - 1)} disabled={p === 1} aria-label="Previous page">
          ←
        </button>
        {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
          <button type="button" key={n} className={"gf-pg" + (n === p ? " on" : "")} aria-current={n === p ? "page" : undefined} onClick={() => setPage(n)}>
            {n}
          </button>
        ))}
        <button type="button" className="gf-pg" onClick={() => setPage(p + 1)} disabled={p === pages} aria-label="Next page">
          →
        </button>
        <span className="gf-range">
          {(p - 1) * per + 1}–{Math.min(p * per, list.length)} of {list.length}
        </span>
      </nav>
    ) : null;
  return [items, pager];
}

/** A button that asks "sure?" on the first tap for actions that are hard to undo. */
export function ConfirmBtn({ children, confirm = "Tap again to confirm", onConfirm, className = "cd-btn ghost sm", disabled }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      className={className + (armed ? " ad-armed" : "")}
      disabled={disabled}
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onConfirm();
      }}
    >
      {armed ? confirm : children}
    </button>
  );
}

/** Admin actions for one video, depending on where it stands. */
export function VideoActions({ s }) {
  const { db, adminVideo, toast } = useStore();
  const c = db.campaigns.find((x) => x.id === s.campaignId);
  const held = s.status === "paid" && s.releaseAt > Date.now();
  const would = c ? payFor(c, db.subs, s.creatorId, s.check.payableViews, s.id) : 0;
  const run = (action, msg, tone) => {
    try {
      adminVideo(s.id, action);
      toast(msg, tone);
    } catch (e) {
      toast(e.message, "err");
    }
  };
  return (
    <div className="ad-acts">
      {s.status !== "paid" && (
        <button type="button" className="cd-btn sm" onClick={() => run("approve", `Approved – ${naira(would)} to ${creatorName(db, s)} (7-day hold).`)}>
          {s.status === "review" ? "Approve" : "Approve anyway"} · pay {naira(would)}
        </button>
      )}
      {s.status === "review" && (
        <ConfirmBtn onConfirm={() => run("reject", "Rejected – no payout.", "err")} confirm="Reject – sure?">
          Reject
        </ConfirmBtn>
      )}
      {held && (
        <>
          <button type="button" className="cd-btn ghost sm" onClick={() => run("release", "Hold ended – the creator can withdraw it now.")}>
            Release hold now
          </button>
          <ConfirmBtn onConfirm={() => run("reverse", `Payment of ${naira(s.pay)} reversed.`, "err")} confirm={`Take back ${naira(s.pay)}?`}>
            Reverse payment
          </ConfirmBtn>
        </>
      )}
      {s.status === "paid" && !held && <span className="ad-note">Paid and released – the creator can withdraw it.</span>}
      <a className="ad-link" href={s.url} target="_blank" rel="noreferrer">
        Open video ↗
      </a>
    </div>
  );
}

const creatorName = (db, s) => db.creators.find((c) => c.id === s.creatorId)?.name || "the creator";

/** Every video in a list, each row opening into its check and the admin's actions. */
export function AdminVideoTable({ subs, showCampaign = true, empty = "No videos here." }) {
  const { db } = useStore();
  const [open, setOpen] = useState(null);
  const [items, pager] = usePages(subs, 12, subs.length);
  if (!subs.length) return <p className="gf-none">{empty}</p>;
  const cols = showCampaign ? 8 : 7;
  return (
    <>
      <div className="ad-table">
        <table className="stack">
          <thead>
            <tr>
              <th>Creator</th>
              {showCampaign && <th>Campaign</th>}
              <th>Video</th>
              <th className="r">Views</th>
              <th className="r">In Nigeria</th>
              <th className="r">Score</th>
              <th>Status</th>
              <th className="r">Paid</th>
            </tr>
          </thead>
          <tbody>
            {items.map((s) => {
              const cr = db.creators.find((c) => c.id === s.creatorId);
              const c = db.campaigns.find((x) => x.id === s.campaignId);
              const on = open === s.id;
              return (
                <Fragment key={s.id}>
                  <tr className={"click" + (on ? " on" : "")} tabIndex={0} aria-expanded={on} onClick={() => setOpen(on ? null : s.id)} onKeyDown={(e) => e.key === "Enter" && setOpen(on ? null : s.id)}>
                    <td>
                      <b>{cr?.name}</b>
                      {cr?.suspended && <span className="ad-pill bad">suspended</span>}
                    </td>
                    {showCampaign && <td>{c?.title}</td>}
                    <td>
                      {s.platform}
                      <div className="mute small">{shortDate(s.submittedAt)}</div>
                    </td>
                    <td className="r">{compact(s.stats.views)}</td>
                    <td className="r">{s.stats.ng == null ? "n/a" : s.stats.ng + "%"}</td>
                    <td className="r">{s.check.score}</td>
                    <td>
                      <SubChip sub={s} />
                    </td>
                    <td className="r">{naira(s.pay)}</td>
                  </tr>
                  {on && (
                    <tr className="detail">
                      <td colSpan={cols}>
                        <div className="ad-detail">
                          <div className="mini-stats">
                            <span>
                              <b>{round1(s.check.engagement)}%</b> engagement
                            </span>
                            {s.stats.watch != null && (
                              <span>
                                <b>{s.stats.watch}s</b> of {s.stats.length}s watched
                              </span>
                            )}
                            {s.stats.peak != null && (
                              <span>
                                <b>{s.stats.peak}%</b> in the busiest hour
                              </span>
                            )}
                            {s.stats.source === "tiktok" && <span>Numbers from TikTok</span>}
                          </div>
                          <Reasons why={s.check.why} />
                          <VideoActions s={s} />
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
