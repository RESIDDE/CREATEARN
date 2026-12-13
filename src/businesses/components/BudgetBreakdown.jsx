import { compact, naira } from "../../lib/format";
import { splitBudget, viewsFor } from "../../lib/payouts";

/** What a budget buys and where it goes: Createarn's fee, the money for creators, and the views that pays for. */
export function BudgetBreakdown({ amount, fee, rate }) {
  const views = viewsFor(amount, { rate, fee });
  const split = splitBudget(amount, fee);
  return (
    <div className="card">
      <div className="mute small">You get about</div>
      <div className="odo">{compact(views)}</div>
      <div className="mute">verified Nigerian views, plus free bonus views</div>
      <table className="sum">
        <tbody>
          <tr>
            <td>Your budget</td>
            <td className="r">{naira(amount)}</td>
          </tr>
          <tr>
            <td>Createarn fee ({fee}%)</td>
            <td className="r">{naira(split.fee)}</td>
          </tr>
          <tr>
            <td>For creators</td>
            <td className="r">{naira(split.creators)}</td>
          </tr>
          <tr>
            <td>Estimated verified views</td>
            <td className="r">≈ {compact(views)}</td>
          </tr>
          <tr>
            <td>Bonus views</td>
            <td className="r">+ extra, free</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
