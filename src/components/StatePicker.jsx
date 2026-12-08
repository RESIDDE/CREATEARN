import { useEffect, useId, useRef, useState } from "react";
import { STATE_NAMES } from "../lib/nigeria";

/**
 * A dropdown of every Nigerian state and the FCT. Pick any number; none picked means all of Nigeria.
 */
export function StatePicker({ value, onChange, label = "States" }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const toggle = (s) => onChange(value.includes(s) ? value.filter((x) => x !== s) : STATE_NAMES.filter((x) => x === s || value.includes(x)));
  const shown = STATE_NAMES.filter((s) => s.toLowerCase().includes(q.trim().toLowerCase()));
  const summary = !value.length ? "All of Nigeria" : value.length <= 3 ? value.join(", ") : `${value.slice(0, 2).join(", ")} + ${value.length - 2} more`;

  return (
    <div className="sp" ref={box}>
      <button type="button" className="sp-btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <span className="sp-sum">{summary}</span>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d={open ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} />
        </svg>
      </button>
      {open && (
        <div className="sp-pop" id={id}>
          <input className="sp-search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search states" aria-label="Search states" />
          <ul className="sp-list" aria-label={label}>
            {!q && (
              <li>
                <label className={!value.length ? "on" : ""}>
                  <input type="checkbox" checked={!value.length} onChange={() => onChange([])} />
                  <span className="sp-check" aria-hidden="true" />
                  All of Nigeria
                </label>
              </li>
            )}
            {shown.map((s) => (
              <li key={s}>
                <label className={value.includes(s) ? "on" : ""}>
                  <input type="checkbox" checked={value.includes(s)} onChange={() => toggle(s)} />
                  <span className="sp-check" aria-hidden="true" />
                  {s}
                </label>
              </li>
            ))}
            {!shown.length && <li className="sp-none">No state called “{q}”</li>}
          </ul>
          <div className="sp-foot">
            <span>{value.length ? `${value.length} picked` : "Showing to all of Nigeria"}</span>
            <button type="button" className="sp-done" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}
      {value.length > 0 && (
        <div className="sp-chips">
          {value.map((s) => (
            <button type="button" key={s} className="sp-chip" onClick={() => toggle(s)} aria-label={`Remove ${s}`}>
              {s} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
