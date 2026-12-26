import { APPROVAL_HOURS, countEnds, extraWaiting, teamLate, teamSince, timeLeft, withAdmin } from "../lib/approvals";
import { Fragment, useEffect, useState } from "react";
import { BriefThen } from "../components/EditHistory";
import { Countries } from "../components/Countries";
import { Reasons } from "../components/Reasons";
import { SubChip } from "../components/Chips";
import { editTime } from "../lib/edits";
import { compact, naira, round1, shortDate } from "../lib/format";
import { campaignMoney, payFor } from "../lib/payouts";
import { checkSoFar } from "../lib/fraudCheck";
import { useStore } from "../context/StoreContext";
import { can as memberCan } from "../lib/adminRoles";
import "../creators/dash.css";
import "./admin.css";

/** The team member using the admin, and the pages they have. */
export function useAdmin() {
  const { db } = useStore();
  const me = db.team?.find((m) => m.id === db.adminAs) || { id: null, name: "Admin", role: null };
  return { me, can: (page) => memberCan(me, page) };
}

/** Shown in place of controls this admin user can't use. */
export function NoAccess({ children = "You can't change this." }) {
  return (
    <span className="ad-noaccess">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <rect x="5" y="11" width="14" height="9" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
      {children}
    </span>
  );
}

/** Download rows as a CSV file that opens in Excel or Google Sheets. cols: [[header, row => value]] */
export function downloadCsv(filename, cols, rows) {
  const cell = (v) => {
    const t = v == null ? "" : String(v);
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const text = [cols.map(([h]) => cell(h)).join(","), ...rows.map((r) => cols.map(([, f]) => cell(f(r))).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportBtn({ filename, cols, rows, label = "Download CSV" }) {
  return (
    <button type="button" className="cd-btn ghost sm ad-export" disabled={!rows.length} onClick={() => downloadCsv(filename, cols, rows)}>
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
      </svg>
      {label}
    </button>
  );
}

/** Page title for every admin page. `label` reads like a breadcrumb: "Admin · Videos". */
export function AdminHead({ label, title, children, actions }) {
  return (
    <header className="ad-head">
      <div>
        {label && <span className="ad-crumb">{label}</span>}
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {actions && <div className="ad-head-acts">{actions}</div>}
    </header>
  );
}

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

/** When TikTok was last asked for this video's numbers, and a button to ask again now. */
function ReadNow({ s }) {
  const { refreshVideoStats, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (s.platform !== "TikTok") return null;
  const read = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await refreshVideoStats(s.id, true);
      if (!r) throw new Error("Log in again to read this video.");
      toast("Updated with TikTok's latest numbers.");
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="ad-read">
      <span className="ad-note">{s.statsCheckedAt ? `Last read from TikTok: ${editTime(s.statsCheckedAt)}` : "Not read from TikTok yet"}</span>
      <button type="button" className="cd-btn ghost sm" disabled={busy} onClick={read}>
        {busy ? "Reading…" : "Update now"}
      </button>
      {err && (
        <p className="err" role="alert">
          {err}
        </p>
      )}
      {s.check && <p className="ad-note">The score and pay come from the final check, so new numbers don't change them.</p>}
    </div>
  );
}

/** Money came back to a gig with no limit, and this video is still owed a lot: check it, then pay the rest or not. */
function ExtraPay({ s, c }) {
  const { db, adminExtra, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const owed = Math.min(s.short, campaignMoney(c, db.subs).left);
  const run = async (pay) => {
    setBusy(true);
    try {
      const got = await adminExtra(s.id, pay);
      toast(pay ? `${naira(got)} more paid to ${creatorName(db, s)}.` : "No extra pay. They keep what was already paid.");
    } catch {
      setBusy(false); // the store has already said why
    }
  };
  return (
    <div className="ad-panel">
      <h3>Pay the rest?</h3>
      <p>
        This video was paid {naira(s.pay)}, because the gig's money ran out. Money has come back, and it's still owed {naira(s.short)}. It's a big payout on a gig with no limit, so check that the views are real first. Until you decide, nothing goes back to the
        business.
      </p>
      <div className="ad-acts">
        <ConfirmBtn className="cd-btn sm" disabled={busy} confirm={`Pay ${naira(owed)} more?`} onConfirm={() => run(true)}>
          Views are real, pay {naira(owed)}
        </ConfirmBtn>
        <ConfirmBtn disabled={busy} confirm="No extra pay – sure?" onConfirm={() => run(false)}>
          Not real, no extra
        </ConfirmBtn>
        <a className="ad-link" href={s.url} target="_blank" rel="noreferrer">
          Open video ↗
        </a>
      </div>
    </div>
  );
}

/** Admin actions for one video, depending on where it stands. */
export function VideoActions({ s }) {
  const { db, adminVideo, toast } = useStore();
  const { can } = useAdmin();
  const c = db.campaigns.find((x) => x.id === s.campaignId);
  const held = s.status === "paid" && s.releaseAt > Date.now();
  const would = c && s.check ? payFor(c, db.subs, s.creatorId, s.check.payableViews, s.id) : 0;
  const ours = withAdmin(s);
  const run = (action, msg, tone) => {
    try {
      adminVideo(s.id, action);
      toast(msg, tone);
    } catch (e) {
      toast(e.message, "err");
    }
  };
  if (s.status === "awaiting" && !ours)
    return (
      <div className="ad-acts">
        <span className="ad-note">With the business. {timeLeft(s)}.</span>
        <a className="ad-link" href={s.url} target="_blank" rel="noreferrer">
          Open video ↗
        </a>
      </div>
    );
  if (!can("videos"))
    return (
      <div className="ad-acts">
        <NoAccess>You need the Videos page to decide on videos.</NoAccess>
        <a className="ad-link" href={s.url} target="_blank" rel="noreferrer">
          Open video ↗
        </a>
      </div>
    );
  if (extraWaiting(s) && c) return <ExtraPay s={s} c={c} />;
  return (
    <div className="ad-acts">
      {s.status === "approved" && (
        <>
          <span className="ad-note">Counting views until {shortDate(countEnds(s))}. {naira(s.pay)} set aside so far.</span>
          <ConfirmBtn onConfirm={() => run("reject", "Stopped. Nothing will be paid.", "err")} confirm="Stop, no pay – sure?">
            Stop and don't pay
          </ConfirmBtn>
        </>
      )}
      {!s.check && s.status !== "approved" && (
        <>
          <button type="button" className="cd-btn sm" onClick={() => run("approve", `Approved. Its views are counted until ${shortDate(Math.max(countEnds(s), Date.now()))}, then it's paid.`)}>
            Approve, count its views
          </button>
          {ours && (
            <ConfirmBtn onConfirm={() => run("reject", "Declined – no payout.", "err")} confirm="Decline – sure?">
              Decline
            </ConfirmBtn>
          )}
        </>
      )}
      {s.check && s.status !== "paid" && (
        <button type="button" className="cd-btn sm" onClick={() => run("approve", `Approved – ${naira(would)} to ${creatorName(db, s)}.`)}>
          {s.status === "review" ? "Approve" : "Approve anyway"} · pay {naira(would)}
        </button>
      )}
      {/* A flagged video stays open until someone decides: until then, money left on its campaign waits. */}
      {(s.status === "review" || s.status === "flagged") && (
        <ConfirmBtn onConfirm={() => run("reject", "Rejected – no payout.", "err")} confirm="Reject – sure?">
          {s.status === "flagged" ? "Reject for good" : "Reject"}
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
      {s.status === "paid" && !held && <span className="ad-note">Paid. The creator can withdraw it.</span>}
      <a className="ad-link" href={s.url} target="_blank" rel="noreferrer">
        Open video ↗
      </a>
    </div>
  );
}

const creatorName = (db, s) => db.creators.find((c) => c.id === s.creatorId)?.name || "the creator";

/** Every video in a list, each row opening into its check and the admin's actions. */
export function AdminVideoTable({ subs, showCampaign = true, empty = "No videos here.", startOpen = false }) {
  const { db } = useStore();
  const [open, setOpen] = useState(startOpen ? subs[0]?.id : null);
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
              const check = checkSoFar(s);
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
                    <td className="r">
                      {check?.score ?? "–"}
                      {check?.soFar && <div className="mute small">so far</div>}
                    </td>
                    <td>
                      <SubChip sub={s} />
                      {teamLate(s) && <span className="ad-pill bad">late · {Math.floor((Date.now() - teamSince(s)) / 36e5)}h</span>}
                    </td>
                    <td className="r">{naira(s.status === "paid" ? s.pay : 0)}</td>
                  </tr>
                  {on && (
                    <tr className="detail">
                      <td colSpan={cols}>
                        <div className="ad-detail">
                          <div className="mini-stats">
                            {check && (
                              <span>
                                <b>{round1(check.engagement)}%</b> engagement{check.soFar && " so far"}
                              </span>
                            )}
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
                          <ReadNow s={s} />
                          {withAdmin(s) && s.referredAt && (
                            <p className="small">
                              The business wants to decline it: {s.referNote}. But the brief changed close to when this video was sent, so it's up to you. Is it fair to the creator?
                            </p>
                          )}
                          {withAdmin(s) && !s.appealedAt && !s.referredAt && <p className="small">The business didn't decide in {APPROVAL_HOURS} hours, so it's up to you. Does the video follow the brief?</p>}
                          {withAdmin(s) && s.appealedAt && (
                            <p className="small">
                              The business declined it: {s.declineReason}. The creator asked you to look again{s.appealNote ? `: “${s.appealNote}”` : "."} Does it follow the brief?
                            </p>
                          )}
                          {c && <BriefThen db={db} s={s} c={c} always={withAdmin(s)} />}
                          {s.status === "declined" && <p className="small">Declined: {s.declineReason}</p>}
                          {check && <Reasons why={check.why} />}
                          <Countries stats={s.stats} />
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
