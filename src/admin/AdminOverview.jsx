import { useStore } from "../context/StoreContext";
import { CampaignChip } from "../components/Chips";
import { compact, naira, shortDate } from "../lib/format";
import { campaignMoney } from "../lib/payouts";
import { activity, creatorRow, platformTotals, revenue, riskyCreators } from "./adminData";
import { Icon } from "./AdminShell";
import { Kpi, MoneyChart } from "./charts";
import { dayKey } from "./dayIssues";
import { TeamCards } from "./TeamDay";
import { AdminHead, useAdmin } from "./parts";

const greet = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

/** The admin's home: the money, what needs a decision, who's doing well, and what just happened. */
export function AdminOverview({ go }) {
  const { db } = useStore();
  const { can } = useAdmin();
  const t = platformTotals(db);
  const rev = revenue(db);
  const risky = riskyCreators(db);
  const feed = activity(db, 8);
  const views = t.verifiedViews + t.checkingViews + t.flaggedViews;
  const asking = db.complaints.filter((c) => !c.answeredAt);
  const todo = [
    asking.length > 0 && ["complaints", {}, `${asking.length} complaint${asking.length === 1 ? "" : "s"} to answer`, "Creators and businesses are waiting for a reply.", "complaints", "hot"],
    t.review > 0 && ["videos", { tab: "review" }, `${t.review} video${t.review === 1 ? "" : "s"} to review`, t.reviewLate ? `${t.reviewLate} ${t.reviewLate === 1 ? "has" : "have"} waited over 24 hours.` : "Creators are waiting. Aim to decide within 24 hours.", "videos", t.reviewLate ? "bad" : "hot"],
    risky.length > 0 && ["creators", { tab: "look" }, `${risky.length} creator${risky.length === 1 ? "" : "s"} may have bought followers`, "Account check found warning signs. Flag, restrict or clear.", "creators", "bad"],
    t.drafts > 0 && ["campaigns", { status: "draft" }, `${t.drafts} campaign${t.drafts === 1 ? "" : "s"} not funded`, "Saved by businesses but not live yet.", "campaigns", "warn"],
    t.suspended > 0 && ["creators", {}, `${t.suspended} suspended account${t.suspended === 1 ? "" : "s"}`, "Businesses and creators on hold.", "creators", ""],
  ].filter(Boolean);
  const topCreators = db.creators
    .map((cr) => creatorRow(db, cr))
    .filter((r) => r.lifetime > 0)
    .sort((a, b) => b.lifetime - a.lifetime)
    .slice(0, 5);
  const topCampaigns = db.campaigns
    .filter((c) => c.status !== "draft")
    .map((c) => ({ c, m: campaignMoney(c, db.subs) }))
    .sort((a, b) => b.m.spent - a.m.spent)
    .slice(0, 5);
  const today = new Date().toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="cd-page ad-page">
      <AdminHead
        label={today}
        title={`${greet()}, Admin`}
        actions={
          t.review > 0 && (
            <button className="cd-btn sm" onClick={() => go("videos", { tab: "review" })}>
              Review {t.review} video{t.review === 1 ? "" : "s"}
            </button>
          )
        }
      >
        Every business, creator, campaign and naira on Createarn.
      </AdminHead>

      <div className="ad-kpis">
        <Kpi label="Createarn revenue" value={naira(rev.net)} note={`${naira(rev.thisMonth)} this month · from ${naira(t.funded)} funded`} icon={<Icon name="money" size={18} />} onClick={() => go("money", { tab: "all" })} tone="hero" />
        <Kpi label="Paid to creators" value={naira(t.paidOut)} note={`${naira(t.held)} more while views are counted`} icon={<Icon name="creators" size={18} />} onClick={() => go("creators", { tab: "all" })} />
        <Kpi label="Withdrawn to banks" value={naira(t.withdrawn)} note={`${t.transfers} transfer${t.transfers === 1 ? "" : "s"}`} icon={<Icon name="money" size={18} />} onClick={() => go("money", { tab: "all" })} />
        <Kpi label="Waiting in wallets" value={naira(t.wallets)} note={`${naira(t.inPools)} left in campaign pools`} icon={<Icon name="businesses" size={18} />} onClick={() => go("businesses", { tab: "all" })} />
      </div>

      <div className="ad-row a">
        <MoneyChart db={db} />
        <div className="ad-stackcol">
          <section className="ad-card">
            <div className="ad-card-head">
              <h2>Needs you</h2>
              {todo.length > 0 && <span className="ad-count">{todo.length}</span>}
            </div>
            {todo.length ? (
              <ul className="ad-todo">
                {todo.map(([page, params, title, desc, icon, tone]) => (
                  <li key={title}>
                    <button type="button" onClick={() => go(page, params)}>
                      <span className={"ad-todo-ic " + tone}>
                        <Icon name={icon} size={18} />
                      </span>
                      <span>
                        <b>{title}</b>
                        <small>{desc}</small>
                      </span>
                      <span className="ad-go" aria-hidden="true">
                        →
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ad-empty">All clear. Nothing is waiting on you.</p>
            )}
          </section>
          <section className="ad-card">
            <div className="ad-card-head">
              <h2>On the platform</h2>
            </div>
            <dl className="ad-counts">
              {[
                [db.businesses.length, "Businesses", "businesses"],
                [db.creators.length, "Creators", "creators"],
                [t.live, "Live campaigns", "campaigns"],
                [db.subs.length, "Videos", "videos"],
              ].map(([n, l, page]) => (
                <button type="button" key={l} onClick={() => go(page)}>
                  <dt>{l}</dt>
                  <dd>{n}</dd>
                </button>
              ))}
            </dl>
          </section>
        </div>
      </div>

      <div className="ad-row b">
        <section className="ad-card">
          <div className="ad-card-head">
            <div>
              <h2>Views checked</h2>
              <p>{compact(views)} views submitted in total</p>
            </div>
          </div>
          {views > 0 ? (
            <div className="ad-split">
              <div className="ad-split-bar" aria-hidden="true">
                {t.verifiedViews > 0 && <span className="ok" style={{ flexGrow: t.verifiedViews }} />}
                {t.checkingViews > 0 && <span className="wait" style={{ flexGrow: t.checkingViews }} />}
                {t.flaggedViews > 0 && <span className="bad" style={{ flexGrow: t.flaggedViews }} />}
              </div>
              <ul>
                {[
                  ["ok", "✓", "Verified and paid", t.verifiedViews],
                  ["wait", "!", "Waiting for review", t.checkingViews],
                  ["bad", "×", "Flagged or rejected", t.flaggedViews],
                ].map(([k, mark, l, n]) => (
                  <li key={k}>
                    <i className={k} aria-hidden="true">
                      {mark}
                    </i>
                    <span>{l}</span>
                    <b>{compact(n)}</b>
                    <small>{pct(n, views)}%</small>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="ad-empty">No videos submitted yet.</p>
          )}
        </section>

        <section className="ad-card">
          <div className="ad-card-head">
            <h2>Top campaigns</h2>
            <button className="ad-more" onClick={() => go("campaigns", { tab: "all" })}>
              All →
            </button>
          </div>
          {topCampaigns.length ? (
            <ol className="ad-rank">
              {topCampaigns.map(({ c, m }) => (
                <li key={c.id}>
                  <button type="button" onClick={() => go("a-campaign", { id: c.id })}>
                    <span className="ad-rank-main">
                      <b>{c.title}</b>
                      <small>
                        {db.businesses.find((b) => b.id === c.businessId)?.name} · <CampaignChip status={c.status} />
                      </small>
                      <span className="ad-meter" aria-hidden="true">
                        <span style={{ width: pct(m.spent, m.pool) + "%" }} />
                      </span>
                    </span>
                    <span className="ad-rank-val">
                      {naira(m.spent)}
                      <small>{pct(m.spent, m.pool)}% spent</small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="ad-empty">No live campaigns yet.</p>
          )}
        </section>

        <section className="ad-card">
          <div className="ad-card-head">
            <h2>Top creators</h2>
            <button className="ad-more" onClick={() => go("creators", { tab: "all" })}>
              All →
            </button>
          </div>
          {topCreators.length ? (
            <ol className="ad-rank">
              {topCreators.map((r) => (
                <li key={r.cr.id}>
                  <button type="button" onClick={() => go("creators", { tab: "all" })}>
                    <span className="ad-ava sm" aria-hidden="true">
                      {(r.cr.name || "?").slice(0, 1)}
                    </span>
                    <span className="ad-rank-main">
                      <b>{r.cr.name}</b>
                      <small>
                        {r.videos} video{r.videos === 1 ? "" : "s"} · {compact(r.views)} verified views
                      </small>
                    </span>
                    <span className="ad-rank-val">{naira(r.lifetime)}</span>
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="ad-empty">No creator has been paid yet.</p>
          )}
        </section>
      </div>

      {can("audit") && (
        <section className="ad-card">
          <div className="ad-card-head">
            <div>
              <h2>Your team today</h2>
              <p>Who logged in, and what they did</p>
            </div>
            <button className="ad-more" onClick={() => go("audit")}>
              Audit log →
            </button>
          </div>
          <TeamCards entries={db.audit.filter((e) => dayKey(e.at) === dayKey(Date.now()))} onPick={(who) => go("audit", { who })} />
        </section>
      )}

      <section className="ad-card">
        <div className="ad-card-head">
          <h2>Latest activity</h2>
          <button className="ad-more" onClick={() => go("money", { tab: "all" })}>
            All money movements →
          </button>
        </div>
        <ul className="ad-feed">
          {feed.map((e) => (
            <li key={e.id + e.at}>
              <i className={e.tone} aria-hidden="true" />
              <span>
                {e.text}
                <small>{shortDate(e.at)}</small>
              </span>
              <b className={e.tone}>{e.tail}</b>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
