import { useEffect, useState } from "react";
import { PlatformMark } from "../components/SocialIcons";
import { declineReasons, NOTE_MIN, OTHER_REASON, countEnds, isMissing, declineProblem, declineText, timeLeft } from "../lib/approvals";
import { compact, naira, shortDate } from "../lib/format";
import { payFor } from "../lib/payouts";
import { useStore } from "../context/StoreContext";
import { BriefThen } from "../components/EditHistory";
import { briefEditsNear } from "../lib/edits";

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
  const [picked, setPicked] = useState([]);
  const [note, setNote] = useState("");
  const other = picked.includes(OTHER_REASON);
  const problem = declineProblem(picked, note);
  const toggle = (r) => setPicked((p) => (p.includes(r) ? p.filter((x) => x !== r) : [...p, r]));
  const cr = db.creators.find((c) => c.id === s.creatorId);
  const c = db.campaigns.find((x) => x.id === s.campaignId);
  const toTeam = briefEditsNear(db, s).length > 0; // the brief changed too close to this video for the business to decline it
  const most = payFor(c, db.subs, s.creatorId, s.stats.views, s.id);

  const decide = (approve) => {
    try {
      const r = decideVideo(s.id, approve, approve ? "" : declineText(picked, note));
      if (!approve && toTeam) return toast("Sent to our team. They'll look at both versions of the brief and decide.");
      if (!approve) return toast("Video declined. We've emailed the creator your reasons.");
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
            {isMissing(s) && <span className="warn">We can't find this video on TikTok. The creator may have deleted it or made it private</span>}
            {c.editedAt > s.submittedAt && !toTeam && <span className="warn">Sent before you edited the gig, so judge it by the brief it was made for</span>}
            {c.adRights && <span>{s.adsOk ? "You can use it in your ads" : "Creator didn't agree to ads"}</span>}
          </div>
        </div>
        <a className="cd-btn ghost sm" href={s.url} target="_blank" rel="noreferrer">
          Watch video ↗
        </a>
      </div>
      <BriefThen db={db} s={s} c={c} />
      {declining ? (
        <div className="bz-q-decline">
          <span>
            What's wrong with it? Pick every reason that applies.{" "}
            {toTeam
              ? "You changed the brief close to when this video was sent, so our team makes the final decision. They'll see your reasons and both versions of the brief."
              : "The creator gets these by email, so they can fix it next time."}
          </span>
          {declineReasons(c).map(([group, reasons]) => (
            <fieldset className="bz-why" key={group}>
              <legend>{group}</legend>
              <div className="row chips-row">
                {reasons.map((r) => (
                  <button type="button" aria-pressed={picked.includes(r)} className={"bz-amt" + (picked.includes(r) ? " on" : "")} onClick={() => toggle(r)} key={r}>
                    {r}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="row chips-row">
            <button type="button" aria-pressed={other} className={"bz-amt" + (other ? " on" : "")} onClick={() => toggle(OTHER_REASON)}>
              {OTHER_REASON}
            </button>
          </div>
          <label className="bz-why-note">
            <span>{other ? "Tell the creator what's wrong (needed)" : "Add a detail (optional)"}</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              rows={2}
              placeholder={other ? "For example: the video shows our old packaging, please use the new blue pack" : "For example: the hashtag is in the comments, not the caption"}
            />
            {other && note.trim().length < NOTE_MIN && <small>At least {NOTE_MIN} characters, so the creator knows what to change.</small>}
          </label>
          <div className="cd-btns">
            <button type="button" className="cd-btn sm" disabled={!!problem} title={problem || undefined} onClick={() => decide(false)}>
              {toTeam ? "Send to our team" : "Decline video"}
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
