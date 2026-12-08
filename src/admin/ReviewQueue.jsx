import { EmptyState } from "../components/EmptyState";
import { Reasons } from "../components/Reasons";
import { SubChip } from "../components/Chips";
import { compact, naira, round1, shortDate } from "../lib/format";
import { payFor } from "../lib/payouts";
import { useStore } from "../context/StoreContext";

export function ReviewQueue() {
  const { db, decideReview, toast } = useStore();
  const queue = db.subs.filter((s) => s.status === "review");
  const flagged = db.subs
    .filter((s) => s.status === "flagged" || s.status === "rejected")
    .slice(-8)
    .reverse();
  const name = (id) => db.creators.find((c) => c.id === id)?.name;
  const camp = (id) => db.campaigns.find((c) => c.id === id);
  return (
    <div>
      <h1>Review queue</h1>
      <p className="mute">
        Videos that scored between 50 and 74. Watch the video, look at the numbers, then decide.
      </p>
      {queue.length === 0 ? (
        <EmptyState title="All clear">Nothing waiting for review.</EmptyState>
      ) : (
        <div className="gigs">
          {queue.map((s) => {
            const c = camp(s.campaignId);
            const would = payFor(c, db.subs, s.creatorId, s.check.payableViews, s.id);
            return (
              <div className="card" key={s.id}>
                <div className="row sp">
                  <b>{name(s.creatorId)}</b>
                  <span className="chip review">
                    {"Score "}
                    {s.check.score}
                  </span>
                </div>
                <div className="mute small">
                  {c?.title}
                  {" · "}
                  {s.platform}
                  {" · "}
                  {shortDate(s.submittedAt)}
                </div>
                <div className="mini-stats">
                  <span>
                    <b>{compact(s.stats.views)}</b>
                    {" views"}
                  </span>
                  <span>
                    <b>{round1(s.check.engagement)}%</b>
                    {" engagement"}
                  </span>
                  <span>
                    <b>{s.stats.ng == null ? "n/a" : s.stats.ng + "%"}</b>
                    {" Nigeria"}
                  </span>
                  <span>
                    <b>{s.stats.peak}%</b>
                    {" in peak hour"}
                  </span>
                </div>
                <Reasons why={s.check.why} />
                <a className="small" href={s.url} target="_blank" rel="noreferrer">
                  Open video
                </a>
                <div className="row tight top-gap">
                  <button
                    className="btn pri"
                    onClick={() => {
                      decideReview(s.id, true);
                      toast(`Approved – ${naira(would)} credited (7-day hold).`);
                    }}
                  >
                    {"Approve · pay "}
                    {naira(would)}
                  </button>
                  <button
                    className="btn"
                    onClick={() => {
                      decideReview(s.id, false);
                      toast("Rejected – no payout.", "err");
                    }}
                  >
                    Reject
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <section className="sec">
        <h2>Recently flagged</h2>
        {flagged.length === 0 ? (
          <p className="mute">None.</p>
        ) : (
          <table className="stack">
            <thead>
              <tr>
                <th>Creator</th>
                <th>Campaign</th>
                <th className="r">Views</th>
                <th className="r">Score</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {flagged.map((s) => (
                <tr key={s.id}>
                  <td>{name(s.creatorId)}</td>
                  <td>{camp(s.campaignId)?.title}</td>
                  <td className="r">{compact(s.stats.views)}</td>
                  <td className="r">{s.check.score}</td>
                  <td>
                    <SubChip sub={s} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
