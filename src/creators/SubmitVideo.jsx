import { useState } from "react";
import { Reasons } from "../components/Reasons";
import { VerdictChip } from "../components/Chips";
import { compact, naira, shortDate } from "../lib/format";
import { campaignPlatforms, postFromLink, recentPosts } from "../lib/social";
import { PlatformMark } from "../components/SocialIcons";
import { useMe, useStore } from "../context/StoreContext";

export function SubmitVideo({ campaign, className = "card", badge = null, art = null, go = null }) {
  const { db, submitVideo, toast } = useStore();
  const me = useMe();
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
  const used = new Set(db.subs.map((s) => s.postId));
  const realTikTok = !!me.tiktok; // logged in with real TikTok: use their actual videos and numbers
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
      const sub = await submitVideo(campaign.id, post);
      setResult(sub);
      setPick(null);
      setLink("");
      toast(
        sub.status === "paid"
          ? `Verified! ${naira(sub.pay)} added to your wallet (on 7-day hold).`
          : sub.status === "review"
            ? "Video sent for manual review."
            : "Video flagged – no payout.",
        sub.status === "paid" ? "ok" : "err",
      );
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
      </ol>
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
            {busy === "submit" ? "Checking the video…" : "Submit video"}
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
            const tagged = p.caption.toLowerCase().includes(campaign.hashtag.toLowerCase());
            const done = used.has(p.id);
            return (
              <button
                role="radio"
                aria-checked={pick?.id === p.id}
                disabled={done}
                className={"post" + (p.cover ? " has-thumb" : "") + (pick?.id === p.id ? " on" : "")}
                onClick={() => setPick(p)}
                key={p.id}
              >
                {p.cover && <img className="post-thumb" src={p.cover} alt="" loading="lazy" />}
                <span className="post-body">
                  <span className="post-cap" title={p.caption}>
                    {p.caption}
                  </span>
                  <span className="small mute">
                    {[
                      shortDate(p.postedAt),
                      p.length ? `${p.length}s` : null,
                      p.real ? `${compact(p.real.views)} views` : null,
                      done ? "already submitted" : tagged ? "has the hashtag" : "no hashtag",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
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
          <button className="btn pri wide" disabled={!pick || busy === "submit"} onClick={() => submit(false)}>
            {busy === "submit" ? "Pulling stats and checking views…" : pick ? "Submit this video" : "Tap a video above to pick it"}
          </button>
        </div>
      )}
      {result && (
        <div className="result">
          <div className="row sp">
            <b>Check result</b>
            <VerdictChip verdict={result.check.verdict} />
          </div>
          <p className="small">
            {"Score "}
            {result.check.score}
            {"/100 · "}
            {compact(result.stats.views)}
            {" views · "}
            {result.status === "paid" ? `${naira(result.pay)} earned` : "no payout yet"}
          </p>
          {result.status === "paid" && result.pay === 0 && (
            <p className="small warn-text">
              You've reached your earning limit for this gig, or its money has run out, so these views aren't paid.
              Try another gig – the limit is per gig.
            </p>
          )}
          {result.status === "paid" && result.pay > 0 && result.pay < (result.check.payableViews / 1000) * campaign.rate - 1 && (
            <p className="small warn-text">
              {`${compact((result.pay / campaign.rate) * 1000)} of your ${compact(result.check.payableViews)} verified views were paid. The rest went past your limit on this gig or what was left in it.`}
            </p>
          )}
          <Reasons why={result.check.why} />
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
          ? "Your videos and their views, likes, comments and shares come straight from TikTok. TikTok doesn't share viewer country or watch time, so the check uses engagement."
          : `Prototype: posts and stats are simulated, and about 1 in 3 videos come back with bought views so you can see the checker work. Any TikTok link from your connected account works, e.g. tiktok.com/${me.accounts.TikTok || "@you"}/video/123.`}
      </p>
      {art}
    </div>
  );
}
