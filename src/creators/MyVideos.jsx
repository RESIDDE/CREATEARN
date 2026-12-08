import { EmptyState } from "../components/EmptyState";
import { SubChip } from "../components/Chips";
import { InstagramIcon, TikTokIcon } from "../components/SocialIcons";
import { compact, naira, shortDate } from "../lib/format";
import { useMe, useStore } from "../context/StoreContext";
import { CreatorHead, gigFace } from "./GigBoard";
import { PlayIcon, StatCard } from "./StatCard";
import "./dash.css";

const ICON = { TikTok: TikTokIcon, Instagram: InstagramIcon };

export function MyVideos({ go }) {
  const { db } = useStore();
  const me = useMe();
  const mine = db.subs.filter((s) => s.creatorId === me.id).sort((a, b) => b.submittedAt - a.submittedAt);
  const earned = mine.reduce((a, s) => a + (s.pay || 0), 0);
  const views = mine.reduce((a, s) => a + (s.stats?.views || 0), 0);
  const paid = mine.filter((s) => s.status === "paid").length;

  if (!mine.length)
    return (
      <div className="cd-page">
        <CreatorHead label="My videos" title="Nothing posted yet">
          Your submitted videos, how each one scored and what it earned will show up here.
        </CreatorHead>
        <div>
          <button className="cd-btn" onClick={() => go("gigs")}>
            Find a gig
          </button>
        </div>
      </div>
    );

  return (
    <div className="cd-page">
      <CreatorHead label={`My videos · ${mine.length}`} title="Your videos">
        Every video you've submitted, how it scored on our checks, and what it earned.
      </CreatorHead>

      <StatCard
        icon={<PlayIcon />}
        tone="violet"
        title="Your totals"
        label="Totals"
        stats={[
          { label: "Earned", value: naira(earned) },
          { label: "Views", value: compact(views) },
          { label: "Paid videos", value: `${paid}/${mine.length}` },
        ]}
        pct={mine.length ? (paid / mine.length) * 100 : 0}
        ringLabel="paid"
      />

      <ul className="cd-videos">
        {mine.map((s) => {
          const c = db.campaigns.find((x) => x.id === s.campaignId);
          const f = gigFace(db, s.campaignId);
          const Icon = ICON[s.platform] || TikTokIcon;
          return (
            <li key={s.id}>
              <button onClick={() => c && go("gig", { id: c.id })}>
                <span className="cd-thumb" style={{ "--a": f[0], "--b": f[1] }} aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="cd-v-main">
                  <b>{c?.title || "Gig"}</b>
                  <small className="cd-mono cd-dim">
                    {shortDate(s.submittedAt)} · {s.platform} · {compact(s.stats.views)} views
                  </small>
                </span>
                <span className="cd-v-score cd-mono" title="Check score out of 100">
                  {s.check.score}
                  <small>/100</small>
                </span>
                <span className="cd-v-status">
                  <SubChip sub={s} />
                </span>
                <b className={"cd-v-pay cd-mono" + (s.pay > 0 ? " in" : "")}>{naira(s.pay)}</b>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
