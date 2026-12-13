import { lengthOf } from "../lib/nigeria";
import { categoryLabel, categoryOf } from "../lib/categories";
import { useState } from "react";
import { EmptyState } from "../components/EmptyState";
import { Modal } from "../components/Modal";
import { SubmitVideo } from "./SubmitVideo";
import { VideosTable } from "../components/VideosTable";
import { APPROVAL_DAYS } from "../lib/approvals";
import { campaignMoney } from "../lib/payouts";
import { compact, naira, rateBoth } from "../lib/format";
import { useMe, useStore } from "../context/StoreContext";
import { CreatorHead, GigFront, gigFace } from "./GigBoard";
import { PlatformMark } from "../components/SocialIcons";
import { campaignPlatforms } from "../lib/social";
import { StatCard } from "./StatCard";
import { CampaignKit, CampaignPoints, CampaignRules, campaignRules } from "../components/CampaignKit";
import "./dash.css";

export function GigDetail({ go, params }) {
  const { db, toast } = useStore();
  const me = useMe();
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const c = db.campaigns.find((x) => x.id === params.id);
  if (!c || db.businesses.find((x) => x.id === c.businessId)?.suspended)
    return (
      <EmptyState
        title="Gig not found"
        action={
          <button className="btn pri" onClick={() => go("gigs")}>
            Back to gigs
          </button>
        }
      />
    );
  const b = db.businesses.find((x) => x.id === c.businessId);
  const m = campaignMoney(c, db.subs);
  const mine = db.subs.filter((s) => s.campaignId === c.id && s.creatorId === me.id);
  const earned = mine.reduce((a, s) => a + s.pay, 0);
  const cap = (m.pool * c.capPct) / 100;
  // what this creator can still be paid here: their own limit, or what's left, whichever is smaller
  const canEarn = Math.max(0, Math.min(cap - earned, m.left));
  // Everything the caption needs: the hashtags and the business's handles.
  const { handles, tags } = campaignRules(c);
  const caption = [...tags, ...new Set(handles.map(([, h]) => h))].join(" ");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast("Copy failed – type the hashtag yourself", "err");
    }
  };
  return (
    <div className="cd-page">
      <button className="cd-back" onClick={() => go("gigs")}>
        ← All gigs
      </button>
      <section className="cd-gig-hero">
        <div className="cd-gig-hero-text">
          <CreatorHead label={`${b?.name || "Gig"}${b?.area ? " · " + b.area : ""}`} title={c.title} />
          <div className="cd-chips">
            <PlatformMark platforms={campaignPlatforms(c)} className="cd-chip plat" size={16} />
            <span className="cd-chip ok">{rateBoth(c.rate)} per 1,000 views</span>
            <span className="cd-chip">{categoryLabel(categoryOf(c, db))}</span>
            {lengthOf(c.length) && <span className="cd-chip">{lengthOf(c.length).label} video</span>}
            <button className="cd-chip mono cd-copy" onClick={copy} aria-label={`Copy hashtag ${c.hashtag}`}>
              {c.hashtag} · {copied ? "Copied" : "Copy"}
            </button>
          </div>
          {c.status === "active" && (
            <div className="cd-btns">
              <button className="cd-btn" onClick={() => setSubmitting(true)}>
                Submit your video
              </button>
            </div>
          )}
          <StatCard
            title="Your earnings on this gig"
            stats={[
              { label: "You've earned", value: naira(earned), note: `of ${naira(cap)} max` },
              { label: "Left in the pool", value: naira(m.left), note: `${Math.round(100 - m.usedPct)}% still to earn` },
            ]}
            pct={100 - m.usedPct}
            ringLabel="pool left"
          />
        </div>
        <div className="cd-gig-hero-card" aria-hidden="true">
          <div className="cd-static-card">
            <GigFront g={{ c, b, m, earned, face: gigFace(db, c.id) }} />
          </div>
        </div>
      </section>
      {/* Colourful pastel cards: badge, title, copy and a soft 3D shape in the corner */}
      <div className="split cd-pcs">
        <div className="cd-pc-col">
          <div className="cd-pc peach">
            <span className="cd-pc-badge">The brief</span>
            <h3>What to film</h3>
            <p>{c.brief}</p>
            <CampaignPoints c={c} />
            <CampaignRules c={c} />
            <button className="cd-pc-link" onClick={copy} aria-label={`Copy caption tags: ${caption}`}>
              <span className="cd-pc-tag">{caption}</span>
              <span className="cd-pc-go">
                {copied ? "Copied" : "Copy for caption"} <span aria-hidden="true">→</span>
              </span>
            </button>
            <span className="cd-pc-art hash" aria-hidden="true">#</span>
          </div>
          <div className="cd-pc lilac">
            <span className="cd-pc-badge">{rateBoth(c.rate)} per 1,000 views</span>
            <h3>How you get paid</h3>
            <ul>
              <li>Only viewers in Nigeria count, when the platform tells us the country.</li>
              <li>
                {`Your limit on this gig is `}
                <b>{naira(cap)}</b>
                {` (${c.capPct}% of its money for creators), shared across all the videos you submit here.`}
              </li>
              <li>
                {"You're paid until your limit or the gig's money runs out, whichever comes first. Views after that aren't paid. Right now you can still earn up to "}
                <b>{naira(canEarn)}</b>
                {` (about ${compact((canEarn / c.rate) * 1e3)} views).`}
              </li>
              {c.maxPerVideo > 0 && (
                <li>
                  One video can earn at most <b>{naira(c.maxPerVideo)}</b>.
                </li>
              )}
              <li>
                {b?.name || "The business"} approves your video first, within {APPROVAL_DAYS} days. If they don't answer in time, our team decides.
              </li>
              <li>You keep 100% of this rate. Createarn's fee comes from the business, not from you.</li>
              {c.adRights && <li>They'd like to use approved videos in their ads. You choose yes or no when you submit.</li>}
              <li>Money waits 7 days in your wallet, then you can withdraw it.</li>
              <li>Bought views get flagged and are never paid.</li>
            </ul>
            <span className="cd-pc-art coin" aria-hidden="true">
              <i>₦</i>
            </span>
          </div>
          <div className="cd-pc sky">
            <span className="cd-pc-badge">Brand kit</span>
            <h3>Files and details</h3>
            <CampaignKit c={c} />
          </div>
        </div>
        <div className="sticky-col" id="submit-video">
          {c.status === "active" ? (
            <div className="cd-pc mint">
              <span className="cd-pc-badge">{campaignPlatforms(c).length > 1 ? "TikTok or Instagram" : `${campaignPlatforms(c)[0]} only`}</span>
              <h3>Posted your video?</h3>
              <ol className="small steps-list">
                <li>
                  {"Post it on "}
                  {campaignPlatforms(c).join(" or ")}
                  {" with "}
                  <b>{c.hashtag}</b>
                  {" in the caption."}
                </li>
                <li>Send us the link. Once the business approves it, we check the views and pay you for the real ones.</li>
              </ol>
              <button className="cd-btn" onClick={() => setSubmitting(true)}>
                Submit your video
              </button>
              <span className="cd-pc-art play" aria-hidden="true" />
            </div>
          ) : (
            <div className="cd-pc sky">
              <span className="cd-pc-badge">{c.status === "finished" ? "Pool empty" : "Paused"}</span>
              <h3>Not taking videos</h3>
              <p>
                {"This campaign is "}
                {c.status === "finished" ? "out of money for now" : "paused"}.
              </p>
            </div>
          )}
        </div>
      </div>
      {submitting && (
        <Modal title="Submit your video" onClose={() => setSubmitting(false)}>
          <SubmitVideo campaign={c} className="sv-modal" go={go} />
        </Modal>
      )}
      {mine.length > 0 && (
        <section className="sec">
          <h2>Your videos for this gig</h2>
          <VideosTable subs={mine} creators={db.creators} showCreator={false} />
        </section>
      )}
    </div>
  );
}
