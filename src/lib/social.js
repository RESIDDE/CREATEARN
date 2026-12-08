import { DAY, rand, uid, wait } from "./format";

export const PLATFORMS = ["TikTok", "Instagram"];

/** Where a campaign wants videos posted. Campaigns made before this setting accept both. */
export const campaignPlatforms = (c) => (c?.platforms?.length ? c.platforms : PLATFORMS);

export async function connectAccount(platform, handle) {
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

export async function recentPosts(platform, handle, hashtag) {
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
