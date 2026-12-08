(() => {
  // ../../../tmp/shims/react.js
  var R = window.React;
  var { useState, useEffect, useRef, useMemo, useCallback, useContext, createContext, Fragment, StrictMode } = R;

  // ../../../tmp/shims/react-dom-client.js
  var createRoot = (el) => window.ReactDOM.createRoot(el);

  // src/lib/format.js
  var DAY = 24 * 60 * 60 * 1e3;
  var naira = (n) => "\u20A6" + Math.round(n || 0).toLocaleString("en-NG");
  var compact = (n) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n || 0);
  var round1 = (n) => Math.round(n * 10) / 10;
  var uid = (prefix) => prefix + Math.random().toString(36).slice(2, 9);
  var shortDate = (t) => new Date(t).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
  var rand = (min, max) => min + Math.random() * (max - min);
  var wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // src/lib/fraudCheck.js
  var RULES = {
    passScore: 75,
    // 75+ is paid (after the hold)
    reviewScore: 50,
    // 50–74 goes to manual review, below 50 is flagged
    engagement: { bad: 1, low: 2, tooHigh: 25 },
    nigeria: { bad: 50, low: 70 },
    retention: { bad: 15, low: 30 },
    spike: { bad: 60, high: 35 }
  };
  function checkVideo(s) {
    const R3 = RULES;
    let score = 100;
    const why = [];
    const eng = (s.likes + s.comments + s.shares) / Math.max(s.views, 1) * 100;
    if (eng < R3.engagement.bad) {
      score -= 35;
      why.push(["bad", `Engagement only ${round1(eng)}% \u2013 real views usually get 2\u201310%`]);
    } else if (eng < R3.engagement.low) {
      score -= 15;
      why.push(["warn", `Engagement a bit low at ${round1(eng)}%`]);
    } else if (eng > R3.engagement.tooHigh) {
      score -= 15;
      why.push(["warn", `Engagement ${round1(eng)}% is unusually high \u2013 possible bought likes`]);
    } else why.push(["ok", `Healthy engagement: ${round1(eng)}%`]);
    if (s.ng == null) {
      why.push(["info", "Audience country not available from TikTok \u2013 other checks carry more weight"]);
    } else if (s.ng < R3.nigeria.bad) {
      score -= 30;
      why.push(["bad", `Only ${s.ng}% of viewers in Nigeria \u2013 typical of bought views`]);
    } else if (s.ng < R3.nigeria.low) {
      score -= 10;
      why.push(["warn", `${s.ng}% of viewers in Nigeria`]);
    } else why.push(["ok", `${s.ng}% of viewers in Nigeria`]);
    const ret = s.watch / Math.max(s.length, 1) * 100;
    if (ret < R3.retention.bad) {
      score -= 25;
      why.push(["bad", `Viewers watch only ${Math.round(ret)}% of the video \u2013 bots barely watch`]);
    } else if (ret < R3.retention.low) {
      score -= 10;
      why.push(["warn", `Average watch time is ${Math.round(ret)}% of the video`]);
    } else why.push(["ok", `Average watch time is ${Math.round(ret)}% of the video`]);
    if (s.peak > R3.spike.bad) {
      score -= 25;
      why.push(["bad", `${s.peak}% of all views landed in one hour \u2013 sudden spike`]);
    } else if (s.peak > R3.spike.high) {
      score -= 10;
      why.push(["warn", `${s.peak}% of views came in the busiest hour`]);
    } else why.push(["ok", "Views grew steadily"]);
    score = Math.max(0, score);
    const verdict = score >= R3.passScore ? "verified" : score >= R3.reviewScore ? "review" : "flagged";
    const payableViews = Math.round(s.views * (s.ng ?? 100) / 100);
    return { score, verdict, why, payableViews, engagement: eng };
  }

  // src/lib/payouts.js
  var HOLD_DAYS = 7;
  var DEFAULT_FEE = 20;
  var DEFAULT_CAP = 20;
  var MIN_FUNDING = 1e4;
  function campaignMoney(c, subs) {
    const pool = c.funded * (1 - c.fee / 100);
    const mine = subs.filter((s) => s.campaignId === c.id);
    const spent = mine.reduce((a, s) => a + (s.pay || 0), 0);
    const left = Math.max(0, pool - spent);
    return {
      pool,
      fee: c.funded - pool,
      spent,
      left,
      estViews: pool / c.rate * 1e3,
      viewsLeft: left / c.rate * 1e3,
      usedPct: pool ? Math.min(100, spent / pool * 100) : 0
    };
  }
  function payFor(c, subs, creatorId, payableViews, excludeSubId) {
    const others = subs.filter((s) => s.id !== excludeSubId);
    const { pool, left } = campaignMoney(c, others);
    const earnedByCreator = others.filter((s) => s.campaignId === c.id && s.creatorId === creatorId).reduce((a, s) => a + (s.pay || 0), 0);
    const capLeft = Math.max(0, pool * c.capPct / 100 - earnedByCreator);
    const due = payableViews / 1e3 * c.rate;
    return Math.max(0, Math.min(due, left, capLeft));
  }
  var releaseDate = (from = Date.now()) => from + HOLD_DAYS * DAY;
  function walletFor(creatorId, subs, withdrawals, now = Date.now()) {
    const mine = subs.filter((s) => s.creatorId === creatorId);
    const earned = mine.filter((s) => s.status === "paid");
    const held = earned.filter((s) => s.releaseAt > now).reduce((a, s) => a + s.pay, 0);
    const released = earned.filter((s) => s.releaseAt <= now).reduce((a, s) => a + s.pay, 0);
    const withdrawn = withdrawals.filter((w) => w.creatorId === creatorId).reduce((a, w) => a + w.amount, 0);
    return {
      held,
      available: Math.max(0, released - withdrawn),
      withdrawn,
      lifetime: released + held,
      nextRelease: earned.filter((s) => s.releaseAt > now).sort((a, b) => a.releaseAt - b.releaseAt)[0]?.releaseAt
    };
  }

  // src/data/sample.js
  function buildSample() {
    const now = Date.now();
    const businesses = [
      { id: "b1", name: "Redline Autos", area: "Wuse 2, Abuja", email: "sales@redline.example", phone: "0803 000 0001" },
      { id: "b2", name: "Cedar Motors", area: "Jabi, Abuja", email: "hello@cedar.example", phone: "0803 000 0002" }
    ];
    const bank = (name) => ({ bank: "GTBank", accountNumber: "0123456789", accountName: name.toUpperCase() });
    const creators = [
      { id: "cr1", name: "Chiamaka Obi", city: "Abuja", phone: "0810 000 0001", accounts: { TikTok: "@chiamakaonwheels", Instagram: "@chiamakaonwheels" }, bank: bank("Chiamaka Obi") },
      { id: "cr2", name: "Tunde Bakare", city: "Abuja", phone: "0810 000 0002", accounts: { TikTok: "@tundedrives" }, bank: bank("Tunde Bakare") },
      { id: "cr3", name: "Musa Ibrahim", city: "Kaduna", phone: "0810 000 0003", accounts: { Instagram: "@musa.motors" }, bank: null },
      { id: "cr4", name: "Blessing Eze", city: "Abuja", phone: "0810 000 0004", accounts: { TikTok: "@blessingreviews" }, bank: bank("Blessing Eze") },
      { id: "cr5", name: "Ifeanyi Kalu", city: "Abuja", phone: "0810 000 0005", accounts: { TikTok: "@ifeanyi.auto" }, bank: bank("Ifeanyi Kalu") },
      { id: "cr6", name: "Halima Sani", city: "Abuja", phone: "0810 000 0006", accounts: { Instagram: "@halimadrives" }, bank: bank("Halima Sani") }
    ];
    const campaigns = [
      { id: "c1", businessId: "b1", title: "2021 Lexus RX 350 walkaround", brief: "Show the interior, the boot and the price tag. Mention Redline Autos, Wuse 2.", materials: "Logo, price list, showroom address", hashtag: "#RedlineWuse2", rate: 100, fee: 20, capPct: 20, funded: 15e5, status: "active", createdAt: now - 12 * DAY },
      { id: "c2", businessId: "b1", title: "Foreign-used SUVs under \u20A630m", brief: "Pick any three SUVs on the lot and compare them in under 60 seconds.", materials: "Stock list", hashtag: "#RedlineSUVs", rate: 100, fee: 20, capPct: 20, funded: 0, status: "draft", createdAt: now - 1 * DAY },
      { id: "c3", businessId: "b2", title: "Test-drive the 2020 Toyota Camry", brief: "Film a short test drive around Jabi Lake. End with \u201CCedar Motors, Jabi\u201D.", materials: "Logo, booking number", hashtag: "#CedarJabi", rate: 120, fee: 20, capPct: 20, funded: 8e5, status: "active", createdAt: now - 8 * DAY }
    ];
    const raw = [
      ["c1", "cr2", "TikTok", 10, { views: 48200, likes: 3100, comments: 210, shares: 160, ng: null, watch: 21, length: 45, peak: 18 }],
      ["c1", "cr1", "Instagram", 9, { views: 31500, likes: 1900, comments: 140, shares: 90, ng: 88, watch: 19, length: 40, peak: 22 }],
      ["c1", "cr3", "Instagram", 6, { views: 92e3, likes: 310, comments: 12, shares: 5, ng: 14, watch: 3, length: 38, peak: 81 }],
      ["c1", "cr4", "TikTok", 3, { views: 15800, likes: 200, comments: 20, shares: 10, ng: null, watch: 9, length: 50, peak: 41 }],
      ["c1", "cr1", "TikTok", 2, { views: 21700, likes: 1500, comments: 88, shares: 41, ng: null, watch: 22, length: 48, peak: 19 }],
      ["c3", "cr5", "TikTok", 7, { views: 22400, likes: 1500, comments: 95, shares: 60, ng: null, watch: 24, length: 42, peak: 15 }],
      ["c3", "cr6", "Instagram", 5, { views: 12900, likes: 880, comments: 66, shares: 30, ng: 91, watch: 16, length: 35, peak: 20 }],
      ["c3", "cr3", "Instagram", 4, { views: 61e3, likes: 150, comments: 4, shares: 2, ng: 22, watch: 4, length: 40, peak: 76 }]
    ];
    const subs = [];
    raw.forEach(([campaignId, creatorId, platform, daysAgo, stats], i) => {
      const c = campaigns.find((x) => x.id === campaignId);
      const cr = creators.find((x) => x.id === creatorId);
      const check = checkVideo(stats);
      const submittedAt = now - daysAgo * DAY;
      const sub = {
        id: "s" + (i + 1),
        campaignId,
        creatorId,
        platform,
        stats,
        check,
        submittedAt,
        postId: "sample" + i,
        url: `https://example.com/${cr.accounts[platform].slice(1)}/${i}`,
        caption: `Check out this ride ${c.hashtag}`,
        pay: 0,
        status: check.verdict === "verified" ? "paid" : check.verdict,
        releaseAt: submittedAt + HOLD_DAYS * DAY
      };
      if (sub.status === "paid") sub.pay = payFor(c, subs, creatorId, check.payableViews);
      subs.push(sub);
    });
    const fundings = [
      { id: "f1", campaignId: "c1", amount: 15e5, at: now - 12 * DAY, reference: "PSK_sample1" },
      { id: "f2", campaignId: "c3", amount: 8e5, at: now - 8 * DAY, reference: "PSK_sample2" }
    ];
    const withdrawals = [
      { id: "w1", creatorId: "cr1", amount: 1500, at: now - 1 * DAY, reference: "TRF_sample1" }
    ];
    return { businesses, creators, campaigns, subs, fundings, withdrawals, session: { role: null, id: null } };
  }

  // src/lib/paystack.js
  var BANKS = [
    "Access Bank",
    "Fidelity Bank",
    "First Bank",
    "GTBank",
    "Kuda",
    "Moniepoint",
    "OPay",
    "PalmPay",
    "Stanbic IBTC",
    "Sterling Bank",
    "UBA",
    "Wema Bank",
    "Zenith Bank"
  ];
  async function checkout({ email, amount }) {
    if (!email) throw new Error("Email is needed for the Paystack receipt");
    if (amount < 100) throw new Error("Amount too small");
    await wait(1200);
    return { status: "success", reference: uid("PSK_"), amount, channel: "card" };
  }
  async function resolveAccount({ accountNumber, bank, nameHint }) {
    await wait(700);
    if (!/^\d{10}$/.test(accountNumber)) throw new Error("Account number must be 10 digits");
    if (!bank) throw new Error("Choose your bank");
    return { accountName: (nameHint || "Account holder").toUpperCase() };
  }
  async function transfer({ amount, bankAccount }) {
    if (!bankAccount) throw new Error("Add your bank account first");
    if (amount < 100) throw new Error("Minimum withdrawal is \u20A6100");
    await wait(1100);
    return { status: "success", reference: uid("TRF_") };
  }

  // src/lib/social.js
  var PLATFORMS = ["TikTok", "Instagram"];
  async function connectAccount(platform, handle) {
    await wait(800);
    const clean = (handle || "").trim().replace(/^@?/, "@");
    if (clean.length < 3) throw new Error(`Enter your ${platform} handle`);
    return { platform, handle: clean, connectedAt: Date.now() };
  }
  var CAPTIONS = [
    "Weekend vibes in Abuja",
    "Trying the new suya spot in Wuse",
    "Morning routine before work",
    "My honest review of this phone",
    "Day in my life as a creator"
  ];
  async function recentPosts(platform, handle, hashtag) {
    await wait(700);
    const posts = CAPTIONS.map((caption, i) => ({
      id: uid("post_"),
      platform,
      caption,
      postedAt: Date.now() - (i + 2) * DAY / 2,
      length: Math.round(rand(20, 60))
    }));
    posts.unshift(
      { id: uid("post_"), platform, caption: `Walkaround at the showroom ${hashtag}`, postedAt: Date.now() - DAY / 6, length: Math.round(rand(30, 55)) },
      { id: uid("post_"), platform, caption: `Part 2 \u2013 inside the car ${hashtag}`, postedAt: Date.now() - DAY / 3, length: Math.round(rand(30, 55)) }
    );
    return posts.map((p) => ({
      ...p,
      url: platform === "TikTok" ? `https://www.tiktok.com/${handle}/video/${p.id.slice(5)}` : `https://www.instagram.com/reel/${p.id.slice(5)}`
    }));
  }
  async function fetchStats(post) {
    await wait(900);
    const fake = Math.random() < 0.3;
    const views = Math.round(fake ? rand(4e4, 15e4) : rand(3e3, 6e4));
    const eng = fake ? rand(0.2, 0.8) : rand(3, 8);
    return {
      views,
      likes: Math.round(views * eng / 100 * 0.85),
      comments: Math.round(views * eng / 100 * 0.1),
      shares: Math.round(views * eng / 100 * 0.05),
      ng: post.platform === "TikTok" ? null : Math.round(fake ? rand(8, 35) : rand(72, 96)),
      length: post.length,
      watch: Math.round(post.length * (fake ? rand(0.05, 0.12) : rand(0.35, 0.7))),
      peak: Math.round(fake ? rand(65, 90) : rand(8, 28))
    };
  }

  // ../../../tmp/shims/jsx-runtime.js
  var R2 = window.React;
  var make = (type, props, key) => R2.createElement(type, key === void 0 ? props : { ...props, key });
  var jsx = make;
  var jsxs = make;
  var Fragment2 = R2.Fragment;

  // src/context/StoreContext.jsx
  var KEY = "mileage-app-v1";
  var Store = createContext(null);
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && saved.campaigns) return saved;
    } catch {
    }
    return buildSample();
  }
  function StoreProvider({ children }) {
    const [db, setDb] = useState(load);
    const [toastMsg, setToastMsg] = useState(null);
    const ref = useRef(db);
    ref.current = db;
    useEffect(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(db));
      } catch {
      }
    }, [db]);
    const update = useCallback((fn) => setDb((d) => {
      const n = fn(d);
      ref.current = n;
      return n;
    }), []);
    const toast = useCallback((text, tone = "ok") => {
      setToastMsg({ text, tone, id: Date.now() });
    }, []);
    const actions = useMemo(() => ({
      /* ---------- session ---------- */
      signIn: (role, id = null) => update((d) => ({ ...d, session: { role, id } })),
      signOut: () => update((d) => ({ ...d, session: { role: null, id: null } })),
      resetDemo: () => {
        const s = buildSample();
        ref.current = s;
        setDb(s);
      },
      /* ---------- business ---------- */
      registerBusiness: (form) => {
        const b = { id: uid("b"), ...form };
        update((d) => ({ ...d, businesses: [...d.businesses, b], session: { role: "business", id: b.id } }));
        return b;
      },
      createCampaign: (form) => {
        const c = {
          id: uid("c"),
          businessId: ref.current.session.id,
          status: "draft",
          funded: 0,
          fee: DEFAULT_FEE,
          capPct: DEFAULT_CAP,
          createdAt: Date.now(),
          ...form
        };
        if (!c.hashtag.startsWith("#")) c.hashtag = "#" + c.hashtag;
        update((d) => ({ ...d, campaigns: [c, ...d.campaigns] }));
        return c;
      },
      /** Paystack checkout → campaign wallet. Used for first funding and every top-up. */
      fundCampaign: async (campaignId, amount) => {
        const d0 = ref.current;
        const b = d0.businesses.find((x) => x.id === d0.session.id);
        const res = await checkout({ email: b?.email, amount });
        update((d) => ({
          ...d,
          campaigns: d.campaigns.map((c) => c.id === campaignId ? { ...c, funded: c.funded + amount, status: c.status === "paused" ? "paused" : "active" } : c),
          fundings: [...d.fundings, { id: uid("f"), campaignId, amount, at: Date.now(), reference: res.reference }]
        }));
        return res;
      },
      setCampaignStatus: (campaignId, status) => update((d) => ({ ...d, campaigns: d.campaigns.map((c) => c.id === campaignId ? { ...c, status } : c) })),
      /* ---------- creator ---------- */
      registerCreator: (form) => {
        const cr = { id: uid("cr"), accounts: {}, bank: null, ...form };
        update((d) => ({ ...d, creators: [...d.creators, cr], session: { role: "creator", id: cr.id } }));
        return cr;
      },
      connectAccount: async (platform, handle) => {
        const res = await connectAccount(platform, handle);
        const id = ref.current.session.id;
        update((d) => ({ ...d, creators: d.creators.map((c) => c.id === id ? { ...c, accounts: { ...c.accounts, [platform]: res.handle } } : c) }));
        return res;
      },
      disconnectAccount: (platform) => {
        const id = ref.current.session.id;
        update((d) => ({
          ...d,
          creators: d.creators.map((c) => {
            if (c.id !== id) return c;
            const accounts = { ...c.accounts };
            delete accounts[platform];
            return { ...c, accounts };
          })
        }));
      },
      saveBank: async ({ bank, accountNumber }) => {
        const d0 = ref.current;
        const me = d0.creators.find((c) => c.id === d0.session.id);
        const { accountName } = await resolveAccount({ bank, accountNumber, nameHint: me.name });
        update((d) => ({ ...d, creators: d.creators.map((c) => c.id === me.id ? { ...c, bank: { bank, accountNumber, accountName } } : c) }));
        return accountName;
      },
      /** Creator picks one of their posts → we check hashtag + duplicates → pull stats → run the checker → pay. */
      submitVideo: async (campaignId, post) => {
        const d0 = ref.current;
        const c = d0.campaigns.find((x) => x.id === campaignId);
        const me = d0.session.id;
        if (!c || c.status !== "active") throw new Error("This campaign is not taking videos right now");
        if (!post.caption.toLowerCase().includes(c.hashtag.toLowerCase()))
          throw new Error(`Add ${c.hashtag} to the caption so we know the video is for this campaign`);
        if (d0.subs.some((s) => s.postId === post.id || s.url === post.url))
          throw new Error("This video has already been submitted");
        const stats = await fetchStats(post);
        const check = checkVideo(stats);
        const d1 = ref.current;
        const sub = {
          id: uid("s"),
          campaignId,
          creatorId: me,
          platform: post.platform,
          postId: post.id,
          url: post.url,
          caption: post.caption,
          stats,
          check,
          submittedAt: Date.now(),
          pay: 0,
          status: check.verdict === "verified" ? "paid" : check.verdict,
          releaseAt: releaseDate()
        };
        if (sub.status === "paid") sub.pay = payFor(c, d1.subs, me, check.payableViews);
        update((d) => {
          const subs = [...d.subs, sub];
          const left = campaignMoney(c, subs).left;
          return { ...d, subs, campaigns: d.campaigns.map((x) => x.id === c.id && left < 1 ? { ...x, status: "finished" } : x) };
        });
        return sub;
      },
      withdraw: async () => {
        const d0 = ref.current;
        const me = d0.creators.find((c) => c.id === d0.session.id);
        const w = walletFor(me.id, d0.subs, d0.withdrawals);
        const amount = Math.floor(w.available);
        const res = await transfer({ amount, bankAccount: me.bank });
        update((d) => ({ ...d, withdrawals: [...d.withdrawals, { id: uid("w"), creatorId: me.id, amount, at: Date.now(), reference: res.reference }] }));
        return amount;
      },
      /** Demo only: pretend the 7-day hold has passed for the signed-in creator. */
      skipHold: () => {
        const id = ref.current.session.id;
        update((d) => ({ ...d, subs: d.subs.map((s) => s.creatorId === id && s.releaseAt > Date.now() ? { ...s, releaseAt: Date.now() - 1e3 } : s) }));
      },
      /* ---------- admin ---------- */
      decideReview: (subId, approve) => update((d) => {
        const s = d.subs.find((x) => x.id === subId);
        const c = d.campaigns.find((x) => x.id === s.campaignId);
        const next = approve ? { ...s, status: "paid", pay: payFor(c, d.subs, s.creatorId, s.check.payableViews, s.id), releaseAt: Date.now() + 7 * DAY } : { ...s, status: "rejected", pay: 0 };
        return { ...d, subs: d.subs.map((x) => x.id === subId ? next : x) };
      })
    }), [update]);
    const value = useMemo(() => ({ db, ...actions, toast, toastMsg, clearToast: () => setToastMsg(null) }), [db, actions, toast, toastMsg]);
    return /* @__PURE__ */ jsx(Store.Provider, { value, children });
  }
  var useStore = () => useContext(Store);
  function useMe() {
    const { db } = useStore();
    const { role, id } = db.session;
    if (role === "business") return db.businesses.find((b) => b.id === id) || null;
    if (role === "creator") return db.creators.find((c) => c.id === id) || null;
    return null;
  }

  // src/lib/router.js
  function useRoute(fallback = "home") {
    const read = () => window.location.hash.replace(/^#/, "") || fallback;
    const [route, setRoute] = useState(() => ({ name: read(), params: {} }));
    useEffect(() => {
      const onHash = () => setRoute((r) => r.name === read() ? r : { name: read(), params: {} });
      window.addEventListener("hashchange", onHash);
      return () => window.removeEventListener("hashchange", onHash);
    }, []);
    const go = useCallback((name, params = {}) => {
      setRoute({ name, params });
      if (window.location.hash.slice(1) !== name) window.location.hash = name;
      window.scrollTo({ top: 0 });
    }, []);
    return { route, go };
  }

  // src/components/TopBar.jsx
  var NAV = {
    business: [["campaigns", "Campaigns"], ["new-campaign", "New campaign"]],
    creator: [["gigs", "Gigs"], ["my-videos", "My videos"], ["wallet", "Wallet"], ["profile", "Profile"]],
    admin: [["review", "Review queue"], ["checker", "View checker"]]
  };
  function TopBar({ route, go }) {
    const { db, signOut, resetDemo } = useStore();
    const me = useMe();
    const role = db.session.role;
    const links = NAV[role] || [];
    const active = (k) => route.name === k || k === "campaigns" && route.name === "campaign" || k === "gigs" && route.name === "gig";
    return /* @__PURE__ */ jsxs("header", { className: "top", children: [
      /* @__PURE__ */ jsxs("div", { className: "row sp", children: [
        /* @__PURE__ */ jsxs("button", { className: "brand", onClick: () => go(links[0]?.[0] || "home"), children: [
          /* @__PURE__ */ jsx("i", {}),
          "Mileage"
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "row tight", children: [
          role && /* @__PURE__ */ jsx("span", { className: "who", children: role === "admin" ? "Admin" : me?.name }),
          role ? /* @__PURE__ */ jsx("button", { className: "btn dark", onClick: () => {
            signOut();
            go("home");
          }, children: "Sign out" }) : /* @__PURE__ */ jsx("button", { className: "btn dark", onClick: () => {
            resetDemo();
            go("home");
          }, children: "Reset demo" })
        ] })
      ] }),
      links.length > 0 && /* @__PURE__ */ jsx("nav", { className: "tabs", children: links.map(([k, label]) => /* @__PURE__ */ jsx("a", { href: "#" + k, "aria-current": active(k) ? "page" : void 0, onClick: (e) => {
        e.preventDefault();
        go(k);
      }, children: label }, k)) })
    ] });
  }

  // src/components/Toast.jsx
  function Toast() {
    const { toastMsg, clearToast } = useStore();
    useEffect(() => {
      if (!toastMsg) return;
      const t = setTimeout(clearToast, 5e3);
      return () => clearTimeout(t);
    }, [toastMsg, clearToast]);
    if (!toastMsg) return null;
    return /* @__PURE__ */ jsx("div", { className: `toast ${toastMsg.tone}`, role: "status", onClick: clearToast, children: toastMsg.text });
  }

  // src/pages/Landing.jsx
  function Landing({ go }) {
    const { db, signIn } = useStore();
    const sampleBiz = db.businesses[0];
    const sampleCreator = db.creators[0];
    return /* @__PURE__ */ jsxs("div", { className: "landing", children: [
      /* @__PURE__ */ jsxs("div", { className: "hero", children: [
        /* @__PURE__ */ jsx("h1", { children: "Real views for car dealers. Real naira for creators." }),
        /* @__PURE__ */ jsx("p", { className: "lead mute", children: "Dealers fund a campaign. Creators post videos about the cars. Every verified Nigerian view is paid from the campaign wallet, straight to the creator's bank." })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "sides", children: [
        /* @__PURE__ */ jsxs("div", { className: "card side", children: [
          /* @__PURE__ */ jsx("div", { className: "mute small", children: "For businesses" }),
          /* @__PURE__ */ jsx("h2", { children: "Launch a campaign" }),
          /* @__PURE__ */ jsx("p", { children: "Set a budget, share your brief, and watch creators, views and likes come in on one dashboard." }),
          /* @__PURE__ */ jsxs("div", { className: "row", children: [
            /* @__PURE__ */ jsx("button", { className: "btn pri", onClick: () => go("business-signup"), children: "Create business account" }),
            sampleBiz && /* @__PURE__ */ jsxs("button", { className: "btn", onClick: () => {
              signIn("business", sampleBiz.id);
              go("campaigns");
            }, children: [
              "Try as ",
              sampleBiz.name
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "card side", children: [
          /* @__PURE__ */ jsx("div", { className: "mute small", children: "For creators" }),
          /* @__PURE__ */ jsx("h2", { children: "Earn from your views" }),
          /* @__PURE__ */ jsx("p", { children: "Connect TikTok or Instagram, post a video for a dealer, and get paid for every 1,000 real views." }),
          /* @__PURE__ */ jsxs("div", { className: "row", children: [
            /* @__PURE__ */ jsx("button", { className: "btn pri", onClick: () => go("creator-signup"), children: "Join as a creator" }),
            sampleCreator && /* @__PURE__ */ jsxs("button", { className: "btn", onClick: () => {
              signIn("creator", sampleCreator.id);
              go("gigs");
            }, children: [
              "Try as ",
              sampleCreator.name
            ] })
          ] })
        ] })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "steps", children: [
        ["Dealer funds", "Pays into the campaign wallet with Paystack. The platform keeps its fee."],
        ["Creator posts", "Makes a video with the campaign hashtag and picks it from their connected account."],
        ["System checks", "Engagement, audience country, watch time and spikes. Fakes get flagged."],
        ["Creator gets paid", "Earnings land in their wallet, wait 7 days, then go to their bank."]
      ].map(([t, d], i) => /* @__PURE__ */ jsxs("div", { className: "step", children: [
        /* @__PURE__ */ jsx("span", { className: "stepn", children: i + 1 }),
        /* @__PURE__ */ jsx("b", { children: t }),
        /* @__PURE__ */ jsx("p", { className: "mute small", children: d })
      ] }, t)) }),
      /* @__PURE__ */ jsxs("p", { className: "note", children: [
        "Prototype with sample dealers and creators. ",
        /* @__PURE__ */ jsx("button", { className: "linkish", onClick: () => {
          signIn("admin");
          go("review");
        }, children: "Open the admin side" })
      ] })
    ] });
  }

  // src/components/Field.jsx
  function Field({ label, hint, as = "input", children, ...props }) {
    const Tag = as;
    return /* @__PURE__ */ jsxs("label", { className: "field", children: [
      /* @__PURE__ */ jsx("span", { children: label }),
      as === "select" ? /* @__PURE__ */ jsx("select", { ...props, children }) : /* @__PURE__ */ jsx(Tag, { ...props }),
      hint && /* @__PURE__ */ jsx("small", { className: "mute", children: hint })
    ] });
  }

  // src/pages/business/BusinessSignup.jsx
  function BusinessSignup({ go }) {
    const { registerBusiness } = useStore();
    const [f, setF] = useState({ name: "", area: "Abuja", email: "", phone: "" });
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    const submit = (e) => {
      e.preventDefault();
      registerBusiness(f);
      go("new-campaign");
    };
    return /* @__PURE__ */ jsxs("form", { className: "narrow", onSubmit: submit, children: [
      /* @__PURE__ */ jsx("h1", { children: "Create a business account" }),
      /* @__PURE__ */ jsx("p", { className: "mute", children: "For dealers, showrooms and any business that wants creators talking about it." }),
      /* @__PURE__ */ jsx(Field, { label: "Business name", required: true, value: f.name, onChange: set("name"), placeholder: "e.g. Redline Autos" }),
      /* @__PURE__ */ jsx(Field, { label: "Area", value: f.area, onChange: set("area"), placeholder: "e.g. Wuse 2, Abuja" }),
      /* @__PURE__ */ jsxs("div", { className: "g2", children: [
        /* @__PURE__ */ jsx(Field, { label: "Email (for Paystack receipts)", type: "email", required: true, value: f.email, onChange: set("email") }),
        /* @__PURE__ */ jsx(Field, { label: "Phone", type: "tel", value: f.phone, onChange: set("phone") })
      ] }),
      /* @__PURE__ */ jsx("button", { className: "btn pri", children: "Continue" })
    ] });
  }

  // src/components/Chips.jsx
  function subStatus(s, now = Date.now()) {
    if (s.status === "paid") return s.releaseAt > now ? ["held", "On hold"] : ["verified", "Paid"];
    if (s.status === "review") return ["review", "Manual review"];
    if (s.status === "rejected") return ["flagged", "Rejected"];
    return ["flagged", "Flagged"];
  }
  function SubChip({ sub }) {
    const [tone, label] = subStatus(sub);
    return /* @__PURE__ */ jsx("span", { className: `chip ${tone}`, children: label });
  }
  var CAMPAIGN = {
    draft: ["review", "Needs funding"],
    active: ["verified", "Live"],
    paused: ["neutral", "Paused"],
    finished: ["neutral", "Pool finished"]
  };
  function CampaignChip({ status }) {
    const [tone, label] = CAMPAIGN[status] || CAMPAIGN.draft;
    return /* @__PURE__ */ jsx("span", { className: `chip ${tone}`, children: label });
  }
  function VerdictChip({ verdict }) {
    const label = { verified: "Verified", review: "Manual review", flagged: "Flagged" }[verdict];
    return /* @__PURE__ */ jsx("span", { className: `chip ${verdict}`, children: label });
  }

  // src/components/ProgressBar.jsx
  function ProgressBar({ pct, tone = "red", thin }) {
    return /* @__PURE__ */ jsx("div", { className: "bar" + (thin ? " thin" : ""), role: "progressbar", "aria-valuenow": Math.round(pct), "aria-valuemin": 0, "aria-valuemax": 100, children: /* @__PURE__ */ jsx("b", { style: { width: `${Math.max(0, Math.min(100, pct))}%`, background: `var(--${tone})` } }) });
  }

  // src/components/StatCard.jsx
  function StatCard({ value, label, tone }) {
    return /* @__PURE__ */ jsxs("div", { className: "card stat", children: [
      /* @__PURE__ */ jsx("div", { className: "num", style: tone ? { color: `var(--${tone})` } : void 0, children: value }),
      /* @__PURE__ */ jsx("div", { className: "mute small", children: label })
    ] });
  }
  function StatGrid({ children }) {
    return /* @__PURE__ */ jsx("div", { className: "kpis", children });
  }

  // src/components/EmptyState.jsx
  function EmptyState({ title, children, action }) {
    return /* @__PURE__ */ jsxs("div", { className: "card empty", children: [
      /* @__PURE__ */ jsx("h3", { children: title }),
      children && /* @__PURE__ */ jsx("p", { className: "mute", children }),
      action
    ] });
  }

  // src/pages/business/CampaignList.jsx
  function CampaignList({ go }) {
    const { db } = useStore();
    const mine = db.campaigns.filter((c) => c.businessId === db.session.id);
    const subsFor = (c) => db.subs.filter((s) => s.campaignId === c.id);
    const verifiedViews = mine.flatMap(subsFor).filter((s) => s.status === "paid").reduce((a, s) => a + s.check.payableViews, 0);
    const creators = new Set(mine.flatMap(subsFor).map((s) => s.creatorId)).size;
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsxs("div", { className: "row sp head", children: [
        /* @__PURE__ */ jsx("h1", { children: "Your campaigns" }),
        /* @__PURE__ */ jsx("button", { className: "btn pri", onClick: () => go("new-campaign"), children: "New campaign" })
      ] }),
      /* @__PURE__ */ jsxs(StatGrid, { children: [
        /* @__PURE__ */ jsx(StatCard, { value: naira(mine.reduce((a, c) => a + c.funded, 0)), label: "Total funded" }),
        /* @__PURE__ */ jsx(StatCard, { value: compact(verifiedViews), label: "Verified views" }),
        /* @__PURE__ */ jsx(StatCard, { value: creators, label: "Creators who took part" }),
        /* @__PURE__ */ jsx(StatCard, { value: mine.filter((c) => c.status === "active").length, label: "Live campaigns" })
      ] }),
      mine.length === 0 ? /* @__PURE__ */ jsx(EmptyState, { title: "No campaigns yet", action: /* @__PURE__ */ jsx("button", { className: "btn pri", onClick: () => go("new-campaign"), children: "Create your first campaign" }), children: "Tell creators what to film, fund the campaign wallet, and the videos start coming in." }) : /* @__PURE__ */ jsx("div", { className: "list", children: mine.map((c) => {
        const m = campaignMoney(c, db.subs);
        const subs = subsFor(c);
        return /* @__PURE__ */ jsxs("button", { className: "card item", onClick: () => go("campaign", { id: c.id }), children: [
          /* @__PURE__ */ jsxs("div", { className: "row sp", children: [
            /* @__PURE__ */ jsx("b", { className: "item-title", children: c.title }),
            /* @__PURE__ */ jsx(CampaignChip, { status: c.status })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "mute small", children: [
            c.hashtag,
            " \xB7 ",
            naira(c.rate),
            " per 1,000 views"
          ] }),
          c.funded > 0 ? /* @__PURE__ */ jsxs(Fragment2, { children: [
            /* @__PURE__ */ jsx(ProgressBar, { pct: m.usedPct, thin: true }),
            /* @__PURE__ */ jsxs("div", { className: "row sp small mute", children: [
              /* @__PURE__ */ jsxs("span", { children: [
                naira(m.spent),
                " paid of ",
                naira(m.pool)
              ] }),
              /* @__PURE__ */ jsxs("span", { children: [
                new Set(subs.map((s) => s.creatorId)).size,
                " creators \xB7 ",
                subs.length,
                " videos"
              ] })
            ] })
          ] }) : /* @__PURE__ */ jsx("div", { className: "small warn-text", children: "Not funded yet \u2013 creators can't see it until you fund it." })
        ] }, c.id);
      }) })
    ] });
  }

  // src/components/BudgetBreakdown.jsx
  function BudgetBreakdown({ amount, fee, rate, capPct }) {
    const pool = amount * (1 - fee / 100);
    return /* @__PURE__ */ jsxs("div", { className: "card", children: [
      /* @__PURE__ */ jsx("div", { className: "mute small", children: "The business gets about" }),
      /* @__PURE__ */ jsx("div", { className: "odo", children: compact(pool / Math.max(rate, 1) * 1e3) }),
      /* @__PURE__ */ jsx("div", { className: "mute", children: "verified Nigerian views" }),
      /* @__PURE__ */ jsx("table", { className: "sum", children: /* @__PURE__ */ jsxs("tbody", { children: [
        /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: "Business pays (Paystack)" }),
          /* @__PURE__ */ jsx("td", { className: "r", children: naira(amount) })
        ] }),
        /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsxs("td", { children: [
            "Platform fee (",
            fee,
            "%)"
          ] }),
          /* @__PURE__ */ jsx("td", { className: "r", children: /* @__PURE__ */ jsx("b", { children: naira(amount - pool) }) })
        ] }),
        /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: "Creator pool" }),
          /* @__PURE__ */ jsx("td", { className: "r", children: naira(pool) })
        ] }),
        /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: "Creator pay" }),
          /* @__PURE__ */ jsxs("td", { className: "r", children: [
            naira(rate),
            " per 1,000 views"
          ] })
        ] }),
        capPct != null && /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: "Most one creator can earn" }),
          /* @__PURE__ */ jsx("td", { className: "r", children: naira(pool * capPct / 100) })
        ] })
      ] }) })
    ] });
  }

  // src/components/Modal.jsx
  function Modal({ title, onClose, children }) {
    useEffect(() => {
      const onKey = (e) => e.key === "Escape" && onClose?.();
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);
    return /* @__PURE__ */ jsx("div", { className: "modal-back", onClick: (e) => e.target === e.currentTarget && onClose?.(), children: /* @__PURE__ */ jsxs("div", { className: "modal", role: "dialog", "aria-modal": "true", "aria-label": title, children: [
      /* @__PURE__ */ jsxs("div", { className: "row sp", children: [
        /* @__PURE__ */ jsx("h2", { children: title }),
        onClose && /* @__PURE__ */ jsx("button", { className: "btn ghost", onClick: onClose, "aria-label": "Close", children: "Close" })
      ] }),
      children
    ] }) });
  }

  // src/components/PaystackCheckout.jsx
  function PaystackCheckout({ campaign, defaultAmount, onClose, onDone }) {
    const { fundCampaign, toast } = useStore();
    const [amount, setAmount] = useState(defaultAmount || (campaign.funded ? 2e5 : 5e5));
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    const pay = async () => {
      if (amount < MIN_FUNDING) return setErr(`Minimum is ${naira(MIN_FUNDING)}`);
      setBusy(true);
      setErr("");
      try {
        const res = await fundCampaign(campaign.id, amount);
        toast(`${naira(amount)} added to the campaign wallet. Ref ${res.reference}`);
        onDone?.();
        onClose();
      } catch (e) {
        setErr(e.message);
      } finally {
        setBusy(false);
      }
    };
    return /* @__PURE__ */ jsxs(Modal, { title: campaign.funded ? "Top up campaign" : "Fund campaign", onClose: busy ? null : onClose, children: [
      /* @__PURE__ */ jsx("p", { className: "mute", children: "The money is locked in this campaign's wallet. Creators are paid from it only for verified views. When it runs out, the campaign closes until you top up." }),
      /* @__PURE__ */ jsx(Field, { label: "Amount (\u20A6)", type: "number", min: MIN_FUNDING, step: 1e4, value: amount, onChange: (e) => setAmount(+e.target.value) }),
      /* @__PURE__ */ jsx("div", { className: "row chips-row", children: [1e5, 25e4, 5e5, 1e6].map((v) => /* @__PURE__ */ jsx("button", { type: "button", className: "btn small-btn", onClick: () => setAmount(v), children: naira(v) }, v)) }),
      /* @__PURE__ */ jsx(BudgetBreakdown, { amount, fee: campaign.fee, rate: campaign.rate }),
      err && /* @__PURE__ */ jsx("p", { className: "err", children: err }),
      /* @__PURE__ */ jsx("button", { className: "btn pri wide", disabled: busy, onClick: pay, children: busy ? "Waiting for Paystack\u2026" : `Pay ${naira(amount)} with Paystack` }),
      /* @__PURE__ */ jsx("p", { className: "note", children: "Prototype: no real payment is made." })
    ] });
  }

  // src/pages/business/NewCampaign.jsx
  function NewCampaign({ go }) {
    const { createCampaign } = useStore();
    const me = useMe();
    const suggested = "#" + (me?.name || "Brand").replace(/[^a-z0-9]/gi, "") + "Cars";
    const [f, setF] = useState({ title: "", brief: "", materials: "", hashtag: suggested, rate: 100, capPct: DEFAULT_CAP, budget: 5e5 });
    const [created, setCreated] = useState(null);
    const set = (k, num) => (e) => setF({ ...f, [k]: num ? +e.target.value : e.target.value });
    const submit = (e) => {
      e.preventDefault();
      const { budget, ...rest } = f;
      setCreated(createCampaign(rest));
    };
    return /* @__PURE__ */ jsxs("form", { className: "split", onSubmit: submit, children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("h1", { children: "New campaign" }),
        /* @__PURE__ */ jsx("p", { className: "mute", children: "Creators see this brief. Be clear about what the video must show and say." }),
        /* @__PURE__ */ jsx(Field, { label: "Campaign title", required: true, value: f.title, onChange: set("title"), placeholder: "e.g. 2022 Toyota Highlander walkaround" }),
        /* @__PURE__ */ jsx(Field, { label: "Brief for creators", as: "textarea", rows: 4, required: true, value: f.brief, onChange: set("brief"), placeholder: "What to film, what to say, what to tag, how long" }),
        /* @__PURE__ */ jsx(Field, { label: "Materials", value: f.materials, onChange: set("materials"), placeholder: "Logo, price list, address, photo link" }),
        /* @__PURE__ */ jsx(Field, { label: "Campaign hashtag", value: f.hashtag, onChange: set("hashtag"), hint: "Creators must put this in their caption. It's how each video is matched to this campaign." }),
        /* @__PURE__ */ jsxs("div", { className: "g2", children: [
          /* @__PURE__ */ jsx(Field, { label: "Creator pay per 1,000 views (\u20A6)", type: "number", min: 10, value: f.rate, onChange: set("rate", true) }),
          /* @__PURE__ */ jsx(Field, { label: "Most one creator can earn (% of pool)", type: "number", min: 5, max: 100, value: f.capPct, onChange: set("capPct", true) }),
          /* @__PURE__ */ jsx(Field, { label: "Planned budget (\u20A6)", type: "number", min: 1e4, step: 1e4, value: f.budget, onChange: set("budget", true), hint: "You'll pay it with Paystack on the next step." })
        ] }),
        /* @__PURE__ */ jsx("button", { className: "btn pri", children: "Save and fund" })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "sticky-col", children: [
        /* @__PURE__ */ jsx(BudgetBreakdown, { amount: f.budget, fee: DEFAULT_FEE, rate: f.rate, capPct: f.capPct }),
        /* @__PURE__ */ jsx("p", { className: "note", children: "Views are only paid after the fake-view check. Only Nigerian viewers count when the platform tells us the country." })
      ] }),
      created && /* @__PURE__ */ jsx(
        PaystackCheckout,
        {
          campaign: created,
          defaultAmount: f.budget,
          onClose: () => go("campaign", { id: created.id }),
          onDone: () => {
          }
        }
      )
    ] });
  }

  // src/pages/business/CreatorsTable.jsx
  function CreatorsTable({ subs, creators }) {
    const rows = Object.values(subs.reduce((acc, s) => {
      const r = acc[s.creatorId] ||= { id: s.creatorId, videos: 0, views: 0, verified: 0, likes: 0, paid: 0, flagged: 0 };
      r.videos += 1;
      r.views += s.stats.views;
      r.likes += s.stats.likes + s.stats.comments;
      if (s.status === "paid") {
        r.verified += s.check.payableViews;
        r.paid += s.pay;
      }
      if (s.status === "flagged" || s.status === "rejected") r.flagged += 1;
      return acc;
    }, {})).sort((a, b) => b.verified - a.verified);
    return /* @__PURE__ */ jsxs("table", { className: "stack", children: [
      /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("th", { children: "Creator" }),
        /* @__PURE__ */ jsx("th", { className: "r", children: "Videos" }),
        /* @__PURE__ */ jsx("th", { className: "r", children: "Verified views" }),
        /* @__PURE__ */ jsx("th", { className: "r", children: "Likes and comments" }),
        /* @__PURE__ */ jsx("th", { className: "r", children: "Flagged" }),
        /* @__PURE__ */ jsx("th", { className: "r", children: "Earned" })
      ] }) }),
      /* @__PURE__ */ jsx("tbody", { children: rows.map((r) => {
        const cr = creators.find((c) => c.id === r.id);
        return /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsxs("td", { children: [
            /* @__PURE__ */ jsx("b", { children: cr?.name }),
            /* @__PURE__ */ jsx("div", { className: "mute small", children: Object.values(cr?.accounts || {}).join(" \xB7 ") })
          ] }),
          /* @__PURE__ */ jsx("td", { className: "r", children: r.videos }),
          /* @__PURE__ */ jsx("td", { className: "r", children: compact(r.verified) }),
          /* @__PURE__ */ jsx("td", { className: "r", children: compact(r.likes) }),
          /* @__PURE__ */ jsx("td", { className: "r", children: r.flagged || "\u2013" }),
          /* @__PURE__ */ jsx("td", { className: "r", children: naira(r.paid) })
        ] }, r.id);
      }) })
    ] });
  }

  // src/components/Reasons.jsx
  function Reasons({ why }) {
    return /* @__PURE__ */ jsx("ul", { className: "reasons", children: why.map(([tone, text], i) => /* @__PURE__ */ jsx("li", { className: tone, children: text }, i)) });
  }

  // src/pages/business/VideosTable.jsx
  function VideosTable({ subs, creators, showCreator = true }) {
    const [open, setOpen] = useState(null);
    const toggle = (id) => setOpen(open === id ? null : id);
    return /* @__PURE__ */ jsxs(Fragment2, { children: [
      /* @__PURE__ */ jsxs("table", { className: "stack", children: [
        /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
          showCreator && /* @__PURE__ */ jsx("th", { children: "Creator" }),
          /* @__PURE__ */ jsx("th", { children: "Video" }),
          /* @__PURE__ */ jsx("th", { className: "r", children: "Views" }),
          /* @__PURE__ */ jsx("th", { className: "r", children: "In Nigeria" }),
          /* @__PURE__ */ jsx("th", { className: "r", children: "Engagement" }),
          /* @__PURE__ */ jsx("th", { className: "r", children: "Score" }),
          /* @__PURE__ */ jsx("th", { children: "Status" }),
          /* @__PURE__ */ jsx("th", { className: "r", children: "Paid" })
        ] }) }),
        /* @__PURE__ */ jsx("tbody", { children: [...subs].sort((a, b) => b.submittedAt - a.submittedAt).map((s) => {
          const cr = creators.find((c) => c.id === s.creatorId);
          return /* @__PURE__ */ jsxs(Fragment, { children: [
            /* @__PURE__ */ jsxs("tr", { className: "click", tabIndex: 0, onClick: () => toggle(s.id), onKeyDown: (e) => e.key === "Enter" && toggle(s.id), children: [
              showCreator && /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx("b", { children: cr?.name }) }),
              /* @__PURE__ */ jsxs("td", { children: [
                s.platform,
                /* @__PURE__ */ jsx("div", { className: "mute small", children: shortDate(s.submittedAt) })
              ] }),
              /* @__PURE__ */ jsx("td", { className: "r", children: compact(s.stats.views) }),
              /* @__PURE__ */ jsx("td", { className: "r", children: s.stats.ng == null ? "n/a" : s.stats.ng + "%" }),
              /* @__PURE__ */ jsxs("td", { className: "r", children: [
                round1(s.check.engagement),
                "%"
              ] }),
              /* @__PURE__ */ jsx("td", { className: "r", children: s.check.score }),
              /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(SubChip, { sub: s }) }),
              /* @__PURE__ */ jsx("td", { className: "r", children: naira(s.pay) })
            ] }),
            open === s.id && /* @__PURE__ */ jsx("tr", { className: "detail", children: /* @__PURE__ */ jsxs("td", { colSpan: 8, children: [
              /* @__PURE__ */ jsx(Reasons, { why: s.check.why }),
              /* @__PURE__ */ jsx("a", { className: "small", href: s.url, target: "_blank", rel: "noreferrer", children: "Open video" })
            ] }) })
          ] }, s.id);
        }) })
      ] }),
      /* @__PURE__ */ jsx("p", { className: "note", children: "Tap a video to see why it passed or failed." })
    ] });
  }

  // src/pages/business/CampaignDashboard.jsx
  function CampaignDashboard({ go, params }) {
    const { db, setCampaignStatus } = useStore();
    const [funding, setFunding] = useState(false);
    const mine = db.campaigns.filter((c2) => c2.businessId === db.session.id);
    const c = mine.find((x) => x.id === params.id) || mine[0];
    if (!c) return /* @__PURE__ */ jsx(EmptyState, { title: "No campaign selected", action: /* @__PURE__ */ jsx("button", { className: "btn pri", onClick: () => go("campaigns"), children: "Back to campaigns" }) });
    const m = campaignMoney(c, db.subs);
    const subs = db.subs.filter((s) => s.campaignId === c.id);
    const paid = subs.filter((s) => s.status === "paid");
    const fundings = db.fundings.filter((f) => f.campaignId === c.id);
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("button", { className: "linkish back", onClick: () => go("campaigns"), children: "\u2190 All campaigns" }),
      /* @__PURE__ */ jsxs("div", { className: "row sp head", children: [
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("h1", { children: c.title }),
          /* @__PURE__ */ jsxs("div", { className: "row tight", children: [
            /* @__PURE__ */ jsx(CampaignChip, { status: c.status }),
            /* @__PURE__ */ jsxs("span", { className: "mute small", children: [
              c.hashtag,
              " \xB7 ",
              naira(c.rate),
              " per 1,000 views"
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "row tight", children: [
          /* @__PURE__ */ jsx("button", { className: "btn pri", onClick: () => setFunding(true), children: c.funded ? "Top up" : "Fund campaign" }),
          c.status === "active" && /* @__PURE__ */ jsx("button", { className: "btn", onClick: () => setCampaignStatus(c.id, "paused"), children: "Pause" }),
          c.status === "paused" && /* @__PURE__ */ jsx("button", { className: "btn", onClick: () => setCampaignStatus(c.id, "active"), children: "Resume" })
        ] })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "card wallet", children: [
        /* @__PURE__ */ jsxs("div", { className: "row sp", children: [
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("div", { className: "mute small", children: "Campaign wallet" }),
            /* @__PURE__ */ jsx("div", { className: "num big", children: naira(m.left) }),
            /* @__PURE__ */ jsxs("div", { className: "mute small", children: [
              "left for creators \xB7 about ",
              compact(m.viewsLeft),
              " more views"
            ] })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "right small mute", children: [
            "Funded ",
            naira(c.funded),
            /* @__PURE__ */ jsx("br", {}),
            "Platform fee ",
            naira(m.fee),
            /* @__PURE__ */ jsx("br", {}),
            "Paid to creators ",
            naira(m.spent)
          ] })
        ] }),
        /* @__PURE__ */ jsx(ProgressBar, { pct: m.usedPct }),
        c.status === "finished" && /* @__PURE__ */ jsx("p", { className: "warn-text small", children: "The pool has run out, so the campaign has closed. Top up to keep it running." })
      ] }),
      /* @__PURE__ */ jsxs(StatGrid, { children: [
        /* @__PURE__ */ jsx(StatCard, { value: new Set(subs.map((s) => s.creatorId)).size, label: "Creators joined" }),
        /* @__PURE__ */ jsx(StatCard, { value: subs.length, label: "Videos submitted" }),
        /* @__PURE__ */ jsx(StatCard, { value: compact(paid.reduce((a, s) => a + s.check.payableViews, 0)), label: "Verified views" }),
        /* @__PURE__ */ jsx(StatCard, { value: compact(subs.reduce((a, s) => a + s.stats.likes + s.stats.comments, 0)), label: "Likes and comments" }),
        /* @__PURE__ */ jsx(StatCard, { value: subs.filter((s) => s.status === "flagged" || s.status === "rejected").length, label: "Flagged as fake", tone: subs.some((s) => s.status === "flagged") ? "red" : void 0 })
      ] }),
      /* @__PURE__ */ jsxs("section", { className: "sec", children: [
        /* @__PURE__ */ jsx("h2", { children: "Creators" }),
        subs.length ? /* @__PURE__ */ jsx(CreatorsTable, { subs, creators: db.creators }) : /* @__PURE__ */ jsx(EmptyState, { title: "No creators yet", children: c.status === "draft" ? "Fund the campaign so creators can see it." : "Creators will show up here as soon as they submit videos." })
      ] }),
      subs.length > 0 && /* @__PURE__ */ jsxs("section", { className: "sec", children: [
        /* @__PURE__ */ jsx("h2", { children: "Every video" }),
        /* @__PURE__ */ jsx(VideosTable, { subs, creators: db.creators })
      ] }),
      /* @__PURE__ */ jsxs("section", { className: "sec", children: [
        /* @__PURE__ */ jsx("h2", { children: "Brief" }),
        /* @__PURE__ */ jsxs("div", { className: "card", children: [
          /* @__PURE__ */ jsx("p", { children: c.brief }),
          c.materials && /* @__PURE__ */ jsxs("p", { className: "mute small", children: [
            "Materials: ",
            c.materials
          ] }),
          /* @__PURE__ */ jsxs("p", { className: "mute small", children: [
            "Most one creator can earn: ",
            c.capPct,
            "% of the pool (",
            naira(m.pool * c.capPct / 100),
            ")"
          ] })
        ] })
      ] }),
      fundings.length > 0 && /* @__PURE__ */ jsxs("section", { className: "sec", children: [
        /* @__PURE__ */ jsx("h2", { children: "Payments" }),
        /* @__PURE__ */ jsxs("table", { children: [
          /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("th", { children: "Date" }),
            /* @__PURE__ */ jsx("th", { children: "Paystack reference" }),
            /* @__PURE__ */ jsx("th", { className: "r", children: "Amount" })
          ] }) }),
          /* @__PURE__ */ jsx("tbody", { children: fundings.map((f) => /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("td", { children: shortDate(f.at) }),
            /* @__PURE__ */ jsx("td", { className: "mono", children: f.reference }),
            /* @__PURE__ */ jsx("td", { className: "r", children: naira(f.amount) })
          ] }, f.id)) })
        ] })
      ] }),
      funding && /* @__PURE__ */ jsx(PaystackCheckout, { campaign: c, onClose: () => setFunding(false) })
    ] });
  }

  // src/pages/creator/CreatorSignup.jsx
  function CreatorSignup({ go }) {
    const { registerCreator } = useStore();
    const [f, setF] = useState({ name: "", phone: "", city: "Abuja" });
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    const submit = (e) => {
      e.preventDefault();
      registerCreator(f);
      go("profile", { onboarding: true });
    };
    return /* @__PURE__ */ jsxs("form", { className: "narrow", onSubmit: submit, children: [
      /* @__PURE__ */ jsx("h1", { children: "Earn from your views" }),
      /* @__PURE__ */ jsx("p", { className: "mute", children: "Make short videos for car dealers and get paid in naira for every 1,000 real views." }),
      /* @__PURE__ */ jsx(Field, { label: "Full name", required: true, value: f.name, onChange: set("name"), hint: "Use the name on your bank account so payouts match." }),
      /* @__PURE__ */ jsxs("div", { className: "g2", children: [
        /* @__PURE__ */ jsx(Field, { label: "Phone", type: "tel", required: true, value: f.phone, onChange: set("phone"), placeholder: "080\u2026" }),
        /* @__PURE__ */ jsx(Field, { label: "City", value: f.city, onChange: set("city") })
      ] }),
      /* @__PURE__ */ jsx("button", { className: "btn pri", children: "Create account" }),
      /* @__PURE__ */ jsx("p", { className: "note", children: "Next you'll connect TikTok or Instagram and add your bank account." })
    ] });
  }

  // src/pages/creator/ConnectAccounts.jsx
  function ConnectAccounts() {
    const { connectAccount: connectAccount2, disconnectAccount, toast } = useStore();
    const me = useMe();
    const [handles, setHandles] = useState({});
    const [busy, setBusy] = useState(null);
    const [err, setErr] = useState("");
    const connect = async (p) => {
      setBusy(p);
      setErr("");
      try {
        const r = await connectAccount2(p, handles[p]);
        toast(`${p} connected as ${r.handle}`);
      } catch (e) {
        setErr(e.message);
      } finally {
        setBusy(null);
      }
    };
    return /* @__PURE__ */ jsxs("div", { className: "card", children: [
      /* @__PURE__ */ jsx("h3", { children: "Social accounts" }),
      /* @__PURE__ */ jsx("p", { className: "mute small", children: "We read your views, likes and audience straight from the platform \u2013 no screenshots. In the real app this opens the TikTok or Instagram login." }),
      PLATFORMS.map((p) => {
        const handle = me.accounts[p];
        return /* @__PURE__ */ jsxs("div", { className: "connect-row", children: [
          /* @__PURE__ */ jsx("b", { children: p }),
          handle ? /* @__PURE__ */ jsxs(Fragment2, { children: [
            /* @__PURE__ */ jsx("span", { className: "chip verified", children: handle }),
            /* @__PURE__ */ jsx("button", { className: "btn ghost", onClick: () => disconnectAccount(p), children: "Disconnect" })
          ] }) : /* @__PURE__ */ jsxs(Fragment2, { children: [
            /* @__PURE__ */ jsx("input", { "aria-label": `${p} handle`, placeholder: "@yourhandle", value: handles[p] || "", onChange: (e) => setHandles({ ...handles, [p]: e.target.value }) }),
            /* @__PURE__ */ jsx("button", { className: "btn pri", disabled: busy === p, onClick: () => connect(p), children: busy === p ? "Connecting\u2026" : "Connect" })
          ] })
        ] }, p);
      }),
      err && /* @__PURE__ */ jsx("p", { className: "err", children: err }),
      !me.accounts.Instagram && /* @__PURE__ */ jsx("p", { className: "note", children: "Tip: Instagram tells us where your viewers are, so your Nigerian views are easier to verify." })
    ] });
  }

  // src/pages/creator/BankDetails.jsx
  function BankDetails() {
    const { saveBank, toast } = useStore();
    const me = useMe();
    const [editing, setEditing] = useState(!me.bank);
    const [f, setF] = useState({ bank: me.bank?.bank || "", accountNumber: me.bank?.accountNumber || "" });
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    const save = async (e) => {
      e.preventDefault();
      setBusy(true);
      setErr("");
      try {
        const name = await saveBank(f);
        toast(`Bank account confirmed: ${name}`);
        setEditing(false);
      } catch (e2) {
        setErr(e2.message);
      } finally {
        setBusy(false);
      }
    };
    if (!editing) return /* @__PURE__ */ jsxs("div", { className: "card", children: [
      /* @__PURE__ */ jsx("h3", { children: "Bank account" }),
      /* @__PURE__ */ jsxs("p", { children: [
        /* @__PURE__ */ jsx("b", { children: me.bank.accountName }),
        /* @__PURE__ */ jsx("br", {}),
        /* @__PURE__ */ jsxs("span", { className: "mute", children: [
          me.bank.bank,
          " \xB7 ******",
          me.bank.accountNumber.slice(-4)
        ] })
      ] }),
      /* @__PURE__ */ jsx("button", { className: "btn", onClick: () => setEditing(true), children: "Change" })
    ] });
    return /* @__PURE__ */ jsxs("form", { className: "card", onSubmit: save, children: [
      /* @__PURE__ */ jsx("h3", { children: "Bank account" }),
      /* @__PURE__ */ jsx("p", { className: "mute small", children: "Withdrawals are sent here with Paystack Transfers." }),
      /* @__PURE__ */ jsxs(Field, { label: "Bank", as: "select", required: true, value: f.bank, onChange: (e) => setF({ ...f, bank: e.target.value }), children: [
        /* @__PURE__ */ jsx("option", { value: "", children: "Choose bank" }),
        BANKS.map((b) => /* @__PURE__ */ jsx("option", { children: b }, b))
      ] }),
      /* @__PURE__ */ jsx(Field, { label: "Account number", inputMode: "numeric", maxLength: 10, required: true, value: f.accountNumber, onChange: (e) => setF({ ...f, accountNumber: e.target.value.replace(/\D/g, "") }) }),
      err && /* @__PURE__ */ jsx("p", { className: "err", children: err }),
      /* @__PURE__ */ jsxs("div", { className: "row tight", children: [
        /* @__PURE__ */ jsx("button", { className: "btn pri", disabled: busy, children: busy ? "Checking with Paystack\u2026" : "Verify and save" }),
        me.bank && /* @__PURE__ */ jsx("button", { type: "button", className: "btn", onClick: () => setEditing(false), children: "Cancel" })
      ] })
    ] });
  }

  // src/pages/creator/Profile.jsx
  function Profile({ go, params }) {
    const me = useMe();
    const ready = Object.keys(me.accounts).length > 0;
    return /* @__PURE__ */ jsxs("div", { className: "narrow wide-ish", children: [
      /* @__PURE__ */ jsx("h1", { children: params.onboarding ? `Welcome, ${me.name.split(" ")[0]}` : "Profile" }),
      /* @__PURE__ */ jsxs("p", { className: "mute", children: [
        me.city,
        me.phone ? ` \xB7 ${me.phone}` : ""
      ] }),
      params.onboarding && /* @__PURE__ */ jsx("p", { children: "Two quick steps: connect at least one account, then add your bank so you can withdraw." }),
      /* @__PURE__ */ jsxs("div", { className: "stack-gap", children: [
        /* @__PURE__ */ jsx(ConnectAccounts, {}),
        /* @__PURE__ */ jsx(BankDetails, {})
      ] }),
      ready && /* @__PURE__ */ jsx("button", { className: "btn pri", onClick: () => go("gigs"), children: "See open gigs" })
    ] });
  }

  // src/pages/creator/GigCard.jsx
  function GigCard({ campaign, business, money, myEarned, onOpen }) {
    const cap = money.pool * campaign.capPct / 100;
    return /* @__PURE__ */ jsxs("button", { className: "card gig item", onClick: onOpen, children: [
      /* @__PURE__ */ jsxs("div", { className: "mute small", children: [
        business?.name,
        business?.area ? `, ${business.area}` : ""
      ] }),
      /* @__PURE__ */ jsx("h3", { children: campaign.title }),
      /* @__PURE__ */ jsxs("div", { className: "row tight", children: [
        /* @__PURE__ */ jsxs("span", { className: "chip verified", children: [
          naira(campaign.rate),
          " per 1,000 views"
        ] }),
        /* @__PURE__ */ jsx("span", { className: "chip neutral", children: campaign.hashtag })
      ] }),
      /* @__PURE__ */ jsx("p", { className: "small clamp", children: campaign.brief }),
      /* @__PURE__ */ jsx(ProgressBar, { pct: 100 - money.usedPct, thin: true, tone: "ok" }),
      /* @__PURE__ */ jsxs("div", { className: "row sp small mute", children: [
        /* @__PURE__ */ jsxs("span", { children: [
          naira(money.left),
          " left in pool"
        ] }),
        /* @__PURE__ */ jsxs("span", { children: [
          "You: ",
          naira(myEarned),
          " of ",
          naira(cap),
          " max"
        ] })
      ] })
    ] });
  }

  // src/pages/creator/GigBoard.jsx
  function GigBoard({ go }) {
    const { db } = useStore();
    const me = useMe();
    const live = db.campaigns.filter((c) => c.status === "active");
    const connected = Object.keys(me.accounts).length > 0;
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("h1", { children: "Open gigs" }),
      /* @__PURE__ */ jsx("p", { className: "mute", children: "Post a video with the campaign hashtag, submit it, and get paid for every 1,000 verified views." }),
      !connected && /* @__PURE__ */ jsxs("div", { className: "card banner", children: [
        /* @__PURE__ */ jsx("b", { children: "Connect TikTok or Instagram first." }),
        " We need it to read your real view counts. ",
        /* @__PURE__ */ jsx("button", { className: "btn pri", onClick: () => go("profile"), children: "Connect now" })
      ] }),
      live.length === 0 ? /* @__PURE__ */ jsx(EmptyState, { title: "No live gigs right now", children: "New campaigns show up here as soon as a business funds them." }) : /* @__PURE__ */ jsx("div", { className: "gigs", children: live.map((c) => /* @__PURE__ */ jsx(
        GigCard,
        {
          campaign: c,
          business: db.businesses.find((b) => b.id === c.businessId),
          money: campaignMoney(c, db.subs),
          myEarned: db.subs.filter((s) => s.campaignId === c.id && s.creatorId === me.id).reduce((a, s) => a + s.pay, 0),
          onOpen: () => go("gig", { id: c.id })
        },
        c.id
      )) })
    ] });
  }

  // src/pages/creator/SubmitVideo.jsx
  function SubmitVideo({ campaign }) {
    const { db, submitVideo, toast } = useStore();
    const me = useMe();
    const platforms = Object.keys(me.accounts);
    const [platform, setPlatform] = useState(platforms[0] || "");
    const [posts, setPosts] = useState(null);
    const [pick, setPick] = useState(null);
    const [busy, setBusy] = useState("");
    const [err, setErr] = useState("");
    const [result, setResult] = useState(null);
    const used = new Set(db.subs.map((s) => s.postId));
    if (!platforms.length) return /* @__PURE__ */ jsxs("div", { className: "card", children: [
      /* @__PURE__ */ jsx("h3", { children: "Submit a video" }),
      /* @__PURE__ */ jsx("p", { className: "mute", children: "Connect TikTok or Instagram in your profile first." })
    ] });
    const load2 = async (p = platform) => {
      setBusy("load");
      setErr("");
      setPick(null);
      setResult(null);
      try {
        setPosts(await recentPosts(p, me.accounts[p], campaign.hashtag));
      } finally {
        setBusy("");
      }
    };
    const submit = async () => {
      setBusy("submit");
      setErr("");
      try {
        const sub = await submitVideo(campaign.id, pick);
        setResult(sub);
        setPick(null);
        toast(sub.status === "paid" ? `Verified! ${naira(sub.pay)} added to your wallet (on 7-day hold).` : sub.status === "review" ? "Video sent for manual review." : "Video flagged \u2013 no payout.", sub.status === "paid" ? "ok" : "err");
      } catch (e) {
        setErr(e.message);
      } finally {
        setBusy("");
      }
    };
    return /* @__PURE__ */ jsxs("div", { className: "card", children: [
      /* @__PURE__ */ jsx("h3", { children: "Submit a video" }),
      /* @__PURE__ */ jsxs("ol", { className: "small mute steps-list", children: [
        /* @__PURE__ */ jsxs("li", { children: [
          "Post your video on ",
          platforms.join(" or "),
          " with ",
          /* @__PURE__ */ jsx("b", { children: campaign.hashtag }),
          " in the caption."
        ] }),
        /* @__PURE__ */ jsx("li", { children: "Load your recent posts and pick it." })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "row tight", children: [
        platforms.length > 1 && /* @__PURE__ */ jsx("select", { "aria-label": "Platform", value: platform, onChange: (e) => {
          setPlatform(e.target.value);
          setPosts(null);
        }, children: platforms.map((p) => /* @__PURE__ */ jsx("option", { children: p }, p)) }),
        /* @__PURE__ */ jsx("button", { className: "btn", disabled: busy === "load", onClick: () => load2(), children: busy === "load" ? "Loading\u2026" : posts ? "Refresh posts" : `Load my ${platform} posts` })
      ] }),
      posts && /* @__PURE__ */ jsx("div", { className: "posts", role: "radiogroup", "aria-label": "Your recent posts", children: posts.map((p) => {
        const tagged = p.caption.toLowerCase().includes(campaign.hashtag.toLowerCase());
        const done = used.has(p.id);
        return /* @__PURE__ */ jsxs("button", { role: "radio", "aria-checked": pick?.id === p.id, disabled: done, className: "post" + (pick?.id === p.id ? " on" : ""), onClick: () => setPick(p), children: [
          /* @__PURE__ */ jsx("span", { className: "post-cap", children: p.caption }),
          /* @__PURE__ */ jsxs("span", { className: "small mute", children: [
            shortDate(p.postedAt),
            " \xB7 ",
            p.length,
            "s \xB7 ",
            done ? "already submitted" : tagged ? "has the hashtag" : "no hashtag"
          ] })
        ] }, p.id);
      }) }),
      err && /* @__PURE__ */ jsx("p", { className: "err", children: err }),
      pick && /* @__PURE__ */ jsx("button", { className: "btn pri wide", disabled: busy === "submit", onClick: submit, children: busy === "submit" ? "Pulling stats and checking views\u2026" : "Submit this video" }),
      result && /* @__PURE__ */ jsxs("div", { className: "result", children: [
        /* @__PURE__ */ jsxs("div", { className: "row sp", children: [
          /* @__PURE__ */ jsx("b", { children: "Check result" }),
          /* @__PURE__ */ jsx(VerdictChip, { verdict: result.check.verdict })
        ] }),
        /* @__PURE__ */ jsxs("p", { className: "small", children: [
          "Score ",
          result.check.score,
          "/100 \xB7 ",
          compact(result.stats.views),
          " views \xB7 ",
          result.status === "paid" ? `${naira(result.pay)} earned` : "no payout yet"
        ] }),
        result.status === "paid" && result.pay === 0 && /* @__PURE__ */ jsx("p", { className: "small warn-text", children: "You've reached your earning limit for this campaign, or the pool is empty." }),
        /* @__PURE__ */ jsx(Reasons, { why: result.check.why })
      ] }),
      /* @__PURE__ */ jsx("p", { className: "note", children: "Prototype: posts and stats are simulated, and about 1 in 3 videos come back with bought views so you can see the checker work." })
    ] });
  }

  // src/pages/creator/GigDetail.jsx
  function GigDetail({ go, params }) {
    const { db, toast } = useStore();
    const me = useMe();
    const [copied, setCopied] = useState(false);
    const c = db.campaigns.find((x) => x.id === params.id);
    if (!c) return /* @__PURE__ */ jsx(EmptyState, { title: "Gig not found", action: /* @__PURE__ */ jsx("button", { className: "btn pri", onClick: () => go("gigs"), children: "Back to gigs" }) });
    const b = db.businesses.find((x) => x.id === c.businessId);
    const m = campaignMoney(c, db.subs);
    const mine = db.subs.filter((s) => s.campaignId === c.id && s.creatorId === me.id);
    const earned = mine.reduce((a, s) => a + s.pay, 0);
    const cap = m.pool * c.capPct / 100;
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(c.hashtag);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } catch {
        toast("Copy failed \u2013 type the hashtag yourself", "err");
      }
    };
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("button", { className: "linkish back", onClick: () => go("gigs"), children: "\u2190 All gigs" }),
      /* @__PURE__ */ jsxs("div", { className: "mute small", children: [
        b?.name,
        b?.area ? `, ${b.area}` : ""
      ] }),
      /* @__PURE__ */ jsx("h1", { children: c.title }),
      /* @__PURE__ */ jsxs("div", { className: "split", children: [
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsxs("div", { className: "card", children: [
            /* @__PURE__ */ jsx("h3", { children: "Brief" }),
            /* @__PURE__ */ jsx("p", { children: c.brief }),
            c.materials && /* @__PURE__ */ jsxs("p", { className: "mute small", children: [
              "Materials: ",
              c.materials
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "row tight", children: [
              /* @__PURE__ */ jsx("span", { className: "mute small", children: "Put this in your caption:" }),
              /* @__PURE__ */ jsx("b", { className: "tag", children: c.hashtag }),
              /* @__PURE__ */ jsx("button", { className: "btn small-btn", onClick: copy, children: copied ? "Copied" : "Copy" })
            ] })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "card rules", children: [
            /* @__PURE__ */ jsx("h3", { children: "How you get paid" }),
            /* @__PURE__ */ jsxs("ul", { children: [
              /* @__PURE__ */ jsxs("li", { children: [
                naira(c.rate),
                " for every 1,000 verified views."
              ] }),
              /* @__PURE__ */ jsx("li", { children: "Only viewers in Nigeria count, when the platform tells us the country." }),
              /* @__PURE__ */ jsxs("li", { children: [
                "You can submit more than one video, but each must be new. You can earn up to ",
                naira(cap),
                " from this campaign."
              ] }),
              /* @__PURE__ */ jsx("li", { children: "Money waits 7 days in your wallet, then you can withdraw it to your bank." }),
              /* @__PURE__ */ jsx("li", { children: "Bought views get flagged and are never paid. Repeat cheating means a ban." })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "sticky-col", children: [
          /* @__PURE__ */ jsxs("div", { className: "card", children: [
            /* @__PURE__ */ jsx("div", { className: "mute small", children: "You've earned here" }),
            /* @__PURE__ */ jsx("div", { className: "num big", children: naira(earned) }),
            /* @__PURE__ */ jsxs("div", { className: "mute small", children: [
              "of ",
              naira(cap),
              " max \xB7 ",
              naira(m.left),
              " left in the pool"
            ] })
          ] }),
          c.status === "active" ? /* @__PURE__ */ jsx(SubmitVideo, { campaign: c }) : /* @__PURE__ */ jsxs(EmptyState, { title: "Not taking videos", children: [
            "This campaign is ",
            c.status === "finished" ? "out of money for now" : "paused",
            "."
          ] })
        ] })
      ] }),
      mine.length > 0 && /* @__PURE__ */ jsxs("section", { className: "sec", children: [
        /* @__PURE__ */ jsx("h2", { children: "Your videos for this gig" }),
        /* @__PURE__ */ jsx(VideosTable, { subs: mine, creators: db.creators, showCreator: false })
      ] })
    ] });
  }

  // src/pages/creator/MyVideos.jsx
  function MyVideos({ go }) {
    const { db } = useStore();
    const me = useMe();
    const mine = db.subs.filter((s) => s.creatorId === me.id).sort((a, b) => b.submittedAt - a.submittedAt);
    if (!mine.length) return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("h1", { children: "My videos" }),
      /* @__PURE__ */ jsx(EmptyState, { title: "No videos yet", action: /* @__PURE__ */ jsx("button", { className: "btn pri", onClick: () => go("gigs"), children: "Find a gig" }), children: "Your submitted videos and how much each earned will show up here." })
    ] });
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("h1", { children: "My videos" }),
      /* @__PURE__ */ jsxs("table", { className: "stack", children: [
        /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("th", { children: "Gig" }),
          /* @__PURE__ */ jsx("th", { children: "Posted to" }),
          /* @__PURE__ */ jsx("th", { className: "r", children: "Views" }),
          /* @__PURE__ */ jsx("th", { className: "r", children: "Score" }),
          /* @__PURE__ */ jsx("th", { children: "Status" }),
          /* @__PURE__ */ jsx("th", { className: "r", children: "Earned" })
        ] }) }),
        /* @__PURE__ */ jsx("tbody", { children: mine.map((s) => {
          const c = db.campaigns.find((x) => x.id === s.campaignId);
          return /* @__PURE__ */ jsxs("tr", { className: "click", tabIndex: 0, onClick: () => go("gig", { id: c.id }), onKeyDown: (e) => e.key === "Enter" && go("gig", { id: c.id }), children: [
            /* @__PURE__ */ jsxs("td", { children: [
              /* @__PURE__ */ jsx("b", { children: c?.title }),
              /* @__PURE__ */ jsx("div", { className: "small mute", children: shortDate(s.submittedAt) })
            ] }),
            /* @__PURE__ */ jsx("td", { children: s.platform }),
            /* @__PURE__ */ jsx("td", { className: "r", children: compact(s.stats.views) }),
            /* @__PURE__ */ jsx("td", { className: "r", children: s.check.score }),
            /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(SubChip, { sub: s }) }),
            /* @__PURE__ */ jsx("td", { className: "r", children: naira(s.pay) })
          ] }, s.id);
        }) })
      ] })
    ] });
  }

  // src/pages/creator/Wallet.jsx
  function Wallet({ go }) {
    const { db, withdraw, skipHold, toast } = useStore();
    const me = useMe();
    const w = walletFor(me.id, db.subs, db.withdrawals);
    const [busy, setBusy] = useState(false);
    const ledger = [
      ...db.subs.filter((s) => s.creatorId === me.id && s.status === "paid" && s.pay > 0).map((s) => ({
        id: s.id,
        at: s.submittedAt,
        text: db.campaigns.find((c) => c.id === s.campaignId)?.title,
        amount: s.pay,
        note: s.releaseAt > Date.now() ? `On hold until ${shortDate(s.releaseAt)}` : "Available"
      })),
      ...db.withdrawals.filter((x) => x.creatorId === me.id).map((x) => ({ id: x.id, at: x.at, text: "Withdrawal to bank", amount: -x.amount, note: x.reference }))
    ].sort((a, b) => b.at - a.at);
    const doWithdraw = async () => {
      setBusy(true);
      try {
        const amt = await withdraw();
        toast(`${naira(amt)} sent to ${me.bank.bank}.`);
      } catch (e) {
        toast(e.message, "err");
      } finally {
        setBusy(false);
      }
    };
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("h1", { children: "Wallet" }),
      /* @__PURE__ */ jsxs("div", { className: "card wallet", children: [
        /* @__PURE__ */ jsx("div", { className: "mute small", children: "Available to withdraw" }),
        /* @__PURE__ */ jsx("div", { className: "odo", children: naira(w.available) }),
        /* @__PURE__ */ jsxs("div", { className: "row tight", children: [
          me.bank ? /* @__PURE__ */ jsx("button", { className: "btn pri", disabled: busy || w.available < 100, onClick: doWithdraw, children: busy ? "Sending\u2026" : `Withdraw to ${me.bank.bank}` }) : /* @__PURE__ */ jsx("button", { className: "btn pri", onClick: () => go("profile"), children: "Add bank account to withdraw" }),
          w.held > 0 && /* @__PURE__ */ jsxs("button", { className: "btn", onClick: () => {
            skipHold();
            toast("Hold skipped \u2013 money is now available.");
          }, children: [
            "Skip ",
            HOLD_DAYS,
            "-day hold (demo)"
          ] })
        ] })
      ] }),
      /* @__PURE__ */ jsxs(StatGrid, { children: [
        /* @__PURE__ */ jsx(StatCard, { value: naira(w.held), label: w.nextRelease ? `On hold \xB7 next release ${shortDate(w.nextRelease)}` : "On hold" }),
        /* @__PURE__ */ jsx(StatCard, { value: naira(w.withdrawn), label: "Withdrawn so far" }),
        /* @__PURE__ */ jsx(StatCard, { value: naira(w.lifetime), label: "Earned all time" })
      ] }),
      /* @__PURE__ */ jsx("h2", { children: "History" }),
      ledger.length === 0 ? /* @__PURE__ */ jsx("p", { className: "mute", children: "Nothing yet." }) : /* @__PURE__ */ jsxs("table", { className: "stack", children: [
        /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("th", { children: "Date" }),
          /* @__PURE__ */ jsx("th", { children: "What" }),
          /* @__PURE__ */ jsx("th", { children: "Status" }),
          /* @__PURE__ */ jsx("th", { className: "r", children: "Amount" })
        ] }) }),
        /* @__PURE__ */ jsx("tbody", { children: ledger.map((l) => /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("td", { children: shortDate(l.at) }),
          /* @__PURE__ */ jsx("td", { children: l.text }),
          /* @__PURE__ */ jsx("td", { className: "small mute", children: l.note }),
          /* @__PURE__ */ jsxs("td", { className: "r " + (l.amount < 0 ? "" : "ok-text"), children: [
            l.amount < 0 ? "\u2212" : "+",
            naira(Math.abs(l.amount))
          ] })
        ] }, l.id)) })
      ] })
    ] });
  }

  // src/pages/admin/ReviewQueue.jsx
  function ReviewQueue() {
    const { db, decideReview, toast } = useStore();
    const queue = db.subs.filter((s) => s.status === "review");
    const flagged = db.subs.filter((s) => s.status === "flagged" || s.status === "rejected").slice(-8).reverse();
    const name = (id) => db.creators.find((c) => c.id === id)?.name;
    const camp = (id) => db.campaigns.find((c) => c.id === id);
    return /* @__PURE__ */ jsxs("div", { children: [
      /* @__PURE__ */ jsx("h1", { children: "Review queue" }),
      /* @__PURE__ */ jsx("p", { className: "mute", children: "Videos that scored between 50 and 74. Watch the video, look at the numbers, then decide." }),
      queue.length === 0 ? /* @__PURE__ */ jsx(EmptyState, { title: "All clear", children: "Nothing waiting for review." }) : /* @__PURE__ */ jsx("div", { className: "gigs", children: queue.map((s) => {
        const c = camp(s.campaignId);
        const would = payFor(c, db.subs, s.creatorId, s.check.payableViews, s.id);
        return /* @__PURE__ */ jsxs("div", { className: "card", children: [
          /* @__PURE__ */ jsxs("div", { className: "row sp", children: [
            /* @__PURE__ */ jsx("b", { children: name(s.creatorId) }),
            /* @__PURE__ */ jsxs("span", { className: "chip review", children: [
              "Score ",
              s.check.score
            ] })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "mute small", children: [
            c?.title,
            " \xB7 ",
            s.platform,
            " \xB7 ",
            shortDate(s.submittedAt)
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "mini-stats", children: [
            /* @__PURE__ */ jsxs("span", { children: [
              /* @__PURE__ */ jsx("b", { children: compact(s.stats.views) }),
              " views"
            ] }),
            /* @__PURE__ */ jsxs("span", { children: [
              /* @__PURE__ */ jsxs("b", { children: [
                round1(s.check.engagement),
                "%"
              ] }),
              " engagement"
            ] }),
            /* @__PURE__ */ jsxs("span", { children: [
              /* @__PURE__ */ jsx("b", { children: s.stats.ng == null ? "n/a" : s.stats.ng + "%" }),
              " Nigeria"
            ] }),
            /* @__PURE__ */ jsxs("span", { children: [
              /* @__PURE__ */ jsxs("b", { children: [
                s.stats.peak,
                "%"
              ] }),
              " in peak hour"
            ] })
          ] }),
          /* @__PURE__ */ jsx(Reasons, { why: s.check.why }),
          /* @__PURE__ */ jsx("a", { className: "small", href: s.url, target: "_blank", rel: "noreferrer", children: "Open video" }),
          /* @__PURE__ */ jsxs("div", { className: "row tight top-gap", children: [
            /* @__PURE__ */ jsxs("button", { className: "btn pri", onClick: () => {
              decideReview(s.id, true);
              toast(`Approved \u2013 ${naira(would)} credited (7-day hold).`);
            }, children: [
              "Approve \xB7 pay ",
              naira(would)
            ] }),
            /* @__PURE__ */ jsx("button", { className: "btn", onClick: () => {
              decideReview(s.id, false);
              toast("Rejected \u2013 no payout.", "err");
            }, children: "Reject" })
          ] })
        ] }, s.id);
      }) }),
      /* @__PURE__ */ jsxs("section", { className: "sec", children: [
        /* @__PURE__ */ jsx("h2", { children: "Recently flagged" }),
        flagged.length === 0 ? /* @__PURE__ */ jsx("p", { className: "mute", children: "None." }) : /* @__PURE__ */ jsxs("table", { className: "stack", children: [
          /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("th", { children: "Creator" }),
            /* @__PURE__ */ jsx("th", { children: "Campaign" }),
            /* @__PURE__ */ jsx("th", { className: "r", children: "Views" }),
            /* @__PURE__ */ jsx("th", { className: "r", children: "Score" }),
            /* @__PURE__ */ jsx("th", { children: "Status" })
          ] }) }),
          /* @__PURE__ */ jsx("tbody", { children: flagged.map((s) => /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("td", { children: name(s.creatorId) }),
            /* @__PURE__ */ jsx("td", { children: camp(s.campaignId)?.title }),
            /* @__PURE__ */ jsx("td", { className: "r", children: compact(s.stats.views) }),
            /* @__PURE__ */ jsx("td", { className: "r", children: s.check.score }),
            /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(SubChip, { sub: s }) })
          ] }, s.id)) })
        ] })
      ] })
    ] });
  }

  // src/pages/admin/ViewChecker.jsx
  var PRESETS = {
    "Real video": { views: 25e3, likes: 1400, comments: 110, shares: 60, ng: 86, watch: 20, length: 40, peak: 16 },
    "Bought views": { views: 9e4, likes: 300, comments: 9, shares: 4, ng: 12, watch: 3, length: 40, peak: 82 },
    Borderline: { views: 18e3, likes: 260, comments: 20, shares: 8, ng: 64, watch: 10, length: 45, peak: 38 }
  };
  var FIELDS = [
    ["views", "Views"],
    ["likes", "Likes"],
    ["comments", "Comments"],
    ["shares", "Shares"],
    ["ng", "Viewers in Nigeria (%) \u2013 blank if unknown"],
    ["peak", "Views in busiest hour (%)"],
    ["watch", "Average watch time (sec)"],
    ["length", "Video length (sec)"]
  ];
  var TONE = { verified: "ok", review: "warn", flagged: "red" };
  function ViewChecker() {
    const [s, setS] = useState(PRESETS["Real video"]);
    const [rate, setRate] = useState(100);
    const v = checkVideo({ ...s, ng: s.ng === "" ? null : s.ng });
    const set = (k) => (e) => setS({ ...s, [k]: e.target.value === "" ? "" : +e.target.value });
    return /* @__PURE__ */ jsxs("div", { className: "split", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("h1", { children: "View checker" }),
        /* @__PURE__ */ jsx("p", { className: "mute", children: "Type a video's stats or load an example to see how the system decides." }),
        /* @__PURE__ */ jsx("div", { className: "row tight chips-row", children: Object.keys(PRESETS).map((p) => /* @__PURE__ */ jsx("button", { className: "btn", onClick: () => setS(PRESETS[p]), children: p }, p)) }),
        /* @__PURE__ */ jsxs("div", { className: "g2", children: [
          FIELDS.map(([k, l]) => /* @__PURE__ */ jsx(Field, { label: l, type: "number", min: 0, value: s[k] ?? "", onChange: set(k) }, k)),
          /* @__PURE__ */ jsx(Field, { label: "Pay per 1,000 views (\u20A6)", type: "number", min: 0, value: rate, onChange: (e) => setRate(+e.target.value) })
        ] })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "sticky-col", children: /* @__PURE__ */ jsxs("div", { className: "card", children: [
        /* @__PURE__ */ jsxs("div", { className: "row sp", children: [
          /* @__PURE__ */ jsx("span", { className: "mute small", children: "Trust score" }),
          /* @__PURE__ */ jsx(VerdictChip, { verdict: v.verdict })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "odo", style: { color: `var(--${TONE[v.verdict]})` }, children: [
          v.score,
          /* @__PURE__ */ jsx("small", { children: " / 100" })
        ] }),
        /* @__PURE__ */ jsx(ProgressBar, { pct: v.score, tone: TONE[v.verdict] }),
        /* @__PURE__ */ jsx(Reasons, { why: v.why }),
        /* @__PURE__ */ jsx("table", { className: "sum", children: /* @__PURE__ */ jsxs("tbody", { children: [
          /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("td", { children: "Views that would be paid" }),
            /* @__PURE__ */ jsx("td", { className: "r", children: v.verdict === "verified" ? v.payableViews.toLocaleString("en-NG") : 0 })
          ] }),
          /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsx("td", { children: "Creator earns" }),
            /* @__PURE__ */ jsx("td", { className: "r", children: /* @__PURE__ */ jsx("b", { children: naira(v.verdict === "verified" ? v.payableViews / 1e3 * rate : 0) }) })
          ] })
        ] }) }),
        /* @__PURE__ */ jsxs("p", { className: "note", children: [
          RULES.passScore,
          "+ is paid after the hold, ",
          RULES.reviewScore,
          "\u2013",
          RULES.passScore - 1,
          " goes to manual review, below ",
          RULES.reviewScore,
          " is flagged."
        ] })
      ] }) })
    ] });
  }

  // src/App.jsx
  var ROUTES = {
    guest: { home: Landing, "business-signup": BusinessSignup, "creator-signup": CreatorSignup },
    business: { campaigns: CampaignList, "new-campaign": NewCampaign, campaign: CampaignDashboard },
    creator: { gigs: GigBoard, gig: GigDetail, "my-videos": MyVideos, wallet: Wallet, profile: Profile },
    admin: { review: ReviewQueue, checker: ViewChecker }
  };
  function App() {
    const { db } = useStore();
    const me = useMe();
    const { route, go } = useRoute("home");
    const role = db.session.role && (db.session.role === "admin" || me) ? db.session.role : "guest";
    const pages = ROUTES[role];
    const name = pages[route.name] ? route.name : Object.keys(pages)[0];
    const Page = pages[name];
    useEffect(() => {
      if (name !== route.name) go(name, route.params);
    }, [name, route.name, route.params, go]);
    return /* @__PURE__ */ jsxs(Fragment2, { children: [
      /* @__PURE__ */ jsx(TopBar, { route: { ...route, name }, go }),
      /* @__PURE__ */ jsx("main", { className: "wrap", children: /* @__PURE__ */ jsx(Page, { go, params: route.params || {} }) }),
      /* @__PURE__ */ jsx(Toast, {})
    ] });
  }

  // src/main.jsx
  createRoot(document.getElementById("root")).render(
    /* @__PURE__ */ jsx(StrictMode, { children: /* @__PURE__ */ jsx(StoreProvider, { children: /* @__PURE__ */ jsx(App, {}) }) })
  );
  new MutationObserver(() => {
    for (const td of document.querySelectorAll(".stack td:not([data-l])")) {
      let i = 0;
      let p = td;
      while (p = p.previousElementSibling) i += p.colSpan;
      td.dataset.l = td.closest("table").rows[0].cells[i]?.textContent || "";
    }
  }).observe(document.body, { childList: true, subtree: true });
})();
