import { DAY } from "../lib/format";
import { HOLD_DAYS, payFor } from "../lib/payouts";
import { checkVideo } from "../lib/fraudCheck";

// Live gigs from businesses other than car dealers, so the demo shows the range of businesses and
// pay rates (₦200–₦1,500 per 1,000 views).
const EXTRA_CAMPAIGNS = [
  { id: "c4", platforms: ["TikTok"], businessId: "b3", title: "Jollof Friday lunch rush", brief: "Order the Friday jollof combo, show the portion and your first bite. Mention Mama Put Kitchen, Garki.", materials: "Menu, logo", hashtag: "#MamaPutFriday", rate: 300, fee: 20, capPct: 20, funded: 3e5, status: "active", daysAgo: 3 },
  { id: "c5", platforms: ["Instagram"], businessId: "b4", title: "Bridal glam, before and after", brief: "Film a before-and-after of any glam session at the studio. Tag the stylist and say where we are.", materials: "Price list, booking link", hashtag: "#GlowLabGlam", rate: 450, fee: 20, capPct: 20, funded: 25e4, status: "active", daysAgo: 5 },
  { id: "c6", platforms: ["Instagram"], businessId: "b5", title: "New-season Ankara drop", brief: "Try on two pieces from the new collection and style them your way. Show the shop sign at the end.", materials: "Lookbook, logo", hashtag: "#AnkaraHouseDrop", rate: 1500, fee: 20, capPct: 20, funded: 4e5, status: "active", daysAgo: 2 },
  { id: "c7", platforms: ["TikTok"], businessId: "b6", title: "Unboxing this week's arrivals", brief: "Unbox any phone from this week's arrivals in store and give one honest first impression.", materials: "Stock list, logo", hashtag: "#GadgetCornerUnbox", rate: 600, fee: 20, capPct: 20, funded: 35e4, status: "active", daysAgo: 1 },
];

/* ---------- Sample brand kits: what each business gives creators ---------- */
const svgUrl = (svg) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
/** A square logo: the business's initial on its colour. */
const logo = (id, letter, bg, fg = "#fff") => ({
  id: id + "-logo",
  kind: "logo",
  name: "logo.svg",
  type: "image/svg+xml",
  url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="44" fill="${bg}"/><text x="100" y="128" font-family="Arial, sans-serif" font-size="96" font-weight="700" text-anchor="middle" fill="${fg}">${letter}</text></svg>`),
});
/** A placeholder photo: a soft gradient with a caption, standing in for the shop's real pictures. */
const photo = (id, n, caption, a, b) => ({
  id: `${id}-photo${n}`,
  kind: "photo",
  name: caption.toLowerCase().replace(/\W+/g, "-") + ".svg",
  type: "image/svg+xml",
  url: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><text x="24" y="270" font-family="Arial, sans-serif" font-size="26" font-weight="700" fill="#fff">${caption}</text></svg>`),
});
/** A price list as a small text file creators can download. */
const priceList = (id, lines) => ({
  id: id + "-prices",
  kind: "pricelist",
  name: "price-list.txt",
  type: "text/plain",
  url: "data:text/plain;charset=utf-8," + encodeURIComponent(lines.join("\n")),
});

const KITS = {
  c1: {
    adRights: true,
    length: "30-60",
    points: ["Show the price tag on the windscreen", "Open the boot and show the space", "Say “Redline Autos, Wuse 2” at the end"],
    tagHandles: { TikTok: "@redlineautos", Instagram: "@redlineautos" },
    address: "Plot 12, Aminu Kano Crescent, Wuse 2, Abuja",
    whatsapp: "0803 000 0001",
    links: ["redlineautos.example/lexus-rx350"],
    assets: [logo("c1", "R", "#c8102e"), photo("c1", 1, "Lexus RX 350 – front", "#1d2b44", "#8a9bb8"), photo("c1", 2, "Showroom, Wuse 2", "#3a2a1a", "#c9a46b"), priceList("c1", ["Redline Autos – price list", "2021 Lexus RX 350: ₦62,500,000", "2019 Lexus RX 350: ₦48,000,000", "Registration and plates: included"])],
  },
  c2: {
    length: "30-60",
    points: ["Compare three SUVs side by side", "Mention each price", "End at the Redline sign"],
    tagHandles: { TikTok: "@redlineautos" },
    address: "Plot 12, Aminu Kano Crescent, Wuse 2, Abuja",
    whatsapp: "0803 000 0001",
    links: [],
    assets: [logo("c2", "R", "#c8102e"), priceList("c2", ["Redline Autos – SUVs under ₦30m", "2016 Toyota RAV4: ₦19,500,000", "2017 Honda CR-V: ₦23,000,000", "2015 Lexus GX 460: ₦29,000,000"])],
  },
  c3: {
    length: "30-60",
    points: ["Drive around Jabi Lake", "Show the dashboard and the back seat", "End with “Cedar Motors, Jabi”"],
    tagHandles: { TikTok: "@cedarmotors", Instagram: "@cedarmotors.ng" },
    address: "Jabi Lake Mall car park, Jabi, Abuja",
    whatsapp: "0803 000 0002",
    links: ["cedarmotors.example/book-a-test-drive"],
    assets: [logo("c3", "C", "#0f5132"), photo("c3", 1, "2020 Toyota Camry", "#202020", "#9aa3a8")],
  },
  c4: {
    length: "15-30",
    points: ["Show the full jollof combo before the first bite", "Say the price: ₦3,500", "Mention “Mama Put Kitchen, Garki”"],
    tagHandles: { TikTok: "@mamaputkitchen" },
    address: "Shop 7, Garki Area 11 Market, Abuja",
    whatsapp: "0803 000 0003",
    links: ["chowdeck.example/mamaput"],
    assets: [logo("c4", "M", "#e85d04"), photo("c4", 1, "Friday jollof combo", "#7a1f00", "#f4a259"), photo("c4", 2, "Our kitchen", "#3d2b1f", "#d9a066"), priceList("c4", ["Mama Put Kitchen – Friday menu", "Jollof combo (rice, chicken, plantain): ₦3,500", "Jollof and turkey: ₦4,500", "Zobo (50cl): ₦700"])],
  },
  c5: {
    length: "30-60",
    points: ["Show the before and the after", "Tag the stylist by name", "Say “Glow Lab Studio, Lekki”"],
    tagHandles: { Instagram: "@glowlab.studio" },
    collab: true,
    address: "14 Admiralty Way, Lekki Phase 1, Lagos",
    whatsapp: "0803 000 0004",
    links: ["glowlab.example/book"],
    assets: [logo("c5", "G", "#d63384"), photo("c5", 1, "Bridal glam", "#5a1846", "#f2a7c6"), priceList("c5", ["Glow Lab Studio – prices", "Bridal glam: ₦85,000", "Bridal trial: ₦30,000", "Owambe glam: ₦25,000"])],
  },
  c6: {
    adRights: true,
    length: "15-30",
    points: ["Try on two pieces from the new collection", "Say the price of one piece", "Show the shop sign at the end"],
    tagHandles: { Instagram: "@ankarahouse" },
    collab: true,
    address: "Banex Plaza, Shop B12, Wuse 2, Abuja",
    whatsapp: "0803 000 0005",
    links: ["ankarahouse.example/new-season"],
    assets: [logo("c6", "A", "#6f42c1"), photo("c6", 1, "New-season lookbook", "#2b1055", "#e0a526"), photo("c6", 2, "Shop front, Banex", "#1e3a2f", "#d4a373")],
  },
  c7: {
    length: "15-30",
    points: ["Unbox on camera, no cuts before the phone is on", "Give one honest first impression", "Say “Gadget Corner, Ikeja”"],
    tagHandles: { TikTok: "@gadgetcorner" },
    address: "Computer Village, 5 Otigba Street, Ikeja, Lagos",
    whatsapp: "0803 000 0006",
    links: ["gadgetcorner.example/arrivals"],
    assets: [logo("c7", "G", "#0d6efd"), photo("c7", 1, "This week's arrivals", "#0b1d3a", "#5aa9e6"), priceList("c7", ["Gadget Corner – this week", "iPhone 13 (UK used): ₦610,000", "Samsung A55: ₦465,000", "Tecno Camon 30: ₦295,000"])],
  },
};

/** Sample TikTok numbers, shaped like what the real TikTok login saves. */
function sampleTikTok(now, { name, followers, following, likes, views, like = 0.06, comment = 0.02, share = 0.006, history = [] }) {
  return {
    tiktok: {
      name,
      verified: false,
      followers,
      following,
      likes,
      videoCount: views.length + 14,
      videos: views.map((v, i) => ({
        id: `${name}-${i}`,
        title: `Sample video ${i + 1}`,
        views: v,
        likes: Math.round(v * like),
        comments: Math.round(v * like * comment),
        shares: Math.round(v * share),
        postedAt: now - (i * 3 + 3) * DAY,
      })),
      syncedAt: now - DAY,
      sample: true,
    },
    tiktokHistory: history.map(([daysAgo, f]) => ({ at: now - daysAgo * DAY, followers: f })),
  };
}

export function sampleCreatorTikTok(now = Date.now()) {
  return {
    cr1: sampleTikTok(now, { name: "chiamakaonwheels", followers: 18400, following: 310, likes: 412000, views: [21700, 14200, 9800, 25100, 12400, 17600] }),
    cr2: sampleTikTok(now, { name: "tundedrives", followers: 9800, following: 520, likes: 151000, views: [48200, 6100, 4900, 7300, 5200, 8800] }),
    // Bought followers: huge following that never watches, likes with no comments, a sudden jump.
    cr4: sampleTikTok(now, {
      name: "blessingreviews",
      followers: 86000,
      following: 7900,
      likes: 31000,
      views: [15800, 420, 610, 380, 540, 700, 460],
      like: 0.11,
      comment: 0.001,
      history: [
        [20, 30500],
        [15, 31200],
        [10, 86000],
      ],
    }),
    // Borderline: a lot of followers for the views.
    cr5: sampleTikTok(now, { name: "ifeanyi.auto", followers: 41000, following: 380, likes: 18000, views: [22400, 1100, 900, 1300, 1000, 1500] }),
  };
}

/**
 * Sample videos still waiting for the business to approve them. The last one is past the 7 days,
 * so it's with the Createarn team. Also added to saved data from before approvals existed.
 */
export function sampleAwaiting(now = Date.now()) {
  return [
    ["sa1", "c1", "cr5", "TikTok", 1, "@ifeanyi.auto", true, "Full walkaround of the 2021 RX 350, price included #RedlineWuse2", { views: 18600, likes: 1240, comments: 82, shares: 47, ng: null, watch: 20, length: 41, peak: 17 }],
    ["sa2", "c1", "cr6", "Instagram", 3, "@halimadrives", false, "Is this the cleanest Lexus in Abuja? #RedlineWuse2", { views: 9400, likes: 610, comments: 44, shares: 21, ng: 89, watch: 17, length: 36, peak: 21 }],
    ["sa3", "c3", "cr2", "TikTok", 9, "@tundedrives", false, "Round Jabi Lake in the 2020 Camry #CedarJabi", { views: 12300, likes: 790, comments: 51, shares: 30, ng: null, watch: 19, length: 44, peak: 16 }],
  ].map(([id, campaignId, creatorId, platform, daysAgo, handle, adsOk, caption, stats]) => ({
    id,
    campaignId,
    creatorId,
    platform,
    postId: "sample-" + id,
    url: `https://example.com/${handle.slice(1)}/${id}`,
    caption,
    stats,
    check: null,
    submittedAt: now - daysAgo * DAY,
    pay: 0,
    status: "awaiting",
    releaseAt: null,
    adsOk,
  }));
}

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
  const tt = sampleCreatorTikTok(now);
  creators.forEach((c, i) => {
    if (tt[c.id]) creators[i] = { ...c, ...tt[c.id] };
  });
  const campaigns = [
    {
      id: "c1",
      platforms: ["TikTok", "Instagram"],
      businessId: "b1",
      title: "2021 Lexus RX 350 walkaround",
      brief: "Show the interior, the boot and the price tag. Mention Redline Autos, Wuse 2.",
      materials: "Logo, price list, showroom address",
      hashtag: "#RedlineWuse2",
      rate: 1000,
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
      rate: 800,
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
      rate: 750,
      fee: 20,
      capPct: 20,
      funded: 8e5,
      status: "active",
      createdAt: now - 8 * DAY,
    },
    ...EXTRA_CAMPAIGNS.map((c) => ({ ...c, createdAt: now - c.daysAgo * DAY })),
  ].map((c) => ({ ...c, ...KITS[c.id] })); // every sample gig comes with a full brand kit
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
    // Passes the 20% limit on the Ankara gig: the extra views are bonus views for the business.
    [
      "c6",
      "cr1",
      "Instagram",
      1,
      {
        views: 64e3,
        likes: 4100,
        comments: 290,
        shares: 170,
        ng: 90,
        watch: 20,
        length: 40,
        peak: 18,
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
  subs.push(...sampleAwaiting(now));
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
