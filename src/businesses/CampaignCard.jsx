import { compact, naira } from "../lib/format";
import { budgetMoney } from "../lib/payouts";
import { withAdmin } from "../lib/approvals";
import { campaignPlatforms } from "../lib/social";
import { FACES } from "../components/faces";
import { PlatformMark } from "../components/SocialIcons";
import "../components/shop.css";
import "./biz.css";

export const STATUS = { active: "Live", paused: "Paused", draft: "Not funded", finished: "Budget used up" };
/** The same, but a campaign someone closed says so. */
export const statusOf = (c) => (c.status === "finished" && c.endedBy ? "Closed" : c.status === "finished" && c.refunded > 0 ? "Finished" : STATUS[c.status] || "Draft");

/** Everything the business pages need about one campaign. */
export function campaignView(db, c, i = 0) {
  const m = budgetMoney(c, db.subs); // in budget terms, so spent and left add up to what the business paid in
  const subs = db.subs.filter((s) => s.campaignId === c.id);
  const paid = subs.filter((s) => s.status === "paid");
  return {
    c,
    m,
    subs,
    views: paid.reduce((a, s) => a + s.check.payableViews, 0),
    // Verified views past a creator's 20% limit or after the money ran out still count for
    // the business, at no cost: the views it got minus the views it paid for.
    bonus: Math.max(0, paid.reduce((a, s) => a + s.check.payableViews - ((s.pay || 0) / Math.max(c.rate, 1)) * 1e3, 0)),
    creators: new Set(subs.map((s) => s.creatorId)).size,
    waiting: subs.filter((s) => s.status === "awaiting" && !withAdmin(s)).length,
    flagged: subs.filter((s) => s.status === "flagged" || s.status === "rejected").length,
    face: FACES[i % FACES.length],
  };
}

const vars = (v, i) => ({ "--a": v.face[0], "--b": v.face[1], "--c": v.face[2], "--delay": `${-i * 1.5}s` });

/** Front of a campaign card: shop awning, status, title, verified views and spend. */
export function CampaignFront({ v, i = 0 }) {
  return (
    <div className="au-shop bz-card" style={vars(v, i)}>
      <span className="dk-art" />
      <span className="dk-sheen" />
      <span className="au-awning" />
      <span className="au-shop-name">
        <span className="bz-card-row">
          <span className={"bz-status " + v.c.status}>{statusOf(v.c)}</span>
          <PlatformMark platforms={campaignPlatforms(v.c)} named={false} size={16} className="bz-card-plat" />
        </span>
        <b>{v.c.title}</b>
        <small>{(v.c.hashtags?.length ? v.c.hashtags : [v.c.hashtag]).slice(0, 2).join(" ")}</small>
      </span>
      <span className="au-shop-views">
        <span className="dk-big">{compact(v.views)}</span>
        <small className="dk-cap">verified views</small>
      </span>
      <span className="au-shop-meta">
        <span>
          {v.creators} creator{v.creators === 1 ? "" : "s"}
        </span>
        <span>{naira(v.m.spent)} spent</span>
      </span>
    </div>
  );
}

/** Back of a campaign card: the money behind it. */
export function CampaignBack({ v, i = 0 }) {
  return (
    <div className="au-shop bz-card" style={vars(v, i)}>
      <span className="dk-blur" />
      <span className="dk-strip" />
      <span className="au-shop-back">
        <b>“{v.c.title}”</b>
        <small>
          {naira(v.m.left)} left of your {naira(v.m.pool)} budget
        </small>
        <small>
          {v.subs.length} video{v.subs.length === 1 ? "" : "s"} · {v.flagged} flagged as fake
        </small>
        <small>Funded {naira(v.c.funded)} in total</small>
      </span>
    </div>
  );
}
