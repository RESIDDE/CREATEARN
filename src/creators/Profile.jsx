import { BankDetails } from "./BankDetails";
import { ConnectAccounts } from "./ConnectAccounts";
import { TikTokCard } from "./TikTokCard";
import { useMe, useStore } from "../context/StoreContext";
import { CreatorHead } from "./GigBoard";
import { FACES } from "../components/faces";
import { LocationStep } from "./LocationStep";
import "./dash.css";
import { Logo } from "../components/Logo";
import { goAfterAuth } from "../lib/wantedGig";
import { startTikTok } from "../lib/tiktok";
import { PLATFORMS } from "../lib/social";
import { realEmail } from "../lib/format";

export function Profile({ go, params }) {
  const { db, signOut, setMyState } = useStore();
  const me = useMe();
  const accounts = Object.entries(me.accounts || {}).filter(([p, h]) => h && PLATFORMS.includes(p));
  const ready = accounts.length > 0;
  const first = me.name.split(" ")[0];
  const f = FACES[Math.max(0, db.creators.findIndex((c) => c.id === me.id)) % FACES.length];
  const steps = [
    ["Confirm your state", !!me.state],
    ["Connect TikTok", ready],
    ["Add your bank account", !!me.bank],
  ];

  // Straight after signing up: just this one thing. The gig they came for opens afterwards.
  if (params.connect && !me.accounts?.TikTok)
    return (
      <div className="cd-page">
        <CreatorHead label="One more step" title="Connect your TikTok">
          You need it to submit videos. We read your views from TikTok so businesses can pay you for them. We never post.
        </CreatorHead>
        <div className="cd-btns">
          <button className="cd-btn" onClick={() => startTikTok("profile")}>
            Connect TikTok
          </button>
          <button className="cd-btn ghost" onClick={() => goAfterAuth(go, db, "profile", { onboarding: true })}>
            Do this later
          </button>
        </div>
      </div>
    );

  return (
    <div className="cd-page">
      <div className="cd-profile-top">
        <CreatorHead label={params.onboarding ? "Welcome" : "Profile"} title={params.onboarding ? `Hi, ${first}` : me.name}>
          {params.onboarding
            ? "Three quick steps: confirm your state, connect an account so we can read your views, then add your bank so you can withdraw."
            : [realEmail(me.email), me.state || me.city].filter(Boolean).join(" · ") || "Your accounts and payout details."}
        </CreatorHead>

        {/* Who you are, as a glow card */}
        <div className="cd-id" style={{ "--a": f[0], "--b": f[1], "--c": f[2] }} aria-hidden="true">
          <span className="dk-art" />
          <span className="dk-sheen" />
          <span className="dk-brand"><Logo size={18} /></span>
          <span className="cd-id-who">
            <small className="dk-cap">Creator</small>
            <b>{me.name}</b>
            <small className="dk-mono">{accounts.length ? accounts.map(([p, h]) => `${p} ${h}`).join(" · ") : "No accounts connected"}</small>
          </span>
          <span className="cd-id-bank dk-mono">{me.bank ? `${me.bank.bank} •••• ${me.bank.accountNumber.slice(-4)}` : "No bank yet"}</span>
        </div>
      </div>

      {params.onboarding && (
        <ol className="cd-steps">
          {steps.map(([t, done], i) => (
            <li key={t} className={done ? "done" : ""}>
              <span className="cd-step-n cd-mono">{done ? "✓" : i + 1}</span>
              {t}
            </li>
          ))}
        </ol>
      )}

      <section className="card cd-loc">
        <h3>Your state</h3>
        <p className="mute">Businesses choose which states see their gigs, so this decides the gigs you get. Use your location, or choose yours from the list.</p>
        <LocationStep value={me.state} onFound={setMyState} />
      </section>

      <div className="cd-profile-grid">
        <ConnectAccounts />
        <BankDetails />
      </div>
      <TikTokCard />
      {ready && (
        <div>
          <button className="cd-btn" onClick={() => go("gigs")}>
            See open gigs
          </button>
        </div>
      )}

      {/* Sign out lives here (the top bar hides it on phones) */}
      <div className="cd-signout">
        <span>
          <small className="cd-mono">Signed in as</small>
          <b>{me.name}</b>
        </span>
        <button
          className="cd-btn"
          onClick={() => {
            signOut();
            go("home");
          }}
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
