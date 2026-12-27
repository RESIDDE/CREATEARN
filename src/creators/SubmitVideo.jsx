import { useState } from "react";
import { SubChip } from "../components/Chips";
import { APPROVAL_HOURS, COUNT_DAYS, KEEP_UP } from "../lib/approvals";
import { compact, shortDate } from "../lib/format";
import { campaignPlatforms, postFromLink, recentPosts } from "../lib/social";
import { PlatformMark } from "../components/SocialIcons";
import { MoneyLow } from "../components/MoneyLow";
import { BriefChanged } from "../components/BriefChanged";
import { useMe, useStore } from "../context/StoreContext";

export function SubmitVideo({ campaign, className = "card", badge = null, art = null, go = null, change = null }) {
  const { db, submitVideo, toast } = useStore();
  const me = useMe();
  const business = db.businesses.find((b) => b.id === campaign.businessId)?.name || "the business";
  const allowed = campaignPlatforms(campaign);
  const platforms = Object.keys(me.accounts).filter((p) => allowed.includes(p));
  const [platform, setPlatform] = useState(platforms[0] || "");
  const [posts, setPosts] = useState(null);
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [result, setResult] = useState(null);
  const [mode, setMode] = useState("link"); // "link" | "pick"
  const [link, setLink] = useState("");
  const [adsOk, setAdsOk] = useState(false);
  const used = new Set(db.subs.map((s) => s.postId));
  const realTikTok = !!me.tiktok && !me.tiktok.sample; // logged in with real TikTok: use their actual videos and numbers
  if (!platforms.length)
    return (
      <div className={className}>
        {badge}
        <h3>Submit a video</h3>
        <p className="row tight">
          <PlatformMark platforms={allowed} />
        </p>
        <p className="mute">
          {`This gig only takes ${allowed.join(" or ")} videos. Connect your ${allowed.join(" or ")} account in your profile first.`}
        </p>
        {art}
      </div>
    );
  /** The caption has the gig's hashtag (or one it used before the business changed it). */
  const hasTag = (p) => [campaign.hashtag, ...(campaign.pastHashtags || [])].some((t) => (p.caption || "").toLowerCase().includes(t.toLowerCase()));
  const load2 = async (p = platform) => {
    setBusy("load");
    setErr("");
    setPick(null);
    setResult(null);
    try {
      setPosts(await recentPosts(p, me.accounts[p], campaign.hashtag, realTikTok));
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy("");
    }
  };
  const submit = async (fromLink) => {
    setBusy("submit");
    setErr("");
    try {
      let post = pick;
      if (fromLink) {
        post = await postFromLink(link, me.accounts, campaign.hashtag, realTikTok);
        if (!allowed.includes(post.platform)) throw new Error(`This gig only takes ${allowed.join(" or ")} videos.`);
      }
      const sub = await submitVideo(campaign.id, post, { adsOk });
      setResult(sub);
      setPick(null);
      setLink("");
      toast(`Sent to ${business} for approval.`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy("");
    }
  };
  return (
    <div className={className}>
      {badge}
      {!go && <h3>Submit a video</h3>}
      <MoneyLow c={campaign} subs={db.subs} />
      <BriefChanged change={change} />
      <ol className="small mute steps-list">
        <li>
          {"Post your video on "}
          {platforms.join(" or ")}
          {" with "}
          <b>{campaign.hashtag}</b>
          {" in the caption"}
          {Object.entries(campaign.tagHandles || {}).filter(([p, h]) => h && platforms.includes(p)).length > 0 && (
            <>
              {" and tag "}
              <b>
                {[...new Set(Object.entries(campaign.tagHandles).filter(([p, h]) => h && platforms.includes(p)).map(([, h]) => h))].join(" / ")}
              </b>
            </>
          )}
          .
        </li>
        <li>Paste the video's link below, or pick it from your recent posts.</li>
        <li>{KEEP_UP}</li>
      </ol>
      {campaign.adRights && (
        <label className="sv-ads">
          <input type="checkbox" checked={adsOk} onChange={(e) => setAdsOk(e.target.checked)} />
          <span>
            <b>{business} can use this video in its ads</b>
            <small className="mute">Optional. You get no extra pay for this, and saying no doesn't affect your earnings.</small>
          </span>
        </label>
      )}
      <div className="sv-modes" role="tablist" aria-label="How to add your video">
        {[
          ["link", "Paste link"],
          ["pick", "Pick from my posts"],
        ].map(([k, l]) => (
          <button
            type="button"
            role="tab"
            key={k}
            aria-selected={mode === k}
            className={mode === k ? "on" : ""}
            onClick={() => {
              setMode(k);
              setErr("");
            }}
          >
            {l}
          </button>
        ))}
      </div>
      {mode === "link" && (
        <form
          className="sv-link"
          onSubmit={(e) => {
            e.preventDefault();
            submit(true);
          }}
        >
          <input
            type="text"
            inputMode="url"
            autoCapitalize="off"
            spellCheck={false}
            autoComplete="off"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={allowed.includes("TikTok") ? "https://www.tiktok.com/@you/video/…" : "https://www.instagram.com/reel/…"}
            aria-label="Video link"
          />
          <button className="btn pri wide" disabled={busy === "submit" || !link.trim()}>
            {busy === "submit" ? "Sending the video…" : "Submit video"}
          </button>
          <small className="mute">On your video, tap Share, then Copy link.</small>
        </form>
      )}
      {mode === "pick" && (
      <div className="row tight">
        {platforms.length > 1 && (
          <select
            aria-label="Platform"
            value={platform}
            onChange={(e) => {
              setPlatform(e.target.value);
              setPosts(null);
            }}
          >
            {platforms.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        )}
        <button className="btn" disabled={busy === "load"} onClick={() => load2()}>
          {busy === "load" ? "Loading…" : posts ? "Refresh posts" : `Load my ${platform} posts`}
        </button>
      </div>
      )}
      {mode === "pick" && posts && (
        <div className="posts" role="radiogroup" aria-label="Your recent posts">
          {posts.map((p) => {
            const tagged = hasTag(p);
            const done = used.has(p.id);
            const can = !done && !p.photo; // a status colour only on videos that can be picked
            return (
              <button
                role="radio"
                aria-checked={pick?.id === p.id}
                disabled={done || p.photo}
                className={"post" + (p.cover ? " has-thumb" : "") + (pick?.id === p.id ? " on" + (tagged ? " tag-ok" : " tag-no") : "")}
                onClick={() => setPick(p)}
                key={p.id}
              >
                {p.cover && <img className="post-thumb" src={p.cover} alt="" loading="lazy" />}
                <span className="post-body">
                  <span className="post-cap" title={p.caption}>
                    {p.caption}
                  </span>
                  <span className="small mute">
                    {[shortDate(p.postedAt), p.length ? `${p.length}s` : null, p.real ? `${compact(p.real.views)} views` : null, !can && (p.photo ? "photo post – gigs only take videos" : "already submitted")]
                      .filter(Boolean)
                      .join(" · ")}
                    {can && (
                      <>
                        {" · "}
                        <span className={tagged ? "tag-yes" : "tag-miss"}>{tagged ? `✓ has ${campaign.hashtag}` : `✕ no ${campaign.hashtag}`}</span>
                      </>
                    )}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {err && !(mode === "pick" && posts?.length) && <p className="err">{err}</p>}
      {/* Pinned to the bottom of the popup so it's always in sight, however long the list is. */}
      {mode === "pick" && posts?.length > 0 && (
        <div className="sv-sticky">
          {err && <p className="err">{err}</p>}
          {pick && !hasTag(pick) && (
            <p className="err" role="alert">
              This video's caption doesn't have {campaign.hashtag}. Add it to the caption on TikTok, then tap Refresh posts.
            </p>
          )}
          <button className="btn pri wide" disabled={!pick || !hasTag(pick) || busy === "submit"} onClick={() => submit(false)}>
            {busy === "submit" ? "Sending the video…" : pick ? "Submit this video" : "Tap a video above to pick it"}
          </button>
        </div>
      )}
      {result && (
        <div className="result">
          <div className="row sp">
            <b>Video sent</b>
            <SubChip sub={result} />
          </div>
          <p className="small">
            {compact(result.stats.views)} views so far. {business} has {APPROVAL_HOURS} hours to approve it. If they don't answer, our team decides. We count its views for {COUNT_DAYS} days, then pay you for the real ones.
          </p>
          {go && (
            <button className="btn wide" onClick={() => go("my-videos")}>
              See it in My videos
            </button>
          )}
        </div>
      )}
      {mode === "pick" && posts && posts.length === 0 && <p className="mute small">No public videos on your TikTok yet.</p>}
      <p className="note">
        {realTikTok && platform === "TikTok"
          ? "Your videos and their views, likes, comments and shares come straight from TikTok."
          : `Prototype: posts and stats are simulated, and about 1 in 3 videos come back with bought views so you can see the checker work. Any TikTok link from your connected account works, e.g. tiktok.com/${me.accounts.TikTok || "@you"}/video/123.`}
      </p>
      {art}
    </div>
  );
}
