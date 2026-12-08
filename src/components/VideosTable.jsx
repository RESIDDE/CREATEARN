import { Fragment, useState } from "react";
import { Reasons } from "./Reasons";
import { SubChip } from "./Chips";
import { compact, naira, round1, shortDate } from "../lib/format";

export function VideosTable({ subs, creators, showCreator = true }) {
  const [open, setOpen] = useState(null);
  const toggle = (id) => setOpen(open === id ? null : id);
  return (
    <>
      <table className="stack">
        <thead>
          <tr>
            {showCreator && <th>Creator</th>}
            <th>Video</th>
            <th className="r">Views</th>
            <th className="r">In Nigeria</th>
            <th className="r">Engagement</th>
            <th className="r">Score</th>
            <th>Status</th>
            <th className="r">Paid</th>
          </tr>
        </thead>
        <tbody>
          {[...subs]
            .sort((a, b) => b.submittedAt - a.submittedAt)
            .map((s) => {
              const cr = creators.find((c) => c.id === s.creatorId);
              return (
                <Fragment key={s.id}>
                  <tr
                    className="click"
                    tabIndex={0}
                    onClick={() => toggle(s.id)}
                    onKeyDown={(e) => e.key === "Enter" && toggle(s.id)}
                  >
                    {showCreator && (
                      <td>
                        <b>{cr?.name}</b>
                      </td>
                    )}
                    <td>
                      {s.platform}
                      <div className="mute small">{shortDate(s.submittedAt)}</div>
                    </td>
                    <td className="r">{compact(s.stats.views)}</td>
                    <td className="r">{s.stats.ng == null ? "n/a" : s.stats.ng + "%"}</td>
                    <td className="r">{round1(s.check.engagement)}%</td>
                    <td className="r">{s.check.score}</td>
                    <td>
                      <SubChip sub={s} />
                    </td>
                    <td className="r">{naira(s.pay)}</td>
                  </tr>
                  {open === s.id && (
                    <tr className="detail">
                      <td colSpan={8}>
                        <Reasons why={s.check.why} />
                        <a className="small" href={s.url} target="_blank" rel="noreferrer">
                          Open video
                        </a>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
        </tbody>
      </table>
      <p className="note">Tap a video to see why it passed or failed.</p>
    </>
  );
}
