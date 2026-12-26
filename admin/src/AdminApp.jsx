import { Toast } from "../../src/components/Toast";
import { useRoute } from "../../src/lib/router";
import { AdminShell } from "../../src/admin/AdminShell";
import { AdminOverview } from "../../src/admin/AdminOverview";
import { AdminCampaign, AdminCampaigns } from "../../src/admin/AdminCampaigns";
import { AdminVideos } from "../../src/admin/AdminVideos";
import { AdminBusinesses, AdminCreators } from "../../src/admin/AdminPeople";
import { AdminMoney } from "../../src/admin/AdminMoney";
import { AdminSettings } from "../../src/admin/AdminSettings";
import { AdminTeam } from "../../src/admin/AdminTeam";
import { AdminComplaints } from "../../src/admin/AdminComplaints";
import { AdminGuide } from "../../src/admin/AdminGuide";
import { AdminAudit } from "../../src/admin/AdminAudit";
import { useStore } from "../../src/context/StoreContext";
import { AdminLogin } from "./AdminLogin";
import { PAGES as ACCESS, can } from "../../src/lib/adminRoles";

const PAGES = {
  overview: AdminOverview,
  campaigns: AdminCampaigns,
  "a-campaign": AdminCampaign,
  videos: AdminVideos,
  businesses: AdminBusinesses,
  creators: AdminCreators,
  money: AdminMoney,
  complaints: AdminComplaints,
  guide: AdminGuide,
  team: AdminTeam,
  audit: AdminAudit,
  settings: AdminSettings,
};

/** The admin app, hosted on its own subdomain, separate from createarn.com. */
export function AdminApp() {
  const { db } = useStore();
  const { route, go } = useRoute("overview");
  if (db.session.role !== "admin")
    return (
      <>
        <AdminLogin />
        <Toast />
      </>
    );
  // Each admin user only has the pages the main admin ticked for them. Start on the first one.
  const me = db.team.find((m) => m.id === db.adminAs);
  const allowed = (k) => can(me, k === "a-campaign" ? "campaigns" : k);
  const first = ACCESS.find(([k]) => allowed(k))?.[0];
  const asked = PAGES[route.name] ? route.name : "overview";
  const name = allowed(asked) ? asked : first;
  if (!name) return <AdminLogin noPages />;
  const Page = PAGES[name];
  return (
    <>
      <AdminShell route={{ ...route, name }} go={go}>
        <Page go={go} params={route.params || {}} />
      </AdminShell>
      <Toast />
    </>
  );
}
