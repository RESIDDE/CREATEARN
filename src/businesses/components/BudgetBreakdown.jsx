import { AdCompare } from "../../components/AdCompare";
import { compact, naira } from "../../lib/format";
import { viewsFor } from "../../lib/payouts";

/**
 * What a budget buys: roughly how many verified views, and what the same money gets in ads.
 * The platform fee is already taken out of the view estimate and is never shown to businesses.
 */
export function BudgetBreakdown({ amount, fee, rate }) {
  const views = viewsFor(amount, { rate, fee });
  return (
    <div className="card">
      <div className="mute small">You get about</div>
      <div className="odo">{compact(views)}</div>
      <div className="mute">verified Nigerian views</div>
      <table className="sum">
        <tbody>
          <tr>
            <td>Your budget</td>
            <td className="r">{naira(amount)}</td>
          </tr>
          <tr>
            <td>Estimated verified views</td>
            <td className="r">≈ {compact(views)}</td>
          </tr>
        </tbody>
      </table>
      <AdCompare amount={amount} views={views} />
    </div>
  );
}
