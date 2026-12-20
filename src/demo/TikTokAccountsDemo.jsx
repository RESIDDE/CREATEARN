import { useState } from "react";
import { Logo } from "../components/Logo";
import "./demo.css";

/**
 * Prototype of the planned TikTok Accounts API flow, for TikTok's scope review.
 * Sample data only: nothing here calls TikTok. Open it at #tiktok-demo.
 */
const CREATOR = { name: "Adaeze Okafor", handle: "@adaeze.cooks", followers: 48200, likes: 912000, videos: 214 };
const AUDIENCE = [
  ["Nigeria", 74],
  ["Ghana", 9],
  ["United Kingdom", 6],
  ["United States", 5],
  ["Other", 6],
];
const VIDEOS = [
  { id: 1, title: "Jollof rice in 10 minutes with Mama's Spice 🌶️", views: 128400, likes: 9800, comments: 412, shares: 655, color: "#f4a259" },
  { id: 2, title: "Lagos street food tour, part 3", views: 86300, likes: 6100, comments: 238, shares: 301, color: "#5b8e7d" },
  { id: 3, title: "My Sunday pepper soup recipe", views: 54100, likes: 3900, comments: 167, shares: 122, color: "#bc4b51" },
];
const GIG = { brand: "Mama's Spice", title: "Cook a Nigerian dish using Mama's Spice seasoning", pay: "₦50,000" };

const n = (x) => (x >= 1e6 ? (x / 1e6).toFixed(1) + "M" : x >= 1e3 ? (x / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(x));

const STEPS = ["Creator connects TikTok", "Creator's verified audience", "Creator submits a video", "Business reviews with verified data", "Approved"];

export function TikTokAccountsDemo() {
  const [step, setStep] = useState(0);
  const [authing, setAuthing] = useState(false);
  const [picked, setPicked] = useState(null);
  const video = VIDEOS.find((v) => v.id === picked) || VIDEOS[0];
  const next = () => setStep((s) => s + 1);

  return (
    <div className="dm">
      <header className="dm-top">
        <Logo size={30} />
        <span className="dm-tag">Prototype · sample data · TikTok Accounts API flow</span>
      </header>
      <ol className="dm-steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? "on" : i < step ? "done" : ""}>
            <span>{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>

      <main className="dm-card">
        {step === 0 && (
          <>
            <p className="dm-who">Creator side</p>
            <h1>Connect your TikTok account</h1>
            <p className="dm-dim">
              CreatEarn reads your profile, audience location and video performance straight from TikTok, so businesses can trust your numbers. No screenshots. We only read, never post.
            </p>
            <ul className="dm-perms">
              <li><b>Profile and audience</b> (Account user · /business/get/): name, followers, audience countries</li>
              <li><b>Your videos</b> (Get account media · /business/video/list/): views, likes, comments, shares</li>
            </ul>
            {authing ? (
              <div className="dm-auth">
                <p>Redirecting to TikTok to authorize CreatEarn…</p>
                <p className="dm-dim">The creator logs in on TikTok's own page and approves the permissions above.</p>
                <button className="dm-btn" data-demo="authorize" onClick={() => { setAuthing(false); next(); }}>
                  Authorized on TikTok → return to CreatEarn
                </button>
              </div>
            ) : (
              <button className="dm-btn" data-demo="connect" onClick={() => setAuthing(true)}>Connect with TikTok</button>
            )}
          </>
        )}

        {step === 1 && (
          <>
            <p className="dm-who">Creator side</p>
            <h1>TikTok connected ✓</h1>
            <div className="dm-profile">
              <div className="dm-avatar">AO</div>
              <div>
                <b>{CREATOR.name}</b>
                <span className="dm-dim">{CREATOR.handle} · verified from TikTok</span>
              </div>
            </div>
            <dl className="dm-stats">
              <div><dt>Followers</dt><dd>{n(CREATOR.followers)}</dd></div>
              <div><dt>Likes</dt><dd>{n(CREATOR.likes)}</dd></div>
              <div><dt>Videos</dt><dd>{CREATOR.videos}</dd></div>
            </dl>
            <h2>Where your audience is</h2>
            <p className="dm-dim">From TikTok (/business/get/ audience_countries). Businesses see this before they approve your videos.</p>
            <Bars />
            <button className="dm-btn" data-demo="to-gig" onClick={next}>Find a gig</button>
          </>
        )}

        {step === 2 && (
          <>
            <p className="dm-who">Creator side</p>
            <h1>{GIG.title}</h1>
            <p className="dm-dim">{GIG.brand} · pays up to {GIG.pay} · audience wanted: Nigeria</p>
            <h2>Pick one of your TikTok videos</h2>
            <p className="dm-dim">Your own published videos, read from TikTok (/business/video/list/).</p>
            <ul className="dm-videos">
              {VIDEOS.map((v) => (
                <li key={v.id}>
                  <button className={picked === v.id ? "on" : ""} data-demo={"video-" + v.id} onClick={() => setPicked(v.id)}>
                    <span className="dm-thumb" style={{ background: v.color }}>▶</span>
                    <span className="dm-vt">{v.title}</span>
                    <span className="dm-dim">{n(v.views)} views · {n(v.likes)} likes</span>
                  </button>
                </li>
              ))}
            </ul>
            <button className="dm-btn" data-demo="submit" disabled={!picked} onClick={next}>Submit video to {GIG.brand}</button>
          </>
        )}

        {step === 3 && (
          <>
            <p className="dm-who">Business side · {GIG.brand}</p>
            <h1>Waiting for your approval (1)</h1>
            <div className="dm-sub">
              <span className="dm-thumb big" style={{ background: video.color }}>▶</span>
              <div>
                <b>{video.title}</b>
                <span className="dm-dim">{CREATOR.name} · {CREATOR.handle} · {n(CREATOR.followers)} followers</span>
              </div>
            </div>
            <h2>Verified by TikTok</h2>
            <dl className="dm-stats four">
              <div><dt>Views</dt><dd>{n(video.views)}</dd></div>
              <div><dt>Likes</dt><dd>{n(video.likes)}</dd></div>
              <div><dt>Comments</dt><dd>{n(video.comments)}</dd></div>
              <div><dt>Shares</dt><dd>{n(video.shares)}</dd></div>
            </dl>
            <div className="dm-two">
              <section>
                <h2>Audience location</h2>
                <Bars small />
                <p className="dm-ok">✓ 74% in Nigeria, which matches your target market</p>
              </section>
              <section>
                <h2>Authenticity check</h2>
                <ul className="dm-checks">
                  <li className="ok">✓ Like rate {((video.likes / video.views) * 100).toFixed(1)}%, normal for this account size (Business benchmark)</li>
                  <li className="ok">✓ Comments and shares in line with views</li>
                  <li className="ok">✓ Views grew steadily, no sudden spike</li>
                </ul>
                <p className="dm-ok">Engagement looks genuine</p>
              </section>
            </div>
            <div className="dm-btns">
              <button className="dm-btn" data-demo="approve" onClick={next}>Approve and pay creator</button>
              <button className="dm-btn ghost">Decline</button>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <p className="dm-who">Business side · {GIG.brand}</p>
            <h1>Approved ✓</h1>
            <p className="dm-dim">
              {CREATOR.name} is paid from your budget. CreatEarn keeps tracking this video's verified views and audience location from TikTok in your campaign report.
            </p>
            <button className="dm-btn ghost" data-demo="restart" onClick={() => { setStep(0); setPicked(null); }}>Start over</button>
          </>
        )}
      </main>
    </div>
  );
}
TikTokAccountsDemo.bare = true;

function Bars({ small }) {
  return (
    <ul className={"dm-bars" + (small ? " small" : "")}>
      {AUDIENCE.map(([c, p]) => (
        <li key={c}>
          <span>{c}</span>
          <i><b style={{ width: p + "%" }} /></i>
          <em>{p}%</em>
        </li>
      ))}
    </ul>
  );
}
