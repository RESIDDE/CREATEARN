import { useState } from "react";
import { Reasons } from "../components/Reasons";
import { VerdictChip } from "../components/Chips";
import { compact, naira, shortDate } from "../lib/format";
import { campaignPlatforms, recentPosts } from "../lib/social";
import { PlatformMark } from "../components/SocialIcons";
import { useMe, useStore } from "../context/StoreContext";

export function SubmitVideo({ campaign, className = "card", badge = null, art = null }) {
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
  const used = new Set(db.subs.map((s) => s.postId));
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
      setPosts(await recentPosts(p, me.accounts[p], campaign.hashtag));
    } finally {
      setBusy("");
    }
  };
  const submit = async () => {
    setBusy("submit");
    setErr("");
    try {
      const sub = await submitVideo(campaign.id, pick);
      setResult(sub);
      setPick(null);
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
      <h3>Submit a video</h3>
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
        <li>Load your recent posts and pick it.</li>
      </ol>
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
      {posts && (
        <div className="posts" role="radiogroup" aria-label="Your recent posts">
          {posts.map((p) => {
            const tagged = p.caption.toLowerCase().includes(campaign.hashtag.toLowerCase());
            const done = used.has(p.id);
            return (
              <button
                role="radio"
                aria-checked={pick?.id === p.id}
                disabled={done}
                className={"post" + (pick?.id === p.id ? " on" : "")}
                onClick={() => setPick(p)}
                key={p.id}
              >
                <span className="post-cap">{p.caption}</span>
                <span className="small mute">
                  {shortDate(p.postedAt)}
                  {" · "}
                  {p.length}
                  {"s · "}
                  {done ? "already submitted" : tagged ? "has the hashtag" : "no hashtag"}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {err && <p className="err">{err}</p>}
      {pick && (
        <button className="btn pri wide" disabled={busy === "submit"} onClick={submit}>
          {busy === "submit" ? "Pulling stats and checking views…" : "Submit this video"}
        </button>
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
              You've reached your earning limit for this campaign, or the pool is empty.
            </p>
          )}
          <Reasons why={result.check.why} />
        </div>
      )}
      <p className="note">
        Prototype: posts and stats are simulated, and about 1 in 3 videos come back with bought views so you
        can see the checker work.
      </p>
      {art}
    </div>
  );
}
