import { briefEditsNear, campaignAt, editRows, editTime, editTiming, editsFor } from "../lib/edits";
import { CampaignPoints, KitRows, briefRows } from "./CampaignKit";

const WHO = { business: "", admin: "By Createarn", server: "By Createarn" };

/** Edits, newest first: what each one changed, with the old and the new side by side. `s`: timed against this video. */
export function EditList({ edits, s }) {
  return (
    <ol className="eh">
      {edits.map((e) => (
        <li key={e.id}>
          <p className="eh-when">
            <b>{editTime(e.at)}</b>
            <small>{[s && editTiming(e, s), WHO[e.by]].filter(Boolean).join(" \u00b7 ")}</small>
          </p>
          {editRows(e).map(([label, from, to]) => (
            <div className="eh-row" key={label}>
              <b>{label}</b>
              <p>
                <small>Before</small>
                {from}
              </p>
              <p>
                <small>After</small>
                {to}
              </p>
            </div>
          ))}
        </li>
      ))}
    </ol>
  );
}

/**
 * For whoever is deciding on a video: the brief as it was when the video was sent, and any changes
 * close enough to that to be unfair on the creator. Nothing when the gig hasn't changed since.
 */
export function BriefThen({ db, s, c, always = false }) {
  const all = editsFor(db, "campaign", c.id);
  const near = briefEditsNear(db, s);
  const changedSince = all.some((e) => e.brief && e.at > s.submittedAt);
  if (!near.length && !changedSince && !always) return null;
  const then = campaignAt(c, all, s.submittedAt);
  return (
    <div className="eh-then">
      {near.length > 0 && (
        <details>
          <summary>
            The brief changed {editTiming(near[0], s)}. See what changed
          </summary>
          <EditList edits={near} s={s} />
        </details>
      )}
      <details>
        <summary>{changedSince || near.length ? "The brief when this video was sent" : "The brief"}</summary>
        <p className="gd-brief">{then.brief}</p>
        <CampaignPoints c={then} />
        <KitRows rows={briefRows(then)} />
      </details>
    </div>
  );
}
