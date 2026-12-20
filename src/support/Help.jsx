import { useEffect, useState } from "react";
import { useMe, useStore } from "../context/StoreContext";
import { CreatorHead } from "../creators/GigBoard";
import { COMPLAINTS, stateOf, unread } from "../lib/complaints";
import { shortDate } from "../lib/format";
import { Thread } from "./Thread";
import "../creators/dash.css";
import "./help.css";

const STATE = { waiting: "Waiting for us", answered: "We replied", resolved: "Resolved" };
const MAX = 2000;

/** The creator's and the business's line to the team: pick a problem or write your own, then talk it through. */
export function Help() {
  const { db, refresh } = useStore();
  const [open, setOpen] = useState(null);
  const mine = [...db.complaints].sort((a, b) => b.lastAt - a.lastAt);
  const c = mine.find((x) => x.id === open);

  // Pick up our reply while they're looking.
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && refresh(), 30e3);
    return () => clearInterval(t);
  }, [refresh]);

  return (
    <div className="cd-page hp">
      <CreatorHead label="Help" title="Talk to us">
        Pick what's wrong, or write your own. Someone on the Createarn team reads it and replies here.
      </CreatorHead>
      {c ? (
        <Conversation c={c} onBack={() => setOpen(null)} />
      ) : (
        <div className={"hp-cols" + (mine.length ? "" : " one")}>
          {mine.length > 0 && (
            <section className="hp-mine" aria-labelledby="hp-mine">
              <h2 className="cd-h2" id="hp-mine">
                Your complaints
              </h2>
              <ul>
                {mine.map((x) => (
                  <li key={x.id}>
                    <button type="button" onClick={() => setOpen(x.id)}>
                      <span>
                        <b>{x.topic}</b>
                        <small>{x.messages.filter((m) => !m.auto).pop()?.text}</small>
                      </span>
                      <span className={"hp-state " + (unread(x) ? "new" : stateOf(x))}>{unread(x) ? "New reply" : STATE[stateOf(x)]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <NewComplaint onSent={setOpen} />
        </div>
      )}
    </div>
  );
}

function NewComplaint({ onSent }) {
  const { db, openComplaint, toast } = useStore();
  const me = useMe();
  const role = db.session.role;
  const [kind, setKind] = useState(null);
  const [text, setText] = useState("");
  const [about, setAbout] = useState("");
  const [busy, setBusy] = useState(false);
  const title = (id) => db.campaigns.find((c) => c.id === id)?.title || "Campaign";

  // What they can point at: [id, name], newest first.
  const options = (what) => {
    const own = db.campaigns.filter((c) => c.businessId === me.id);
    if (what === "campaign") return own.map((c) => [c.id, c.title]);
    if (what === "gig") return db.campaigns.filter((c) => c.status === "active").map((c) => [c.id, c.title]);
    if (what !== "video") return [];
    return db.subs
      .filter((s) => (role === "creator" ? s.creatorId === me.id : own.some((c) => c.id === s.campaignId)))
      .sort((a, b) => b.submittedAt - a.submittedAt)
      .map((s) => [s.id, `${role === "creator" ? title(s.campaignId) : `${db.creators.find((c) => c.id === s.creatorId)?.name || "Creator"}, ${title(s.campaignId)}`} · ${shortDate(s.submittedAt)}`]);
  };

  const send = async (e, [k, topic, , , what]) => {
    e.preventDefault();
    setBusy(true);
    try {
      const id = await openComplaint({ kind: k, topic, text, campaign: what !== "video" ? about : "", submission: what === "video" ? about : "" });
      toast("Sent. We'll reply here.");
      onSent(id);
    } catch {
      setBusy(false); // the store has already said why
    }
  };

  return (
    <section aria-labelledby="hp-new">
      <h2 className="cd-h2" id="hp-new">
        What's wrong?
      </h2>
      <ul className="hp-topics">
        {COMPLAINTS[role].map((t) => {
          const [k, label, ask, tip, what] = t;
          const on = kind === k;
          const list = on ? options(what) : [];
          return (
            <li key={k} className={on ? "on" : ""}>
              <button
                type="button"
                className="hp-topic"
                aria-expanded={on}
                onClick={() => {
                  setKind(on ? null : k);
                  setAbout("");
                }}
              >
                {label}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {on && (
                <form onSubmit={(e) => send(e, t)}>
                  {tip && <p className="hp-tip">{tip}</p>}
                  {list.length > 0 && (
                    <label>
                      {what === "video" ? "Which video?" : what === "gig" ? "Which gig?" : "Which campaign?"}
                      <select value={about} onChange={(e) => setAbout(e.target.value)}>
                        <option value="">Not sure, or none of these</option>
                        {list.map(([id, name]) => (
                          <option key={id} value={id}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    {ask}
                    {k !== "other" && <small> (optional)</small>}
                    <textarea rows={4} maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)} required={k === "other"} />
                  </label>
                  <button className="cd-btn" disabled={busy || (k === "other" && !text.trim())}>
                    {busy ? "Sending…" : "Send to the team"}
                  </button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Conversation({ c, onBack }) {
  const { db, addToComplaint, settleComplaint, seeComplaint, toast } = useStore();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const isNew = unread(c);
  useEffect(() => {
    if (isNew) seeComplaint(c.id);
  }, [isNew, c.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const state = stateOf(c);
  const run = async (fn, done) => {
    setBusy(true);
    try {
      await fn();
      done();
    } catch {
      /* the store has already said why */
    }
    setBusy(false);
  };
  const campaign = db.campaigns.find((x) => x.id === c.campaignId)?.title;
  return (
    <section className="hp-talk">
      <button type="button" className="hp-back" onClick={onBack}>
        ← All complaints
      </button>
      <div className="hp-talk-head">
        <div>
          <h2>{c.topic}</h2>
          {campaign && <p className="cd-dim">About “{campaign}”</p>}
        </div>
        <span className={"hp-state " + state}>{STATE[state]}</span>
      </div>
      <Thread messages={c.messages} />
      {state === "waiting" && !c.messages[c.messages.length - 1]?.auto && <p className="cd-dim small">We've got it. Our reply will show here.</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => addToComplaint(c.id, text.trim()),
            () => setText(""),
          );
        }}
      >
        <label>
          {state === "resolved" ? "Still not sorted? Write to us again" : "Add a message"}
          <textarea rows={3} maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)} required />
        </label>
        <div className="cd-btns">
          <button className="cd-btn" disabled={busy || !text.trim()}>
            Send
          </button>
          {state !== "resolved" && (
            <button
              type="button"
              className="cd-btn ghost"
              disabled={busy}
              onClick={() =>
                run(
                  () => settleComplaint(c.id),
                  () => toast("Marked as resolved. Glad it's sorted."),
                )
              }
            >
              Mark as resolved
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
