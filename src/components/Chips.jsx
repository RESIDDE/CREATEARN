import { isOverdue } from "../lib/approvals";

function subStatus(s, now = Date.now()) {
  if (s.status === "paid") return s.releaseAt > now ? ["held", "On hold"] : ["verified", "Paid"];
  if (s.status === "review") return ["review", "Manual review"];
  if (s.status === "awaiting") return isOverdue(s, now) ? ["review", "With our team"] : ["review", "Awaiting approval"];
  if (s.status === "declined") return ["neutral", "Not approved"];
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
