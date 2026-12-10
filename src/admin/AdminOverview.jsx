import { useStore } from "../context/StoreContext";
import { StatCard } from "../creators/StatCard";
import { compact, naira, shortDate } from "../lib/format";
import { activity, platformTotals } from "./adminData";
import { AdminHead } from "./parts";
import "../businesses/biz.css";

/** The admin's home: all the money, what needs a decision, and what just happened. */
export function AdminOverview({ go }) {
  const { db } = useStore();
  const t = platformTotals(db);
  const feed = activity(db, 9);
  const views = t.verifiedViews + t.checkingViews + t.flaggedViews;
  const todo = [
    t.review > 0 && ["videos", { tab: "review" }, `${t.review} video${t.review === 1 ? "" : "s"} need review`, "Scores 50–74. Watch, then approve or reject.", "!"],
    t.drafts > 0 && ["campaigns", { status: "draft" }, `${t.drafts} campaign${t.drafts === 1 ? "" : "s"} not funded`, "Saved by businesses but not live yet.", "₦"],
    t.suspended > 0 && ["creators", {}, `${t.suspended} suspended account${t.suspended === 1 ? "" : "s"}`, "Businesses and creators on hold.", "⏸"],
  ].filter(Boolean);

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Overview" title="Everything on Createarn">
        Every business, creator, campaign, video and naira on the platform. Open any of them to change it.
      </AdminHead>

      <div className="ad-stats">
        <StatCard
          title="Money from businesses"
          stats={[
            { label: "Funded into campaigns", value: naira(t.funded), note: `${naira(t.wallets)} waiting in wallets` },
            { label: "Fees earned", value: naira(t.fees), note: "Createarn's share" },
          ]}
          pct={t.pools ? (t.inPools / t.pools) * 100 : 0}
          ringLabel="pools left"
          label="Money from businesses"
        />
        <StatCard
          tone="violet"
          title="Money to creators"
          stats={[
            { label: "Paid for views", value: naira(t.paidOut), note: `${naira(t.held)} still on hold` },
            { label: "Withdrawn to banks", value: naira(t.withdrawn), note: `${t.transfers} transfer${t.transfers === 1 ? "" : "s"}` },
          ]}
          pct={t.paidOut ? (t.withdrawn / t.paidOut) * 100 : 0}
          ringLabel="withdrawn"
          label="Money to creators"
        />
      </div>

      <div className="ad-grid">
        <section className="ad-col">
          <h2 className="cd-h2">Needs you</h2>
          {todo.length ? (
            <ul className="ad-todo">
              {todo.map(([page, params, title, desc, icon]) => (
                <li key={title}>
                  <button className="cd-opt" onClick={() => go(page, params)}>
                    <span className="cd-opt-logo bz-naira" aria-hidden="true">
                      {icon}
                    </span>
                    <span className="cd-opt-text">
                      <span className="cd-opt-label">
                        <b>{title}</b>
                      </span>
                      <span className="cd-opt-desc">{desc}</span>
                    </span>
                    <span className="cd-opt-go" aria-hidden="true">
                      →
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="gf-none">All clear. Nothing is waiting on you.</p>
          )}

          <div className="cd-pc lilac ad-pc">
            <span className="cd-pc-badge">Every view checked</span>
            <h3>{compact(views)} views submitted</h3>
            {views > 0 && (
              <div className="bz-split">
                <div className="bz-split-bar" aria-hidden="true">
                  {t.verifiedViews > 0 && <span className="ok" style={{ flexGrow: t.verifiedViews }} />}
                  {t.checkingViews > 0 && <span className="wait" style={{ flexGrow: t.checkingViews }} />}
                  {t.flaggedViews > 0 && <span className="bad" style={{ flexGrow: t.flaggedViews }} />}
                </div>
                <ul>
                  <li>
                    <i className="ok" aria-hidden="true" />
                    <b>{compact(t.verifiedViews)}</b> verified <small>· paid for</small>
                  </li>
                  <li>
                    <i className="wait" aria-hidden="true" />
                    <b>{compact(t.checkingViews)}</b> being checked <small>· waiting on you</small>
                  </li>
                  <li>
                    <i className="bad" aria-hidden="true" />
                    <b>{compact(t.flaggedViews)}</b> flagged or rejected <small>· never paid</small>
                  </li>
                </ul>
              </div>
            )}
            <span className="cd-pc-art coin" aria-hidden="true">
              <i>✓</i>
            </span>
          </div>

          <div className="cd-pc peach ad-pc">
            <span className="cd-pc-badge">On the platform</span>
            <dl className="bz-results">
              {[
                [db.businesses.length, "businesses", "businesses"],
                [db.creators.length, "creators", "creators"],
                [t.live, "live campaigns", "campaigns"],
                [db.subs.length, "videos submitted", "videos"],
              ].map(([n, l, page]) => (
                <div key={l}>
                  <dt>
                    <button className="ad-num" onClick={() => go(page)}>
                      {n}
                    </button>
                  </dt>
                  <dd>{l}</dd>
                </div>
              ))}
            </dl>
            <span className="cd-pc-art hash" aria-hidden="true">
              #
            </span>
          </div>
        </section>

        <section className="ad-col">
          <h2 className="cd-h2">Latest activity</h2>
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
          <button className="cd-btn ghost sm" onClick={() => go("money")}>
            See all money movements
          </button>
        </section>
      </div>
    </div>
  );
}
