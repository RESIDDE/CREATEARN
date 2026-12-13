/**
 * Admin team roles and what each one may do.
 * Prototype: enforced in the app. Once there's a real login, the server must enforce the same rules.
 */
export const ROLES = {
  owner: {
    label: "Owner",
    desc: "Everything, including the team, settings and money.",
    can: ["videos", "campaigns", "accounts", "money", "settings", "team"],
  },
  finance: {
    label: "Finance",
    desc: "Payouts, wallets, refunds and failed transfers. Can end a campaign and refund it.",
    can: ["money", "campaigns"],
  },
  reviewer: {
    label: "Reviewer",
    desc: "Approves, rejects and reverses videos.",
    can: ["videos"],
  },
  support: {
    label: "Support",
    desc: "Suspends and restores creators and businesses. Can see everything else.",
    can: ["accounts"],
  },
};

/** What each permission covers, for the role table on the Team page. */
export const PERMS = [
  ["videos", "Approve, reject and reverse videos"],
  ["campaigns", "Pause, end and change campaigns"],
  ["accounts", "Suspend and restore accounts"],
  ["money", "Wallets, refunds and payouts"],
  ["settings", "Platform settings"],
  ["team", "Add and remove team members"],
];

export const can = (role, perm) => !!ROLES[role]?.can.includes(perm);

export function adminDefaults(now = Date.now()) {
  const DAY = 864e5;
  return {
    team: [
      { id: "m1", name: "You", email: "", role: "owner", status: "active", addedAt: now - 30 * DAY },
      { id: "m2", name: "Ada Okafor", email: "ada@createarn.example", role: "reviewer", status: "active", addedAt: now - 12 * DAY },
      { id: "m3", name: "Kunle Adeyemi", email: "kunle@createarn.example", role: "finance", status: "active", addedAt: now - 9 * DAY },
      { id: "m4", name: "", email: "support@createarn.example", role: "support", status: "invited", addedAt: now - 2 * DAY },
    ],
    adminAs: "m1",
    audit: [],
  };
}
