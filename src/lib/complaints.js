/**
 * What creators and businesses can write to the team about. The first ones are the problems that come
 * up most; "other" is for anything else.
 *   [kind, what they pick, what to ask them for, something that may already answer it, what it's about]
 * `about` lets them point at one of their own videos or campaigns.
 */
const OTHER = ["other", "Something else", "Tell us what's wrong"];
export const COMPLAINTS = {
  creator: [
    ["pay", "My views or pay look wrong", "What did you expect to see?", "We count views for 7 days after you send a video in. The pay is final after that.", "video"],
    ["declined", "My video was declined unfairly", "Why do you think it follows the brief?", "If a business declined it less than 7 days ago, you can also press “Ask for a review” on My videos.", "video"],
    ["flagged", "My video was flagged for fake views", "Tell us where your views came from", "You can see the reasons next to the video on My videos.", "video"],
    ["withdraw", "My withdrawal hasn't arrived", "When did you withdraw, and how much?", "Check that the bank details on your Profile are right."],
    ["bank", "I can't add or change my bank details", "What happens when you try?"],
    ["tiktok", "I can't connect my TikTok", "What happens when you try?"],
    ["submit", "I can't submit my video", "Paste the video's link, and tell us what happens", "", "gig"],
    ["gigs", "I'm not seeing gigs", "Which state are you in?", "Businesses choose which states see their gigs. Check that the state on your Profile is right."],
    ["business", "I have a problem with a business", "What happened?", "", "gig"],
    ["account", "My account is restricted or suspended", "Anything you'd like us to know"],
    OTHER,
  ],
  business: [
    ["payment", "I paid, but it's not in my wallet", "How much did you pay, and when? Add the reference if you have it"],
    ["refund", "I want my money back", "How much, and why?", "When a campaign is ended early, the money it hasn't used goes back to your wallet.", "campaign"],
    ["novideos", "Creators aren't posting for my campaign", "What have you tried?", "A higher pay rate or a shorter brief often helps.", "campaign"],
    ["brief", "A video doesn't follow my brief", "What's missing or wrong?", "If it's still waiting for you, you can decline it from your campaign within 24 hours.", "video"],
    ["views", "A video's views look fake", "What makes you think so?", "We check every video before it's paid, and you don't pay for views that fail.", "video"],
    ["creator", "I have a problem with a creator", "What happened?", "", "video"],
    ["campaign", "I need to change or stop a campaign", "What would you like to change?", "You can pause a campaign yourself from its page.", "campaign"],
    ["account", "My account is suspended", "Anything you'd like us to know"],
    OTHER,
  ],
};

/** Everything kept in one complaint, ready to show. `messages` oldest first. */
export const unread = (c) => c.messages.some((m) => m.fromTeam && m.at > c.seenAt);
export const unreadCount = (db) => db.complaints.filter(unread).length;
export const stateOf = (c) => (c.closedAt ? "resolved" : c.answeredAt ? "answered" : "waiting");
