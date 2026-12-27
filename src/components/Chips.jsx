import { countEnds, isMissing, withAdmin } from "../lib/approvals";

function subStatus(s, now = Date.now()) {
  if (s.status === "paid") return s.releaseAt > now ? ["held", "On hold"] : ["verified", "Paid"];
  if (s.status === "approved" && isMissing(s)) return ["review", "Can't find on TikTok"];
  if (s.status === "approved") return ["held", countEnds(s) > now ? "Approved, counting views" : "Checking views"];
  if (s.status === "review" || withAdmin(s, now)) return ["review", "Admin review"];
  if (s.status === "awaiting") return ["review", "Waiting for business"];
  if (s.status === "declined") return ["neutral", "Declined"];
  if (s.status === "rejected") return ["flagged", "Rejected"];
  return ["flagged", "Flagged"];
}

export function SubChip({ sub }) {
  const [tone, label] = subStatus(sub);
  return <span className={`chip ${tone}`}>{label}</span>;
}

const CAMPAIGN = {
  draft: ["review", "Needs funding"],
  active: ["verified", "Live"],
  paused: ["neutral", "Paused"],
  finished: ["neutral", "Pool finished"],
};

export function CampaignChip({ status }) {
  const [tone, label] = CAMPAIGN[status] || CAMPAIGN.draft;
  return <span className={`chip ${tone}`}>{label}</span>;
}

export function VerdictChip({ verdict }) {
  const label = {
    verified: "Verified",
    review: "Manual review",
    flagged: "Flagged",
  }[verdict];
  return <span className={`chip ${verdict}`}>{label}</span>;
}
