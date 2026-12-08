import { useState } from "react";
import { CreatorsTable } from "./CreatorsTable";
import { EmptyState } from "../components/EmptyState";
import { FundModal } from "./components/FundModal";
import { PlatformMark } from "../components/SocialIcons";
import { VideosTable } from "../components/VideosTable";
import { CreatorHead } from "../creators/GigBoard";
import { StatCard } from "../creators/StatCard";
import { CampaignKit, CampaignRules } from "../components/CampaignKit";
import { compact, naira, shortDate } from "../lib/format";
import { campaignPlatforms } from "../lib/social";
import { useStore } from "../context/StoreContext";
import { CampaignFront, STATUS, campaignView } from "./CampaignCard";
import "../creators/dash.css";
import { categoryLabel, categoryOf } from "../lib/categories";
import "./biz.css";

/** One campaign: its money in a bold card, the shop card beside it, then pastel cards and the tables. */
export function CampaignDashboard({ go, params }) {
  const { db, setCampaignStatus } = useStore();
  const [funding, setFunding] = useState(false);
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
            title="Campaign pool"
            stats={[
              { label: "Left for creators", value: naira(m.left), note: `about ${compact(m.viewsLeft)} more views` },
              { label: "Paid to creators", value: naira(m.spent), note: `of ${naira(m.pool)} pool` },
            ]}
            pct={c.funded ? 100 - m.usedPct : 0}
            ringLabel="pool left"
          />
          <div className="cd-btns">
            <button className="cd-btn" onClick={() => setFunding(true)}>
              {c.funded ? "Top up from wallet" : "Fund campaign"}
            </button>
            {c.status === "active" && (
              <button className="cd-btn ghost" onClick={() => setCampaignStatus(c.id, "paused")}>
                Pause
              </button>
            )}
            {c.status === "paused" && (
              <button className="cd-btn ghost" onClick={() => setCampaignStatus(c.id, "active")}>
                Resume
              </button>
            )}
          </div>
          {c.status === "finished" && <p className="bz-warn">The pool has run out, so the campaign has closed. Top up to keep it running.</p>}
          {c.status === "draft" && <p className="bz-warn">Creators can't see this campaign until you fund it.</p>}
        </div>
        <div className="cd-gig-hero-card" aria-hidden="true">
          <div className="bz-static">
            <CampaignFront v={v} i={mine.indexOf(c)} />
          </div>
        </div>
      </section>

      <div className="split cd-pcs">
        <div className="cd-pc-col">
          <div className="cd-pc lilac">
            <span className="cd-pc-badge">Results so far</span>
            <h3>How it's going</h3>
            <dl className="bz-results">
              <div>
                <dt>{compact(v.views)}</dt>
                <dd>verified views</dd>
              </div>
              <div>
                <dt>{v.creators}</dt>
                <dd>creators joined</dd>
              </div>
              <div>
                <dt>{subs.length}</dt>
                <dd>videos submitted</dd>
              </div>
              <div>
                <dt>{compact(likes)}</dt>
                <dd>likes and comments</dd>
              </div>
              <div>
                <dt className={v.flagged ? "bad" : ""}>{v.flagged}</dt>
                <dd>flagged as fake, not paid</dd>
              </div>
            </dl>
            <ViewSplit subs={subs} verified={v.views} />
            <span className="cd-pc-art coin" aria-hidden="true">
              <i>₦</i>
            </span>
          </div>
          <div className="cd-pc peach">
            <span className="cd-pc-badge">The brief</span>
            <h3>What creators film</h3>
            <p>{c.brief}</p>
            <CampaignRules c={c} />
            <span className="cd-pc-art hash" aria-hidden="true">
              #
            </span>
          </div>
          <div className="cd-pc sky">
            <span className="cd-pc-badge">Brand kit</span>
            <h3>What creators get</h3>
            <CampaignKit c={c} />
          </div>
        </div>
        <div className="sticky-col">
          <div className="cd-pc mint">
            <span className="cd-pc-badge">Funded {naira(c.funded)}</span>
            <h3>Payments</h3>
            {fundings.length ? (
              <ul className="bz-pays">
                {fundings.map((f) => (
                  <li key={f.id}>
                    <span>
                      <b>{f.source === "wallet" ? "From your wallet" : "Paystack"}</b>
                      <small>
                        {shortDate(f.at)} · {f.reference}
                      </small>
                    </span>
                    <b>{naira(f.amount)}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nothing yet. Fund the campaign from your wallet to go live.</p>
            )}
            <p className="cd-pc-note">
              {naira(m.pool)} goes to creators <span className="fee-note">· {c.fee}% service fee included</span>
            </p>
            <button className="cd-pc-link" onClick={() => setFunding(true)}>
              <span className="cd-pc-go">
                Add money <span aria-hidden="true">→</span>
              </span>
            </button>
            <span className="cd-pc-art play" aria-hidden="true" />
          </div>
        </div>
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
    </div>
  );
}

/**
 * Where the campaign's views stand: verified and paid, still being checked (manual review),
 * and flagged as fake. Unverified views are never paid.
 */
function ViewSplit({ subs, verified }) {
  const sum = (f) => subs.filter(f).reduce((a, s) => a + (s.stats?.views || 0), 0);
  const flagged = sum((s) => s.status === "flagged");
  const checking = sum((s) => s.status !== "paid" && s.status !== "flagged");
  const total = verified + checking + flagged;
  if (!total) return null;
  const parts = [
    ["ok", "Verified", verified, "paid for"],
    ["wait", "Being checked", checking, "not paid yet"],
    ["bad", "Flagged", flagged, "never paid"],
  ];
  return (
    <div className="bz-split">
      <div className="bz-split-bar" role="img" aria-label={parts.map(([, l, n]) => `${l} ${compact(n)}`).join(", ")}>
        {parts.map(([k, , n]) => n > 0 && <span key={k} className={k} style={{ flexGrow: n }} />)}
      </div>
      <ul>
        {parts.map(([k, l, n, note]) => (
          <li key={k}>
            <i className={k} aria-hidden="true" />
            <b>{compact(n)}</b> {l.toLowerCase()} <small>· {note}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
