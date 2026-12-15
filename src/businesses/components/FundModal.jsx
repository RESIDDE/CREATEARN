import { useState } from "react";
import { BudgetBreakdown } from "./BudgetBreakdown";
import { MoneyInput } from "../../components/MoneyInput";
import { MIN_FUNDING, bizWallet } from "../../lib/payouts";
import { Modal } from "../../components/Modal";
import { naira } from "../../lib/format";
import { useStore } from "../../context/StoreContext";

/**
 * Two jobs, one window:
 *  - campaign given: move money into it, from the wallet (default when it can cover it) or straight from Paystack;
 *  - no campaign: top up the business wallet with Paystack.
 */
export function FundModal({ campaign, defaultAmount, onClose, onDone, go }) {
  const { db, fundCampaign, fundFromWallet, topUpWallet, toast } = useStore();
  const w = bizWallet(db.session.id, db);
  const [amount, setAmount] = useState(defaultAmount || (campaign ? Math.min(Math.max(w.balance, MIN_FUNDING), 5e5) : 5e5));
  const [source, setSource] = useState(campaign && w.balance >= MIN_FUNDING ? "wallet" : "paystack");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const fromWallet = campaign && source === "wallet";

  const pay = async () => {
    if (amount < MIN_FUNDING) return setErr(`Minimum is ${naira(MIN_FUNDING)}`);
    if (fromWallet && amount > w.balance) return setErr(`Your wallet has ${naira(w.balance)}. Lower the amount or pay with Paystack.`);
    setBusy(true);
    setErr("");
    try {
      if (!campaign) {
        const res = await topUpWallet(amount);
        toast(`${naira(amount)} added to your wallet. Ref ${res.reference}`);
      } else if (fromWallet) {
        await fundFromWallet(campaign.id, amount);
        toast(`${naira(amount)} moved from your wallet into “${campaign.title}”.`);
      } else {
        const res = await fundCampaign(campaign.id, amount);
        toast(`${naira(amount)} added to the campaign. Ref ${res.reference}`);
      }
      onDone?.();
      onClose();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const title = !campaign ? "Fund your wallet" : campaign.funded ? "Top up campaign" : "Fund campaign";
  return (
    <Modal title={title} onClose={busy ? null : onClose}>
      <p className="mute">
        {!campaign
          ? "Money in your wallet is ready to move into any campaign. Pay in once, fund campaigns whenever you like."
          : "The money is locked in this campaign. It's spent only on videos you approve, for views that pass our checks."}
      </p>
      {campaign && (
        <div className="bz-source" role="radiogroup" aria-label="Pay from">
          <button type="button" role="radio" aria-checked={source === "wallet"} className={source === "wallet" ? "on" : ""} onClick={() => setSource("wallet")}>
            <b>Wallet</b>
            <small>{naira(w.balance)} available</small>
          </button>
          <button type="button" role="radio" aria-checked={source === "paystack"} className={source === "paystack" ? "on" : ""} onClick={() => setSource("paystack")}>
            <b>Paystack</b>
            <small>Card, transfer or USSD</small>
          </button>
        </div>
      )}
      <label className="field" htmlFor="fund-amt">
        <span>Amount</span>
      </label>
      <MoneyInput id="fund-amt" value={amount} onChange={setAmount} />
      <div className="row chips-row">
        {(fromWallet ? [1e5, 25e4, 5e5, Math.floor(w.balance)] : [1e5, 25e4, 5e5, 1e6])
          .filter((v, i, a) => v >= MIN_FUNDING && a.indexOf(v) === i)
          .map((v) => (
            <button type="button" className="bz-amt" onClick={() => setAmount(v)} key={v}>
              {v === Math.floor(w.balance) && fromWallet ? `All · ${naira(v)}` : naira(v)}
            </button>
          ))}
      </div>
      {campaign && <BudgetBreakdown amount={amount} fee={campaign.fee} rate={campaign.rate} />}
      {fromWallet && w.balance < MIN_FUNDING && go && (
        <p className="small mute">
          Your wallet is empty.{" "}
          <button type="button" className="linkish" onClick={() => go("wallet")}>
            Fund it first
          </button>{" "}
          or pay with Paystack.
        </p>
      )}
      {err && <p className="err">{err}</p>}
      <button type="button" className="btn pri wide" disabled={busy} onClick={pay}>
        {busy ? "Waiting for Paystack…" : fromWallet ? `Move ${naira(amount)} from wallet` : `Pay ${naira(amount)} with Paystack`}
      </button>
      {!fromWallet && <p className="note">Prototype: no real payment is made.</p>}
    </Modal>
  );
}
