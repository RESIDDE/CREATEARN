import { useState } from "react";
import { ApprovalQueue } from "./ApprovalQueue";
import { CreatorsTable } from "./CreatorsTable";
import { EmptyState } from "../components/EmptyState";
import { FundModal } from "./components/FundModal";
import { EndModal } from "./components/EndModal";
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
import { isNoLimit, runningOut, splitBudget, videoLimit } from "../lib/payouts";
import { useStore } from "../context/StoreContext";
import { CampaignFront, campaignView, statusOf } from "./CampaignCard";
import "../creators/dash.css";
import { categoryLabel, categoryOf } from "../lib/categories";
import "./biz.css";

/** One campaign: its money in a bold card, the shop card beside it, then its views and money in plain rows, and the tables. */
export function CampaignDashboard({ go, params }) {
  const { db, setCampaignStatus } = useStore();
  const [funding, setFunding] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [ending, setEnding] = useState(false);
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
  const closed = c.status === "finished" && !!c.endedBy; // for good: it can't be topped up or changed
  const back = (c.refunded || 0) + (c.refundedFee || 0);
  const counting = subs.filter((s) => s.status === "approved").length; // still earning
  const earning = counting > 0 && `${counting} video${counting === 1 ? " is" : "s are"} still earning`;
  const low = ["active", "paused"].includes(c.status) ? runningOut(c, db.subs) : null;
  // Deleted if it was never funded, closed if no creator has sent anything. After that it stays.
  const canEnd = c.status === "draft" || (["active", "paused"].includes(c.status) && !subs.length);

  return (
    <div className="cd-page">
      <button className="cd-back" onClick={() => go("campaigns")}>
        ← All campaigns
      </button>

      <section className="cd-gig-hero">
        <div className="cd-gig-hero-text">
          <CreatorHead label={`Campaign · ${statusOf(c)}`} title={c.title} />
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
            pct={m.pool ? (100 * m.left) / m.pool : 0}
            ringLabel="budget left"
          />
          <div className="cd-btns">
            {!closed && (
              <button className="cd-btn" onClick={() => setFunding(true)}>
                {c.funded ? "Top up from wallet" : "Fund campaign"}
              </button>
            )}
            {!closed && (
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
            {canEnd && (
              <button className="cd-btn ghost" onClick={() => setEnding(true)}>
                {c.status === "draft" ? "Delete" : "Close"}
              </button>
            )}
          </div>
          {low && (
            <p className="bz-warn">
              Your budget is almost finished{earning ? `, and ${earning} from it` : ""}. {low === "full" ? "Creators can't send new videos until you top up." : "Top up to keep it going."}
            </p>
          )}
          {c.status === "finished" && !closed && (
            <p className="bz-warn">
              {back > 0 && m.left < 1
                ? `This campaign has finished, and the ${naira(back)} that was left went back to your wallet.`
                : m.left >= 1
                  ? `This campaign has finished. ${naira(m.left)} came back to it. Once every video is counted and checked, we pay any creators who were cut short, then the rest goes to your wallet.`
                  : `The budget has run out, so creators can't send new videos${earning ? ` and new views aren't paid. ${earning.replace("earning", "being counted")}` : ""}.`}{" "}
              Top up to open it again.
            </p>
          )}
          {closed && (
            <p className="cd-dim">
              {c.endedBy === "business" ? "You closed this campaign." : "Createarn closed this campaign."}
              {back > 0 && ` ${naira(back)} went back to your wallet.`}
            </p>
          )}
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
      {ending && (
        <EndModal
          campaign={c}
          onClose={() => setEnding(false)}
          onDone={() => {
            setEnding(false);
            go("campaigns");
          }}
        />
      )}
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
