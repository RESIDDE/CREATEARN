import { DAY, rand, uid, wait } from "./format";
import { realTikTokPosts } from "./tiktok";

/** The apps creators can connect and post on today. */
export const PLATFORMS = ["TikTok"];
/** Shown as "Coming soon". To launch one, move it up to PLATFORMS (the database has the same rule). */
export const SOON = ["Instagram", "X"];

export const PHOTO_NO = "That's a photo post. Gigs only take videos – post a video with the hashtag and submit that.";

/** Where a campaign takes videos today. An older one that's only for an app we don't have yet keeps that app's name. */
export const campaignPlatforms = (c) => {
  const live = (c?.platforms || []).filter((p) => PLATFORMS.includes(p));
  return live.length ? live : c?.platforms?.length ? c.platforms : PLATFORMS;
};

/** False for a campaign that only wants an app that's still coming soon. */
export const onLiveApp = (c) => campaignPlatforms(c).some((p) => PLATFORMS.includes(p));

export async function connectAccount(platform, handle) {
  if (!PLATFORMS.includes(platform)) throw new Error(`${platform} is coming soon. Connect TikTok for now.`);
  await wait(800);
  const clean = (handle || "").trim().replace(/^@?/, "@");
  if (clean.length < 3) throw new Error(`Enter your ${platform} handle`);
  return {
    platform,
    handle: clean,
    connectedAt: Date.now(),
  };
}

const CAPTIONS = [
  "Weekend vibes in Abuja",
  "Trying the new suya spot in Wuse",
  "Morning routine before work",
  "My honest review of this phone",
  "Day in my life as a creator",
];

/** `realTikTok`: the creator logged in with real TikTok, so read their actual videos. */
export async function recentPosts(platform, handle, hashtag, realTikTok = false) {
  if (platform === "TikTok" && realTikTok) return realTikTokPosts();
  await wait(700);
  const posts = CAPTIONS.map((caption, i) => ({
    id: uid("post_"),
    platform,
    caption,
    postedAt: Date.now() - ((i + 2) * DAY) / 2,
    length: Math.round(rand(20, 60)),
  }));
  posts.unshift(
    {
      id: uid("post_"),
      platform,
      caption: `Walkaround at the showroom ${hashtag}`,
      postedAt: Date.now() - DAY / 6,
      length: Math.round(rand(30, 55)),
    },
    {
      id: uid("post_"),
      platform,
      caption: `Part 2 – inside the car ${hashtag}`,
      postedAt: Date.now() - DAY / 3,
      length: Math.round(rand(30, 55)),
    },
  );
  return posts.map((p) => ({
    ...p,
    url:
      platform === "TikTok"
        ? `https://www.tiktok.com/${handle}/video/${p.id.slice(5)}`
        : `https://www.instagram.com/reel/${p.id.slice(5)}`,
  }));
}

export async function fetchStats(post) {
  // Real TikTok video: views, likes, comments and shares are TikTok's own numbers. Through the
  // Business app TikTok also gives viewer country and watch time (`insights`); Login Kit doesn't,
  // so then those are left out, not invented. Nobody gets hourly views.
  if (post.real) {
    if (post.photo) throw new Error(PHOTO_NO);
    const { views, likes, comments, shares, insights: i } = post.real;
    const stats = { views, likes, comments, shares, ng: i?.ng ?? null, length: post.length, watch: i?.watch ?? null, peak: null, source: "tiktok" };
    if (i) stats.insights = i;
    return stats;
  }
  await wait(900);
  const fake = Math.random() < 0.3;
  const views = Math.round(fake ? rand(4e4, 15e4) : rand(3e3, 6e4));
  const eng = fake ? rand(0.2, 0.8) : rand(3, 8);
  return {
    views,
    likes: Math.round(((views * eng) / 100) * 0.85),
    comments: Math.round(((views * eng) / 100) * 0.1),
    shares: Math.round(((views * eng) / 100) * 0.05),
    ng: post.platform === "TikTok" ? null : Math.round(fake ? rand(8, 35) : rand(72, 96)),
    length: post.length,
    watch: Math.round(post.length * (fake ? rand(0.05, 0.12) : rand(0.35, 0.7))),
    peak: Math.round(fake ? rand(65, 90) : rand(8, 28)),
  };
}

/**
 * Read a pasted video link.
 * Returns { platform, id, handle? } or throws a message the creator can act on.
 */
export function parseVideoLink(text) {
  const raw = (text || "").trim();
  if (!raw) throw new Error("Paste the link to your video.");
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
  } catch {
    throw new Error("That doesn't look like a link. Copy it from the Share button on your video.");
  }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "tiktok.com") {
    const m = u.pathname.match(/^\/(@[\w.]+)\/(?:video|photo)\/(\d+)/);
    if (!m) throw new Error("Use the link to one TikTok video. It looks like tiktok.com/@you/video/123…");
    return { platform: "TikTok", handle: m[1], id: m[2], url: `https://www.tiktok.com/${m[1]}/video/${m[2]}` };
  }
  if (host === "vm.tiktok.com" || host === "vt.tiktok.com") return { platform: "TikTok", id: u.pathname.replace(/\//g, ""), url: `https://${host}${u.pathname}` };
  const app = { "instagram.com": "Instagram", "x.com": "X", "twitter.com": "X" }[host];
  if (SOON.includes(app)) throw new Error(`${app} is coming soon. For now, paste a TikTok link.`);
  if (host === "instagram.com") {
    const m = u.pathname.match(/^\/(?:[\w.]+\/)?(reel|reels|p|tv)\/([\w-]+)/);
    if (!m) throw new Error("Use the link to one Instagram reel or post. It looks like instagram.com/reel/Abc123…");
    return { platform: "Instagram", id: m[2], url: `https://www.instagram.com/reel/${m[2]}` };
  }
  throw new Error("Only TikTok links work here.");
}

/**
 * Look up a pasted video on the creator's own connected account.
 * Prototype: simulated. The real app asks TikTok's Display API (video/query with the video id)
 * or Instagram's Graph API for the creator's media, which only returns videos they own,
 * so a link to somebody else's video is turned down.
 */
export async function postFromLink(link, accounts, hashtag, realTikTok = false) {
  const p = parseVideoLink(link);
  const mine = accounts?.[p.platform];
  if (!mine) throw new Error(`Connect your ${p.platform} account in your profile first, so we can check the video is yours.`);
  if (p.platform === "TikTok" && realTikTok) {
    // Look the video up among the creator's own recent videos, so nobody can submit someone else's.
    if (!/^\d+$/.test(p.id)) throw new Error("Use the full video link (tiktok.com/@you/video/123…). Open the video in a browser and copy the address.");
    const found = (await realTikTokPosts()).find((x) => x.videoId === p.id);
    if (!found) throw new Error("That video isn't one of the recent videos on your connected TikTok account. You can only submit your own videos.");
    if (found.photo) throw new Error(PHOTO_NO);
    return found;
  }
  if (p.handle && p.handle.toLowerCase() !== mine.toLowerCase())
    throw new Error(`That video is from ${p.handle}, but your connected ${p.platform} account is ${mine}. You can only submit your own videos.`);
  await wait(800);
  return {
    id: "post_" + p.id,
    platform: p.platform,
    url: p.url,
    caption: `New video for the campaign ${hashtag}`,
    postedAt: Date.now() - DAY / 8,
    length: Math.round(rand(20, 55)),
  };
}
