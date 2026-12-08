import { compact, naira } from "../lib/format";

export function CreatorsTable({ subs, creators }) {
  const rows = Object.values(
    subs.reduce((acc, s) => {
      const r = (acc[s.creatorId] ||= {
        id: s.creatorId,
        videos: 0,
        views: 0,
        verified: 0,
        likes: 0,
        paid: 0,
        flagged: 0,
      });
      r.videos += 1;
      r.views += s.stats.views;
      r.likes += s.stats.likes + s.stats.comments;
      if (s.status === "paid") {
        r.verified += s.check.payableViews;
        r.paid += s.pay;
      }
      if (s.status === "flagged" || s.status === "rejected") r.flagged += 1;
      return acc;
    }, {}),
  ).sort((a, b) => b.verified - a.verified);
  return (
    <table className="stack">
      <thead>
        <tr>
          <th>Creator</th>
          <th className="r">Videos</th>
          <th className="r">Verified views</th>
          <th className="r">Likes and comments</th>
          <th className="r">Flagged</th>
          <th className="r">Earned</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const cr = creators.find((c) => c.id === r.id);
          return (
            <tr key={r.id}>
              <td>
                <b>{cr?.name}</b>
                <div className="mute small">{Object.values(cr?.accounts || {}).join(" · ")}</div>
              </td>
              <td className="r">{r.videos}</td>
              <td className="r">{compact(r.verified)}</td>
              <td className="r">{compact(r.likes)}</td>
              <td className="r">{r.flagged || "–"}</td>
              <td className="r">{naira(r.paid)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
