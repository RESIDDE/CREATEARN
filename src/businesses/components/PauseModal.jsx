import { useState } from "react";
import { Modal } from "../../components/Modal";
import { useStore } from "../../context/StoreContext";
import { APPROVAL_HOURS, COUNT_DAYS, awaitingApproval } from "../../lib/approvals";
import { naira } from "../../lib/format";
import { budgetMoney } from "../../lib/payouts";

/** What pausing does, before it happens: it stops new videos, not pay for the ones already approved. */
export function PauseModal({ campaign, onClose }) {
  const { db, setCampaignStatus, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const counting = db.subs.filter((s) => s.campaignId === campaign.id && s.status === "approved").length;
  const waiting = awaitingApproval(db, campaign.businessId, campaign.id).length;
  const { left } = budgetMoney(campaign, db.subs);

  const pause = async () => {
    setBusy(true);
    try {
      await setCampaignStatus(campaign.id, "paused");
      toast("Campaign paused. Approved videos keep earning.");
      onClose();
    } catch {
      setBusy(false); // the store has already shown what went wrong
    }
  };

  return (
    <Modal title="Pause campaign?" onClose={busy ? null : onClose}>
      <p className="mute">Pausing stops new videos. It doesn't stop the ones you've already approved.</p>
      <ul className="bz-pause">
        <li className="stop">
          <b>New videos stop</b>
          <span>Creators won't see this campaign in the gig list, and nobody can send you a new video until you resume.</span>
        </li>
        <li className="go">
          <b>Approved videos keep earning</b>
          <span>
            {counting > 0 && `You have ${counting} being counted now. `}
            We count each video's views until {COUNT_DAYS} days after it was sent in, then pay the creator from this campaign's budget. So your budget can still go down while it's paused.
          </span>
        </li>
        <li className="go">
          <b>Videos waiting for you still need an answer</b>
          <span>
            {waiting > 0 && `You have ${waiting} waiting now. `}
            You get {APPROVAL_HOURS} hours to decide on each one. After that, our team decides.
          </span>
        </li>
        <li className="keep">
          <b>Your money stays in the campaign</b>
          <span>{naira(left)} is left. Resume whenever you like. {db.subs.some((s) => s.campaignId === campaign.id) ? "To close the campaign for good and get back what's unspent, contact us." : "Nobody has sent a video yet, so you can also close it and get your money back."}</span>
        </li>
      </ul>
      <div className="bz-pause-acts">
        <button type="button" className="btn" disabled={busy} onClick={onClose}>
          Keep it live
        </button>
        <button type="button" className="btn pri" disabled={busy} onClick={pause}>
          {busy ? "Pausing…" : "Pause campaign"}
        </button>
      </div>
    </Modal>
  );
}
