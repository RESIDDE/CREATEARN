import { lengthOf } from "./nigeria";

/**
 * Advert length: how long the business's product must be in the video. The video itself can be any
 * length, so creators fit the product into what they normally make. TikTok can't tell us how long a
 * product is on screen, so whoever approves the video checks it. Kept on the campaign as `advert`
 * and `advertStart`; gigs from before this have a video length (`length`) until they're edited.
 */
/** `good` and `mind` tell the business what each choice does for it, and its catch. */
export const ADVERTS = [
  { key: "5", label: "At least 5 seconds", note: "A quick mention. Easy to fit into any video.",
    good: "It feels natural, so people are less likely to scroll past.", mind: "There's only time for one message, like your name or your price." },
  { key: "10", label: "At least 10 seconds", best: true, note: "Enough to show it and say why it's good.",
    good: "People see your product and hear why it's good, and the video can still be fun to watch.", mind: "Keep your brief to one or two points, so it doesn't feel rushed." },
  { key: "20", label: "At least 20 seconds", note: "A proper demo or review.",
    good: "There's time to show how it works, or a before and after.", mind: "It has to stay interesting. Some people may scroll away once it feels like an advert." },
  { key: "all", label: "The whole video", note: "All about your product, but it may get fewer views.",
    good: "Your product gets all the attention.", mind: "It may not gain traction. People often scroll past a video that's all advert, so it can get fewer views, and some creators may skip the gig.", risky: true },
];
export const ADVERT_STARTS = [
  { key: "start", label: "Near the start", best: true, note: "In the first 10 seconds, before people scroll away." },
  { key: "any", label: "Anywhere in the video", note: "The creator picks the best moment. Some viewers may leave before it." },
];
export const DEFAULT_ADVERT = { advert: "10", advertStart: "start" };

export const advertOf = (c) => ADVERTS.find((a) => a.key === c?.advert);
export const advertStartOf = (c) => (advertOf(c) && c.advert !== "all" ? ADVERT_STARTS.find((a) => a.key === c.advertStart) : undefined);

/** A few words for a chip or a row: "10s+ advert", or an older gig's "30–60s video". */
export function lengthChip(c) {
  const a = advertOf(c);
  if (a) return a.key === "all" ? "All about the product" : `${a.key}s+ advert`;
  return lengthOf(c?.length) ? `${lengthOf(c.length).label} video` : "";
}

/** The same as a [label, value] row, or null when the gig asks for neither. */
export function lengthRow(c) {
  const a = advertOf(c);
  if (a) return ["Advert length", [a.label, advertStartOf(c)?.key === "start" && "starting in the first 10 seconds"].filter(Boolean).join(", ")];
  return lengthOf(c?.length) ? ["Video length", lengthOf(c.length).label] : null;
}
