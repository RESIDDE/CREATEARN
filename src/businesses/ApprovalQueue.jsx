import { useEffect, useState } from "react";
import { PlatformMark } from "../components/SocialIcons";
import { DECLINE_REASONS, countEnds, timeLeft } from "../lib/approvals";
import { compact, naira, shortDate } from "../lib/format";
import { payFor } from "../lib/payouts";
import { useStore } from "../context/StoreContext";

/** Videos waiting for this business to say yes or no, oldest first. Nothing is paid until it approves. */
export function ApprovalQueue({ subs }) {
  return (
    <section className="bz-sec" aria-labelledby="bz-approve-h">
      <div>
        <h2 className="cd-h2" id="bz-approve-h">
          Waiting for your approval ({subs.length})
        </h2>
        <p className="cd-dim">Watch each video and check it follows your brief. You have 24 hours. After that, our team decides for you. Approved videos are paid after 7 days, and only for real views.</p>
      </div>
      <ul className="bz-queue">
        {subs.map((s) => (
          <QueueItem s={s} key={s.id} />
        ))}
      </ul>
    </section>
  );
}

function QueueItem({ s }) {
  const { db, decideVideo, refreshVideoStats, toast } = useStore();
  const [declining, setDeclining] = useState(false);
  // TikTok fills in a video's viewer countries and watch time 1–2 days after posting, so read the
  // numbers again (on the server, straight from TikTok) when they're missing or over 6 hours old.
  useEffect(() => {
    if (s.platform === "TikTok" && (!s.statsCheckedAt || Date.now() - s.statsCheckedAt > 6 * 3600e3)) refreshVideoStats(s.id).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.id]);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const cr = db.creators.find((c) => c.id === s.creatorId);
  const c = db.campaigns.find((x) => x.id === s.campaignId);
  const most = payFor(c, db.subs, s.creatorId, s.stats.views, s.id);

  const decide = (approve) => {
    try {
      const r = decideVideo(s.id, approve, [reason, note.trim()].filter(Boolean).join(". "));
      if (!approve) return toast("Video declined. The creator can see your reason.");
      toast(`Approved. We count its views until ${shortDate(countEnds(r))}, then pay only for the real ones.`);
    } catch (e) {
      toast(e.message, "err");
    }
  };

  return (
    <li>
      <div className="bz-q-top">
        <PlatformMark platforms={[s.platform]} named={false} size={22} />
        <div className="bz-q-main">
          <b>{cr?.name || "Creator"}</b>
          <small>
            {[cr?.accounts?.[s.platform], `${compact(s.stats.views)} views`, `sent ${shortDate(s.submittedAt)}`].filter(Boolean).join(" · ")}
          </small>
          <p>{s.caption}</p>
          <div className="bz-q-facts">
            <span>Worth {naira(most)} so far</span>
            <span>{timeLeft(s)}</span>
            {c.adRights && <span>{s.adsOk ? "You can use it in your ads" : "Creator didn't agree to ads"}</span>}
          </div>
        </div>
        <a className="cd-btn ghost sm" href={s.url} target="_blank" rel="noreferrer">
          Watch video ↗
        </a>
      </div>
      {declining ? (
        <div className="bz-q-decline">
          <span id={"why-" + s.id}>Why are you declining it? The creator will see this.</span>
          <div className="row chips-row" role="radiogroup" aria-labelledby={"why-" + s.id}>
            {DECLINE_REASONS.map((r) => (
              <button type="button" role="radio" aria-checked={reason === r} className={"bz-amt" + (reason === r ? " on" : "")} onClick={() => setReason(r)} key={r}>
                {r}
              </button>
            ))}
          </div>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={160} placeholder="Add a detail (optional)" aria-label="Add a detail" />
          <div className="cd-btns">
            <button type="button" className="cd-btn sm" disabled={!reason} onClick={() => decide(false)}>
              Decline video
            </button>
            <button type="button" className="cd-btn ghost sm" onClick={() => setDeclining(false)}>
              Go back
            </button>
          </div>
        </div>
      ) : (
        <div className="cd-btns">
          <button type="button" className="cd-btn sm" onClick={() => decide(true)}>
            Approve
          </button>
          <button type="button" className="cd-btn ghost sm" onClick={() => setDeclining(true)}>
            Decline
          </button>
        </div>
      )}
    </li>
  );
}
