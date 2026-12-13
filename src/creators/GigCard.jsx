import { ProgressBar } from "../components/ProgressBar";
import { naira, rateBoth } from "../lib/format";

export function GigCard({ campaign, business, money, myEarned, onOpen }) {
  const cap = (money.pool * campaign.capPct) / 100;
  return (
    <button className="card gig item" onClick={onOpen}>
      <div className="mute small">
        {business?.name}
        {business?.area ? `, ${business.area}` : ""}
      </div>
      <h3>{campaign.title}</h3>
      <div className="row tight">
        <span className="chip verified">
          {rateBoth(campaign.rate)}
          {" per 1,000 views"}
        </span>
        <span className="chip neutral">{campaign.hashtag}</span>
      </div>
      <p className="small clamp">{campaign.brief}</p>
      <ProgressBar pct={100 - money.usedPct} thin tone="ok" />
      <div className="row sp small mute">
        <span>
          {naira(money.left)}
          {" left in pool"}
        </span>
        <span>
          {"You: "}
          {naira(myEarned)}
          {" of "}
          {naira(cap)}
          {" max"}
        </span>
      </div>
    </button>
  );
}
