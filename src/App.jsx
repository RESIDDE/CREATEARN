import { useEffect } from "react";
import { BusinessLogin, BusinessSignup } from "./businesses/BusinessSignup";
import { CampaignDashboard } from "./businesses/CampaignDashboard";
import { CampaignList } from "./businesses/CampaignList";
import { BizWallet } from "./businesses/BizWallet";
import { CreatorLogin, CreatorSignup } from "./creators/CreatorSignup";
import { GigBoard } from "./creators/GigBoard";
import { GigDetail } from "./creators/GigDetail";
import { MyVideos } from "./creators/MyVideos";
import { EditCampaign, NewCampaign } from "./businesses/NewCampaign";
import { Profile } from "./creators/Profile";
import { Help } from "./support/Help";
import { Suspended } from "./admin/Suspended";
import { Toast } from "./components/Toast";
import { TopBar } from "./components/TopBar";
import { Wallet } from "./creators/Wallet";
import { useMe, useStore } from "./context/StoreContext";
import { useRoute } from "./lib/router";
import { goAfterAuth } from "./lib/wantedGig";
import { fetchTikTok, tiktokStale, toTikTokAccount } from "./lib/tiktok";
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
  },
  business: {
    campaigns: CampaignList,
    "new-campaign": NewCampaign,
    "edit-campaign": EditCampaign,
    campaign: CampaignDashboard,
    wallet: BizWallet,
    help: Help,
    ...LEGAL,
  },
  creator: {
    gigs: GigBoard,
    gig: GigDetail,
    "my-videos": MyVideos,
    wallet: Wallet,
    profile: Profile,
    help: Help,
    ...LEGAL,
  },
};

export function App() {
  const { db, linkTikTok, tiktokLogIn, linkTikTokToAccount, confirmPaystackReturn, toast } = useStore();
  const me = useMe();
  const { route, go } = useRoute("home");
  // Back from Paystack's checkout page (Paystack adds ?trxref=…&reference=…): confirm the payment.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const reference = q.get("reference") || q.get("trxref");
    if (!reference) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    confirmPaystackReturn(reference)
      .then((r) => {
        if (r.status === "paid") {
          toast(`Payment received: ₦${Number(r.amount).toLocaleString("en-NG")} ${r.kind === "campaign" ? "added to your campaign" : "added to your wallet"}.`);
          if (r.kind === "campaign" && r.campaign) go("campaign", { id: r.campaign });
          else go("wallet");
        } else if (r.status === "failed") toast("Paystack says the payment didn't go through. You haven't been charged.", "err");
        else toast("Paystack hasn't confirmed the payment yet. If you were charged, it will show in a few minutes.");
      })
      .catch((e) => toast(e.message, "err"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Coming back from TikTok's log-in page (api/tiktok/callback adds ?tiktok=ok or ?tiktok_error=…).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ok = q.get("tiktok");
    const error = q.get("tiktok_error");
    if (!ok && !error) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    if (error) return void toast(error, "err");
    // No Createarn account uses that TikTok yet: accounts start with an email.
    if (ok === "none") return go("creator-signup", { fromTikTok: true });
    const login = q.get("tt_login"); // from the log-in page: TikTok signs you in
    (async () => {
      if (login) await tiktokLogIn(login);
      else await linkTikTokToAccount(); // from the Profile: link TikTok to the account you're in
      // Open the account straight away; the TikTok profile and videos (a few seconds) load behind it.
      if (login) goAfterAuth(go, db, "gigs");
      else goAfterAuth(go, db, "profile", { onboarding: !me?.bank });
      const acc = toTikTokAccount(await fetchTikTok());
      linkTikTok(acc);
      toast(login ? `Logged in with TikTok as ${acc.handle}` : `TikTok connected as ${acc.handle}`);
    })().catch((e) => toast(e.message, "err"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Keep a creator's followers and views fresh whenever they open the app, for gigs that need a minimum
  // and for the admin's account check. Quiet: if TikTok doesn't answer, the old numbers stay.
  const creatorId = db.session.role === "creator" ? me?.id : null;
  useEffect(() => {
    if (!creatorId || !tiktokStale(me)) return;
    let live = true;
    fetchTikTok()
      .then((d) => live && linkTikTok(toTikTokAccount(d)))
      .catch(() => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creatorId]);
  // The admin is a separate app (the admin/ folder), so an old "admin" session here is treated as signed out.
  const role = db.session.role && db.session.role !== "admin" && me ? db.session.role : "guest";
  // The creator and business sides are dark throughout, like the wallet and log-in screens.
  useEffect(() => {
    document.documentElement.classList.toggle("dark-app", role === "creator" || role === "business");
  }, [role]);
  const pages = ROUTES[role];
  // An old address that doesn't say which gig ("#gig") opens the list of gigs.
  const lost = route.name === "gig" && !route.params.id;
  const name = pages[route.name] && !lost ? route.name : Object.keys(pages)[0];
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
