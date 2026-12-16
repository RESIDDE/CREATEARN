import { Fragment, useState } from "react";
import { Reasons } from "./Reasons";
import { SubChip } from "./Chips";
import { useStore } from "../context/StoreContext";
import { compact, naira, round1, shortDate } from "../lib/format";
import { countEnds, withAdmin } from "../lib/approvals";

/** The parts of a video's story the score doesn't tell: the business's decision, and why pay was cut short. */
function VideoNotes({ s, c, own }) {
  const full = s.check && c ? (s.check.payableViews / 1e3) * c.rate : 0;
  return (
    <>
      {s.status === "awaiting" && !withAdmin(s) && <p className="small">Waiting for the business to approve it.</p>}
      {withAdmin(s) && <p className="small">{s.appealedAt ? "The creator asked for a review, so our team is deciding." : "The 24 hours to decide are up, so our team is deciding."}</p>}
      {s.status === "approved" && <p className="small">We count its views until {shortDate(countEnds(s))}, then check them and pay for the real ones. {naira(s.pay)} is set aside for it so far.</p>}
      {s.status === "review" && <p className="small">Our team is taking a closer look at its views before it's paid.</p>}
      {s.status === "declined" && (
        <p className="small">
          <b>Declined:</b> {s.declineReason}.{own && " If you think that's unfair, ask for a review in My videos."}
        </p>
      )}
      {s.status === "paid" && full - s.pay > 1 && (
        <p className="small">
          {compact((s.pay / c.rate) * 1e3)} of {compact(s.check.payableViews)} verified views were paid. The rest went past a limit on this campaign or the money left in it.
        </p>
      )}
      {s.adsOk && <p className="small">{own ? "You agreed that the business can use this video in its ads." : "The creator agreed that you can use this video in your ads, once approved."}</p>}
    </>
  );
}

export function VideosTable({ subs, creators, showCreator = true }) {
  const { db } = useStore();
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
                    <td className="r">{s.check ? round1(s.check.engagement) + "%" : "–"}</td>
                    <td className="r">{s.check?.score ?? "–"}</td>
                    <td>
                      <SubChip sub={s} />
                    </td>
                    <td className="r">{naira(s.status === "paid" ? s.pay : 0)}</td>
                  </tr>
                  {open === s.id && (
                    <tr className="detail">
                      <td colSpan={8}>
                        <VideoNotes s={s} c={db.campaigns.find((x) => x.id === s.campaignId)} own={!showCreator} />
                        {s.check && <Reasons why={s.check.why} />}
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
      <p className="note">Tap a video to see the details.</p>
    </>
  );
}
