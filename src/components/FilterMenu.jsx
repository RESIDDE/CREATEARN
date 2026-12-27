import { useEffect, useRef, useState } from "react";

/**
 * One Filter button for a list, with every filter in its panel: pick them, tap "Show", and the panel
 * closes on the result. Used with FilterTags under it. Styles: creators/dash.css.
 *   title     the panel's heading, "Filter gigs"
 *   noun      what's listed, for the button: "Show 3 gigs"
 *   value     the filters in use; `none` is the same object with nothing picked
 *   on        how many are in use
 *   count(d)  how many things the picked filters would show
 *   children  (draft, pick) => the groups; pick("key", value) changes one
 */
export function FilterMenu({ title, noun, value, none, on, count, onApply, children }) {
  const [draft, setDraft] = useState(value); // being picked in the panel
  const [open, setOpen] = useState(false);
  const btn = useRef(null);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const esc = (e) => e.key === "Escape" && (setOpen(false), btn.current?.focus());
    const away = (e) => !box.current?.contains(e.target) && !btn.current?.contains(e.target) && setOpen(false);
    document.addEventListener("keydown", esc);
    document.addEventListener("pointerdown", away);
    return () => {
      document.removeEventListener("keydown", esc);
      document.removeEventListener("pointerdown", away);
    };
  }, [open]);
  // Low on the page, the panel would hang off the screen with its "Show" button out of sight.
  const reveal = () => box.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  useEffect(() => {
    if (open) reveal();
  }, [open, draft]);
  const toggle = () => {
    setDraft(value);
    setOpen(!open);
  };
  const n = open ? count(draft) : 0;
  return (
    <div className="gf-anchor">
      <button ref={btn} type="button" className={"gf-btn" + (on ? " on" : "")} onClick={toggle} aria-expanded={open} aria-controls="gf-panel" aria-label={on ? `Filters, ${on} on` : "Filters"}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
        <span className="gf-btn-text">Filters</span>
        {on > 0 && <i className="gf-badge">{on}</i>}
      </button>
      {open && (
        <>
          <div className="gf-scrim" aria-hidden="true" />
          <div className="gf-panel" id="gf-panel" ref={box} role="dialog" aria-label={title} onAnimationEnd={reveal}>
            <div className="gf-panel-head">
              <b>{title}</b>
              <button type="button" className="gf-x" onClick={() => setOpen(false)} aria-label="Close filters">
                ×
              </button>
            </div>
            {children(draft, (k, v) => setDraft((d) => ({ ...d, [k]: v })))}
            <div className="gf-panel-foot">
              <button type="button" className="gf-reset" onClick={() => setDraft(none)}>
                Reset
              </button>
              <button
                type="button"
                className="cd-btn"
                disabled={!n}
                onClick={() => {
                  onApply(draft);
                  setOpen(false);
                  btn.current?.focus();
                }}
              >
                {n ? `Show ${n} ${noun}${n === 1 ? "" : "s"}` : `No ${noun}s match`}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** The filters in use, each one removable. tags: [[key, label]] */
export function FilterTags({ tags, value, none, onApply }) {
  if (!tags.length) return null;
  return (
    <div className="gf-active" aria-label="Filters in use">
      {tags.map(([k, l]) => (
        <button type="button" key={k} className="gf-tag" onClick={() => onApply({ ...value, [k]: none[k] })} aria-label={`Remove filter: ${l}`}>
          {l} <span aria-hidden="true">×</span>
        </button>
      ))}
      <button type="button" className="gf-clear" onClick={() => onApply(none)}>
        Clear all
      </button>
    </div>
  );
}
