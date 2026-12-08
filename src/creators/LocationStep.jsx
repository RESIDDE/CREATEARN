import { useState } from "react";
import { detectState } from "../lib/nigeria";

/**
 * Finds the creator's state from the device's current location. There is no manual choice:
 * the state shown is the one the device is in.
 */
export function LocationStep({ value, onFound, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const find = async () => {
    setBusy(true);
    setErr("");
    try {
      onFound(await detectState());
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={"loc" + (compact ? " compact" : "")}>
      <div className="loc-row">
        <span className="loc-pin" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
            <circle cx="12" cy="9.5" r="2.5" />
          </svg>
        </span>
        <span className="loc-text" aria-live="polite">
          {value ? (
            <>
              <b>{value}</b>
              <small>Found from your current location</small>
            </>
          ) : (
            <>
              <b>Your state</b>
              <small>Read from your location. Only the state is saved.</small>
            </>
          )}
        </span>
        <button type="button" className={value ? "loc-btn ghost" : "loc-btn"} onClick={find} disabled={busy}>
          {busy ? "Finding you…" : value ? "Check again" : "Use my location"}
        </button>
      </div>
      {err && (
        <p className="loc-err" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}
