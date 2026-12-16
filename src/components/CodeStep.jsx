import { useEffect, useState } from "react";
import { useStore } from "../context/StoreContext";

const WAIT = 60; // seconds Supabase makes people wait between codes

/** Type the 6-digit code we emailed. `onCode(code)` may throw; the message is shown. */
export function CodeStep({ email, onCode, onBack }) {
  const { resendCode } = useStore();
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(WAIT);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (code.length !== 6) return setErr("Enter the 6-digit code from the email.");
    setBusy(true);
    setErr("");
    setNote("");
    try {
      await onCode(code);
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  };

  const again = async () => {
    setErr("");
    setNote("");
    setWait(WAIT);
    try {
      await resendCode(email);
      setCode("");
      setNote("We sent a new code. The old one no longer works.");
    } catch (e) {
      setErr(e.message);
    }
  };

  return (
    <form className="au-form au-in" onSubmit={submit} noValidate>
      <p className="au-dim au-loc-q">
        We emailed a 6-digit code to <b>{email}</b>. Can't see it? Check your spam folder.
      </p>
      <label className="au-field">
        <span className="au-step-label">Your code</span>
        <span>
          <input
            className="au-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            placeholder="000000"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
              setErr("");
            }}
            aria-invalid={!!err || undefined}
          />
        </span>
      </label>
      {err && <p className="au-err" role="alert">{err}</p>}
      {note && <p className="au-dim" role="status">{note}</p>}
      <button className="au-btn" disabled={busy}>
        {busy ? "Checking…" : "Confirm email"}
      </button>
      <button type="button" className="au-link" disabled={wait > 0} onClick={again}>
        {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
      </button>
      <button type="button" className="au-link" onClick={onBack}>
        Back
      </button>
    </form>
  );
}
