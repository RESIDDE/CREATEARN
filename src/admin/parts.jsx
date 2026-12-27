import { APPROVAL_HOURS, countEnds, extraWaiting, isMissing, teamLate, teamSince, timeLeft, withAdmin } from "../lib/approvals";
import { createContext, useContext, useEffect, useRef, useState } from "react";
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
import { RISK_LEVELS, STANDING } from "../lib/creatorRisk";
import { creatorRow } from "./adminData";
import { StandingPill, accountNumbers } from "./creatorBits";
import { GuardBtn } from "./Guard";
import "../creators/dash.css";
import "./admin.css";

/** Opens an admin page, from anywhere inside AdminShell: go("creators", { open: id }) */
export const AdminGo = createContext(() => {});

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

/** Slice a list into pages; returns [pageItems, pagerElement]. `top`: a ref to go back up to when the page changes. */
export function usePages(list, per = 10, resetKey, top) {
  const [page, show] = useState(1);
  useEffect(() => show(1), [resetKey]);
  const setPage = (n) => {
    show(n);
    top?.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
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

/** When TikTok was last asked for this video's numbers, and a button to ask again now. */
function ReadNow({ s }) {
  const { refreshVideoStats } = useStore();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false); // said here, as a toast would be hidden behind the pop-up
  const [err, setErr] = useState("");
  if (s.platform !== "TikTok") return null;
  const read = async () => {
    setBusy(true);
    setDone(false);
    setErr("");
    try {
      const r = await refreshVideoStats(s.id, true);
      if (!r) throw new Error("Log in again to read this video.");
      setDone(true);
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
      <span className="ad-note" role="status">
        {done && "Updated with TikTok's latest numbers."}
      </span>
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
function ExtraPay({ s, c, onDone }) {
  const { db, adminExtra, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const owed = Math.min(s.short, campaignMoney(c, db.subs).left);
  const run = async (pay) => {
    setBusy(true);
    try {
      const got = await adminExtra(s.id, pay);
      toast(pay ? `${naira(got)} more paid to ${creatorName(db, s)}.` : "No extra pay. They keep what was already paid.");
      onDone();
    } catch {
      setBusy(false); // the store has already said why
    }
  };
  const facts = [
    ["Creator", creatorName(db, s)],
    ["Already paid", naira(s.pay)],
    ["Still owed", naira(s.short)],
  ];
  return (
    <div className="ad-panel">
      <h3>Pay the rest?</h3>
      <p>
        This video was paid {naira(s.pay)}, because the gig's money ran out. Money has come back, and it's still owed {naira(s.short)}. It's a big payout on a gig with no limit, so check that the views are real first. Until you decide, nothing goes back to the
        business.
      </p>
      <div className="ad-acts">
        <GuardBtn rule="video-extra" facts={facts} go={`Pay ${naira(owed)}`} className="cd-btn sm" disabled={busy} onConfirm={() => run(true)}>
          Views are real, pay {naira(owed)}
        </GuardBtn>
        <GuardBtn rule="video-no-extra" facts={facts} disabled={busy} onConfirm={() => run(false)}>
          Not real, no extra
        </GuardBtn>
        <a className="ad-link" href={s.url} target="_blank" rel="noreferrer">
          Open video ↗
        </a>
      </div>
    </div>
  );
}

/** Admin actions for one video, depending on where it stands. onDone runs after a decision. */
function VideoActions({ s, onDone }) {
  const { db, adminVideo, toast } = useStore();
  const { can } = useAdmin();
  const c = db.campaigns.find((x) => x.id === s.campaignId);
  const held = s.status === "paid" && s.releaseAt > Date.now();
  const would = c && s.check ? payFor(c, db.subs, s.creatorId, s.check.payableViews, s.id) : 0;
  const ours = withAdmin(s);
  const run = (action, msg, tone, reason) => {
    try {
      adminVideo(s.id, action, reason);
      toast(msg, tone);
    } catch (e) {
      toast(e.message, "err");
    }
    onDone();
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
  if (extraWaiting(s) && c) return <ExtraPay s={s} c={c} onDone={onDone} />;
  const facts = [
    ["Creator", creatorName(db, s)],
    ["Campaign", c?.title || "–"],
    ["Views so far", compact(s.stats.views)],
  ];
  const checked = [...facts, ["Score", s.check?.score ?? "–"]];
  const empty = c && campaignMoney(c, db.subs).left < 1;
  return (
    <div className="ad-acts">
      {s.status === "approved" && (
        <>
          <span className="ad-note">Counting views until {shortDate(countEnds(s))}. {naira(s.pay)} set aside so far.</span>
          <GuardBtn rule="video-stop" facts={[...facts, ["Set aside so far", naira(s.pay)]]} onConfirm={(why) => run("reject", "Stopped. We've emailed the creator your reason.", "err", why)}>
            Stop and don't pay
          </GuardBtn>
        </>
      )}
      {!s.check && s.status !== "approved" && (
        <>
          <GuardBtn
            rule="video-count"
            facts={facts}
            warn={empty && "This campaign has no money left, so the creator may get nothing. Ask the business to top up first."}
            className="cd-btn sm"
            onConfirm={() => run("approve", `Approved. Its views are counted until ${shortDate(Math.max(countEnds(s), Date.now()))}, then it's paid.`)}
          >
            Approve, count its views
          </GuardBtn>
          {ours && (
            <GuardBtn rule="video-decline" facts={facts} onConfirm={(why) => run("reject", "Declined. We've emailed the creator your reason.", "err", why)}>
              Decline
            </GuardBtn>
          )}
        </>
      )}
      {s.check && s.status !== "paid" && (
        <GuardBtn
          rule="video-pay"
          facts={[...checked, ["They'll be paid", naira(would)]]}
          warn={would < 1 && "They'd be paid ₦0, because the campaign has no money left or they've reached their limit on it."}
          go={`Pay ${naira(would)}`}
          className="cd-btn sm"
          onConfirm={() => run("approve", `Approved – ${naira(would)} to ${creatorName(db, s)}.`)}
        >
          {s.status === "review" ? "Approve" : "Approve anyway"} · pay {naira(would)}
        </GuardBtn>
      )}
      {/* A flagged video stays open until someone decides: until then, money left on its campaign waits. */}
      {(s.status === "review" || s.status === "flagged") && (
        <GuardBtn rule="video-reject" facts={[...checked, ["If you approve instead", naira(would)]]} onConfirm={(why) => run("reject", "Rejected. We've emailed the creator your reason.", "err", why)}>
          {s.status === "flagged" ? "Reject for good" : "Reject"}
        </GuardBtn>
      )}
      {held && (
        <>
          <GuardBtn rule="video-release" facts={[...facts, ["Amount", naira(s.pay)]]} onConfirm={() => run("release", "Hold ended – the creator can withdraw it now.")}>
            Release hold now
          </GuardBtn>
          <GuardBtn rule="video-reverse" facts={[...facts, ["Amount", naira(s.pay)]]} go={`Take back ${naira(s.pay)}`} onConfirm={(why) => run("reverse", `Payment of ${naira(s.pay)} reversed. We've emailed the creator your reason.`, "err", why)}>
            Reverse payment
          </GuardBtn>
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

/** Why this video needs the team, in words. Nothing when it doesn't. */
function WhyHere({ s }) {
  let text;
  if (withAdmin(s) && s.appealedAt) text = `The business declined it: ${s.declineReason}. The creator asked you to look again${s.appealNote ? `: “${s.appealNote}”` : "."} Does it follow the brief?`;
  else if (withAdmin(s) && s.referredAt) text = `The business wants to decline it: ${s.referNote}. But the brief changed close to when this video was sent, so it's up to you. Is it fair to the creator?`;
  else if (withAdmin(s)) text = `The business didn't decide in ${APPROVAL_HOURS} hours, so it's up to you. Does the video follow the brief?`;
  else if (s.status === "review" && isMissing(s)) text = "TikTok didn't list this video when its counting ended, so nobody could read its final views. Press “Update now” to see if it's back. If it isn't, decide from the last numbers we have.";
  else if (s.status === "review") text = "The view check couldn't settle this one by itself. Look at the points marked ! and × below, then approve or reject it.";
  else return null;
  return (
    <section className="ad-vid-why">
      <h3>Why it's with you</h3>
      <p>{text}</p>
    </section>
  );
}

/** TikTok doesn't list the video any more: since when, and what happens about it. */
function NotOnTikTok({ s }) {
  const { db } = useStore();
  const gone = s.status === "paid" && db.gone?.[s.id];
  if (!gone && !isMissing(s)) return null;
  return (
    <section className="ad-vid-why">
      <h3>Can't find this video on TikTok</h3>
      <p>
        {gone
          ? `It was deleted or made private after we paid for it. We noticed on ${editTime(gone)}. No money was taken back. It counts on the creator's account check, which only our team sees.`
          : `It may be deleted or private. We noticed on ${editTime(s.missingAt)}.${s.status === "approved" ? ` We've told the creator, and we keep looking until ${shortDate(countEnds(s))}. If it's still missing then, it comes to you to decide.` : ""}`}
      </p>
    </section>
  );
}

/** This video's views beside what the creator's videos usually get: [text, worth a second look?] */
function besideUsual(views, usual) {
  if (!usual) return null;
  const x = views / usual;
  const how = x >= 2 ? `about ${x >= 10 ? Math.round(x).toLocaleString("en-NG") : round1(x)} times what their videos usually get` : x >= 0.5 ? "close to what their videos usually get" : "less than their videos usually get";
  return [`This video has ${compact(views)} ${views === 1 ? "view" : "views"}, ${how} (${compact(usual)}).`, x >= 10 && views >= 1000];
}

/** Who posted it: their account, our check on it and their record here, so nobody has to leave the video to judge it. */
function CreatorCard({ s, onLeave }) {
  const { db } = useStore();
  const { can } = useAdmin();
  const go = useContext(AdminGo);
  const cr = db.creators.find((c) => c.id === s.creatorId);
  if (!cr) return null;
  const { risk, subs } = creatorRow(db, cr);
  const st = risk.stats;
  const handle = (cr.accounts?.TikTok || "").replace(/^@/, "");
  const standing = cr.suspended ? "suspended" : cr.standing;
  const n = (...k) => subs.filter((x) => k.includes(x.status)).length;
  const record = [
    [n("paid"), "paid"],
    [n("approved"), "being counted"],
    [n("awaiting", "review"), "waiting for a decision"],
    [n("rejected", "flagged"), "rejected or flagged"],
    [n("declined"), "declined"],
  ].filter(([x]) => x);
  const usual = besideUsual(s.stats.views, st.median);
  return (
    <section className="ad-vid-who">
      <div className="ad-vid-who-top">
        <div>
          <h3>The creator</h3>
          <p>
            <b>{cr.name}</b> <StandingPill cr={cr} />
            {handle && (
              <a className="ad-link" href={"https://www.tiktok.com/@" + encodeURIComponent(handle)} target="_blank" rel="noreferrer">
                @{handle} ↗
              </a>
            )}
          </p>
        </div>
        <span className={"ad-risk " + (risk.level === "unknown" ? "none" : risk.level)}>
          {risk.level !== "unknown" && <i aria-hidden="true" />}
          {RISK_LEVELS[risk.level].label}
          {risk.level !== "unknown" && ` · ${risk.score}/100`}
        </span>
      </div>
      <dl className="ad-vid-facts">
        {accountNumbers(st).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {usual && <p className={usual[1] ? "ad-vid-odd" : undefined}>{usual[0]}</p>}
      <Reasons why={risk.why} />
      <p className="ad-note">
        {subs.length === 1 ? "This is their first video with us." : `${subs.length} videos sent to us: ${record.map(([x, l]) => `${x} ${l}`).join(", ")}.`}
        {standing && ` ${STANDING[standing].desc}`}
        {st.syncedAt && st.followers != null && ` TikTok numbers from ${shortDate(st.syncedAt)}.`}
      </p>
      {can("creators") && (
        <div>
          <button
            type="button"
            className="cd-btn ghost sm"
            onClick={() => {
              onLeave();
              go("creators", { q: cr.name, open: cr.id });
            }}
          >
            Open creator's page
          </button>
        </div>
      )}
    </section>
  );
}

/** One video on its own, over the page: who and what it is, its numbers and check, and the decision at the bottom. */
function VideoPop({ s, onClose }) {
  const { db } = useStore();
  const box = useRef(null);
  // A real <dialog> keeps the keyboard inside it, closes with Esc and goes back to the row afterwards.
  useEffect(() => {
    box.current.showModal();
  }, []);
  const close = () => box.current?.close();
  const c = db.campaigns.find((x) => x.id === s.campaignId);
  const check = checkSoFar(s);
  const { views, ng, watch, length, peak } = s.stats;
  const facts = [
    ["Views", compact(views)],
    ["In Nigeria", ng == null ? "Not known yet" : ng + "%"],
    [check?.soFar ? "Score so far" : "Score", check ? `${check.score}/100` : "–"],
    ["Engagement", check ? round1(check.engagement) + "%" : "–"],
    watch != null && ["Watched", `${round1(watch)}s of ${round1(length)}s`],
    peak != null && ["Busiest hour", peak + "%"],
    [["approved", "review"].includes(s.status) ? "Earned so far" : "Paid", naira(s.pay)],
  ].filter(Boolean);
  return (
    <dialog
      ref={box}
      className="ad-preview ad-vid"
      aria-labelledby="ad-vid-h"
      // React passes on the close of the confirm pop-up inside this one, so only listen to our own.
      onClose={(e) => e.target === box.current && onClose()}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === box.current) close();
      }}
    >
      <header>
        <div>
          <h2 id="ad-vid-h" tabIndex={-1} autoFocus>
            {creatorName(db, s)}'s video
          </h2>
          <p>
            For <b>{c?.title || "a campaign"}</b> · {s.platform} · sent {shortDate(s.submittedAt)}
          </p>
        </div>
        <SubChip sub={s} />
        <button type="button" className="ad-vid-x" onClick={close} aria-label="Close">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>
      <div className="ad-vid-body">
        <WhyHere s={s} />
        <NotOnTikTok s={s} />
        {["declined", "rejected"].includes(s.status) && s.declineReason && (
          <section>
            <h3>{s.status === "declined" ? "Why it was declined" : "Why it wasn't paid"}</h3>
            <p>{s.declineReason}</p>
          </section>
        )}
        <section>
          <h3>Its numbers</h3>
          <dl className="ad-vid-facts">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <ReadNow s={s} />
        </section>
        <CreatorCard s={s} onLeave={close} />
        {check && (
          <section>
            <h3>{check.soFar ? "View check so far" : "View check"}</h3>
            <Reasons why={check.why} />
          </section>
        )}
        {s.stats.insights?.countries?.length > 0 && (
          <section>
            <Countries stats={s.stats} />
          </section>
        )}
        {c && <BriefThen db={db} s={s} c={c} always={withAdmin(s)} />}
      </div>
      <footer>
        <VideoActions s={s} onDone={close} />
      </footer>
    </dialog>
  );
}

/** Every video in a list. Pressing a row opens that video in a pop-up, with its check and the admin's actions. */
export function AdminVideoTable({ subs, showCampaign = true, empty = "No videos here.", startOpen = false }) {
  const { db } = useStore();
  const [open, setOpen] = useState(startOpen ? subs[0]?.id : null);
  const [items, pager] = usePages(subs, 12, subs.length);
  if (!subs.length) return <p className="gf-none">{empty}</p>;
  const opened = subs.find((s) => s.id === open);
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
                <tr key={s.id} className={"click" + (on ? " on" : "")} tabIndex={0} aria-haspopup="dialog" onClick={() => setOpen(s.id)} onKeyDown={(e) => e.key === "Enter" && setOpen(s.id)}>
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
                    {((isMissing(s) && s.status !== "approved") || (s.status === "paid" && db.gone?.[s.id])) && <span className="ad-pill warn">not on TikTok</span>}
                    {teamLate(s) && <span className="ad-pill bad">late · {Math.floor((Date.now() - teamSince(s)) / 36e5)}h</span>}
                  </td>
                  <td className="r">{naira(s.status === "paid" ? s.pay : 0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pager}
      {opened && <VideoPop key={opened.id} s={opened} onClose={() => setOpen(null)} />}
    </>
  );
}
