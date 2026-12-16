import { useEffect, useState } from "react";
import { useStore } from "../context/StoreContext";
import { compact } from "../lib/format";
import { Deck3D } from "../components/Deck3D";
import { SHOP_EXAMPLES, ShopBack, ShopFront } from "../components/ShopCards";
import { StepForm } from "../components/StepForm";
import { CodeStep } from "../components/CodeStep";
import { useDarkPage } from "../creators/Wallet";
import { CategoryPicker } from "../components/CategoryPicker";
import "../creators/auth.css";
import { Logo } from "../components/Logo";

/*
 * Full-screen business log-in and sign-up, the same template as the creator one.
 * Beside the form, shop-front cards for example campaigns stack and turn in 3D.
 *
 * Accounts are Supabase Auth users; the database makes the business row at sign-up.
 */
export function BusinessSignup(props) {
  return <BusinessAuth {...props} mode="signup" />;
}
BusinessSignup.bare = true;

export function BusinessLogin(props) {
  return <BusinessAuth {...props} mode="login" />;
}
BusinessLogin.bare = true;

function BusinessAuth({ go, mode }) {
  const { registerBusiness, logInBusiness, confirmCode } = useStore();
  const signup = mode === "signup";
  const [f, setF] = useState({ name: "", area: "", email: "", password: "" });
  const [category, setCategory] = useState("");
  const [picking, setPicking] = useState(false); // sign-up's last step: what kind of business
  const [codeFor, setCodeFor] = useState(""); // the email we sent a code to
  useDarkPage();
  useEffect(() => setCodeFor(""), [mode]);

  const required = (what) => (v) => (!v.trim() ? `Enter your ${what}` : null);
  const fields = signup
    ? [
        { key: "name", label: "Business name", autoComplete: "organization", hint: "The name customers know you by.", check: required("business name") },
        { key: "area", label: "Where are you?", autoComplete: "address-level2", placeholder: "e.g. Wuse 2, Abuja", hint: "Creators near you see your campaigns first.", check: required("area") },
        { key: "email", label: "Work email", type: "email", autoComplete: "email", placeholder: "you@business.com", hint: "Paystack receipts are sent here." },
        { key: "password", label: "Create a password", type: "password", autoComplete: "new-password", minLength: 8, hint: "At least 8 characters." },
      ]
    : [
        { key: "email", label: "Work email", type: "email", autoComplete: "username", placeholder: "you@business.com" },
        { key: "password", label: "Password", type: "password", autoComplete: "current-password" },
      ];

  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const finish = async () => {
    if (signup) {
      if (!category) return setPicking(true);
      setBusy(true);
      setErr("");
      try {
        const r = await registerBusiness({ name: f.name.trim(), area: f.area.trim(), email: f.email.trim(), password: f.password, category });
        if (r?.needsCode) return setCodeFor(r.needsCode);
        go("new-campaign");
      } catch (e) {
        setErr(e.message);
      } finally {
        setBusy(false);
      }
    } else {
      const r = await logInBusiness(f.email, f.password);
      if (r?.needsCode) return setCodeFor(r.needsCode);
      go("campaigns");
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
            For businesses
          </span>
          <h1>{signup ? "Get seen" : "Welcome back"}</h1>
          <p className="au-dim">
            {signup
              ? "Fund a campaign, let Nigerian creators post about your business on TikTok and Instagram, and only pay for views that pass our checks."
              : "Log in to fund campaigns, watch the views come in and see every creator's results."}
          </p>

          {!codeFor && (
            <div className="au-or">
              <span>{signup ? "Create your business account" : "Log in with your work email"}</span>
            </div>
          )}
          {codeFor ? (
            <CodeStep
              email={codeFor}
              onCode={async (code) => {
                await confirmCode(codeFor, code, "business");
                go(signup ? "new-campaign" : "campaigns");
              }}
              onBack={() => setCodeFor("")}
            />
          ) : picking && signup ? (
            <div className="au-form au-in">
              <p className="au-dim au-loc-q">Last step: what kind of business is it? Creators use this to find gigs they like.</p>
              <CategoryPicker value={category} onChange={setCategory} className="dark" />
              {err && <p className="au-err" role="alert">{err}</p>}
              <button type="button" className="au-btn" disabled={!category || busy} onClick={finish}>
                {busy ? "Creating your account…" : "Create account"}
              </button>
              <button type="button" className="au-link" onClick={() => setPicking(false)}>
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

          <p className="au-switch">
            {signup ? "Already have an account?" : "New to Createarn?"}{" "}
            <button className="au-link" onClick={() => go(signup ? "business-login" : "business-signup")}>
              {signup ? "Log in" : "Create a business account"}
            </button>
          </p>
          <p className="au-legal">
            By continuing you agree to our <a href="#terms">Terms of Service</a> and how we handle your data in our{" "}
            <a href="#privacy">Privacy Policy</a>. Payments are processed by
            Paystack.
          </p>
        </div>
      </section>

      <ShopDeck />
    </div>
  );
}

/** Shop-front cards for example campaigns, turning past beside the form. */
function ShopDeck() {
  const [active, setActive] = useState(0);
  const cur = SHOP_EXAMPLES[active] || SHOP_EXAMPLES[0];
  return (
    <section className="au-stage-wrap" aria-label="Example campaigns">
      <Deck3D
        className="au-stage au-stage-y"
        axis="y"
        fill={0.34}
        axisSmall="x"
        fillSmall={0.6}
        maxW={460}
        autoplay={3000}
        items={SHOP_EXAMPLES}
        onActive={setActive}
        label="Example campaigns. Drag, scroll or use the up and down arrow keys."
        renderFront={ShopFront}
        renderBack={ShopBack}
      />
      <div className="au-caption" aria-live="polite">
        <span className="au-label">Example campaigns</span>
        <p>
          <b>{cur.name}</b> got {compact(cur.views)} verified views from {cur.creators} creators
        </p>
      </div>
    </section>
  );
}
