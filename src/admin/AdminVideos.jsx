import { useEffect, useMemo, useState } from "react";
import { needsTeam, teamSince, withAdmin } from "../lib/approvals";
import { useStore } from "../context/StoreContext";
import { videoIssues } from "./dayIssues";
import { DayBoard, ViewTabs, useDayView } from "./DayBoard";
import { AdminHead, AdminVideoTable, Search, Tabs } from "./parts";

const TABS = [
  ["review", "Admin review", (s, now) => needsTeam(s, now)],
  ["awaiting", "With the business", (s, now) => s.status === "awaiting" && !withAdmin(s, now)],
  ["approved", "Counting views", (s) => s.status === "approved"],
  ["held", "On hold", (s, now) => s.status === "paid" && s.releaseAt > now],
  ["paid", "Paid", (s, now) => s.status === "paid" && s.releaseAt <= now],
  ["flagged", "Flagged", (s) => s.status === "flagged"],
  ["rejected", "Rejected", (s) => s.status === "rejected"],
  ["declined", "Declined", (s) => s.status === "declined"],
  ["all", "All", () => true],
];

/** Every video submitted on Createarn, with approve, reject, reverse and release. */
export function AdminVideos({ params }) {
  const { db } = useStore();
  const now = Date.now();
  const [tab, setTab] = useState(params.tab || "all");
  const [q, setQ] = useState(params.q || "");
  useEffect(() => {
    if (params.tab) setTab(params.tab);
    if (params.q != null) setQ(params.q);
  }, [params.tab, params.q]);
  const [view, setView] = useDayView(params);
  const issues = useMemo(() => videoIssues(db), [db]);
  const test = TABS.find(([k]) => k === tab)[2];
  const needle = q.trim().toLowerCase();
  const name = (s) => db.creators.find((c) => c.id === s.creatorId)?.name || "";
  const title = (s) => db.campaigns.find((c) => c.id === s.campaignId)?.title || "";
  const list = db.subs
    .filter((s) => test(s, now))
    .filter((s) => !needle || [name(s), title(s), s.url].some((x) => x.toLowerCase().includes(needle)))
    .sort((a, b) => (tab === "review" ? teamSince(a) - teamSince(b) : b.submittedAt - a.submittedAt)); // longest wait first

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Videos" title="Videos">
        Businesses have 24 hours to decide. After that, or when a creator asks for a review, the video comes to you: does it follow the brief? Approved videos are counted for 7 days. If the views then look borderline, they come back here. Aim to decide within 24 hours.
      </AdminHead>
      <ViewTabs view={view} setView={setView} all={["All videos", db.subs.length]} />
      {view === "days" ? (
        <DayBoard page="videos" noun="Creator" issues={issues} search="Search by creator or campaign" />
      ) : (
      <>
      <div className="ad-tools">
        <Search value={q} onChange={setQ} placeholder="Search by creator, campaign or link" />
        <Tabs label="Video status" value={tab} onChange={setTab} tabs={TABS.map(([k, l, t]) => [k, l, db.subs.filter((s) => t(s, now)).length])} />
      </div>
      <AdminVideoTable key={tab} subs={list} empty={tab === "review" ? "No videos waiting for review. All clear." : "No videos here."} />
      </>
      )}
    </div>
  );
}
