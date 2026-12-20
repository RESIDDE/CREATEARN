import { useState } from "react";
import { STATE_NAMES, detectState, guessState } from "../lib/nigeria";

/**
 * The creator's state: found from the device's location, or picked from the list when they can't
 * or don't want to share it. If the device says no, we offer a guess from their internet connection.
 */
export function LocationStep({ value, onFound, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [found, setFound] = useState(false); // this state came from the device just now
  const [guess, setGuess] = useState(null);
  const find = async () => {
    setBusy(true);
    setErr("");
    setGuess(null);
    try {
      onFound(await detectState());
      setFound(true);
    } catch (e) {
      setErr(e.message);
      setGuess(await guessState());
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
              <small>{found ? "Found from your location" : "Your state"}</small>
            </>
          ) : (
            <>
              <b>Your state</b>
              <small>Use your location, or choose it below. Only the state is saved.</small>
            </>
          )}
        </span>
        <button type="button" className={value ? "loc-btn ghost" : "loc-btn"} onClick={find} disabled={busy}>
          {busy ? "Finding you…" : "Use my location"}
        </button>
      </div>
      {err && (
        <p className="loc-err" role="alert">
          {err}
        </p>
      )}
      {guess && (
        <div className="loc-guess">
          <span>Your internet connection looks like it's in {guess}. Is that your state?</span>
          <button
            type="button"
            className="loc-btn"
            onClick={() => {
              setErr("");
              setGuess(null);
              setFound(false);
              onFound(guess);
            }}
          >
            Yes, use {guess}
          </button>
        </div>
      )}
      <label className="loc-pick">
        <span>Or choose your state</span>
        <select
          value={value || ""}
          disabled={busy}
          onChange={(e) => {
            setErr("");
            setGuess(null);
            setFound(false);
            onFound(e.target.value);
          }}
        >
          <option value="" disabled>
            Select a state
          </option>
          {STATE_NAMES.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
