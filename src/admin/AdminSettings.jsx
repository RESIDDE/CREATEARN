import { useState } from "react";
import { useStore } from "../context/StoreContext";
import { Field } from "../components/Field";
import { naira } from "../lib/format";
import { DEFAULT_CAP, DEFAULT_FEE, DEFAULT_RATE, DEFAULT_TIKTOK_RATE, MAX_RATE, MIN_RATE, settingsOf } from "../lib/payouts";
import { ViewChecker } from "./ViewChecker";
import { useGuard } from "./Guard";
import { AdminHead, NoAccess, useAdmin } from "./parts";

/** Platform defaults for new campaigns, and the view checker to test the fraud rules. */
export function AdminSettings() {
  const { db, adminSettings, toast } = useStore();
  const { can } = useAdmin();
  const [f, setF] = useState(settingsOf(db));
  const [guard, rules] = useGuard();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value === "" ? "" : +e.target.value });
  const save = (e) => {
    e.preventDefault();
    if (!(f.rate >= MIN_RATE && f.rate <= MAX_RATE)) return toast(`The starting pay rate must be between ₦${MIN_RATE} and ₦${MAX_RATE}.`, "err");
    if (!(f.tiktokRate >= 0)) return toast("The TikTok comparison rate can't be below ₦0.", "err");
    if (!(f.fee >= 0 && f.fee < 100)) return toast("The fee must be between 0% and 99%.", "err");
    if (!(f.capPct > 0 && f.capPct <= 100)) return toast("The creator cap must be between 1% and 100%.", "err");
    const was = settingsOf(db);
    const pct = (v) => v + "%";
    const facts = [
      ["Starting pay per 1,000 views", "rate", naira],
      ["Service fee", "fee", pct],
      ["Max per creator", "capPct", pct],
      ["TikTok comparison", "tiktokRate", naira],
    ]
      .filter(([, k]) => was[k] !== f[k])
      .map(([l, k, show]) => [l, `${show(was[k])} → ${show(f[k])}`]);
    if (!facts.length) return toast("Nothing has changed.");
    const run = () => {
      try {
        adminSettings({ rate: f.rate, fee: f.fee, capPct: f.capPct, tiktokRate: f.tiktokRate });
        toast("Saved. New campaigns will use these.");
      } catch (err) {
        toast(err.message, "err");
      }
    };
    guard({ rule: "settings", facts, run });
  };
  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Settings" title="Settings">
        Defaults for every new campaign. To change a campaign that's already running, open it from Campaigns.
      </AdminHead>
      <form className="ad-panel" onSubmit={save}>
        <h3>New campaign defaults</h3>
        <p>Businesses choose their own pay rate between ₦{MIN_RATE} and ₦{MAX_RATE} per 1,000 views; the rate here is where the slider starts. They see the fee before they pay.</p>
        <div className="ad-form">
          <Field label="Starting pay per 1,000 views (₦)" type="number" min={MIN_RATE} max={MAX_RATE} value={f.rate} onChange={set("rate")} hint={`₦${MIN_RATE}–₦${MAX_RATE}. Default ₦${DEFAULT_RATE}`} />
          <Field label="Service fee (%)" type="number" min={0} max={99} value={f.fee} onChange={set("fee")} hint={`Default ${DEFAULT_FEE}%`} />
          <Field label="Max per creator (% of pool)" type="number" min={1} max={100} value={f.capPct} onChange={set("capPct")} hint={`Default ${DEFAULT_CAP}%`} />
          <Field
            label="TikTok comparison (₦ per 1,000 views)"
            type="number"
            min={0}
            value={f.tiktokRate}
            onChange={set("tiktokRate")}
            hint={`What creators see as "TikTok would pay". Default ₦${DEFAULT_TIKTOK_RATE}, about TikTok's Creator Fund rate.`}
          />
        </div>
        <div className="ad-acts">
          {!can("settings") && <NoAccess>You can't change settings.</NoAccess>}
          <button className="cd-btn sm" disabled={!can("settings")}>Save defaults</button>
          <button type="button" className="cd-btn ghost sm" onClick={() => setF({ rate: DEFAULT_RATE, fee: DEFAULT_FEE, capPct: DEFAULT_CAP, tiktokRate: DEFAULT_TIKTOK_RATE })}>
            Back to defaults
          </button>
        </div>
      </form>
      {rules}

      <section className="ad-panel ad-checker">
        <ViewChecker />
      </section>

    </div>
  );
}
