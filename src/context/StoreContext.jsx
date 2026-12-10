import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DAY, uid } from "../lib/format";
import { DEFAULT_CAP, DEFAULT_FEE, bizWallet, budgetMoney, campaignMoney, payFor, releaseDate, settingsOf, walletFor } from "../lib/payouts";
import { buildSample } from "../data/sample";
import { checkVideo } from "../lib/fraudCheck";
import { checkout, resolveAccount, transfer } from "../lib/paystack";
import { campaignPlatforms, connectAccount, fetchStats } from "../lib/social";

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
      // Creators are paid ₦200 per 1,000 qualified views (was ₦100). Move saved campaigns over once;
      // payments already made stay as they were.
      if (!saved.rate200) {
        saved.campaigns = saved.campaigns.map((c) => ({ ...c, rate: 200 }));
        if (saved.settings?.rate && saved.settings.rate < 200) saved.settings = { ...saved.settings, rate: 200 };
        saved.rate200 = true;
      }
      return saved;
    }
  } catch {}
  return buildSample();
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
  const actions = useMemo(
    () => ({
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
        const s = buildSample();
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
          // Pay rate, fee and cap come from the platform settings, never from the business.
          rate: settingsOf(ref.current).rate,
          fee: settingsOf(ref.current).fee,
          capPct: settingsOf(ref.current).capPct,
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
        const withTikTok = (c) => ({ ...c, accounts: { ...c.accounts, TikTok: handle }, tiktok });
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
      /** Creator picks one of their posts → we check hashtag + duplicates → pull stats → run the checker → pay. */
      submitVideo: async (campaignId, post) => {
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
          releaseAt: releaseDate(),
        };
        if (sub.status === "paid") sub.pay = payFor(c, d1.subs, me, check.payableViews);
        update((d) => {
          const subs = [...d.subs, sub];
          const left = campaignMoney(c, subs).left;
          return {
            ...d,
            subs,
            campaigns: d.campaigns.map((x) =>
              x.id === c.id && left < 1
                ? {
                    ...x,
                    status: "finished",
                  }
                : x,
            ),
          };
        });
        return sub;
      },
      withdraw: async () => {
        const d0 = ref.current;
        const me = d0.creators.find((c) => c.id === d0.session.id);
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
       *  approve  pay it (from review, flagged or rejected), 7-day hold
       *  reject   no pay
       *  reverse  take back a payment still on hold
       *  release  end the hold now, so the creator can withdraw
       */
      adminVideo: (subId, action) => {
        const d0 = ref.current;
        const s0 = d0.subs.find((x) => x.id === subId);
        if (!s0) throw new Error("That video no longer exists.");
        if (action === "reverse" && !(s0.status === "paid" && s0.releaseAt > Date.now()))
          throw new Error("Only payments still on hold can be reversed. This one may already be withdrawn.");
        update((d) => {
          const s = d.subs.find((x) => x.id === subId);
          const c = d.campaigns.find((x) => x.id === s.campaignId);
          const next =
            action === "approve"
              ? { ...s, status: "paid", pay: payFor(c, d.subs, s.creatorId, s.check.payableViews, s.id), releaseAt: Date.now() + 7 * DAY, decidedBy: "admin" }
              : action === "release"
                ? { ...s, releaseAt: Date.now() - 1e3 }
                : { ...s, status: "rejected", pay: 0, decidedBy: "admin" };
          return { ...d, subs: d.subs.map((x) => (x.id === subId ? next : x)) };
        });
      },
      decideReview: (subId, approve) => actions.adminVideo(subId, approve ? "approve" : "reject"),
      /** Change anything about a campaign: status, pay rate, cap, fee, category, title. */
      adminCampaign: (id, patch) => update((d) => ({ ...d, campaigns: d.campaigns.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
      /** End a campaign and send what's left in its pool back to the business's wallet. */
      adminEndCampaign: (id) => {
        const d0 = ref.current;
        const c = d0.campaigns.find((x) => x.id === id);
        // The business gets back the unspent part of its budget in full, fee included.
        const left = campaignMoney(c, d0.subs).left;
        const back = Math.floor(budgetMoney(c, d0.subs).left);
        update((d) => ({
          ...d,
          campaigns: d.campaigns.map((x) =>
            x.id === id ? { ...x, status: "finished", refunded: (x.refunded || 0) + left, refundedFee: (x.refundedFee || 0) + Math.max(0, back - left), endedBy: "admin" } : x,
          ),
          topups: back
            ? [...(d.topups || []), { id: uid("t"), businessId: c.businessId, amount: back, at: Date.now(), reference: "RFD_" + uid("").toUpperCase(), kind: "refund", note: `Refund from “${c.title}”` }]
            : d.topups,
        }));
        return back;
      },
      /** Add (or, with a negative amount, remove) money in a business wallet. */
      adminAdjustWallet: (businessId, amount, note) => {
        if (!amount) throw new Error("Enter an amount.");
        const { balance } = bizWallet(businessId, ref.current);
        if (amount < 0 && -amount > balance) throw new Error(`The wallet only has ₦${Math.floor(balance).toLocaleString("en-NG")}.`);
        update((d) => ({
          ...d,
          topups: [...(d.topups || []), { id: uid("t"), businessId, amount, at: Date.now(), reference: "ADM_" + uid("").toUpperCase(), kind: "adjust", note: note || "Admin adjustment" }],
        }));
      },
      /** Suspend or restore a business or creator. Suspended businesses' gigs disappear for creators. */
      adminSuspend: (kind, id, suspended) =>
        update((d) => ({ ...d, [kind]: d[kind].map((x) => (x.id === id ? { ...x, suspended } : x)) })),
      /** A bank transfer that bounced: the money goes back to the creator's wallet. */
      adminFailWithdrawal: (id) => update((d) => ({ ...d, withdrawals: d.withdrawals.map((w) => (w.id === id ? { ...w, status: "failed" } : w)) })),
      /** Platform defaults for new campaigns. */
      adminSettings: (patch) => update((d) => ({ ...d, settings: { ...settingsOf(d), ...patch } })),
    }),
    [update],
  );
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
