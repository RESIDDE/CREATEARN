import { useEffect, useRef, useState } from "react";
import { NOTE_MIN, OTHER_REASON, declineProblem, declineText } from "../lib/approvals";
import { GUIDE } from "./guide";
import { ACTIONS } from "./rules";

const Points = ({ title, list }) => (
  <section>
    <h3>{title}</h3>
    <ul>
      {list.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  </section>
);

/** The rules for one action, with the button that really does it. ask: { rule, facts, warn, go, run }. `run` gets the reason, for a rule that asks for one. */
function Rules({ ask: { rule, facts = [], warn, go, run }, onClose }) {
  const r = ACTIONS[rule];
  const more = GUIDE.find((g) => g.id === r.guide);
  const box = useRef(null);
  const [read, setRead] = useState(false);
  const [why, setWhy] = useState("");
  const [note, setNote] = useState("");
  const missing = r.why ? declineProblem(why ? [why] : [], note) : "";
  // A real <dialog> keeps the keyboard inside it and closes with Esc.
  useEffect(() => {
    box.current.showModal();
  }, []);
  const stop = (e) => e.stopPropagation(); // it can sit inside a form or a row that opens when pressed
  return (
    <dialog
      ref={box}
      className="ad-preview ad-rules"
      aria-labelledby="ad-rules-h"
      onClose={onClose}
      onKeyDown={stop}
      onClick={(e) => {
        stop(e);
        if (e.target === box.current) onClose();
      }}
    >
      <header>
        <h2 id="ad-rules-h" tabIndex={-1} autoFocus>
          {r.title}
        </h2>
      </header>
      <div className="ad-rules-body">
        {facts.length > 0 && (
          <dl className="ad-kv">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {warn && <p className="ad-rules-warn">{warn}</p>}
        {r.why && (
          <section className="ad-why">
            <h3>Why isn't it paid?</h3>
            <p id="ad-why-h">The creator will see this in their email and beside the video.</p>
            <select className="ad-select" aria-label="Reason" aria-describedby="ad-why-h" value={why} onChange={(e) => setWhy(e.target.value)}>
              <option value="" disabled>
                Pick a reason
              </option>
              {r.why.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <label>
              {why === OTHER_REASON ? `Tell the creator what's wrong (at least ${NOTE_MIN} characters)` : "Add details for the creator (optional)"}
              <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: you didn't show the product." />
            </label>
          </section>
        )}
        <Points title="What happens" list={r.means} />
        <Points title="Before you go ahead" list={r.check} />
        <section>
          <h3>Can it be undone?</h3>
          <p>{r.undo}</p>
        </section>
        {more && (
          <details>
            <summary>More in the guide: {more.q}</summary>
            <p>{more.why}</p>
            <ol>
              {more.steps.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
            {more.mind && (
              <p>
                <b>Be careful:</b> {more.mind}
              </p>
            )}
          </details>
        )}
      </div>
      <footer>
        {r.tick && (
          <label>
            {/* Enter here must not send a form this sits in. */}
            <input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
            I've read this and checked
          </label>
        )}
        {missing && (
          <p className="ad-why-missing" role="status">
            {missing}
          </p>
        )}
        <button type="button" className="cd-btn ghost sm" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className={"cd-btn sm" + (r.bad ? " danger" : "")}
          disabled={(r.tick && !read) || !!missing}
          onClick={() => {
            onClose();
            run(r.why ? declineText([why], note) : undefined);
          }}
        >
          {go || r.go}
        </button>
      </footer>
    </dialog>
  );
}

/**
 * For a form: check what was typed, then show the rules before it's saved.
 *   const [guard, rules] = useGuard();   put {rules} on the page
 *   guard({ rule, facts, warn, go, run })
 */
export function useGuard() {
  const [ask, setAsk] = useState(null);
  return [setAsk, ask && <Rules ask={ask} onClose={() => setAsk(null)} />];
}

/** A button that shows the rules for its action first. `ready` can say no (return false) before they open. */
export function GuardBtn({ rule, facts, warn, go, ready, onConfirm, className = "cd-btn ghost sm", disabled, children }) {
  const [guard, rules] = useGuard();
  return (
    <>
      <button type="button" className={className} disabled={disabled} aria-haspopup="dialog" onClick={() => ready?.() !== false && guard({ rule, facts, warn, go, run: onConfirm })}>
        {children}
      </button>
      {rules}
    </>
  );
}
