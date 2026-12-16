import { useEffect, useState } from "react";
import { useStore } from "../../src/context/StoreContext";
import { LogoMark } from "../../src/components/Logo";

/**
 * Admin sign-in. Team members sign in with a link sent to their email; a password session never
 * counts as admin (anyone can sign up with someone else's address while email confirmation is off).
 * The first time, the link also joins the invited email to the team.
 */
export function AdminLogin({ noPages = false }) {
  const { db, adminSendLink, adminClaim, signOut } = useStore();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // Back from the email link: join the team if this address was invited.
  useEffect(() => {
    if (!db.user || db.session.role === "admin") return;
    setBusy(true);
    adminClaim()
      .then((d) => d.session.role !== "admin" && setErr("Signed in, but this account can't use the admin. Sign in again from the link in a new email."))
      .catch((e) => setErr(e.message))
      .finally(() => setBusy(false));
  }, [db.user, db.session.role, adminClaim]);

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await adminSendLink(email);
      setSent(true);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ad-login">
      <form className="ad-login-card" onSubmit={send}>
        <LogoMark size={40} />
        <h1>Createarn admin</h1>
        {db.user ? (
          <>
            <p>
              Signed in as <b>{db.user.email}</b>.
            </p>
            {noPages && <p>You have no pages yet. Ask the main admin to give you some.</p>}
            {busy ? <p>Checking your access…</p> : err && <p className="ad-login-err" role="alert">{err}</p>}
            <button type="button" className="cd-btn ghost" onClick={signOut}>
              Sign out
            </button>
          </>
        ) : sent ? (
          <>
            <p>
              We sent a sign-in link to <b>{email}</b>. Open it in this same browser to get in.
            </p>
            <button type="button" className="cd-btn ghost" onClick={() => setSent(false)}>
              Use another email
            </button>
          </>
        ) : (
          <>
            <p>For the Createarn team only. We'll email you a link to sign in. Open it in this same browser.</p>
            <label className="ad-login-field">
              <span>Work email</span>
              <input type="email" required autoFocus autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {err && <p className="ad-login-err" role="alert">{err}</p>}
            <button className="cd-btn" disabled={busy}>
              {busy ? "Sending…" : "Email me a sign-in link"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
