import { useState } from "react";
import { useStore } from "../context/StoreContext";
import { Field } from "../components/Field";
import { DEFAULT_CAP, DEFAULT_FEE, DEFAULT_RATE, settingsOf } from "../lib/payouts";
import { ViewChecker } from "./ViewChecker";
import { AdminHead } from "./parts";

/** Platform defaults for new campaigns, and the view checker to test the fraud rules. */
export function AdminSettings() {
  const { db, adminSettings, toast } = useStore();
  const [f, setF] = useState(settingsOf(db));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value === "" ? "" : +e.target.value });
  const save = (e) => {
    e.preventDefault();
    if (!(f.rate > 0)) return toast("The pay rate must be more than ₦0.", "err");
    if (!(f.fee >= 0 && f.fee < 100)) return toast("The fee must be between 0% and 99%.", "err");
    if (!(f.capPct > 0 && f.capPct <= 100)) return toast("The creator cap must be between 1% and 100%.", "err");
    adminSettings({ rate: f.rate, fee: f.fee, capPct: f.capPct });
    toast("Saved. New campaigns will use these.");
  };
  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Settings" title="Settings">
        Defaults for every new campaign. To change a campaign that's already running, open it from Campaigns.
      </AdminHead>
      <form className="ad-panel" onSubmit={save}>
        <h3>New campaign defaults</h3>
        <p>Businesses never see or set these. They only see the fee as a percentage of their budget.</p>
        <div className="ad-form">
          <Field label="Pay per 1,000 views (₦)" type="number" min={1} value={f.rate} onChange={set("rate")} hint={`Default ₦${DEFAULT_RATE}`} />
          <Field label="Service fee (%)" type="number" min={0} max={99} value={f.fee} onChange={set("fee")} hint={`Default ${DEFAULT_FEE}%`} />
          <Field label="Max per creator (% of pool)" type="number" min={1} max={100} value={f.capPct} onChange={set("capPct")} hint={`Default ${DEFAULT_CAP}%`} />
        </div>
        <div className="ad-acts">
          <button className="cd-btn sm">Save defaults</button>
          <button type="button" className="cd-btn ghost sm" onClick={() => setF({ rate: DEFAULT_RATE, fee: DEFAULT_FEE, capPct: DEFAULT_CAP })}>
            Back to defaults
          </button>
        </div>
      </form>

      <section className="ad-panel ad-checker">
        <ViewChecker />
      </section>

    </div>
  );
}
