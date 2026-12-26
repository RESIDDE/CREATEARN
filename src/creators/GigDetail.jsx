import { gigIsFor } from "../lib/nigeria";
import { followersText, joinBlock, videosText } from "../lib/joining";
import { fetchTikTok, startTikTok, toTikTokAccount } from "../lib/tiktok";
import { lengthChip } from "../lib/advert";
import { categoryLabel, categoryOf } from "../lib/categories";
import { useState } from "react";
import { EmptyState } from "../components/EmptyState";
import { Modal } from "../components/Modal";
import { SubmitVideo } from "./SubmitVideo";
import { VideosTable } from "../components/VideosTable";
import { APPROVAL_HOURS, COUNT_DAYS } from "../lib/approvals";
import { MoneyLow } from "../components/MoneyLow";
import { campaignMoney, isNoLimit, runningOut, videoLimit } from "../lib/payouts";
import { compact, naira, rateBoth, shortDate } from "../lib/format";
import { useMe, useStore } from "../context/StoreContext";
import { CreatorHead, GigFront, SaveGig, gigFace } from "./GigBoard";
import { PlatformMark } from "../components/SocialIcons";
import { campaignPlatforms, onLiveApp } from "../lib/social";
import { BriefChanged, useBriefChanges } from "../components/BriefChanged";
import { Drop } from "../components/Drop";
import { KitDetails, KitFiles, CampaignPoints, CampaignRules, campaignRules } from "../components/CampaignKit";
import "./dash.css";

/** Why this creator can't send a video here, and what they can do about it. */
function JoinPanel({ block, go }) {
  const { linkTikTok, toast } = useStore();
  const [busy, setBusy] = useState(false);
  // Their followers may have grown since we last looked.
  const again = async () => {
    setBusy(true);
    try {
      linkTikTok(toTikTokAccount(await fetchTikTok()));
      toast("Follower count updated from TikTok.");
    } catch (e) {
      if (e.expired) startTikTok("profile");
      else toast(e.message, "err");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="gd-panel">
      <h2>{block.title}</h2>
      <p className="gd-dim">{block.text}</p>
      <button className="cd-btn gd-go" onClick={() => go(block.why === "connect" ? "profile" : "gigs")}>
        {block.why === "connect" ? "Connect TikTok" : "See other gigs"}
      </button>
      {block.why === "followers" && (
        <button className="cd-btn ghost gd-go gd-again" disabled={busy} onClick={again}>
          {busy ? "Checking…" : "Check my followers again"}
        </button>
      )}
    </div>
  );
}

export function GigDetail({ go, params }) {
  const { db, toast } = useStore();
  const me = useMe();
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const c = db.campaigns.find((x) => x.id === params.id);
  const change = useBriefChanges(c);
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
  const perVideo = videoLimit(c);
  const videoCaps = perVideo > 0 && perVideo < cap; // one video can't reach the gig total on its own
  const noLimit = isNoLimit(c); // one creator can earn all the money
  const poolShort = m.left < cap - earned; // the gig's money runs out before this creator's limit
  // Everything the caption needs: the hashtags and the business's handles.
  const { handles, tags } = campaignRules(c);
  const block = joinBlock(c, me, db.subs); // too few followers, or no videos left
  const full = runningOut(c, db.subs) === "full"; // almost no money left, so no new videos
  const open = c.status === "active" && !full && onLiveApp(c) && gigIsFor(c, me) && !block; // taking videos, from this creator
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
            {lengthChip(c) && <span className="cd-chip">{lengthChip(c)}</span>}
            {followersText(c) && <span className="cd-chip">{followersText(c)}</span>}
            {videosText(c) && <span className="cd-chip">{videosText(c)}</span>}
            {c.editedAt && c.funded > 0 && <span className="cd-chip">Brief updated {shortDate(c.editedAt)}</span>}
            <button className="cd-chip mono cd-copy" onClick={copy} aria-label={`Copy hashtag ${c.hashtag}`}>
              {c.hashtag} · {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <div className="cd-btns">
            {open && (
              <button className="cd-btn" onClick={() => setSubmitting(true)}>
                Submit your video
              </button>
            )}
            <SaveGig id={c.id} title={c.title} />
          </div>
          {block && !full && c.status === "active" && onLiveApp(c) && gigIsFor(c, me) && (
            <p className="cd-dim">
              <b>{block.title}.</b> {block.text}
            </p>
          )}
          {open && <MoneyLow c={c} subs={db.subs} />}
          <div className="gd-earn" aria-label="What you can earn on this gig">
            <div>
              <small>Total for creators</small>
              <b>{naira(m.pool)}</b>
              <small>{naira(m.left)} not yet paid out</small>
            </div>
            <div>
              <small>{noLimit ? "You can still earn up to" : "Your share"}</small>
              <b>{naira(noLimit ? canEarn : cap)}</b>
              <small>{earned > 0 ? noLimit ? `You've earned ${naira(earned)} so far.` : `You've earned ${naira(earned)}. ${naira(canEarn)} to go.` : noLimit ? "All the money left. No limit per creator." : `${b?.name || "The business"} set a limit of ${c.capPct}% per creator.`}</small>
            </div>
            <span className="gd-earn-bar" aria-hidden="true">
              <i style={{ width: `${100 - m.usedPct}%` }} />
            </span>
            <p className="gd-earn-note">
              {full
                ? "What's left is for the videos already in."
                : runningOut(c, db.subs)
                ? `Right now you can earn up to ${naira(canEarn)}, if the money lasts.`
                : noLimit && !videoCaps
                ? "No limit per creator. The money can run out quickly, so post soon."
                : videoCaps
                ? `One video can earn up to ${naira(perVideo)}. Post more videos to earn faster, up to your ${naira(cap)} share.`
                : poolShort
                  ? `Only ${naira(m.left)} is left for creators, so post soon.`
                  : `Your share is the most you can earn here, however many videos you post.`}
            </p>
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
            <BriefChanged change={change} />
            <p className="gd-brief">{c.brief}</p>
            <CampaignPoints c={c} />
            <CampaignRules c={c} />
            {c.adRights && (
              <p className="gd-ads">
                <b>Use in ads:</b> {b?.name || "The business"} may ask to use your video in its ads. It's your choice when you submit, and saying no doesn't affect your pay.
              </p>
            )}
            <button className="gd-copy" onClick={copy} aria-label={`Copy caption tags: ${caption}`}>
              <code>{caption}</code>
              <span>{copied ? "Copied" : "Copy caption"}</span>
            </button>
          </section>

          <KitFiles c={c} />

          <Drop title="How you get paid" sub={`${rateBoth(c.rate)} per 1,000 views · ${noLimit ? "no limit per creator" : `your share ${naira(cap)}`}`}>
            <ul className="gd-list">
              <li>Only viewers in Nigeria count, when the platform tells us the country.</li>
              <li>
                {b?.name || "The business"} has set aside <b>{naira(m.pool)}</b> for creators on this gig.{" "}
                {noLimit ? (
                  <>There's no limit per creator, so one great video can earn all of it. The money can run out quickly, and once it's gone, later views aren't paid.</>
                ) : (
                  <>
                    Your share is <b>{naira(cap)}</b> ({c.capPct}% of it): the most you can earn here, however many videos you post. Capping each share means many creators get paid, not just one.
                  </>
                )}
              </li>
              {noLimit && <li>Our team checks big payouts on this gig before they're paid, so yours may take a little longer.</li>}
              {videoCaps && (
                <li>
                  One video can earn up to <b>{naira(perVideo)}</b>. Post more videos to earn faster, up to your {naira(cap)} share.
                </li>
              )}
              <li>
                {earned > 0 ? `You've earned ${naira(earned)} here, so you can still earn up to ` : "Right now you can earn up to "}
                <b>{naira(canEarn)}</b> (about {compact((canEarn / c.rate) * 1e3)} views)
                {poolShort ? ", because that's all the money left in the gig." : "."}
              </li>
              <li>Views after {noLimit ? "the money runs out" : "you reach your limit"} aren't paid, but they still grow your account.</li>
              <li>
                {b?.name || "The business"} has {APPROVAL_HOURS} hours to approve your video. If they don't answer in time, our team decides.
              </li>
              <li>You keep 100% of this rate. Createarn's fee comes from the business.</li>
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
          ) : c.status === "active" && full ? (
            <div className="gd-panel">
              <h2>Not taking new videos</h2>
              <p className="gd-dim">
                This gig's money is almost finished, and what's left is for the videos already in it.
                {mine.length > 0 && " Yours keep earning until it's finished."} It opens again if {b?.name || "the business"} adds more.
              </p>
              <button className="cd-btn gd-go" onClick={() => go("gigs")}>
                See other gigs
              </button>
            </div>
          ) : c.status === "active" && gigIsFor(c, me) && block ? (
            <JoinPanel block={block} go={go} />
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
              <p className="gd-dim">This campaign is {c.status !== "finished" ? "paused" : c.endedBy ? "closed" : "out of money for now"}.</p>
            </div>
          )}
        </aside>
      </div>
      {submitting && (
        <Modal title="Submit your video" onClose={() => setSubmitting(false)}>
          <SubmitVideo campaign={c} change={change} className="sv-modal" go={go} />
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
