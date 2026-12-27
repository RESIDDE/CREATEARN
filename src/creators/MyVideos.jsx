import { EmptyState } from "../components/EmptyState";
import { SubChip } from "../components/Chips";
import { InstagramIcon, TikTokIcon } from "../components/SocialIcons";
import { compact, naira, round1, shortDate } from "../lib/format";
import { useRef, useState } from "react";
import { useMe, useStore } from "../context/StoreContext";
import { tiktokPayFor } from "../lib/payouts";
import { checkSoFar } from "../lib/fraudCheck";
import { KEEP_UP, canAskReview, countEnds, isMissing, missingNote, needsTeam, withAdmin } from "../lib/approvals";
import { addDays, dayKey } from "../admin/dayIssues";
import { usePages } from "../admin/parts";
import { FilterMenu, FilterTags } from "../components/FilterMenu";
import { CreatorHead, gigFace } from "./GigBoard";
import { PlayIcon, StatCard } from "./StatCard";
import "./dash.css";

const ICON = { TikTok: TikTokIcon, Instagram: InstagramIcon };

// [key, label, test]
const STATUS = [
  ["all", "All", () => true],
  ["paid", "Paid", (s) => s.status === "paid"],
  ["counting", "Counting views", (s) => s.status === "approved"],
  ["awaiting", "Waiting for business", (s) => s.status === "awaiting" && !withAdmin(s)],
  ["review", "Admin review", (s) => s.status !== "paid" && needsTeam(s)],
  ["flagged", "Not paid", (s) => ["flagged", "rejected", "declined"].includes(s.status)],
];
const WHEN = [
  ["any", "Any time"],
  ["7", "Last 7 days"],
  ["30", "Last 30 days"],
  ["dates", "Pick dates"],
];
const NO_FILTERS = { status: "all", when: "any", from: "", to: "" };
const PER_PAGE = 5;

/** The days picked, as YYYY-MM-DD, earliest first. Either can be empty: no limit on that side. */
function daysOf(f) {
  if (f.when === "any") return ["", ""];
  if (f.when === "dates") return f.from && f.to && f.from > f.to ? [f.to, f.from] : [f.from, f.to];
  const today = dayKey(Date.now());
  return [addDays(today, 1 - f.when), today];
}

/** Videos with the picked status, sent on the picked days. */
function applyFilters(list, f) {
  const test = STATUS.find(([k]) => k === f.status)[2];
  const [from, to] = daysOf(f);
  return list.filter((s) => test(s) && (!from || dayKey(s.submittedAt) >= from) && (!to || dayKey(s.submittedAt) <= to));
}

/** The filters in use, for the tags under the button. */
function tagsOf(f) {
  const day = (k) => shortDate(new Date(k + "T12:00:00").getTime());
  const [from, to] = daysOf(f);
  const dates = f.when !== "dates" ? WHEN.find(([k]) => k === f.when)[1] : from && to ? (from === to ? day(from) : `${day(from)} – ${day(to)}`) : from ? `From ${day(from)}` : to ? `Until ${day(to)}` : "";
  return [f.status !== "all" && ["status", STATUS.find(([k]) => k === f.status)[1]], f.when !== "any" && dates && ["when", dates]].filter(Boolean);
}

export function MyVideos({ go }) {
  const { db } = useStore();
  const me = useMe();
  const mine = db.subs.filter((s) => s.creatorId === me.id).sort((a, b) => b.submittedAt - a.submittedAt);
  const [f, setF] = useState(NO_FILTERS);
  const top = useRef(null);
  const shown = applyFilters(mine, f);
  const [page, pager] = usePages(shown, PER_PAGE, JSON.stringify(f), top);
  const tags = tagsOf(f);
  const today = dayKey(Date.now());
  const paidSubs = mine.filter((s) => s.status === "paid");
  const earned = paidSubs.reduce((a, s) => a + (s.pay || 0), 0);
  // Only views that passed the checks: flagged and rejected videos don't count.
  const views = paidSubs.reduce((a, s) => a + (s.check?.payableViews || 0), 0);
  const paid = paidSubs.length;
  // What TikTok would have paid for the same verified views, to compare.
  const onTikTok = tiktokPayFor(views, db);

  if (!mine.length)
    return (
      <div className="cd-page">
        <CreatorHead label="My videos" title="Nothing posted yet">
          Your submitted videos, how each one scored and what it earned will show up here.
        </CreatorHead>
        <div>
          <button className="cd-btn" onClick={() => go("gigs")}>
            Find a gig
          </button>
        </div>
      </div>
    );

  return (
    <div className="cd-page">
      <CreatorHead label={`My videos · ${mine.length}`} title="Your videos">
        Every video you've submitted, whether the business approved it, how it scored on our checks, and what it earned, next to what TikTok would have paid for the same views.
      </CreatorHead>

      <StatCard
        icon={<PlayIcon />}
        tone="violet"
        title="Your totals"
        label="Totals"
        stats={[
          { label: "Earned", value: naira(earned) },
          { label: "Verified views", value: compact(views) },
          { label: "Paid videos", value: `${paid}/${mine.length}` },
          {
            label: "TikTok would pay",
            value: naira(onTikTok),
            note: onTikTok > 0 && earned > onTikTok ? `You earned ${Math.round(earned / onTikTok)}× more here` : "for the same views",
          },
        ]}
        pct={mine.length ? (paid / mine.length) * 100 : 0}
        ringLabel="paid"
      />

      <section ref={top} className="cd-vlist" aria-labelledby="all-videos">
        <div className="gf-head">
          <h2 className="cd-h2" id="all-videos">
            All videos <small>{shown.length === mine.length ? mine.length : `${shown.length} of ${mine.length}`}</small>
          </h2>
          <FilterMenu title="Filter videos" noun="video" value={f} none={NO_FILTERS} on={tags.length} count={(d) => applyFilters(mine, d).length} onApply={setF}>
            {(draft, pick) => (
              <>
                <fieldset className="gf-group">
                  <legend>Status</legend>
                  <div className="gf-cats">
                    {STATUS.map(([k, l]) => (
                      <button type="button" key={k} aria-pressed={draft.status === k} className={"gf-cat" + (draft.status === k ? " on" : "")} onClick={() => pick("status", k)}>
                        {l} <small>{applyFilters(mine, { ...draft, status: k }).length}</small>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="gf-group">
                  <legend>Date sent</legend>
                  <div className="gf-cats">
                    {WHEN.map(([k, l]) => (
                      <button type="button" key={k} aria-pressed={draft.when === k} className={"gf-cat" + (draft.when === k ? " on" : "")} onClick={() => pick("when", k)}>
                        {l}
                      </button>
                    ))}
                  </div>
                  {draft.when === "dates" && (
                    <div className="gf-dates">
                      <label>
                        From <input type="date" value={draft.from} max={today} onChange={(e) => pick("from", e.target.value)} />
                      </label>
                      <label>
                        To <input type="date" value={draft.to} max={today} onChange={(e) => pick("to", e.target.value)} />
                      </label>
                    </div>
                  )}
                </fieldset>
              </>
            )}
          </FilterMenu>
        </div>
        <FilterTags tags={tags} value={f} none={NO_FILTERS} onApply={setF} />
        {!shown.length && <p className="gf-none">No videos match these filters now. Clear them to see all your videos.</p>}
        <ul className="cd-videos">
          {page.map((s) => {
            const c = db.campaigns.find((x) => x.id === s.campaignId);
            const f = gigFace(db, s.campaignId);
            const Icon = ICON[s.platform] || TikTokIcon;
            const check = checkSoFar(s);
            return (
              <li key={s.id}>
                <button onClick={() => c && go("gig", { id: c.id })}>
                  <span className="cd-thumb" style={{ "--a": f[0], "--b": f[1] }} aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <span className="cd-v-main">
                    <b>{c?.title || "Gig"}</b>
                    {s.caption && <small className="cd-v-cap">{s.caption}</small>}
                    <small className="cd-mono cd-dim">
                      {shortDate(s.submittedAt)} · {s.platform} · {compact(s.stats?.views || 0)} views{check && ` · ${round1(check.engagement)}% engagement`}
                    </small>
                    {s.status === "declined" && <small className="cd-dim">Declined: {s.declineReason}</small>}
                    {s.status === "rejected" && s.declineReason && <small className="cd-dim">Not paid: {s.declineReason}</small>}
                    {s.status === "declined" && c?.status === "active" && <small className="cd-dim">This gig is still open. Fix it and send a new video.</small>}
                    {s.status === "approved" && !isMissing(s) && <small className="cd-dim">{countEnds(s) > Date.now() ? `Paid after ${shortDate(countEnds(s))}` : "We're checking its views now"}</small>}
                    {withAdmin(s) && <small className="cd-dim">Our team is deciding. We'll email you.</small>}
                    {isMissing(s) ? (
                      <small className="cd-warn">{missingNote(s)}</small>
                    ) : (
                      ["awaiting", "approved"].includes(s.status) && s.platform === "TikTok" && <small className="cd-dim">{KEEP_UP}</small>
                    )}
                  </span>
                  <span className="cd-v-score cd-mono" title={check?.soFar ? "Score so far, out of 100. The final check can change it." : "Check score out of 100"}>
                    {check?.score ?? "–"}
                    <small>/100{check?.soFar && " so far"}</small>
                  </span>
                  <span className="cd-v-status">
                    <SubChip sub={s} />
                  </span>
                  <span className="cd-v-pay">
                    <b className={"cd-mono" + (s.status === "paid" && s.pay > 0 ? " in" : "")}>{naira(s.status === "review" ? 0 : s.pay)}</b>
                    {s.status === "approved" && <small className="cd-mono cd-dim" style={{ textDecoration: "none" }}>so far</small>}
                    {s.status === "paid" && s.pay > 0 && s.platform === "TikTok" && (
                      <small className="cd-mono cd-dim" title="What TikTok would have paid for the same views">
                        TikTok {naira(tiktokPayFor(s.check?.payableViews ?? s.stats?.views, db))}
                      </small>
                    )}
                  </span>
                </button>
                {canAskReview(s) && <AskReview s={s} />}
              </li>
            );
          })}
        </ul>
        {pager}
      </section>
    </div>
  );
}

/** "That's unfair": our team looks at a video the business declined. Once per video. */
function AskReview({ s }) {
  const { askReview, toast } = useStore();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open)
    return (
      <div className="cd-ask">
        <span className="cd-dim">Think that's unfair?</span>
        <button type="button" className="cd-btn ghost sm" onClick={() => setOpen(true)}>
          Ask for a review
        </button>
      </div>
    );
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await askReview(s.id, note);
      toast("Sent. Our team will watch your video and decide.");
    } catch (e2) {
      toast(e2.message, "err");
      setBusy(false);
    }
  };
  return (
    <form className="cd-ask open" onSubmit={send}>
      <label htmlFor={"ask-" + s.id}>Our team will watch your video and check it against the brief. You can ask once, and their decision is final.</label>
      <input id={"ask-" + s.id} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Why should it be approved? (optional)" autoFocus />
      <div className="cd-btns">
        <button className="cd-btn sm" disabled={busy}>
          {busy ? "Sending…" : "Send to our team"}
        </button>
        <button type="button" className="cd-btn ghost sm" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
