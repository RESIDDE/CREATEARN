import { useEffect, useMemo, useState } from "react";
import { useShowcase, useStore } from "../context/StoreContext";
import { compact, naira, rateBoth } from "../lib/format";
import { Deck3D } from "../components/Deck3D";
import { FACES } from "../components/faces";
import { ICONS, SoonTag, TikTokIcon } from "../components/SocialIcons";
import { PLATFORMS, SOON } from "../lib/social";
import { StepForm } from "../components/StepForm";
import { CodeStep } from "../components/CodeStep";
import { useDarkPage } from "./Wallet";
import { LocationStep } from "./LocationStep";
import "./auth.css";
import { Logo } from "../components/Logo";
import { goAfterAuth, wantedGig } from "../lib/wantedGig";
import { fetchTikTok, startTikTok, toTikTokAccount } from "../lib/tiktok";

/*
 * Full-screen creator log-in and sign-up. Accounts are made with an email, so we can always reach
 * the creator (TikTok never shares one). Logging in also works with a connected TikTok.
 * Beside the form, real verified posts from the sample data turn past as a 3D deck.
 *
 * Accounts are Supabase Auth users; the database makes the creator row at sign-up.
 * "Continue with TikTok" uses TikTok's own log-in: api/tiktok/callback opens the
 * Createarn account it's connected to, or sends them to sign up. Instagram and X are shown as coming soon.
 */

export function CreatorSignup(props) {
  return <CreatorAuth {...props} mode="signup" />;
}
CreatorSignup.bare = true;

export function CreatorLogin(props) {
  return <CreatorAuth {...props} mode="login" />;
}
CreatorLogin.bare = true;

function CreatorAuth({ go, mode, params = {} }) {
  const { db, registerCreator, logInCreator, socialSignIn, confirmCode, linkTikTokToAccount, linkTikTok, toast } = useStore();
  const gig = wantedGig(db); // tapped on the landing page before having an account
  const signup = mode === "signup";
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [err, setErr] = useState("");
  const [socialOpen, setSocialOpen] = useState(false); // showing the list of apps
  const [social, setSocial] = useState(null); // platform whose handle we're asking for
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState(false);
  const [place, setPlace] = useState(""); // state found from the device's location
  const [locating, setLocating] = useState(false); // email sign-up's last step
  const [codeFor, setCodeFor] = useState(""); // the email we sent a code to
  const [tt, setTt] = useState(null); // the TikTok they approved before having an account
  useDarkPage();

  // Back from TikTok with no account yet: the approval is kept, so show whose TikTok it is and
  // connect it as soon as the email account exists.
  const fromTikTok = signup && params.fromTikTok;
  useEffect(() => {
    if (!fromTikTok) return;
    let live = true;
    fetchTikTok()
      .then((d) => live && setTt(toTikTokAccount(d)))
      .catch(() => live && setTt(null));
    return () => {
      live = false;
    };
  }, [fromTikTok]);

  /** The account now exists: connect the TikTok from before, then on to the Profile. */
  const afterSignup = async () => {
    let linked = false;
    if (tt) {
      try {
        await linkTikTokToAccount();
        linkTikTok(tt);
        linked = true;
        toast(`TikTok connected as ${tt.handle}`);
      } catch (e) {
        toast(`${e.message} You can connect it from your Profile.`, "err");
      }
    }
    go("profile", { onboarding: true, connect: !linked });
  };

  useEffect(() => {
    setCodeFor("");
    setSocial(null);
    setSocialOpen(false);
    setLocating(false);
    setErr("");
  }, [mode]);

  const fields = [
    ...(signup ? [{ key: "name", label: "Full name", autoComplete: "name", hint: "Use the name on your bank account so payouts match.", check: (v) => (!v.trim() ? "Enter your full name" : null) }] : []),
    { key: "email", label: "Email", type: "email", autoComplete: signup ? "email" : "username", placeholder: "you@example.com" },
    signup
      ? { key: "password", label: "Create a password", type: "password", autoComplete: "new-password", minLength: 8, hint: "At least 8 characters." }
      : { key: "password", label: "Password", type: "password", autoComplete: "current-password" },
  ];
  const finish = async () => {
    if (signup) {
      if (!place) return setLocating(true);
      setBusy(true);
      setErr("");
      try {
        const r = await registerCreator({ name: f.name.trim(), email: f.email.trim(), password: f.password, state: place });
        if (r?.needsCode) return setCodeFor(r.needsCode);
        await afterSignup();
      } catch (e) {
        setErr(e.message);
      } finally {
        setBusy(false);
      }
    } else {
      const r = await logInCreator(f.email, f.password);
      if (r?.needsCode) return setCodeFor(r.needsCode);
      goAfterAuth(go, db, "gigs");
    }
  };

  const continueSocial = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await socialSignIn(social, handle);
      goAfterAuth(go, db, "gigs");
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  };

  return (
    <div className="au">
      <section className="au-side">
        <button className="au-back" onClick={() => go("home")}>
          <span aria-hidden="true">←</span> <Logo size={22} />
        </button>

        <div className="au-form-wrap">
          <span className="au-label">
            For creators
          </span>
          <h1>{signup ? "Start earning" : "Welcome back"}</h1>
          <p className="au-dim">
            {signup
              ? "Post videos for Nigerian businesses on your own TikTok, and get paid in naira for every 1,000 verified views."
              : "Log in to pick gigs, submit videos and withdraw your earnings."}
          </p>
          {gig && (
            <div className="au-gig">
              <small>{signup ? "Sign up to take this gig" : "Log in to take this gig"}</small>
              <b>{gig.title}</b>
              <span>
                {db.businesses.find((b) => b.id === gig.businessId)?.name} · {rateBoth(gig.rate)} per 1,000 views
              </span>
            </div>
          )}

          {fromTikTok && !codeFor && (
            <p className="au-note" role="status">
              {tt
                ? <>TikTok {tt.handle} approved. Add your email to finish making your account, and we'll connect {tt.handle} to it.</>
                : "No Createarn account uses that TikTok yet. Add your email to make one, and we'll connect your TikTok to it."}
            </p>
          )}

          {codeFor ? (
            <CodeStep
              email={codeFor}
              onCode={async (code) => {
                await confirmCode(codeFor, code, "creator");
                if (signup) await afterSignup();
                else goAfterAuth(go, db, "gigs");
              }}
              onBack={() => setCodeFor("")}
            />
          ) : social ? (
            <form className="au-form au-in" onSubmit={continueSocial}>
              <div className="au-social-step">
                {(() => {
                  const Icon = ICONS[social];
                  return <Icon size={28} />;
                })()}
                <p className="au-dim">
                  In the real app you'd log in on {social}'s own page and approve Createarn. For this demo, enter your {social} handle.
                </p>
              </div>
              <label className="au-field">
                <span>{social} handle</span>
                <input autoFocus required value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@yourhandle" autoComplete="username" />
              </label>
              {err && <p className="au-err" role="alert">{err}</p>}
              <button className="au-btn" disabled={busy}>
                {busy ? "Connecting…" : `Continue with ${social}`}
              </button>
              <button
                type="button"
                className="au-link"
                onClick={() => {
                  setSocial(null);
                  setErr("");
                }}
              >
                Use another way
              </button>
            </form>
          ) : (
            <>
              {/* Log-in only. One button that opens into the list of apps */}
              {!signup && <div className="au-socials">
                {!socialOpen ? (
                  <button type="button" className="au-social" onClick={() => setSocialOpen(true)} aria-expanded="false">
                    <span className="au-icons" aria-hidden="true">
                      <TikTokIcon size={20} />
                    </span>
                    Continue with socials
                  </button>
                ) : (
                  <>
                    {[...PLATFORMS, ...SOON].map((p, i) => {
                      const Icon = ICONS[p];
                      const soon = SOON.includes(p);
                      return (
                        <button
                          key={p}
                          type="button"
                          className="au-social au-in"
                          style={{ animationDelay: i * 60 + "ms" }}
                          autoFocus={i === 0}
                          disabled={soon}
                          // Off to TikTok's own log-in page, which signs you in to Createarn.
                          onClick={() => startTikTok("creator-login")}
                        >
                          <Icon size={20} />
                          {soon ? p : `Continue with ${p}`}
                          {soon && <SoonTag />}
                        </button>
                      );
                    })}
                    <button type="button" className="au-link au-center" onClick={() => setSocialOpen(false)}>
                      Log in with email instead
                    </button>
                  </>
                )}
                {err && socialOpen && <p className="au-err" role="alert">{err}</p>}
              </div>}

              {!socialOpen && (
                <>
                  <div className="au-or">
                    <span>{signup ? "Sign up with your email" : "or log in with email"}</span>
                  </div>
                  {locating ? (
                    <div className="au-form au-in">
                      <p className="au-dim au-loc-q">Last step: where are you? Gigs are matched to the state you're in.</p>
                      <LocationStep value={place} onFound={setPlace} />
                      {err && <p className="au-err" role="alert">{err}</p>}
                      <button type="button" className="au-btn" disabled={!place || busy} onClick={finish}>
                        {busy ? "Creating your account…" : "Create account"}
                      </button>
                      <button type="button" className="au-link" onClick={() => setLocating(false)}>
                        Back
                      </button>
                    </div>
                  ) : (
                  <StepForm
                    resetKey={mode}
                    fields={fields}
                    values={f}
                    onChange={(k, v) => setF((x) => ({ ...x, [k]: v }))}
                    finish={signup ? "Next" : "Log in"}
                    onFinish={finish}
                    errorStep={() => (signup ? null : 0)}
                  />
                  )}
                </>
              )}
            </>
          )}

          <p className="au-switch">
            {signup ? "Already have an account?" : "New to Createarn?"}{" "}
            <button className="au-link" onClick={() => go(signup ? "creator-login" : "creator-signup")}>
              {signup ? "Log in" : "Create an account"}
            </button>
          </p>
          <p className="au-legal">
            By continuing you agree to our <a href="#terms">Terms of Service</a> and how we handle your data in our{" "}
            <a href="#privacy">Privacy Policy</a>. We never post on your
            accounts.
          </p>
        </div>
      </section>

      <PostDeck />
    </div>
  );
}

/** Verified posts from the sample data, turning past as portrait 3D tiles. */
function PostDeck() {
  const db = useShowcase(); // example videos, never real accounts
  const posts = useMemo(() => {
    const list = db.subs
      .filter((s) => PLATFORMS.includes(s.platform) && (s.status === "paid" || s.check?.verdict === "verified"))
      .map((s) => {
        const cr = db.creators.find((c) => c.id === s.creatorId);
        const c = db.campaigns.find((x) => x.id === s.campaignId);
        return {
          id: s.id,
          platform: s.platform,
          handle: cr?.accounts?.[s.platform] || cr?.name,
          title: c?.title || "Campaign",
          business: db.businesses.find((b) => b.id === c?.businessId)?.name,
          views: s.stats?.views || 0,
          ng: s.stats?.ng,
          watch: s.stats?.watch,
          score: s.check?.score,
          engagement: s.check?.engagement,
          pay: s.pay,
        };
      });
    // The deck needs a few cards to fold nicely; repeat short lists.
    while (list.length && list.length < 7) list.push(...list.slice(0, 7 - list.length));
    return list.map((p, i) => ({ ...p, key: p.id + "-" + i }));
  }, [db]);
  const [active, setActive] = useState(0);
  if (!posts.length) return <div className="au-stage-wrap" />;
  const vars = (i) => {
    const fc = FACES[i % FACES.length];
    return { "--a": fc[0], "--b": fc[1], "--c": fc[2], "--delay": `${-i * 1.3}s` };
  };
  const cur = posts[active] || posts[0];

  return (
    <section className="au-stage-wrap" aria-label="Recent verified posts">
      <Deck3D
        className="au-stage"
        axis="x"
        aspect={9 / 16}
        fill={0.3}
        fillSmall={0.5}
        maxW={300}
        autoplay={2800}
        items={posts}
        onActive={setActive}
        label="Recent verified posts. Drag, scroll or use the left and right arrow keys."
        renderFront={(p, i) => {
          const Icon = ICONS[p.platform] || TikTokIcon;
          return (
            <div className="au-post" style={vars(i)}>
              <span className="dk-art" />
              <span className="dk-sheen" />
              <span className="au-post-top">
                <Icon size={22} />
                <span className="au-post-brand"><Logo size={20} /></span>
              </span>
              <span className="au-play" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M9 6.5v11l9-5.5z" />
                </svg>
              </span>
              <span className="au-post-foot">
                <b>{p.handle}</b>
                <small>{p.title}</small>
                <span className="au-post-stats">
                  <span>{compact(p.views)} views</span>
                  <span className="au-paid">+{naira(p.pay)}</span>
                </span>
              </span>
            </div>
          );
        }}
        renderBack={(p, i) => (
          <div className="au-post" style={vars(i)}>
            <span className="dk-blur" />
            <span className="au-post-back dk-mono">
              <b>Score {p.score ?? "—"}/100</b>
              <small>Engagement {p.engagement != null ? p.engagement.toFixed(1) + "%" : "—"}</small>
              <small>Nigeria {p.ng != null ? p.ng + "%" : "—"}</small>
              <small>Watch time {p.watch != null ? p.watch + "s" : "—"}</small>
              <small>{p.business ? `For ${p.business}` : ""}</small>
            </span>
          </div>
        )}
      />
      <div className="au-caption" aria-live="polite">
        <span className="au-label">Recently paid</span>
        <p>
          <b>{cur.handle}</b> earned {naira(cur.pay)} from {compact(cur.views)} views
        </p>
      </div>
    </section>
  );
}
