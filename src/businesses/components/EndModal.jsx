import { useState } from "react";
import { Modal } from "../../components/Modal";
import { useStore } from "../../context/StoreContext";
import { naira } from "../../lib/format";

/**
 * Before a campaign goes for good. Never funded: it's deleted. Funded, with no videos yet: it's
 * closed, the money goes back to the wallet, and it stays under Past campaigns.
 */
export function EndModal({ campaign: c, onClose, onDone }) {
  const { deleteCampaign, closeCampaign, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const draft = c.status === "draft";

  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      if (draft) {
        await deleteCampaign(c.id);
        toast(`“${c.title}” deleted.`);
      } else {
        const back = await closeCampaign(c.id);
        toast(`Campaign closed. ${naira(back)} is back in your wallet.`);
      }
      onDone();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={draft ? "Delete this campaign?" : "Close this campaign?"} onClose={busy ? null : onClose} corner={false}>
      {draft ? (
        <p className="mute">“{c.title}” and its brief will be gone for good. You haven't put any money in it, and creators have never seen it.</p>
      ) : (
        <ul className="bz-pause">
          <li className="go">
            <b>You get all your money back</b>
            <span>{naira(c.funded)} goes to your Createarn wallet, including our fee.</span>
          </li>
          <li className="stop">
            <b>A creator may already be filming</b>
            <span>Nobody has sent a video yet, but someone could be making one. They won't be able to send it.</span>
          </li>
          <li className="stop">
            <b>You can't open it again</b>
            <span>If you only need a break, pause it instead.</span>
          </li>
          <li className="keep">
            <b>You keep the record</b>
            <span>The brief and payments stay under Past campaigns.</span>
          </li>
        </ul>
      )}
      {err && (
        <p className="err" role="alert">
          {err}
        </p>
      )}
      <div className="bz-pause-acts">
        <button type="button" className="btn" disabled={busy} onClick={onClose}>
          Keep it
        </button>
        <button type="button" className="btn pri" disabled={busy} onClick={go}>
          {draft ? (busy ? "Deleting…" : "Delete campaign") : busy ? "Closing…" : "Close campaign"}
        </button>
      </div>
    </Modal>
  );
}
