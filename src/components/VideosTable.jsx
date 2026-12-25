import { Fragment, useState } from "react";
import { Countries } from "./Countries";
import { Reasons } from "./Reasons";
import { SubChip } from "./Chips";
import { useStore } from "../context/StoreContext";
import { compact, naira, round1, shortDate } from "../lib/format";
import { countEnds, withAdmin } from "../lib/approvals";
import { checkSoFar } from "../lib/fraudCheck";

/** The parts of a video's story the score doesn't tell: the business's decision, and why pay was cut short. */
function VideoNotes({ s, c, own }) {
  const full = s.check && c ? (s.check.payableViews / 1e3) * c.rate : 0;
  return (
    <>
      {s.status === "awaiting" && !withAdmin(s) && <p className="small">Waiting for the business to approve it.</p>}
      {withAdmin(s) && <p className="small">{s.appealedAt ? "The creator asked for a review, so our team is deciding." : s.referredAt ? "The brief changed close to when this was sent, so our team is deciding." : "The 24 hours to decide are up, so our team is deciding."}</p>}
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

/** Everything under a video once it's opened. */
function VideoDetails({ s, c, check, own }) {
  const { likes = 0, comments = 0, shares = 0 } = s.stats;
  return (
    <>
      <VideoNotes s={s} c={c} own={own} />
      <p className="small">
        {compact(likes)} {likes === 1 ? "like" : "likes"} · {compact(comments)} {comments === 1 ? "comment" : "comments"} · {compact(shares)} {shares === 1 ? "share" : "shares"}
      </p>
      {check?.soFar && <p className="small mute">The score so far, from the latest numbers. It can change until the final check decides the pay.</p>}
      {check && <Reasons why={check.why} />}
      <Countries stats={s.stats} />
      <a className="small" href={s.url} target="_blank" rel="noreferrer">
        Open video
      </a>
    </>
  );
}

/** A video on a phone: one short row that opens to show the rest. */
function VideoRow({ s, c, check, name, own, open, onToggle }) {
  const { views, ng } = s.stats;
  return (
    <li>
      <button type="button" className="vl-top" aria-expanded={open} onClick={onToggle}>
        <span className="vl-main">
          <b>{name || `${s.platform} · ${shortDate(s.submittedAt)}`}</b>
          <small className="mute">
            {name && `${shortDate(s.submittedAt)} · `}
            {compact(views)} {views === 1 ? "view" : "views"}
            {check && ` · Score ${check.score}`}
          </small>
          <SubChip sub={s} />
        </span>
        {["paid", "approved"].includes(s.status) && (
          <span className="vl-pay">
            <b>{naira(s.pay)}</b>
            {s.status === "approved" && <small className="mute">so far</small>}
          </span>
        )}
        <svg className="vl-arrow" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className="vl-more">
          <dl>
            <div>
              <dt>In Nigeria</dt>
              <dd>{ng == null ? "n/a" : ng + "%"}</dd>
            </div>
            <div>
              <dt>Engagement</dt>
              <dd>{check ? round1(check.engagement) + "%" : "–"}</dd>
            </div>
            <div>
              <dt>Score</dt>
              <dd>{check?.score ?? "–"}</dd>
            </div>
          </dl>
          <VideoDetails s={s} c={c} check={check} own={own} />
        </div>
      )}
    </li>
  );
}

export function VideosTable({ subs, creators, showCreator = true }) {
  const { db } = useStore();
  const [open, setOpen] = useState(null);
  const toggle = (id) => setOpen(open === id ? null : id);
  const sorted = [...subs].sort((a, b) => b.submittedAt - a.submittedAt);
  return (
    <>
      {/* Phones get the short rows, wider screens the table (styles.css shows one of them). */}
      <ul className="vlist">
        {sorted.map((s) => (
          <VideoRow
            key={s.id}
            s={s}
            c={db.campaigns.find((x) => x.id === s.campaignId)}
            check={checkSoFar(s)}
            name={showCreator && creators.find((x) => x.id === s.creatorId)?.name}
            own={!showCreator}
            open={open === s.id}
            onToggle={() => toggle(s.id)}
          />
        ))}
      </ul>
      <table className="stack vtable">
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
          {sorted.map((s) => {
              const cr = creators.find((c) => c.id === s.creatorId);
              const check = checkSoFar(s);
              const soFar = check?.soFar && <div className="mute small">so far</div>;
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
                    <td className="r">
                      {check ? round1(check.engagement) + "%" : "–"}
                      {soFar}
                    </td>
                    <td className="r">
                      {check?.score ?? "–"}
                      {soFar}
                    </td>
                    <td>
                      <SubChip sub={s} />
                    </td>
                    <td className="r">{naira(s.status === "paid" ? s.pay : 0)}</td>
                  </tr>
                  {open === s.id && (
                    <tr className="detail">
                      <td colSpan={8}>
                        <VideoDetails s={s} check={check} c={db.campaigns.find((x) => x.id === s.campaignId)} own={!showCreator} />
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
