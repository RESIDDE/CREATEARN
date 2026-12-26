/**
 * Who may do what in the admin. There is one main admin, who can do everything. They add admin
 * users and tick the pages each one gets; a page lets someone see it and act on it.
 * The database enforces the same rules (see 20261216170000_main_admin_and_pages.sql).
 */
export const PAGES = [
  ["overview", "Overview", "Totals, including money in and out"],
  ["videos", "Videos", "Approve, reject and reverse videos"],
  ["campaigns", "Campaigns", "Pause, end and change campaigns"],
  ["creators", "Creators", "See bank details, suspend and restore creators"],
  ["businesses", "Businesses", "See contacts, suspend and restore businesses"],
  ["money", "Money", "Wallets, refunds and payouts"],
  ["complaints", "Complaints", "Read and answer creators and businesses"],
  ["audit", "Audit log", "See every change the team makes"],
  ["settings", "Settings", "Change platform settings"],
];
export const pageLabel = (k) => PAGES.find(([p]) => p === k)?.[1] || k;

export const isMain = (m) => m?.role === "owner";
export const roleLabel = (role) => (role === "owner" ? "Main admin" : role ? "Admin user" : "");

/** May this team member use this page? Only the main admin has "team". The guide holds no one's data, so everyone has it. */
export const can = (m, page) => isMain(m) || (!!m && page === "guide") || !!m?.pages?.includes(page);

/** The pages a member has, as text. */
export const pagesText = (m) => (isMain(m) ? "Every page" : (m?.pages || []).map(pageLabel).join(", ") || "No pages yet");
