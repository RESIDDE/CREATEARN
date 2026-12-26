import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { COUNT_DAYS } from "../lib/approvals";
import { naira } from "../lib/format";
import { campaignMoney, runningOut } from "../lib/payouts";

/** Warns a creator that a gig's money is nearly finished, before they film and again before they send. */
export function MoneyLow({ c, subs }) {
  const low = c.status === "active" && runningOut(c, subs) === "low";
  const [others, setOthers] = useState(0); // other creators' videos earning from the same money
  useEffect(() => {
    let on = true;
    setOthers(0);
    if (low)
      supabase.rpc("videos_earning", { p_campaign: c.id }).then(
        ({ data }) => on && setOthers(data || 0),
        () => {}, // the note still works without the number
      );
    return () => {
      on = false;
    };
  }, [low, c.id]);
  if (!low) return null;
  return (
    <div className="bc low" role="note">
      <b>This gig's money is almost finished</b>
      <p>
        {naira(campaignMoney(c, subs).left)} is left
        {others > 0 && `, and ${others} other video${others === 1 ? " is" : "s are"} still earning from it`}. It could finish before your {COUNT_DAYS} days are over. If it does,
        you keep what you've earned by then, but later views aren't paid.
      </p>
    </div>
  );
}
