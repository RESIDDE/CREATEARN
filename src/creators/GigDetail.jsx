import { gigIsFor, lengthOf } from "../lib/nigeria";
import { categoryLabel, categoryOf } from "../lib/categories";
import { useState } from "react";
import { EmptyState } from "../components/EmptyState";
import { Modal } from "../components/Modal";
import { SubmitVideo } from "./SubmitVideo";
import { VideosTable } from "../components/VideosTable";
import { APPROVAL_HOURS, COUNT_DAYS } from "../lib/approvals";
import { campaignMoney } from "../lib/payouts";
import { compact, naira, rateBoth } from "../lib/format";
import { useMe, useStore } from "../context/StoreContext";
import { CreatorHead, GigFront, gigFace } from "./GigBoard";
import { PlatformMark } from "../components/SocialIcons";
import { campaignPlatforms, onLiveApp } from "../lib/social";
import { KitDetails, KitFiles, CampaignPoints, CampaignRules, campaignRules } from "../components/CampaignKit";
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
  const open = c.status === "active" && onLiveApp(c) && gigIsFor(c, me); // taking videos, from this creator's state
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
          {open && (
            <div className="cd-btns">
              <button className="cd-btn" onClick={() => setSubmitting(true)}>
                Submit your video
              </button>
            </div>
          )}
          <div className="gd-earn" aria-label="Your earnings on this gig">
            <div>
              <small>You've earned</small>
              <b>{naira(earned)}</b>
              <small>of {naira(cap)} max</small>
            </div>
            <div>
              <small>Left in the pool</small>
              <b>{naira(m.left)}</b>
              <small>{Math.round(100 - m.usedPct)}% still to earn</small>
            </div>
            <span className="gd-earn-bar" aria-hidden="true">
              <i style={{ width: `${100 - m.usedPct}%` }} />
            </span>
          </div>
        </div>
        <div className="cd-gig-hero-card" aria-hidden="true">
          <div className="cd-static-card">
            <GigFront g={{ c, b, m, earned, face: gigFace(db, c.id) }} />
          </div>
        </div>
      </section>
      <div className="gd">
        <div className="gd-main">
          <section className="gd-sec" aria-labelledby="gd-film">
            <h2 id="gd-film">What to film</h2>
            <p className="gd-brief">{c.brief}</p>
            <CampaignPoints c={c} />
            <CampaignRules c={c} />
            <button className="gd-copy" onClick={copy} aria-label={`Copy caption tags: ${caption}`}>
              <code>{caption}</code>
              <span>{copied ? "Copied" : "Copy caption"}</span>
            </button>
          </section>

          <KitFiles c={c} />

          <Drop title="How you get paid" sub={`${rateBoth(c.rate)} per 1,000 views · up to ${naira(canEarn)} for you`}>
            <ul className="gd-list">
              <li>Only viewers in Nigeria count, when the platform tells us the country.</li>
              <li>
                Your limit on this gig is <b>{naira(cap)}</b> ({c.capPct}% of its money for creators), shared across all the videos you submit here.
              </li>
              <li>
                {"You're paid until your limit or the gig's money runs out. Right now you can still earn up to "}
                <b>{naira(canEarn)}</b> (about {compact((canEarn / c.rate) * 1e3)} views).
              </li>
              {c.maxPerVideo > 0 && (
                <li>
                  One video can earn at most <b>{naira(c.maxPerVideo)}</b>.
                </li>
              )}
              <li>
                {b?.name || "The business"} has {APPROVAL_HOURS} hours to approve your video. If they don't answer in time, our team decides.
              </li>
              <li>You keep 100% of this rate. Createarn's fee comes from the business.</li>
              {c.adRights && <li>They'd like to use approved videos in their ads. You choose yes or no when you submit.</li>}
              <li>We count your views for {COUNT_DAYS} days after you submit, then pay you. You can withdraw straight away.</li>
              <li>Bought views get flagged and are never paid.</li>
            </ul>
          </Drop>

          <KitDetails c={c} />
        </div>

        <aside className="gd-side" id="submit-video">
          {open ? (
            <div className="gd-panel">
              <h2>Ready to post?</h2>
              <ol className="gd-steps">
                <li>
                  <span>1</span>
                  <p>
                    Post a video on {campaignPlatforms(c).join(" or ")} with <b>{c.hashtag}</b>
                  </p>
                </li>
                <li>
                  <span>2</span>
                  <p>Submit the link here</p>
                </li>
                <li>
                  <span>3</span>
                  <p>{b?.name || "The business"} approves it, and after {COUNT_DAYS} days you're paid for the real views</p>
                </li>
              </ol>
              <button className="cd-btn gd-go" onClick={() => setSubmitting(true)}>
                Submit your video
              </button>
            </div>
          ) : c.status === "active" && !onLiveApp(c) ? (
            <div className="gd-panel">
              <h2>{campaignPlatforms(c).join(" and ")} is coming soon</h2>
              <p className="gd-dim">This gig opens for videos once you can connect {campaignPlatforms(c).join(" or ")}. For now, pick a TikTok gig.</p>
              <button className="cd-btn gd-go" onClick={() => go("gigs")}>
                See TikTok gigs
              </button>
            </div>
          ) : c.status === "active" ? (
            <div className="gd-panel">
              <h2>Not open to your state</h2>
              <p className="gd-dim">
                {b?.name || "The business"} chose creators in {c.states.join(", ")} for this gig. {me.state ? `Your state is ${me.state}.` : "You haven't added your state yet."}
              </p>
              <button className="cd-btn gd-go" onClick={() => go(me.state ? "gigs" : "profile")}>
                {me.state ? `See gigs for ${me.state}` : "Choose my state"}
              </button>
            </div>
          ) : (
            <div className="gd-panel">
              <h2>Not taking videos</h2>
              <p className="gd-dim">This campaign is {c.status === "finished" ? "out of money for now" : "paused"}.</p>
            </div>
          )}
        </aside>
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

/** A section that opens and closes: the title and one line, with the rest behind a tap. */
function Drop({ title, sub, children }) {
  return (
    <details className="gd-sec gd-drop">
      <summary>
        <span>
          <h2>{title}</h2>
          {sub && <small>{sub}</small>}
        </span>
        <Chevron />
      </summary>
      <div className="gd-drop-body">{children}</div>
    </details>
  );
}

const Chevron = () => (
  <svg className="gd-chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);
