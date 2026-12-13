import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DAY, uid } from "../lib/format";
import { DEFAULT_CAP, DEFAULT_FEE, bizWallet, budgetMoney, clampRate, campaignMoney, payFor, releaseDate, settingsOf, walletFor } from "../lib/payouts";
import { buildSample, sampleAwaiting, sampleCreatorTikTok } from "../data/sample";
import { checkVideo } from "../lib/fraudCheck";
import { checkout, resolveAccount, transfer } from "../lib/paystack";
import { campaignPlatforms, connectAccount, fetchStats } from "../lib/social";
import { awaitingApproval, isOverdue } from "../lib/approvals";
import { ROLES, adminDefaults, can } from "../lib/adminRoles";

// Kept from the old name (Mileage) so saved data still loads.
const KEY = "mileage-app-v1";

const Store = createContext(null);

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.campaigns) {
      // Older saves predate creator emails; copy them over from the sample creators.
      const sample = buildSample();
      saved.creators = saved.creators.map((c) => c.email ? c : { ...c, email: sample.creators.find((x) => x.id === c.id)?.email });
      // ...and the extra sample businesses and gigs added later.
      for (const k of ["businesses", "campaigns", "fundings"]) {
        const have = new Set(saved[k].map((x) => x.id));
        saved[k] = [...saved[k], ...sample[k].filter((x) => !have.has(x.id))];
      }
      // ...and business wallets (top-ups), which came later too.
      if (!saved.topups) {
        saved.topups = sample.topups;
        saved.fundings = saved.fundings.map((f) => (f.source ? f : { ...f, source: sample.fundings.find((x) => x.id === f.id)?.source }));
      }
      // ...and the category of each sample business.
      saved.businesses = saved.businesses.map((b) => (b.category ? b : { ...b, category: sample.businesses.find((x) => x.id === b.id)?.category }));
      // ...and the platform each sample gig wants.
      saved.campaigns = saved.campaigns.map((c) => c.platforms ? c : { ...c, platforms: sample.campaigns.find((x) => x.id === c.id)?.platforms });
      // (Rates are now chosen per campaign, ₦200–₦1,500, so the old one-off "move everyone to ₦200" step is gone.)
      // ...and sample TikTok numbers for the sample creators, for the account check.
      if (!saved.sampleTikTok) {
        const tt = sampleCreatorTikTok();
        saved.creators = saved.creators.map((c) => (tt[c.id] && !c.tiktok ? { ...c, ...tt[c.id] } : c));
        saved.sampleTikTok = true;
      }
      // Sample gigs now have ₦200–₦1,500 rates, full brand kits and a bonus-views video. It's test data,
      // so start the sample over once (the admin team and audit log are kept).
      if (saved.sampleVersion !== 3) {
        const keep = { team: saved.team, adminAs: saved.adminAs, audit: saved.audit, settings: saved.settings };
        return { ...buildSample(), ...adminDefaults(), ...Object.fromEntries(Object.entries(keep).filter(([, v]) => v != null)), sampleVersion: 3 };
      }
      // ...and the videos waiting for a business to approve them, with the ad-reuse setting.
      const haveSubs = new Set(saved.subs.map((s) => s.id));
      saved.subs = [...saved.subs, ...sampleAwaiting().filter((s) => !haveSubs.has(s.id))];
      saved.campaigns = saved.campaigns.map((c) => (c.adRights == null ? { ...c, adRights: !!sample.campaigns.find((x) => x.id === c.id)?.adRights } : c));
      // ...and the admin team and audit log.
      const ad = adminDefaults();
      for (const k of Object.keys(ad)) if (saved[k] == null) saved[k] = ad[k];
      return saved;
    }
  } catch {}
  return { ...buildSample(), ...adminDefaults(), sampleVersion: 3 };
}

const naira = (n) => "₦" + Math.round(Math.abs(n)).toLocaleString("en-NG");

/**
 * Run the view check on an approved video and pay it if it passes. Nothing is checked or paid
 * before the business (or, after 7 days, Createarn's team) approves it.
 */
function settle(d, s) {
  const c = d.campaigns.find((x) => x.id === s.campaignId);
  const check = checkVideo(s.stats);
  // A restricted account never gets paid automatically: every video waits for a person.
  if (d.creators.find((x) => x.id === s.creatorId)?.standing === "restricted" && check.verdict === "verified") {
    check.verdict = "review";
    check.why = [...check.why, ["warn", "This account is under review, so every video is checked by hand."]];
  }
  const paid = check.verdict === "verified";
  return { ...s, check, status: paid ? "paid" : check.verdict, pay: paid ? payFor(c, d.subs, s.creatorId, check.payableViews, s.id) : 0, releaseAt: releaseDate() };
}

/** Put a changed video back, and close its campaign once the money for creators has run out. */
function withSub(d, sub) {
  const subs = d.subs.map((x) => (x.id === sub.id ? sub : x));
  const campaigns = d.campaigns.map((c) => (c.id === sub.campaignId && c.status === "active" && campaignMoney(c, subs).left < 1 ? { ...c, status: "finished" } : c));
  return { ...d, subs, campaigns };
}

export function StoreProvider({ children }) {
  const [db, setDb] = useState(load);
  const [toastMsg, setToastMsg] = useState(null);
  const ref = useRef(db);
  ref.current = db;
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {}
  }, [db]);
  const update = useCallback(
    (fn) =>
      setDb((d) => {
        const n = fn(d);
        ref.current = n;
        return n;
      }),
    [],
  );
  const toast = useCallback((text, tone = "ok") => {
    setToastMsg({
      text,
      tone,
      id: Date.now(),
    });
  }, []);
  const actions = useMemo(() => {
    /* The admin team member doing an action, the permission check, and the audit log entry. */
    const actor = () => {
      const d = ref.current;
      return d.team?.find((m) => m.id === d.adminAs) || d.team?.[0] || null;
    };
    const guard = (perm) => {
      const m = actor();
      if (m && !can(m.role, perm)) throw new Error(`${ROLES[m.role]?.label || "Your role"} can't do this. Ask an Owner.`);
      return m;
    };
    const log = (d, m, action, target, detail = "", amount = null) => ({
      ...d,
      audit: [
        { id: uid("a"), at: Date.now(), by: m?.id || null, byName: m ? m.name || m.email : "Admin", role: m?.role || null, action, target, detail, amount },
        ...(d.audit || []),
      ].slice(0, 5000),
    });
    const crName = (d, id) => d.creators.find((c) => c.id === id)?.name || "Creator";
    const bizName = (d, id) => d.businesses.find((b) => b.id === id)?.name || "Business";
    const actions = {
      /* ---------- session ---------- */
      signIn: (role, id = null) =>
        update((d) => ({
          ...d,
          session: {
            role,
            id,
          },
        })),
      signOut: () =>
        update((d) => ({
          ...d,
          session: {
            role: null,
            id: null,
          },
        })),
      resetDemo: () => {
        const d0 = ref.current;
        const s = { ...buildSample(), ...adminDefaults(), team: d0.team, adminAs: d0.adminAs, audit: d0.audit, sampleVersion: 3 };
        ref.current = s;
        setDb(s);
      },
      /* ---------- business ---------- */
      // Demo log-in, like logInCreator: the password isn't checked until there's a server.
      logInBusiness: (email) => {
        const e = (email || "").trim().toLowerCase();
        const b = ref.current.businesses.find((x) => (x.email || "").toLowerCase() === e);
        if (!b) throw new Error("No business account uses that email. Create one instead?");
        update((d) => ({ ...d, session: { role: "business", id: b.id } }));
        return b;
      },
      registerBusiness: (form) => {
        const b = {
          id: uid("b"),
          ...form,
        };
        update((d) => ({
          ...d,
          businesses: [...d.businesses, b],
          session: {
            role: "business",
            id: b.id,
          },
        }));
        return b;
      },
      createCampaign: (form) => {
        const c = {
          id: uid("c"),
          businessId: ref.current.session.id,
          status: "draft",
          funded: 0,
          createdAt: Date.now(),
          ...form,
          // The business picks the pay rate (₦200–₦1,500 per 1,000 views). Fee and cap come from the platform settings.
          rate: clampRate(form.rate ?? settingsOf(ref.current).rate),
          fee: settingsOf(ref.current).fee,
          capPct: settingsOf(ref.current).capPct,
          maxPerVideo: Math.max(0, Math.round(+form.maxPerVideo || 0)), // 0: no limit per video
          adRights: !!form.adRights,
        };
        if (!c.hashtag.startsWith("#")) c.hashtag = "#" + c.hashtag;
        update((d) => ({
          ...d,
          campaigns: [c, ...d.campaigns],
        }));
        return c;
      },
      /** Paystack checkout → campaign wallet. Used for first funding and every top-up. */
      fundCampaign: async (campaignId, amount) => {
        const d0 = ref.current;
        const b = d0.businesses.find((x) => x.id === d0.session.id);
        const res = await checkout({
          email: b?.email,
          amount,
        });
        update((d) => ({
          ...d,
          campaigns: d.campaigns.map((c) =>
            c.id === campaignId
              ? {
                  ...c,
                  funded: c.funded + amount,
                  status: c.status === "paused" ? "paused" : "active",
                }
              : c,
          ),
          fundings: [
            ...d.fundings,
            {
              id: uid("f"),
              campaignId,
              amount,
              at: Date.now(),
              reference: res.reference,
            },
          ],
        }));
        return res;
      },
      /** Paystack checkout → the business's own wallet. Campaigns are then funded from it. */
      topUpWallet: async (amount) => {
        const d0 = ref.current;
        const b = d0.businesses.find((x) => x.id === d0.session.id);
        const res = await checkout({ email: b?.email, amount });
        update((d) => ({
          ...d,
          topups: [...(d.topups || []), { id: uid("t"), businessId: d.session.id, amount, at: Date.now(), reference: res.reference }],
        }));
        return res;
      },
      /** Move money from the business wallet into a campaign's pool. */
      fundFromWallet: (campaignId, amount) => {
        const d0 = ref.current;
        const { balance } = bizWallet(d0.session.id, d0);
        if (amount > balance) throw new Error(`Your wallet has ${"₦" + Math.floor(balance).toLocaleString("en-NG")}. Fund it first.`);
        const reference = "WAL_" + Math.random().toString(36).slice(2, 10).toUpperCase();
        update((d) => ({
          ...d,
          campaigns: d.campaigns.map((c) =>
            c.id === campaignId ? { ...c, funded: c.funded + amount, status: c.status === "paused" ? "paused" : "active" } : c,
          ),
          fundings: [...d.fundings, { id: uid("f"), campaignId, amount, at: Date.now(), reference, source: "wallet" }],
        }));
        return { reference };
      },
      /** The signed-in business's category (also the default for its new campaigns). */
      setBusinessCategory: (category) => {
        const id = ref.current.session.id;
        update((d) => ({ ...d, businesses: d.businesses.map((b) => (b.id === id ? { ...b, category } : b)) }));
      },
      setCampaignStatus: (campaignId, status) =>
        update((d) => ({
          ...d,
          campaigns: d.campaigns.map((c) =>
            c.id === campaignId
              ? {
                  ...c,
                  status,
                }
              : c,
          ),
        })),
      /**
       * The business decides on a video submitted to its campaign. Approving sends it to the view
       * check, which pays it if the views are real. Declining needs a reason, which the creator sees.
       */
      decideVideo: (subId, approve, reason = "") => {
        const d0 = ref.current;
        const s = d0.subs.find((x) => x.id === subId);
        if (d0.session.role !== "business" || !s || !awaitingApproval(d0, d0.session.id).some((x) => x.id === subId))
          throw new Error("This video has already been decided.");
        if (!approve && !reason.trim()) throw new Error("Pick a reason, so the creator knows what went wrong.");
        const by = { decidedBy: "business", decidedAt: Date.now() };
        const next = approve ? { ...settle(d0, s), ...by } : { ...s, status: "declined", pay: 0, declineReason: reason.trim(), ...by };
        update((d) => withSub(d, next));
        return next;
      },
      /* ---------- creator ---------- */
      registerCreator: (form) => {
        const cr = {
          id: uid("cr"),
          accounts: {},
          bank: null,
          ...form,
        };
        update((d) => ({
          ...d,
          creators: [...d.creators, cr],
          session: {
            role: "creator",
            id: cr.id,
          },
        }));
        return cr;
      },
      // Demo log-in: there is no server yet, so passwords aren't checked or stored.
      // The real app must verify them on the backend.
      logInCreator: (email) => {
        const e = (email || "").trim().toLowerCase();
        const cr = ref.current.creators.find((c) => (c.email || "").toLowerCase() === e);
        if (!cr) throw new Error("No creator account uses that email. Create one instead?");
        update((d) => ({ ...d, session: { role: "creator", id: cr.id } }));
        return cr;
      },
      // Log in (or sign up) with TikTok or Instagram. The real app sends you to the platform's
      // own log-in page; here we just take the handle.
      socialSignIn: async (platform, handle) => {
        const res = await connectAccount(platform, handle);
        const found = ref.current.creators.find((c) => (c.accounts?.[platform] || "").toLowerCase() === res.handle.toLowerCase());
        if (found) {
          update((d) => ({ ...d, session: { role: "creator", id: found.id } }));
          return { creator: found, created: false };
        }
        const cr = { id: uid("cr"), name: res.handle.slice(1), accounts: { [platform]: res.handle }, bank: null };
        update((d) => ({ ...d, creators: [...d.creators, cr], session: { role: "creator", id: cr.id } }));
        return { creator: cr, created: true };
      },
      // Real TikTok log-in came back (see src/lib/tiktok.js). Signed in: link it to this creator.
      // Signed out: log in the creator who owns this TikTok account, or make a new one.
      linkTikTok: ({ handle, tiktok }) => {
        const s = ref.current.session;
        // Keep a short history of follower counts, so a sudden jump shows up in the account check.
        const withTikTok = (c) => ({
          ...c,
          accounts: { ...c.accounts, TikTok: handle },
          tiktok,
          tiktokHistory: [...(c.tiktokHistory || []), { at: Date.now(), followers: tiktok.followers ?? null, likes: tiktok.likes ?? null }].slice(-60),
        });
        if (s.role === "creator") {
          update((d) => ({ ...d, creators: d.creators.map((c) => (c.id === s.id ? withTikTok(c) : c)) }));
          return { created: false, linked: true };
        }
        const found = ref.current.creators.find(
          (c) => (tiktok.openId && c.tiktok?.openId === tiktok.openId) || (c.accounts?.TikTok || "").toLowerCase() === handle.toLowerCase(),
        );
        if (found) {
          update((d) => ({ ...d, creators: d.creators.map((c) => (c.id === found.id ? withTikTok(c) : c)), session: { role: "creator", id: found.id } }));
          return { created: false };
        }
        const cr = withTikTok({ id: uid("cr"), name: tiktok.name || handle.slice(1), accounts: {}, bank: null });
        update((d) => ({ ...d, creators: [...d.creators, cr], session: { role: "creator", id: cr.id } }));
        return { created: true };
      },
      connectAccount: async (platform, handle) => {
        const res = await connectAccount(platform, handle);
        const id = ref.current.session.id;
        update((d) => ({
          ...d,
          creators: d.creators.map((c) =>
            c.id === id
              ? {
                  ...c,
                  accounts: {
                    ...c.accounts,
                    [platform]: res.handle,
                  },
                }
              : c,
          ),
        }));
        return res;
      },
      /** The creator's state, read from the device's location. Only the name is kept. */
      setMyState: (state) => {
        const id = ref.current.session.id;
        update((d) => ({ ...d, creators: d.creators.map((c) => (c.id === id ? { ...c, state } : c)) }));
      },
      disconnectAccount: (platform) => {
        const id = ref.current.session.id;
        update((d) => ({
          ...d,
          creators: d.creators.map((c) => {
            if (c.id !== id) return c;
            const accounts = {
              ...c.accounts,
            };
            delete accounts[platform];
            return {
              ...c,
              accounts,
              ...(platform === "TikTok" ? { tiktok: undefined } : {}),
            };
          }),
        }));
      },
      saveBank: async ({ bank, accountNumber }) => {
        const d0 = ref.current;
        const me = d0.creators.find((c) => c.id === d0.session.id);
        const { accountName } = await resolveAccount({
          bank,
          accountNumber,
          nameHint: me.name,
        });
        update((d) => ({
          ...d,
          creators: d.creators.map((c) =>
            c.id === me.id
              ? {
                  ...c,
                  bank: {
                    bank,
                    accountNumber,
                    accountName,
                  },
                }
              : c,
          ),
        }));
        return accountName;
      },
      /** Creator picks one of their posts → we check hashtag + duplicates → pull stats → it waits for the business to approve it. */
      submitVideo: async (campaignId, post, { adsOk = false } = {}) => {
        const d0 = ref.current;
        const c = d0.campaigns.find((x) => x.id === campaignId);
        const me = d0.session.id;
        if (!c || c.status !== "active") throw new Error("This campaign is not taking videos right now");
        const allowed = campaignPlatforms(c);
        if (post.platform && !allowed.includes(post.platform))
          throw new Error(`This gig only takes ${allowed.join(" or ")} videos`);
        if (!post.caption.toLowerCase().includes(c.hashtag.toLowerCase()))
          throw new Error(`Add ${c.hashtag} to the caption so we know the video is for this campaign`);
        if (d0.subs.some((s) => s.postId === post.id || s.url === post.url))
          throw new Error("This video has already been submitted");
        const stats = await fetchStats(post);
        const sub = {
          id: uid("s"),
          campaignId,
          creatorId: me,
          platform: post.platform,
          postId: post.id,
          url: post.url,
          caption: post.caption,
          stats,
          check: null, // filled in once the video is approved
          submittedAt: Date.now(),
          pay: 0,
          status: "awaiting",
          releaseAt: null,
          adsOk: !!c.adRights && adsOk, // the creator agreed to the business using it in ads
        };
        update((d) => ({ ...d, subs: [...d.subs, sub] }));
        return sub;
      },
      withdraw: async () => {
        const d0 = ref.current;
        const me = d0.creators.find((c) => c.id === d0.session.id);
        if (me.standing === "restricted") throw new Error("Withdrawals are paused while we review your account. We'll email you when it's done.");
        const w = walletFor(me.id, d0.subs, d0.withdrawals);
        const amount = Math.floor(w.available);
        const res = await transfer({
          amount,
          bankAccount: me.bank,
        });
        update((d) => ({
          ...d,
          withdrawals: [
            ...d.withdrawals,
            {
              id: uid("w"),
              creatorId: me.id,
              amount,
              at: Date.now(),
              reference: res.reference,
            },
          ],
        }));
        return amount;
      },
      /** Demo only: pretend the 7-day hold has passed for the signed-in creator. */
      skipHold: () => {
        const id = ref.current.session.id;
        update((d) => ({
          ...d,
          subs: d.subs.map((s) =>
            s.creatorId === id && s.releaseAt > Date.now()
              ? {
                  ...s,
                  releaseAt: Date.now() - 1e3,
                }
              : s,
          ),
        }));
      },
      /* ---------- admin ---------- */
      /**
       * One video, any status:
       *  approve  pay it (from review, flagged or rejected), 7-day hold. A video that was never
       *           checked (the business didn't answer, or declined it) goes through the check first.
       *  reject   no pay
       *  reverse  take back a payment still on hold
       *  release  end the hold now, so the creator can withdraw
       */
      adminVideo: (subId, action) => {
        const m = guard("videos");
        const d0 = ref.current;
        const s0 = d0.subs.find((x) => x.id === subId);
        if (!s0) throw new Error("That video no longer exists.");
        if (action === "reverse" && !(s0.status === "paid" && s0.releaseAt > Date.now()))
          throw new Error("Only payments still on hold can be reversed. This one may already be withdrawn.");
        if (s0.status === "awaiting" && !isOverdue(s0)) throw new Error("The business still has time to decide on this one.");
        const unchecked = !s0.check;
        let result = s0;
        if (unchecked && (action === "approve" || action === "reject")) {
          result =
            action === "approve"
              ? { ...settle(d0, s0), decidedBy: "admin", decidedAt: Date.now() }
              : { ...s0, status: "declined", pay: 0, decidedBy: "admin", decidedAt: Date.now(), declineReason: "Our team found it doesn't follow the brief" };
          update((d) =>
            log(
              withSub(d, result),
              m,
              action === "approve" ? "Approved video for the business" : "Declined video for the business",
              { type: "video", id: subId, label: `${crName(d, s0.creatorId)} · ${d.campaigns.find((x) => x.id === s0.campaignId)?.title || "campaign"}` },
              result.status === "paid" ? `Paid ${naira(result.pay)} · score ${result.check.score}` : result.check ? `Not paid yet · score ${result.check.score}` : "Not checked",
              result.pay || null,
            ),
          );
          return result;
        }
        update((d) => {
          const s = d.subs.find((x) => x.id === subId);
          const c = d.campaigns.find((x) => x.id === s.campaignId);
          const next =
            action === "approve"
              ? { ...s, status: "paid", pay: payFor(c, d.subs, s.creatorId, s.check.payableViews, s.id), releaseAt: Date.now() + 7 * DAY, decidedBy: "admin" }
              : action === "release"
                ? { ...s, releaseAt: Date.now() - 1e3 }
                : { ...s, status: "rejected", pay: 0, decidedBy: "admin" };
          const what = { approve: "Approved video", reject: "Rejected video", reverse: "Reversed payment", release: "Released hold" }[action];
          const amount = action === "approve" ? next.pay : action === "reverse" ? -s.pay : null;
          const detail = action === "approve" ? `Paid ${naira(next.pay)} · score ${s.check?.score}` : action === "reverse" ? `Took back ${naira(s.pay)}` : action === "release" ? "Creator can withdraw now" : `Score ${s.check?.score}`;
          return log({ ...d, subs: d.subs.map((x) => (x.id === subId ? next : x)) }, m, what, { type: "video", id: subId, label: `${crName(d, s.creatorId)} · ${c?.title || "campaign"}` }, detail, amount);
        });
      },
      decideReview: (subId, approve) => actions.adminVideo(subId, approve ? "approve" : "reject"),
      /** Change anything about a campaign: status, pay rate, cap, fee, category, title. */
      adminCampaign: (id, patch) => {
        const m = guard("campaigns");
        update((d) => {
          const c = d.campaigns.find((x) => x.id === id);
          const changes = Object.entries(patch)
            .filter(([k, v]) => c[k] !== v)
            .map(([k, v]) => `${k}: ${c[k] ?? "–"} → ${v}`)
            .join(", ");
          const what = patch.status === "paused" ? "Paused campaign" : patch.status === "active" ? "Resumed campaign" : "Changed campaign";
          return log({ ...d, campaigns: d.campaigns.map((x) => (x.id === id ? { ...x, ...patch } : x)) }, m, what, { type: "campaign", id, label: c.title }, changes || "No change");
        });
      },
      /** End a campaign and send what's left in its pool back to the business's wallet. */
      adminEndCampaign: (id) => {
        const m = guard("campaigns");
        const d0 = ref.current;
        const c = d0.campaigns.find((x) => x.id === id);
        // The business gets back the unspent part of its budget in full, fee included.
        const left = campaignMoney(c, d0.subs).left;
        const back = Math.floor(budgetMoney(c, d0.subs).left);
        update((d) =>
          log(
            {
              ...d,
              campaigns: d.campaigns.map((x) =>
                x.id === id ? { ...x, status: "finished", refunded: (x.refunded || 0) + left, refundedFee: (x.refundedFee || 0) + Math.max(0, back - left), endedBy: "admin" } : x,
              ),
              topups: back
                ? [...(d.topups || []), { id: uid("t"), businessId: c.businessId, campaignId: c.id, fee: Math.max(0, back - left), amount: back, at: Date.now(), reference: "RFD_" + uid("").toUpperCase(), kind: "refund", note: `Refund from “${c.title}”` }]
                : d.topups,
            },
            m,
            "Ended campaign",
            { type: "campaign", id, label: c.title },
            back ? `Refunded ${naira(back)} to ${bizName(d, c.businessId)}` : "Pool was already empty",
            back ? -back : null,
          ),
        );
        return back;
      },
      /** Add (or, with a negative amount, remove) money in a business wallet. */
      adminAdjustWallet: (businessId, amount, note) => {
        const m = guard("money");
        if (!amount) throw new Error("Enter an amount.");
        const { balance } = bizWallet(businessId, ref.current);
        if (amount < 0 && -amount > balance) throw new Error(`The wallet only has ₦${Math.floor(balance).toLocaleString("en-NG")}.`);
        update((d) =>
          log(
            { ...d, topups: [...(d.topups || []), { id: uid("t"), businessId, amount, at: Date.now(), reference: "ADM_" + uid("").toUpperCase(), kind: "adjust", note: note || "Admin adjustment" }] },
            m,
            amount > 0 ? "Credited wallet" : "Debited wallet",
            { type: "business", id: businessId, label: bizName(d, businessId) },
            note || "Admin adjustment",
            amount,
          ),
        );
      },
      /** Suspend or restore a business or creator. Suspended businesses' gigs disappear for creators. */
      adminSuspend: (kind, id, suspended, reason = "") => {
        const m = guard("accounts");
        update((d) => {
          const x = d[kind].find((y) => y.id === id);
          return log(
            { ...d, [kind]: d[kind].map((y) => (y.id === id ? { ...y, suspended, suspendReason: suspended ? reason : "" } : y)) },
            m,
            suspended ? "Suspended account" : "Restored account",
            { type: kind === "creators" ? "creator" : "business", id, label: x?.name },
            reason,
          );
        });
      },
      /** A bank transfer that bounced: the money goes back to the creator's wallet. */
      adminFailWithdrawal: (id) => {
        const m = guard("money");
        update((d) => {
          const w = d.withdrawals.find((x) => x.id === id);
          return log(
            { ...d, withdrawals: d.withdrawals.map((x) => (x.id === id ? { ...x, status: "failed" } : x)) },
            m,
            "Marked transfer failed",
            { type: "creator", id: w?.creatorId, label: crName(d, w?.creatorId) },
            `${naira(w?.amount || 0)} back in their wallet · ${w?.reference || ""}`,
            w?.amount || null,
          );
        });
      },
      /** Platform defaults for new campaigns. */
      adminSettings: (patch) => {
        const m = guard("settings");
        update((d) => {
          const before = settingsOf(d);
          const changes = Object.entries(patch)
            .filter(([k, v]) => before[k] !== v)
            .map(([k, v]) => `${k}: ${before[k]} → ${v}`)
            .join(", ");
          return log({ ...d, settings: { ...before, ...patch } }, m, "Changed settings", { type: "settings", label: "Platform settings" }, changes || "No change");
        });
      },
      /**
       * Deal with a creator who looks like they bought followers or engagement:
       *  flag      watchlist, admin-only
       *  restrict  every new video goes to manual review; withdrawals paused
       *  suspend   locked out
       *  clear     checked and fine (stays cleared unless the risk score goes up)
       *  restore   back to good standing
       */
      adminModerate: (creatorId, action, reason = "", note = "", score = null) => {
        const m = guard("accounts");
        if (["flag", "restrict", "suspend"].includes(action) && !reason) throw new Error("Pick a reason.");
        update((d) => {
          const c0 = d.creators.find((x) => x.id === creatorId);
          if (!c0) return d;
          const patch =
            action === "flag"
              ? { standing: "flagged" }
              : action === "restrict"
                ? { standing: "restricted" }
                : action === "suspend"
                  ? { suspended: true, suspendReason: reason }
                  : action === "clear"
                    ? { standing: null, riskClearedAt: Date.now(), riskClearedScore: score }
                    : { standing: null, suspended: false, suspendReason: "" };
          const entry = { at: Date.now(), by: m?.name || m?.email || "Admin", action, reason, note };
          const label = { flag: "Flagged creator", restrict: "Restricted creator", suspend: "Suspended account", clear: "Cleared account check", restore: "Restored account" }[action];
          return log(
            { ...d, creators: d.creators.map((x) => (x.id === creatorId ? { ...x, ...patch, moderation: [entry, ...(x.moderation || [])] } : x)) },
            m,
            label,
            { type: "creator", id: creatorId, label: c0.name },
            [reason, note].filter(Boolean).join(" · ") || (score != null ? `Risk score ${score}` : ""),
          );
        });
      },
      /* ---------- admin team ---------- */
      adminInvite: ({ name, email, role }) => {
        const m = guard("team");
        const e = (email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error("Enter a valid email address.");
        if (!ROLES[role]) throw new Error("Pick a role.");
        if (ref.current.team.some((x) => x.email.toLowerCase() === e)) throw new Error("That email is already on the team.");
        update((d) =>
          log(
            { ...d, team: [...d.team, { id: uid("m"), name: (name || "").trim(), email: e, role, status: "invited", addedAt: Date.now() }] },
            m,
            "Invited team member",
            { type: "member", label: name?.trim() || e },
            `${e} as ${ROLES[role].label}`,
          ),
        );
      },
      adminSetRole: (id, role) => {
        const m = guard("team");
        const d0 = ref.current;
        const x = d0.team.find((t) => t.id === id);
        if (!x || x.role === role) return;
        if (x.role === "owner" && d0.team.filter((t) => t.role === "owner" && t.status === "active").length === 1)
          throw new Error("There must always be at least one Owner.");
        update((d) =>
          log({ ...d, team: d.team.map((t) => (t.id === id ? { ...t, role } : t)) }, m, "Changed role", { type: "member", id, label: x.name || x.email }, `${ROLES[x.role].label} → ${ROLES[role].label}`),
        );
      },
      adminRemoveMember: (id) => {
        const m = guard("team");
        const d0 = ref.current;
        const x = d0.team.find((t) => t.id === id);
        if (!x) return;
        if (id === m?.id) throw new Error("You can't remove yourself.");
        if (x.role === "owner" && d0.team.filter((t) => t.role === "owner").length === 1) throw new Error("There must always be at least one Owner.");
        update((d) => log({ ...d, team: d.team.filter((t) => t.id !== id) }, m, "Removed team member", { type: "member", label: x.name || x.email }, ROLES[x.role].label));
      },
      /** Prototype only: see the admin as another team member would, to check what each role can do. */
      adminActAs: (id) => update((d) => ({ ...d, adminAs: id })),
    };
    return actions;
  }, [update]);
  const value = useMemo(
    () => ({
      db,
      ...actions,
      toast,
      toastMsg,
      clearToast: () => setToastMsg(null),
    }),
    [db, actions, toast, toastMsg],
  );
  return <Store.Provider value={value}>{children}</Store.Provider>;
}

export const useStore = () => useContext(Store);

export function useMe() {
  const { db } = useStore();
  const { role, id } = db.session;
  if (role === "business") return db.businesses.find((b) => b.id === id) || null;
  if (role === "creator") return db.creators.find((c) => c.id === id) || null;
  return null;
}
