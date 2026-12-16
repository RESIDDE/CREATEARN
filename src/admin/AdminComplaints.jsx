import { useEffect, useMemo, useState } from "react";
import { useStore } from "../context/StoreContext";
import { stateOf } from "../lib/complaints";
import { Thread } from "../support/Thread";
import { DayBoard } from "./DayBoard";
import { EmailPreview } from "./EmailPreview";
import { complaintIssues, complaintKinds } from "./dayIssues";
import { AdminHead, AdminVideoTable, Tabs, useAdmin } from "./parts";

const waiting = (list) => list.filter((c) => stateOf(c) === "waiting").length;

/** Complaints from creators and from businesses, each in their own tab, a day at a time. */
export function AdminComplaints({ go, params }) {
  const { db, refresh } = useStore();
  const creators = db.complaints.filter((c) => c.creatorId);
  const businesses = db.complaints.filter((c) => c.businessId);
  // Start where someone is waiting.
  const [side, setSide] = useState(params.side || (!waiting(creators) && waiting(businesses) ? "business" : "creator"));
  useEffect(() => {
    if (params.side) setSide(params.side);
  }, [params]);
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && refresh(), 60e3);
    return () => clearInterval(t);
  }, [refresh]);
  const issues = useMemo(() => complaintIssues(db, side), [db, side]);

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Complaints" title="Complaints">
        What creators and businesses have written to you about, from Help in their dashboards. Open one to reply. They see your reply there, and get it by email.
      </AdminHead>
      <Tabs
        label="Who it's from"
        value={side}
        onChange={setSide}
        tabs={[
          ["creator", "Creators", waiting(creators)],
          ["business", "Businesses", waiting(businesses)],
        ]}
      />
      <DayBoard
        key={side}
        page="complaints"
        file={side === "creator" ? "creator-complaints" : "business-complaints"}
        kinds={complaintKinds(side)}
        noun={side === "creator" ? "Creator" : "Business"}
        issues={issues}
        search="Search by name or complaint"
        detail={({ row }) => <Answer key={row.id} c={row} go={go} />}
      />
    </div>
  );
}

/** The conversation, a box to reply in, and the way to the account and campaign it's about. */
function Answer({ c, go }) {
  const { db, answerComplaint, toast } = useStore();
  const { can } = useAdmin();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const x = c.creatorId ? db.creators.find((y) => y.id === c.creatorId) : db.businesses.find((y) => y.id === c.businessId);
  const campaign = db.campaigns.find((y) => y.id === c.campaignId);
  const video = db.subs.find((s) => s.id === c.submissionId);
  const page = c.creatorId ? "creators" : "businesses";
  const said = text.trim();
  const closed = stateOf(c) === "closed";
  const send = async (close) => {
    setBusy(true);
    try {
      await answerComplaint(c.id, said, close);
      setText("");
      toast(said ? (close ? "Reply sent, and closed." : "Reply sent.") : "Closed.");
    } catch {
      /* the store has already said why */
    }
    setBusy(false);
    setPreview(false); // if it failed, they're back with their text and the reason why
  };
  return (
    <>
      <Thread messages={c.messages} team />
      <form
        className="ad-answer"
        onSubmit={(e) => {
          e.preventDefault();
          send(false);
        }}
      >
        <textarea rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Reply to ${x?.name || "them"}`} aria-label="Your reply" />
        <div className="ad-acts">
          <button className="cd-btn sm" disabled={busy || !said}>
            Send reply
          </button>
          <button type="button" className="cd-btn ghost sm" disabled={!said} onClick={() => setPreview(true)}>
            Preview email
          </button>
          {(!closed || said) && (
            <button type="button" className="cd-btn ghost sm" disabled={busy} onClick={() => send(true)}>
              {said ? "Send and close" : "Close without replying"}
            </button>
          )}
          {x && can(page) && (
            <button type="button" className="cd-btn ghost sm" onClick={() => go(page, { q: x.name, open: x.id })}>
              Open {c.creatorId ? "creator" : "business"}
            </button>
          )}
          {campaign && can("campaigns") && (
            <button type="button" className="cd-btn ghost sm" onClick={() => go("a-campaign", { id: campaign.id })}>
              Open campaign
            </button>
          )}
          {closed && <span className="ad-note">Closed. Replying opens it again.</span>}
        </div>
      </form>
      {preview && (
        <EmailPreview kind="complaint_reply" data={{ topic: c.topic, text: said, side: c.creatorId ? "creator" : "business" }} to={x?.name || "they"} onClose={() => setPreview(false)}>
          <button type="button" className="cd-btn ghost sm" disabled={busy} onClick={() => send(true)}>
            Send and close complaint
          </button>
          <button type="button" className="cd-btn sm" disabled={busy} onClick={() => send(false)}>
            {busy ? "Sending…" : "Send reply"}
          </button>
        </EmailPreview>
      )}
      {video && (
        <div>
          <p className="ad-note">The video it's about</p>
          <AdminVideoTable subs={[video]} />
        </div>
      )}
      {(x?.email || x?.phone) && <p className="ad-note">{[x.email, x.phone].filter(Boolean).join(" · ")}</p>}
    </>
  );
}
