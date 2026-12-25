/**
 * Who can join a gig, and how many videos each creator can send. The business picks both; the
 * database checks them when a video is sent (migration who_can_join), with the follower count the
 * server read from TikTok. Kept on the campaign as `minFollowers` and `maxVideos`; none means anyone,
 * any number.
 */
const n = (v) => v.toLocaleString("en-NG");

const FOLLOWER_NOTE = {
  good: "Creators with an audience are more likely to bring steady views.",
  mind: "Fewer creators can join, so you may get fewer videos. Followers don't prove views are real, so we still check every video.",
};
export const FOLLOWERS = [
  { key: 0, label: "Anyone", best: true, note: "New and small creators too.", good: "The most creators can join, so you get the most videos.", mind: "Some will be new accounts with few views. You only pay for the views they get." },
  { key: 1000, label: "1,000+ followers", note: "Leaves out brand-new accounts.", ...FOLLOWER_NOTE },
  { key: 5000, label: "5,000+ followers", note: "Creators who post regularly.", ...FOLLOWER_NOTE },
  { key: 10000, label: "10,000+ followers", note: "Creators with an audience.", ...FOLLOWER_NOTE },
  { key: 20000, label: "20,000+ followers", note: "Bigger creators.", ...FOLLOWER_NOTE },
  { key: 50000, label: "50,000+ followers", note: "Only big creators.", good: FOLLOWER_NOTE.good, mind: "Very few creators can join, and they may expect higher pay. You could get no videos at all.", risky: true },
];
export const VIDEO_LIMITS = [
  { key: 0, label: "No limit", best: true, note: "As many as they like." },
  { key: 2, label: "2 videos", note: "One, and a second try." },
  { key: 3, label: "3 videos", note: "A few ideas each." },
  { key: 5, label: "5 videos", note: "Room to try more." },
  { key: 10, label: "10 videos", note: "Plenty of room." },
];

/** "10,000+ followers", or "" when anyone can join. */
export const followersText = (c) => (c?.minFollowers > 0 ? `${n(c.minFollowers)}+ followers` : "");
/** "Up to 3 videos each", or "" when there's no limit. */
export const videosText = (c) => (c?.maxVideos > 0 ? `Up to ${c.maxVideos} videos each` : "");

/** On a live gig creators may already be filming, so both can only become easier. The database agrees. */
export const canChangeFollowers = (old, v) => v <= (old.minFollowers || 0);
export const canChangeVideos = (old, v) => !v || (old.maxVideos > 0 && v >= old.maxVideos);

/**
 * Why this creator can't send a video to the gig, or null when they can: { why, title, text, short }.
 * It uses the follower count last shown on their profile, so an old one can be checked again.
 */
export function joinBlock(c, me, subs) {
  if (c.minFollowers > 0) {
    const need = followersText(c);
    if (!me?.tiktok) return { why: "connect", short: `For ${need}`, title: `For creators with ${need}`, text: "Connect your TikTok so we can check your followers." };
    const has = me.tiktok.followers;
    if (has != null && has < c.minFollowers)
      return { why: "followers", short: `For ${need}`, title: `For creators with ${need}`, text: `You have ${n(has)} on TikTok. You can join gigs like this once you reach ${n(c.minFollowers)}.` };
  }
  if (c.maxVideos > 0) {
    const sent = subs.filter((s) => s.campaignId === c.id && s.creatorId === me?.id).length;
    if (sent >= c.maxVideos) return { why: "videos", short: "You've sent all your videos", title: "You've sent all your videos", text: `This gig takes up to ${c.maxVideos} videos from each creator, and you've sent ${sent}. The ones that are approved keep earning as normal.` };
  }
  return null;
}
