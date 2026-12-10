import { useEffect } from "react";
import { BusinessLogin, BusinessSignup } from "./businesses/BusinessSignup";
import { CampaignDashboard } from "./businesses/CampaignDashboard";
import { CampaignList } from "./businesses/CampaignList";
import { BizWallet } from "./businesses/BizWallet";
import { CreatorLogin, CreatorSignup } from "./creators/CreatorSignup";
import { GigBoard } from "./creators/GigBoard";
import { GigDetail } from "./creators/GigDetail";
import { MyVideos } from "./creators/MyVideos";
import { NewCampaign } from "./businesses/NewCampaign";
import { Profile } from "./creators/Profile";
import { AdminEntry } from "./admin/AdminEntry";
import { Suspended } from "./admin/Suspended";
import { AdminOverview } from "./admin/AdminOverview";
import { AdminCampaign, AdminCampaigns } from "./admin/AdminCampaigns";
import { AdminVideos } from "./admin/AdminVideos";
import { AdminBusinesses, AdminCreators } from "./admin/AdminPeople";
import { AdminMoney } from "./admin/AdminMoney";
import { AdminSettings } from "./admin/AdminSettings";
import { Toast } from "./components/Toast";
import { TopBar } from "./components/TopBar";
import { Wallet } from "./creators/Wallet";
import { useMe, useStore } from "./context/StoreContext";
import { useRoute } from "./lib/router";
import { fetchTikTok, toTikTokAccount } from "./lib/tiktok";
import { MarketingLayout } from "./landing/MarketingLayout";
import { TransitionProvider } from "./landing/motion/Transition";
import { Home } from "./landing/pages/Home";
import { ForBusinesses } from "./landing/pages/ForBusinesses";
import { ForCreators } from "./landing/pages/ForCreators";
import { HowItWorks } from "./landing/pages/HowItWorks";
import { Pricing } from "./landing/pages/Pricing";
import { Privacy } from "./legal/Privacy";
import { Terms } from "./legal/Terms";

// Public pages that use the full-screen marketing layout (top-left menu, sideways scrolling).
const MARKETING = {
  home: Home,
  "for-businesses": ForBusinesses,
  "for-creators": ForCreators,
  "how-it-works": HowItWorks,
  pricing: Pricing,
};

// Open to everyone, signed in or not (TikTok and Meta need public privacy policy and terms URLs).
const LEGAL = {
  privacy: Privacy,
  terms: Terms,
};

const ROUTES = {
  guest: {
    ...MARKETING,
    ...LEGAL,
    "business-signup": BusinessSignup,
    "business-login": BusinessLogin,
    "creator-signup": CreatorSignup,
    "creator-login": CreatorLogin,
    // Not linked anywhere: open /#admin to reach the admin side.
    admin: AdminEntry,
  },
  business: {
    campaigns: CampaignList,
    "new-campaign": NewCampaign,
    campaign: CampaignDashboard,
    wallet: BizWallet,
    ...LEGAL,
  },
  creator: {
    gigs: GigBoard,
    gig: GigDetail,
    "my-videos": MyVideos,
    wallet: Wallet,
    profile: Profile,
    ...LEGAL,
  },
  admin: {
    overview: AdminOverview,
    campaigns: AdminCampaigns,
    "a-campaign": AdminCampaign,
    videos: AdminVideos,
    businesses: AdminBusinesses,
    creators: AdminCreators,
    money: AdminMoney,
    settings: AdminSettings,
    ...LEGAL,
  },
};

export function App() {
  const { db, linkTikTok, toast } = useStore();
  const me = useMe();
  const { route, go } = useRoute("home");
  // Coming back from TikTok's log-in page (api/tiktok/callback adds ?tiktok=ok or ?tiktok_error=…).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ok = q.get("tiktok");
    const error = q.get("tiktok_error");
    if (!ok && !error) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    if (error) return void toast(error, "err");
    fetchTikTok()
      .then((d) => {
        const acc = toTikTokAccount(d);
        const r = linkTikTok(acc);
        toast(`TikTok connected as ${acc.handle}`);
        go(r.created || r.linked ? "profile" : "gigs", r.created ? { onboarding: true } : {});
      })
      .catch((e) => toast(e.message, "err"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const role = db.session.role && (db.session.role === "admin" || me) ? db.session.role : "guest";
  // The creator and business sides are dark throughout, like the wallet and log-in screens.
  useEffect(() => {
    document.documentElement.classList.toggle("dark-app", role === "creator" || role === "business" || role === "admin");
  }, [role]);
  const pages = ROUTES[role];
  const name = pages[route.name] ? route.name : Object.keys(pages)[0];
  const Page = pages[name];
  useEffect(() => {
    if (name !== route.name) go(name, route.params);
  }, [name, route.name, route.params, go]);
  if ((role === "creator" || role === "business") && me?.suspended && !LEGAL[name])
    return (
      <TransitionProvider go={go}>
        <Suspended go={go} role={role} />
        <Toast />
      </TransitionProvider>
    );
  if (role === "guest" && MARKETING[name])
    return (
      <TransitionProvider go={go}>
        <MarketingLayout name={name} Page={Page} />
        <Toast />
      </TransitionProvider>
    );
  // Full-screen pages: `bare` hides the top bar too, `bleed` keeps it but drops the page margins.
  if (Page.bare)
    return (
      <TransitionProvider go={go}>
        <Page go={go} params={route.params || {}} />
        <Toast />
      </TransitionProvider>
    );
  return (
    <TransitionProvider go={go}>
      <TopBar
        route={{
          ...route,
          name,
        }}
        go={go}
      />
      <main className={Page.bleed ? "bleed" : "wrap"}>
        <Page go={go} params={route.params || {}} />
      </main>
      <Toast />
    </TransitionProvider>
  );
}
