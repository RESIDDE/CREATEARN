import { useState } from "react";
import { ApprovalQueue } from "./ApprovalQueue";
import { CreatorsTable } from "./CreatorsTable";
import { EmptyState } from "../components/EmptyState";
import { FundModal } from "./components/FundModal";
import { PauseModal } from "./components/PauseModal";
import { PlatformMark } from "../components/SocialIcons";
import { VideosTable } from "../components/VideosTable";
import { EditList } from "../components/EditHistory";
import { editsFor } from "../lib/edits";
import { CreatorHead } from "../creators/GigBoard";
import { StatCard } from "../creators/StatCard";
import { CampaignPoints, KitFiles, KitRows, briefRows } from "../components/CampaignKit";
import { Drop } from "../components/Drop";
import { compact, naira, shortDate } from "../lib/format";
import { placesOf } from "../lib/nigeria";
import { lengthChip } from "../lib/advert";
import { campaignPlatforms } from "../lib/social";
import { awaitingApproval } from "../lib/approvals";
import { isNoLimit, splitBudget, videoLimit } from "../lib/payouts";
import { useStore } from "../context/StoreContext";
import { CampaignFront, STATUS, campaignView } from "./CampaignCard";
import "../creators/dash.css";
import { categoryLabel, categoryOf } from "../lib/categories";
import "./biz.css";

/** One campaign: its money in a bold card, the shop card beside it, then its views and money in plain rows, and the tables. */
export function CampaignDashboard({ go, params }) {
  const { db, setCampaignStatus } = useStore();
  const [funding, setFunding] = useState(false);
  const [pausing, setPausing] = useState(false);
  const mine = db.campaigns.filter((c2) => c2.businessId === db.session.id).sort((a, b) => b.createdAt - a.createdAt);
  const c = mine.find((x) => x.id === params.id) || mine[0];
  if (!c)
    return (
      <EmptyState
        title="No campaign selected"
        action={
          <button className="btn pri" onClick={() => go("campaigns")}>
            Back to campaigns
          </button>
        }
      />
    );
  const v = campaignView(db, c, mine.indexOf(c));
  const { m, subs } = v;
  const likes = subs.reduce((a, s) => a + s.stats.likes + s.stats.comments, 0);
  const fundings = db.fundings.filter((f) => f.campaignId === c.id).sort((a, b) => b.at - a.at);
  const plats = campaignPlatforms(c);
  const edits = editsFor(db, "campaign", c.id);
  const waiting = awaitingApproval(db, db.session.id, c.id);
  const split = splitBudget(c.funded, c.fee);

  return (
    <div className="cd-page">
      <button className="cd-back" onClick={() => go("campaigns")}>
        ← All campaigns
      </button>

      <section className="cd-gig-hero">
        <div className="cd-gig-hero-text">
          <CreatorHead label={`Campaign · ${STATUS[c.status]}`} title={c.title} />
          <div className="cd-chips">
            <PlatformMark platforms={plats} className="cd-chip plat" size={16} />
            <span className="cd-chip">{categoryLabel(categoryOf(c, db))}</span>
            {(c.hashtags?.length ? c.hashtags : [c.hashtag]).map((t) => (
              <span className="cd-chip mono" key={t}>
                {t}
              </span>
            ))}
            {Object.entries(c.tagHandles || {})
              .filter(([, h]) => h)
              .map(([p, h]) => (
                <span className="cd-chip" key={p}>
                  Tag {h}
                </span>
              ))}
          </div>
          <StatCard
            title="Campaign budget"
            stats={[
              { label: "Budget left", value: naira(m.left), note: `about ${compact(m.viewsLeft)} more views` },
              { label: "Spent or set aside", value: naira(m.spent), note: `of ${naira(m.pool)} budget` },
            ]}
            pct={c.funded ? 100 - m.usedPct : 0}
            ringLabel="budget left"
          />
          <div className="cd-btns">
            <button className="cd-btn" onClick={() => setFunding(true)}>
              {c.funded ? "Top up from wallet" : "Fund campaign"}
            </button>
            {!(c.status === "finished" && c.endedBy) && (
              <button className="cd-btn ghost" onClick={() => go("edit-campaign", { id: c.id })}>
                Edit
              </button>
            )}
            {c.status === "active" && (
              <button className="cd-btn ghost" onClick={() => setPausing(true)}>
                Pause
              </button>
            )}
            {c.status === "paused" && (
              <button className="cd-btn ghost" onClick={() => setCampaignStatus(c.id, "active")}>
                Resume
              </button>
            )}
          </div>
          {c.status === "finished" && <p className="bz-warn">The budget has run out, so the campaign has closed. Top up to keep it running.</p>}
          {c.status === "draft" && <p className="bz-warn">Creators can't see this campaign until you fund it.</p>}
        </div>
        <div className="cd-gig-hero-card" aria-hidden="true">
          <div className="bz-static">
            <CampaignFront v={v} i={mine.indexOf(c)} />
          </div>
        </div>
      </section>

      {waiting.length > 0 && <ApprovalQueue subs={waiting} />}

      <div className="cp">
        <Views subs={subs} v={v} likes={likes} />
        <section className="cp-col" aria-labelledby="cp-money">
          <h2 id="cp-money">Money</h2>
          <p className="cp-big">
            <b>{naira(c.funded)}</b>
            <span>{c.funded ? "put into this campaign" : "put in so far. Fund it to go live."}</span>
          </p>
          {c.funded > 0 && (
            <KitRows
              rows={[
                ["For creators", naira(split.creators)],
                [`Createarn's fee (${c.fee}%)`, naira(split.fee)],
                ["Pays for", `about ${compact(m.estViews)} views`],
                ["Most for one creator", isNoLimit(c) ? "No limit" : `${naira((split.creators * c.capPct) / 100)} (${c.capPct}% of the creators' money)`],
                videoLimit(c) > 0 && ["Most for one video", naira(videoLimit(c)) + (c.videoPct > 0 ? ` (${c.videoPct}% of the creators' money)` : "")],
              ].filter(Boolean)}
            />
          )}
        </section>
      </div>

      <div className="cp-more">
        {fundings.length > 0 && (
          <Drop title="Payments" sub={fundings.length > 1 ? `${fundings.length} payments, the last on ${shortDate(fundings[0].at)}` : `1 payment, on ${shortDate(fundings[0].at)}`}>
            <KitRows
              rows={fundings.map((f) => [
                shortDate(f.at),
                <span className="cp-pay">
                  <span>
                    {f.source === "wallet" ? "From your wallet" : "Paystack"} <small>{f.reference}</small>
                  </span>
                  <b>{naira(f.amount)}</b>
                </span>,
              ])}
            />
          </Drop>
        )}
        <Drop title="Your brief" sub={[c.hashtag, lengthChip(c), placesOf(c)?.join(", ") || "All of Nigeria"].filter(Boolean).join(" · ")}>
          <div className="cp-brief">
            <div>
              <p className="gd-brief">{c.brief}</p>
              <CampaignPoints c={c} />
            </div>
            <KitRows rows={briefRows(c)} />
          </div>
          <KitFiles c={c} />
        </Drop>
        {edits.length > 0 && (
          <Drop title="Edit history" sub={`${edits.length} edit${edits.length === 1 ? "" : "s"}, the last on ${shortDate(edits[0].at)}. Only you and Createarn can see this`}>
            <EditList edits={edits} />
          </Drop>
        )}
      </div>

      <section className="bz-sec">
        <h2 className="cd-h2">Creators</h2>
        {subs.length ? (
          <CreatorsTable subs={subs} creators={db.creators} />
        ) : (
          <p className="cd-dim">{c.status === "draft" ? "Fund the campaign so creators can see it." : "Creators show up here as soon as they submit videos."}</p>
        )}
      </section>
      {subs.length > 0 && (
        <section className="bz-sec">
          <h2 className="cd-h2">Every video</h2>
          <VideosTable subs={subs} creators={db.creators} />
        </section>
      )}
      {funding && <FundModal campaign={c} go={go} onClose={() => setFunding(false)} />}
      {pausing && <PauseModal campaign={c} onClose={() => setPausing(false)} />}
    </div>
  );
}

/**
 * The campaign's views: one number, a bar when they're split between verified (paid for), still
 * being counted (or waiting for approval) and flagged as fake (never paid), then who made them.
 */
function Views({ subs, v, likes }) {
  const sum = (f) => subs.filter(f).reduce((a, s) => a + (s.stats?.views || 0), 0);
  const parts = [
    ["ok", "verified", v.views],
    ["wait", "being counted", sum((s) => ["review", "awaiting", "approved"].includes(s.status))],
    ["bad", "flagged as fake, never paid", sum((s) => s.status === "flagged" || s.status === "rejected")],
  ].filter(([, , n]) => n > 0);
  const counting = parts.find(([k]) => k === "wait")?.[2] || 0;
  const early = !v.views && counting > 0; // nothing verified yet, but views are coming in
  const many = (n, one) => [compact(n), n === 1 ? one : one + "s"];
  return (
    <section className="cp-col" aria-labelledby="cp-views">
      <h2 id="cp-views">Views</h2>
      <p className="cp-big">
        <b>{compact(early ? counting : v.views)}</b>
        <span>{early ? "being counted. You only pay for the ones that pass our checks." : "verified views"}</span>
      </p>
      {parts.length > 1 && (
        <div className="cp-split">
          <div aria-hidden="true">
            {parts.map(([k, , n]) => (
              <span key={k} className={k} style={{ flexGrow: n }} />
            ))}
          </div>
          <ul>
            {parts.map(([k, label, n]) => (
              <li key={k}>
                <i className={k} aria-hidden="true" />
                <b>{compact(n)}</b> {label}
              </li>
            ))}
          </ul>
        </div>
      )}
      {subs.length > 0 && (
        <dl className="cp-nums">
          {[many(v.creators, "creator"), many(subs.length, "video"), [compact(likes), "likes and comments"]].map(([n, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
      )}
      {v.bonus >= 1 && <p className="cp-note">You weren't charged for {compact(v.bonus)} of the verified views. They came after a creator reached their limit, or after the budget ran out.</p>}
    </section>
  );
}
