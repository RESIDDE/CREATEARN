import { useState } from "react";
import { useStore } from "../context/StoreContext";
import { Reasons } from "../components/Reasons";
import { MOD_REASONS, RISK_LEVELS, STANDING } from "../lib/creatorRisk";
import { compact, shortDate } from "../lib/format";
import { GuardBtn } from "./Guard";
import { NoAccess, useAdmin } from "./parts";

/** A creator's standing as a small pill: Suspended, Restricted, Flagged, or nothing. */
export function StandingPill({ cr }) {
  const k = cr.suspended ? "suspended" : cr.standing;
  if (!k || !STANDING[k]) return null;
  return <span className={"ad-pill " + STANDING[k].tone}>{STANDING[k].label.toLowerCase()}</span>;
}

/** Risk as a coloured pill with the score. */
export function RiskPill({ risk }) {
  const l = RISK_LEVELS[risk.level];
  if (risk.level === "unknown") return <span className="ad-risk none">–</span>;
  return (
    <span className={"ad-risk " + risk.level} title={l.label}>
      <i aria-hidden="true" />
      {risk.score}
      <span className="sr-only"> out of 100, {l.label}</span>
    </span>
  );
}

const fmt = (n) => (n == null ? "–" : compact(n));
const p1 = (n) => (n == null ? "–" : (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10) + "%");

/** Everything about whether this creator's audience is real, and what the admin can do about it. */
export function AccountCheck({ cr, risk }) {
  const { adminModerate, toast } = useStore();
  const { can } = useAdmin();
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const st = risk.stats;
  const standing = cr.suspended ? "suspended" : cr.standing;
  const run = (action, msg, tone) => {
    try {
      adminModerate(cr.id, action, reason, note.trim(), risk.score);
      toast(msg, tone);
      setReason("");
      setNote("");
    } catch (e) {
      toast(e.message, "err");
    }
  };
  const facts = [
    ["Creator", cr.name],
    ["Risk score", risk.level === "unknown" ? "Not known" : risk.score],
  ];
  const withReason = [...facts, ["Your reason", reason], ["Your note", note.trim() || "None"]];
  const picked = () => {
    if (!reason) toast("Pick a reason first.", "err");
    return !!reason;
  };
  const cleared = cr.riskClearedAt && risk.score <= (cr.riskClearedScore ?? -1);

  return (
    <div className="ad-check">
      <section className="ad-check-card">
        <div className="ad-check-head">
          <div className={"ad-gauge " + risk.level} style={{ "--p": risk.level === "unknown" ? 0 : risk.score }} aria-hidden="true">
            <b>{risk.level === "unknown" ? "?" : risk.score}</b>
          </div>
          <div>
            <h4>Account check · {RISK_LEVELS[risk.level].label}</h4>
            <p>
              Signs of bought followers, views or likes. These are warnings, not proof. Look at their TikTok before acting.
              {cleared && <span className="ad-pill ok">cleared {shortDate(cr.riskClearedAt)}</span>}
            </p>
          </div>
        </div>
        <Reasons why={risk.why} />
        <dl className="ad-kv">
          <div>
            <dt>Followers</dt>
            <dd>{fmt(st.followers)}</dd>
          </div>
          <div>
            <dt>Following</dt>
            <dd>{fmt(st.following)}</dd>
          </div>
          <div>
            <dt>Typical views</dt>
            <dd>{fmt(st.median)}</dd>
          </div>
          <div>
            <dt>Views ÷ followers</dt>
            <dd>{p1(st.viewRate)}</dd>
          </div>
          <div>
            <dt>Engagement</dt>
            <dd>{p1(st.engagement)}</dd>
          </div>
          <div>
            <dt>Total likes</dt>
            <dd>{fmt(st.likes)}</dd>
          </div>
        </dl>
        <p className="ad-fine">
          {cr.tiktok?.sample ? "Sample numbers for the demo. " : ""}
          {st.syncedAt && st.followers != null ? `TikTok numbers from ${shortDate(st.syncedAt)}. ` : ""}
          Follower countries and growth will show here once the TikTok API for Business is approved.
        </p>
      </section>

      <section className="ad-check-card">
        <h4>Standing</h4>
        <p className="ad-standing">
          {standing ? (
            <>
              <StandingPill cr={cr} /> {STANDING[standing].desc}
            </>
          ) : (
            "Good standing. Videos that score 75+ are paid automatically."
          )}
        </p>
        {!can("creators") ? (
          <NoAccess>You need the Creators page to flag, restrict or suspend creators.</NoAccess>
        ) : (
          <>
            {!cr.suspended && (
              <div className="ad-mod-form">
                <label className="field">
                  <span>Reason</span>
                  <select className="ad-select" value={reason} onChange={(e) => setReason(e.target.value)}>
                    <option value="">Pick a reason…</option>
                    {MOD_REASONS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Note (only the team sees this)</span>
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. 86k followers, ~500 views a video" />
                </label>
              </div>
            )}
            <div className="ad-acts">
              {!standing && (
                <GuardBtn rule="creator-flag" facts={withReason} ready={picked} onConfirm={() => run("flag", `${cr.name} is on the watchlist.`)}>
                  Flag
                </GuardBtn>
              )}
              {standing !== "restricted" && !cr.suspended && (
                <GuardBtn rule="creator-restrict" facts={withReason} ready={picked} className="cd-btn ghost sm warnbtn" onConfirm={() => run("restrict", `${cr.name} is restricted: videos go to manual review, withdrawals paused.`, "err")}>
                  Restrict
                </GuardBtn>
              )}
              {!cr.suspended && (
                <GuardBtn rule="creator-suspend" facts={withReason} ready={picked} className="cd-btn sm danger" onConfirm={() => run("suspend", `${cr.name} is suspended.`, "err")}>
                  Suspend
                </GuardBtn>
              )}
              {standing ? (
                <GuardBtn rule="account-restore" facts={[...facts, ["Now", STANDING[standing].label]]} className="cd-btn sm" onConfirm={() => run("restore", `${cr.name} is back in good standing.`)}>
                  {cr.suspended ? "Lift suspension" : standing === "restricted" ? "Lift restriction" : "Remove flag"}
                </GuardBtn>
              ) : (
                risk.level !== "low" &&
                risk.level !== "unknown" &&
                !cleared && (
                  <GuardBtn rule="creator-clear" facts={facts} className="cd-btn sm" onConfirm={() => run("clear", `Marked ${cr.name} as checked.`)}>
                    Looks fine
                  </GuardBtn>
                )
              )}
            </div>
          </>
        )}
        {cr.moderation?.length > 0 && (
          <ol className="ad-modlog">
            {cr.moderation.slice(0, 6).map((e, i) => (
              <li key={i}>
                <b>{{ flag: "Flagged", restrict: "Restricted", suspend: "Suspended", clear: "Cleared", restore: "Restored" }[e.action]}</b>
                {e.reason && <> · {e.reason}</>}
                {e.note && <span className="mute"> · “{e.note}”</span>}
                <small>
                  {e.by} · {shortDate(e.at)}
                </small>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
