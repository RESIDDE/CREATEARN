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
import { ReviewQueue } from "./admin/ReviewQueue";
import { Toast } from "./components/Toast";
import { TopBar } from "./components/TopBar";
import { ViewChecker } from "./admin/ViewChecker";
import { Wallet } from "./creators/Wallet";
import { useMe, useStore } from "./context/StoreContext";
import { useRoute } from "./lib/router";
import { MarketingLayout } from "./landing/MarketingLayout";
import { TransitionProvider } from "./landing/motion/Transition";
import { Home } from "./landing/pages/Home";
import { ForBusinesses } from "./landing/pages/ForBusinesses";
import { ForCreators } from "./landing/pages/ForCreators";
import { HowItWorks } from "./landing/pages/HowItWorks";
import { Pricing } from "./landing/pages/Pricing";
import { Privacy } from "./legal/Privacy";

// Public pages that use the full-screen marketing layout (top-left menu, sideways scrolling).
const MARKETING = {
  home: Home,
  "for-businesses": ForBusinesses,
  "for-creators": ForCreators,
  "how-it-works": HowItWorks,
  pricing: Pricing,
};

// Open to everyone, signed in or not (TikTok and Meta need a public privacy policy URL).
const LEGAL = {
  privacy: Privacy,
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
    review: ReviewQueue,
    checker: ViewChecker,
    ...LEGAL,
  },
};

export function App() {
  const { db } = useStore();
  const me = useMe();
  const { route, go } = useRoute("home");
  const role = db.session.role && (db.session.role === "admin" || me) ? db.session.role : "guest";
  // The creator and business sides are dark throughout, like the wallet and log-in screens.
  useEffect(() => {
    document.documentElement.classList.toggle("dark-app", role === "creator" || role === "business");
  }, [role]);
  const pages = ROUTES[role];
  const name = pages[route.name] ? route.name : Object.keys(pages)[0];
  const Page = pages[name];
  useEffect(() => {
    if (name !== route.name) go(name, route.params);
  }, [name, route.name, route.params, go]);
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
