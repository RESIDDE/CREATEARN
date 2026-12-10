import { DAY } from "../lib/format";
import { HOLD_DAYS, payFor } from "../lib/payouts";
import { checkVideo } from "../lib/fraudCheck";

// Live gigs from businesses other than car dealers, so the demo shows the range.
const EXTRA_CAMPAIGNS = [
  { id: "c4", platforms: ["TikTok"], businessId: "b3", title: "Jollof Friday lunch rush", brief: "Order the Friday jollof combo, show the portion and your first bite. Mention Mama Put Kitchen, Garki.", materials: "Menu, logo", hashtag: "#MamaPutFriday", rate: 200, fee: 20, capPct: 20, funded: 3e5, status: "active", daysAgo: 3 },
  { id: "c5", platforms: ["Instagram"], businessId: "b4", title: "Bridal glam, before and after", brief: "Film a before-and-after of any glam session at the studio. Tag the stylist and say where we are.", materials: "Price list, booking link", hashtag: "#GlowLabGlam", rate: 200, fee: 20, capPct: 20, funded: 25e4, status: "active", daysAgo: 5 },
  { id: "c6", platforms: ["Instagram"], businessId: "b5", title: "New-season Ankara drop", brief: "Try on two pieces from the new collection and style them your way. Show the shop sign at the end.", materials: "Lookbook, logo", hashtag: "#AnkaraHouseDrop", rate: 200, fee: 20, capPct: 20, funded: 4e5, status: "active", daysAgo: 2 },
  { id: "c7", platforms: ["TikTok"], businessId: "b6", title: "Unboxing this week's arrivals", brief: "Unbox any phone from this week's arrivals in store and give one honest first impression.", materials: "Stock list, logo", hashtag: "#GadgetCornerUnbox", rate: 200, fee: 20, capPct: 20, funded: 35e4, status: "active", daysAgo: 1 },
];

export function buildSample() {
  const now = Date.now();
  const businesses = [
    {
      id: "b1",
      category: "cars",
      name: "Redline Autos",
      area: "Wuse 2, Abuja",
      email: "sales@redline.example",
      phone: "0803 000 0001",
    },
    {
      id: "b2",
      category: "cars",
      name: "Cedar Motors",
      area: "Jabi, Abuja",
      email: "hello@cedar.example",
      phone: "0803 000 0002",
    },
    { id: "b3", category: "food", name: "Mama Put Kitchen", area: "Garki, Abuja", email: "hello@mamaput.example", phone: "0803 000 0003" },
    { id: "b4", category: "beauty", name: "Glow Lab Studio", area: "Lekki, Lagos", email: "book@glowlab.example", phone: "0803 000 0004" },
    { id: "b5", category: "fashion", name: "Ankara House", area: "Wuse 2, Abuja", email: "shop@ankarahouse.example", phone: "0803 000 0005" },
    { id: "b6", category: "tech", name: "Gadget Corner", area: "Ikeja, Lagos", email: "sales@gadgetcorner.example", phone: "0803 000 0006" },
  ];
  const bank = (name) => ({
    bank: "GTBank",
    accountNumber: "0123456789",
    accountName: name.toUpperCase(),
  });
  const creators = [
    {
      id: "cr1",
      name: "Chiamaka Obi",
      email: "chiamaka@example.com",
      city: "Abuja",
      phone: "0810 000 0001",
      accounts: {
        TikTok: "@chiamakaonwheels",
        Instagram: "@chiamakaonwheels",
      },
      bank: bank("Chiamaka Obi"),
    },
    {
      id: "cr2",
      name: "Tunde Bakare",
      email: "tunde@example.com",
      city: "Abuja",
      phone: "0810 000 0002",
      accounts: {
        TikTok: "@tundedrives",
      },
      bank: bank("Tunde Bakare"),
    },
    {
      id: "cr3",
      name: "Musa Ibrahim",
      email: "musa@example.com",
      city: "Kaduna",
      phone: "0810 000 0003",
      accounts: {
        Instagram: "@musa.motors",
      },
      bank: null,
    },
    {
      id: "cr4",
      name: "Blessing Eze",
      email: "blessing@example.com",
      city: "Abuja",
      phone: "0810 000 0004",
      accounts: {
        TikTok: "@blessingreviews",
      },
      bank: bank("Blessing Eze"),
    },
    {
      id: "cr5",
      name: "Ifeanyi Kalu",
      email: "ifeanyi@example.com",
      city: "Abuja",
      phone: "0810 000 0005",
      accounts: {
        TikTok: "@ifeanyi.auto",
      },
      bank: bank("Ifeanyi Kalu"),
    },
    {
      id: "cr6",
      name: "Halima Sani",
      email: "halima@example.com",
      city: "Abuja",
      phone: "0810 000 0006",
      accounts: {
        Instagram: "@halimadrives",
      },
      bank: bank("Halima Sani"),
    },
  ];
  const campaigns = [
    {
      id: "c1",
      platforms: ["TikTok", "Instagram"],
      businessId: "b1",
      title: "2021 Lexus RX 350 walkaround",
      brief: "Show the interior, the boot and the price tag. Mention Redline Autos, Wuse 2.",
      materials: "Logo, price list, showroom address",
      hashtag: "#RedlineWuse2",
      rate: 200,
      fee: 20,
      capPct: 20,
      funded: 15e5,
      status: "active",
      createdAt: now - 12 * DAY,
    },
    {
      id: "c2",
      platforms: ["TikTok"],
      businessId: "b1",
      title: "Foreign-used SUVs under ₦30m",
      brief: "Pick any three SUVs on the lot and compare them in under 60 seconds.",
      materials: "Stock list",
      hashtag: "#RedlineSUVs",
      rate: 200,
      fee: 20,
      capPct: 20,
      funded: 0,
      status: "draft",
      createdAt: now - 1 * DAY,
    },
    {
      id: "c3",
      platforms: ["TikTok", "Instagram"],
      businessId: "b2",
      title: "Test-drive the 2020 Toyota Camry",
      brief: "Film a short test drive around Jabi Lake. End with “Cedar Motors, Jabi”.",
      materials: "Logo, booking number",
      hashtag: "#CedarJabi",
      rate: 200,
      fee: 20,
      capPct: 20,
      funded: 8e5,
      status: "active",
      createdAt: now - 8 * DAY,
    },
    ...EXTRA_CAMPAIGNS.map((c) => ({ ...c, createdAt: now - c.daysAgo * DAY })),
  ];
  const raw = [
    [
      "c1",
      "cr2",
      "TikTok",
      10,
      {
        views: 48200,
        likes: 3100,
        comments: 210,
        shares: 160,
        ng: null,
        watch: 21,
        length: 45,
        peak: 18,
      },
    ],
    [
      "c1",
      "cr1",
      "Instagram",
      9,
      {
        views: 31500,
        likes: 1900,
        comments: 140,
        shares: 90,
        ng: 88,
        watch: 19,
        length: 40,
        peak: 22,
      },
    ],
    [
      "c1",
      "cr3",
      "Instagram",
      6,
      {
        views: 92e3,
        likes: 310,
        comments: 12,
        shares: 5,
        ng: 14,
        watch: 3,
        length: 38,
        peak: 81,
      },
    ],
    [
      "c1",
      "cr4",
      "TikTok",
      3,
      {
        views: 15800,
        likes: 200,
        comments: 20,
        shares: 10,
        ng: null,
        watch: 9,
        length: 50,
        peak: 41,
      },
    ],
    [
      "c1",
      "cr1",
      "TikTok",
      2,
      {
        views: 21700,
        likes: 1500,
        comments: 88,
        shares: 41,
        ng: null,
        watch: 22,
        length: 48,
        peak: 19,
      },
    ],
    [
      "c3",
      "cr5",
      "TikTok",
      7,
      {
        views: 22400,
        likes: 1500,
        comments: 95,
        shares: 60,
        ng: null,
        watch: 24,
        length: 42,
        peak: 15,
      },
    ],
    [
      "c3",
      "cr6",
      "Instagram",
      5,
      {
        views: 12900,
        likes: 880,
        comments: 66,
        shares: 30,
        ng: 91,
        watch: 16,
        length: 35,
        peak: 20,
      },
    ],
    [
      "c3",
      "cr3",
      "Instagram",
      4,
      {
        views: 61e3,
        likes: 150,
        comments: 4,
        shares: 2,
        ng: 22,
        watch: 4,
        length: 40,
        peak: 76,
      },
    ],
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
      releaseAt: submittedAt + HOLD_DAYS * DAY,
    };
    if (sub.status === "paid") sub.pay = payFor(c, subs, creatorId, check.payableViews);
    subs.push(sub);
  });
  const fundings = [
    {
      id: "f1",
      campaignId: "c1",
      amount: 15e5,
      at: now - 12 * DAY,
      reference: "PSK_sample1",
      source: "wallet",
    },
    {
      id: "f2",
      campaignId: "c3",
      amount: 8e5,
      at: now - 8 * DAY,
      reference: "PSK_sample2",
      source: "wallet",
    },
    ...EXTRA_CAMPAIGNS.map((c, i) => ({ id: "f" + (i + 3), campaignId: c.id, amount: c.funded, at: now - c.daysAgo * DAY, reference: "PSK_sample" + (i + 3) })),
  ];
  // Money paid into business wallets with Paystack (before it is moved into campaigns).
  const topups = [
    { id: "t1", businessId: "b1", amount: 25e5, at: now - 14 * DAY, reference: "PSK_wallet1" },
    { id: "t2", businessId: "b1", amount: 5e5, at: now - 3 * DAY, reference: "PSK_wallet2" },
    { id: "t3", businessId: "b2", amount: 1e6, at: now - 9 * DAY, reference: "PSK_wallet3" },
  ];
  const withdrawals = [
    {
      id: "w1",
      creatorId: "cr1",
      amount: 1500,
      at: now - 1 * DAY,
      reference: "TRF_sample1",
    },
  ];
  return {
    businesses,
    creators,
    campaigns,
    subs,
    fundings,
    topups,
    withdrawals,
    session: {
      role: null,
      id: null,
    },
  };
}
