import { compact, naira } from "../../lib/format";

/** What a budget buys: what goes to creators and roughly how many verified views. The fee is a quiet footnote. */
export function BudgetBreakdown({ amount, fee, rate }) {
  const pool = amount * (1 - fee / 100);
  return (
    <div className="card">
      <div className="mute small">You get about</div>
      <div className="odo">{compact((pool / Math.max(rate, 1)) * 1e3)}</div>
      <div className="mute">verified Nigerian views</div>
      <table className="sum">
        <tbody>
          <tr>
            <td>You put in</td>
            <td className="r">{naira(amount)}</td>
          </tr>
          <tr>
            <td>Goes to creators</td>
            <td className="r">{naira(pool)}</td>
          </tr>
        </tbody>
      </table>
      <p className="fee-note">Includes our {fee}% service fee</p>
    </div>
  );
}
