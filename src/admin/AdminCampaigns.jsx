import { EditList } from "../components/EditHistory";
import { editsFor } from "../lib/edits";
import { needsTeam } from "../lib/approvals";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "../context/StoreContext";
import { CampaignChip } from "../components/Chips";
import { CampaignKit } from "../components/CampaignKit";
import { CategoryPicker } from "../components/CategoryPicker";
import { Field } from "../components/Field";
import { categoryLabel, categoryOf } from "../lib/categories";
import { compact, naira, shortDate } from "../lib/format";
import { budgetMoney, campaignMoney, isNoLimit, videoLimit } from "../lib/payouts";
import { AdminHead, AdminVideoTable, NoAccess, Search, Tabs, useAdmin, usePages } from "./parts";
import { GuardBtn, useGuard } from "./Guard";
import { campaignIssues } from "./dayIssues";
import { DayBoard, ViewTabs, useDayView } from "./DayBoard";
import { Kpi } from "./charts";
import "../businesses/biz.css";

const STATUSES = [
  ["all", "All"],
  ["active", "Live"],
  ["draft", "Not funded"],
  ["paused", "Paused"],
  ["finished", "Finished"],
];

/** Every campaign from every business. */
export function AdminCampaigns({ go, params }) {
  const { db } = useStore();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(params.status || "all");
  useEffect(() => {
    if (params.status) setStatus(params.status);
  }, [params.status]);
  const biz = (id) => db.businesses.find((b) => b.id === id);
  const [view, setView] = useDayView(params);
  const issues = useMemo(() => {
    const rows = db.campaigns.map((c) => ({ c, b: db.businesses.find((b) => b.id === c.businessId), m: campaignMoney(c, db.subs), subs: db.subs.filter((s) => s.campaignId === c.id) }));
    return rows.flatMap((r) => campaignIssues(db, r));
  }, [db]);
  const needle = q.trim().toLowerCase();
  const list = db.campaigns
    .filter((c) => status === "all" || c.status === status)
    .filter((c) => !needle || [c.title, c.hashtag, biz(c.businessId)?.name].some((x) => x?.toLowerCase().includes(needle)))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const [items, pager] = usePages(list, 10, status + needle);
  const count = (s) => (s === "all" ? db.campaigns.length : db.campaigns.filter((c) => c.status === s).length);

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Campaigns" title="Campaigns">
        {view === "days"
          ? "What came up with campaigns each day: not paid for, no videos, money running out, or past their end date. Videos to decide are on the Videos page."
          : "Every campaign on Createarn. Open one to pause it, end it and refund the business, or change its pay rate."}
      </AdminHead>
      <ViewTabs view={view} setView={setView} all={["All campaigns", db.campaigns.length]} />
      {view === "days" ? (
        <DayBoard page="campaigns" noun="Campaign" issues={issues} search="Search by campaign or business" detail={(x) => <CampaignQuick {...x.row} go={go} />} />
      ) : (
      <>
      <div className="ad-tools">
        <Search value={q} onChange={setQ} placeholder="Search by title, hashtag or business" />
        <Tabs label="Campaign status" value={status} onChange={setStatus} tabs={STATUSES.map(([k, l]) => [k, l, count(k)])} />
      </div>
      {list.length ? (
        <>
          <div className="ad-table">
            <table className="stack">
              <thead>
                <tr>
                  <th>Campaign</th>
                  <th>Business</th>
                  <th>Status</th>
                  <th className="r">Funded</th>
                  <th className="r">Left in pool</th>
                  <th className="r">Videos</th>
                  <th className="r">Rate</th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => {
                  const m = campaignMoney(c, db.subs);
                  const b = biz(c.businessId);
                  const vids = db.subs.filter((s) => s.campaignId === c.id);
                  const open = () => go("a-campaign", { id: c.id });
                  return (
                    <tr key={c.id} className="click" tabIndex={0} onClick={open} onKeyDown={(e) => e.key === "Enter" && open()}>
                      <td>
                        <b>{c.title}</b>
                        <div className="mute small">
                          {c.hashtag} · {categoryLabel(categoryOf(c, db))}
                        </div>
                      </td>
                      <td>
                        {b?.name}
                        {b?.suspended && <span className="ad-pill bad">suspended</span>}
                      </td>
                      <td>
                        <CampaignChip status={c.status} />
                      </td>
                      <td className="r">{naira(c.funded)}</td>
                      <td className="r">{naira(m.left)}</td>
                      <td className="r">
                        {vids.length}
                        {vids.some((s) => needsTeam(s)) && <span className="ad-pill bad">review</span>}
                      </td>
                      <td className="r">₦{c.rate}/1k</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pager}
        </>
      ) : (
        <p className="gf-none">No campaigns match.</p>
      )}
      </>
      )}
    </div>
  );
}

/** Pause, resume, or end and refund: whatever this campaign's status allows. */
function StatusActs({ c, b }) {
  const { db, adminCampaign, adminEndCampaign, toast } = useStore();
  const { can } = useAdmin();
  const subs = db.subs.filter((s) => s.campaignId === c.id);
  const count = (...st) => subs.filter((s) => st.includes(s.status)).length;
  const facts = [
    ["Campaign", c.title],
    ["Business", b?.name || "–"],
    ["Videos being counted", count("approved")],
    ["Videos waiting for a decision", count("awaiting", "review", "flagged")],
  ];
  const back = Math.floor(budgetMoney(c, db.subs).left);
  return (
    <>
      {!can("campaigns") && <NoAccess>You need the Campaigns page to pause or end campaigns.</NoAccess>}
      {can("campaigns") && c.status === "active" && (
        <GuardBtn
          rule="campaign-pause"
          facts={facts}
          onConfirm={() => {
            adminCampaign(c.id, { status: "paused" });
            toast("Campaign paused.");
          }}
        >
          Pause
        </GuardBtn>
      )}
      {can("campaigns") && c.status === "paused" && (
        <GuardBtn
          rule="campaign-resume"
          facts={facts}
          className="cd-btn sm"
          onConfirm={() => {
            adminCampaign(c.id, { status: "active" });
            toast("Campaign is live again.");
          }}
        >
          Resume
        </GuardBtn>
      )}
      {can("campaigns") && c.status !== "finished" && c.status !== "draft" && (
        <GuardBtn
          rule="campaign-end"
          facts={[...facts, ["Goes back to them", naira(back)]]}
          go={back > 0 ? `End and refund ${naira(back)}` : "End it"}
          className="cd-btn sm danger"
          onConfirm={() => {
            const left = adminEndCampaign(c.id);
            toast(left ? `Ended. ${naira(left)} is back in ${b?.name}'s wallet.` : "Ended. The pool was already empty.");
          }}
        >
          End & refund
        </GuardBtn>
      )}
      {c.status === "draft" && <span className="ad-note">Not funded yet – nothing to refund.</span>}
      {c.status === "finished" && <span className="ad-note">This campaign is closed.</span>}
    </>
  );
}

/** A campaign at a glance, opened from the day view. */
function CampaignQuick({ c, b, m, subs, go }) {
  return (
    <>
      <dl className="ad-kv">
        <div>
          <dt>Status</dt>
          <dd>
            <CampaignChip status={c.status} />
          </dd>
        </div>
        <div>
          <dt>Funded</dt>
          <dd>{naira(c.funded)}</dd>
        </div>
        <div>
          <dt>Left in the pool</dt>
          <dd>{naira(m.left)}</dd>
        </div>
        <div>
          <dt>Videos</dt>
          <dd>{subs.length}</dd>
        </div>
        {(b?.phone || b?.email) && (
          <div>
            <dt>Contact</dt>
            <dd>{[b.phone, b.email].filter(Boolean).join(" · ")}</dd>
          </div>
        )}
      </dl>
      <div className="ad-acts">
        <button type="button" className="cd-btn sm" onClick={() => go("a-campaign", { id: c.id })}>
          Open campaign
        </button>
        <StatusActs c={c} b={b} />
      </div>
    </>
  );
}

/** One campaign, with every control an admin has over it. */
export function AdminCampaign({ go, params }) {
  const { db, adminCampaign, toast } = useStore();
  const { can } = useAdmin();
  const c = db.campaigns.find((x) => x.id === params.id);
  const [form, setForm] = useState(null);
  const [guard, rules] = useGuard();
  useEffect(() => {
    if (c) setForm({ rate: c.rate, capPct: c.capPct, fee: c.fee, maxPerVideo: c.maxPerVideo || 0, videoPct: c.videoPct || 0, category: categoryOf(c, db) });
  }, [c?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c)
    return (
      <div className="cd-page ad-page">
        <button className="ad-back" onClick={() => go("campaigns")}>
          ← Campaigns
        </button>
        <p className="gf-none">That campaign no longer exists.</p>
      </div>
    );
  const b = db.businesses.find((x) => x.id === c.businessId);
  const m = campaignMoney(c, db.subs);
  const edits = editsFor(db, "campaign", c.id);
  const subs = db.subs.filter((s) => s.campaignId === c.id).sort((a, b2) => b2.submittedAt - a.submittedAt);
  const views = subs.filter((s) => s.status === "paid").reduce((a, s) => a + (s.check?.payableViews || 0), 0);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value === "" ? "" : +e.target.value });
  const save = (e) => {
    e.preventDefault();
    const { rate, capPct, fee, maxPerVideo, videoPct, category } = form;
    if (!(rate > 0)) return toast("The pay rate must be more than ₦0.", "err");
    if (!(capPct > 0 && capPct <= 100)) return toast("The creator cap must be between 1% and 100%.", "err");
    if (!(fee >= 0 && fee < 100)) return toast("The fee must be between 0% and 99%.", "err");
    if (!(+videoPct >= 0 && +videoPct <= capPct)) return toast(`The per-video limit must be between 0% and the creator cap (${capPct}%).`, "err");
    const next = { rate, capPct, fee, maxPerVideo: +maxPerVideo || 0, videoPct: +videoPct || 0, category };
    const pct = (v) => (+v ? v + "%" : "No limit");
    const facts = [
      ["Pay per 1,000 views", c.rate, rate, naira],
      ["Max per creator", c.capPct, capPct, (v) => (+v >= 100 ? "No limit" : v + "%")],
      ["Max per video", c.videoPct || 0, next.videoPct, pct],
      ["Older fixed max per video", c.maxPerVideo || 0, next.maxPerVideo, (v) => (+v ? naira(v) : "No limit")],
      ["Service fee", c.fee, fee, (v) => v + "%"],
      ["Category", categoryOf(c, db), category, categoryLabel],
    ]
      .filter(([, was, now]) => was !== now)
      .map(([k, was, now, show]) => [k, `${show(was)} → ${show(now)}`]);
    if (!facts.length) return toast("Nothing has changed.");
    const counting = subs.filter((s) => s.status === "approved").length;
    guard({
      rule: "campaign-terms",
      facts,
      warn: rate < c.rate && counting > 0 && `You're lowering the pay while ${counting} video${counting === 1 ? " is" : "s are"} being counted.`,
      run: () => {
        adminCampaign(c.id, next);
        toast("Campaign updated.");
      },
    });
  };

  return (
    <div className="cd-page ad-page">
      <button className="ad-back" onClick={() => go("campaigns")}>
        ← Campaigns
      </button>
      <AdminHead label={`Admin · ${b?.name || "Campaign"}`} title={c.title}>
        {c.hashtag} · started {shortDate(c.createdAt || Date.now())} · <CampaignChip status={c.status} />
        {c.endedBy && <span className="ad-pill">{c.endedBy === "admin" ? "ended by admin" : "closed by the business"}</span>}
      </AdminHead>
      {b?.suspended && <p className="ad-suspended">{b.name} is suspended, so creators can't see this campaign.</p>}

      <div className="ad-kpis">
        <Kpi label="Funded" value={naira(c.funded)} note={`${naira(m.fee)} fee (${c.fee}%)`} />
        <Kpi label="Paid or set aside" value={naira(m.spent)} note={`${compact(views)} verified views`} />
        <Kpi label="Left in the pool" value={naira(m.left)} note={c.refunded ? `${naira(c.refunded)} refunded` : `About ${compact(m.viewsLeft)} more views`} />
        <Kpi label="Pay rate" value={`₦${c.rate}/1k`} note={`${isNoLimit(c) ? "No limit per creator" : `Max ${c.capPct}% of the pool per creator`}${videoLimit(c) > 0 ? `, ${naira(videoLimit(c))} per video` : ""}`} />
      </div>
      <div className="ad-two">
        <section className="ad-panel">
          <h3>Status</h3>
          <p>Pausing hides the campaign from creators. Ending it closes it for good and refunds the unspent budget (fee included) to {b?.name || "the business"}'s wallet. Money already set aside for approved videos stays for their creators.</p>
          <div className="ad-acts">
            <StatusActs c={c} b={b} />
          </div>
        </section>

        {form && (
          <form className="ad-panel" onSubmit={save}>
            <h3>Pay terms</h3>
            <p>Changes also apply to videos still being counted, so don't lower the pay while creators are earning. Payments already made stay as they are.</p>
            <div className="ad-form">
              <Field label="Pay per 1,000 views (₦)" type="number" min={1} value={form.rate} onChange={set("rate")} />
              <Field label="Max per creator (% of pool, 100 for no limit)" type="number" min={1} max={100} value={form.capPct} onChange={set("capPct")} />
              <Field label="Max per video (% of pool, 0 for no limit)" type="number" min={0} max={100} step="0.5" value={form.videoPct} onChange={set("videoPct")} />
              {(c.maxPerVideo > 0 || form.maxPerVideo > 0) && (
                <Field label="Older fixed max per video (₦, 0 to remove)" type="number" min={0} value={form.maxPerVideo} onChange={set("maxPerVideo")} />
              )}
              <Field label="Service fee (%)" type="number" min={0} max={99} value={form.fee} onChange={set("fee")} />
            </div>
            <CategoryPicker value={form.category} onChange={(category) => setForm({ ...form, category })} label="Category" />
            <div className="ad-acts">{can("campaigns") ? <button className="cd-btn sm">Save changes</button> : <NoAccess />}</div>
          </form>
        )}
        {rules}
      </div>

      <section className="ad-col">
        <h2 className="cd-h2">Videos ({subs.length})</h2>
        <AdminVideoTable subs={subs} showCampaign={false} empty="No videos posted for this campaign yet." />
      </section>

      <section className="ad-col">
        <h2 className="cd-h2">The brief</h2>
        <CampaignKit c={c} />
      </section>

      <section className="ad-col">
        <h2 className="cd-h2">Edit history ({edits.length})</h2>
        {edits.length ? <EditList edits={edits} /> : <p className="gf-none">No edits yet. When the gig changes, what it said before is kept here.</p>}
      </section>
    </div>
  );
}
