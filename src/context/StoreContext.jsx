import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { uid } from "../lib/format";
import { bizWallet, budgetMoney, clampRate, campaignMoney, payFor, runningOut, settingsOf, walletFor, isNoLimit } from "../lib/payouts";
import { buildSample } from "../data/sample";
import { checkWithdrawals, confirmPayment, payWithPaystack, requestWithdrawal, saveBankAccount, startPayment } from "../lib/paystack";
import { campaignPlatforms, connectAccount, fetchStats } from "../lib/social";
import { awaitingApproval, withAdmin } from "../lib/approvals";
import { can, isMain, pageLabel, pagesText } from "../lib/adminRoles";
import { briefEditsNear } from "../lib/edits";
import { canChangeFollowers, canChangeVideos, joinBlock } from "../lib/joining";
import { insertRow, loadAll, must, saveRow, supabase, emailLink } from "../lib/supabase";
import { linkTikTokAccount, readVideoNumbers } from "../lib/tiktok";
import { settingsToRow } from "../lib/rows";

/*
 * All data lives in Supabase. The app keeps a copy of what the signed-in person may see in `db`
 * (the same shape the screens have always used). An action changes `db` straight away, then the
 * change is saved: rows that are new, changed or gone are written to their tables, and `db` is
 * reloaded from the server. Anything that moves money goes through a database function instead.
 */

const Store = createContext(null);

/** db collection -> table */
const COLLECTIONS = {
  businesses: "businesses",
  creators: "creators",
  campaigns: "campaigns",
  subs: "submissions",
  fundings: "fundings",
  topups: "topups",
  withdrawals: "withdrawals",
  team: "team_members",
  done: "issues_done",
  audit: "audit_log", // last, so nothing is logged if the change itself was refused
};
/** Fields that only ever exist in the browser. */
const LOCAL_ONLY = new Set(["userId"]);

/** The writes that turn `a` into `b`. */
function diff(a, b) {
  const jobs = [];
  for (const [key, table] of Object.entries(COLLECTIONS)) {
    if (a[key] === b[key]) continue;
    const before = new Map((a[key] || []).map((x) => [x.id, x]));
    const after = new Set();
    for (const x of b[key] || []) {
      after.add(x.id);
      const old = before.get(x.id);
      if (!old) jobs.push(() => insertRow(table, x));
      else if (old !== x) {
        const keys = [...new Set([...Object.keys(old), ...Object.keys(x)])].filter((k) => old[k] !== x[k] && !LOCAL_ONLY.has(k));
        if (keys.length) jobs.push(() => saveRow(table, x, keys));
      }
    }
    for (const id of before.keys())
      if (!after.has(id)) jobs.push(async () => must(await supabase.from(table).delete().eq("id", id)));
  }
  if (a.settings !== b.settings) jobs.push(async () => must(await supabase.from("settings").update({ ...settingsToRow(b.settings), updated_at: new Date().toISOString() }).eq("id", 1)));
  return jobs;
}

/** The sample data, for the marketing pages' example cards. Never real people's money. */
let showcase;
export const useShowcase = () => (showcase ||= buildSample());

const naira = (n) => "₦" + Math.round(Math.abs(n)).toLocaleString("en-NG");

function Loading() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", fontFamily: "inherit", opacity: 0.6 }} aria-busy="true">
      Loading…
    </div>
  );
}

/** `admin`: this is the admin app, so admin powers (and the audit log) are loaded. */
export function StoreProvider({ children, admin = false }) {
  const [db, setDb] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const ref = useRef(db);
  const queue = useRef(Promise.resolve());
  const pending = useRef(0);
  const version = useRef(0); // bumped by every local change, so a slow reload can't undo it

  const toast = useCallback((text, tone = "ok") => {
    setToastMsg({ text, tone, id: Date.now() });
  }, []);

  const refresh = useCallback(async () => {
    const v = version.current;
    try {
      const next = await loadAll({ admin });
      if (v !== version.current || pending.current) return; // newer local changes are still being saved
      ref.current = next;
      setDb(next);
      setLoadError(null);
    } catch (e) {
      if (!ref.current) setLoadError(e.message);
      else toast(e.message, "err");
    }
  }, [admin, toast]);

  useEffect(() => {
    refresh();
    // Supabase calls inside this callback can deadlock, so reload on the next tick.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") setTimeout(refresh, 0);
    });
    // Pick up what others changed (a business approving a video, say) when the tab comes back.
    const onShow = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      data.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [refresh]);

  /** Run server work one at a time, then reload. Errors reload too, which undoes the local change. */
  const enqueue = useCallback(
    (work, { silent = false } = {}) => {
      pending.current++;
      const p = queue.current.then(work);
      queue.current = p.catch(() => {});
      return p
        .catch((e) => {
          if (!silent) toast(e.message, "err");
          throw e;
        })
        .finally(() => {
          pending.current--;
          if (!pending.current) refresh();
        });
    },
    [refresh, toast],
  );

  /** Change db now and save the difference. Returns a promise for the save (it rejects on failure). */
  const update = useCallback(
    (fn, opts) => {
      const old = ref.current;
      const n = fn(old);
      if (n === old) return Promise.resolve();
      version.current++;
      ref.current = n;
      setDb(n);
      const jobs = diff(old, n);
      const p = enqueue(async () => {
        for (const job of jobs) await job();
      }, opts);
      if (!opts?.silent) p.catch(() => {});
      return p;
    },
    [enqueue],
  );
  /** Change db in the browser only (the server change happens some other way). */
  const local = useCallback((fn) => {
    version.current++;
    ref.current = fn(ref.current);
    setDb(ref.current);
  }, []);

  const actions = useMemo(() => {
    /* The admin team member doing an action, the permission check, and the audit log entry. */
    const actor = () => {
      const d = ref.current;
      return d.team?.find((m) => m.id === d.adminAs) || null;
    };
    const guard = (perm) => {
      const m = actor();
      if (!m) throw new Error("Sign in as a member of the Createarn team.");
      if (!can(m, perm)) throw new Error("You don't have access to do this. Ask the main admin.");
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
    const silent = { silent: true };

    /** Sign in with email and password, and check the account is the kind expected. */
    const passwordLogIn = async (email, password, role) => {
      const e = (email || "").trim().toLowerCase();
      if (!password) throw new Error("Enter your password.");
      const res = await supabase.auth.signInWithPassword({ email: e, password });
      // They signed up but never typed the code: send a new one and ask for it.
      if (res.error?.code === "email_not_confirmed") {
        await supabase.auth.resend({ type: "signup", email: e }); // if it's too soon, the last code still works
        return { needsCode: e };
      }
      must(res);
      return enterAs(role);
    };
    /** Signed in: load their data, and check they used the right door (business or creator). */
    const enterAs = async (role) => {
      const d = await loadAll({ admin });
      if (d.session.role !== role) {
        await supabase.auth.signOut();
        throw new Error(role === "business" ? "No business account uses that email. Create one instead?" : "No creator account uses that email. Create one instead?");
      }
      version.current++;
      ref.current = d;
      setDb(d);
      return role === "business" ? d.businesses.find((b) => b.id === d.session.id) : d.creators.find((c) => c.id === d.session.id);
    };
    /**
     * Create the account; the database makes the business or creator row from `data`. When Supabase
     * asks for the email to be confirmed, returns { needsCode: email } and confirmCode finishes it.
     */
    const signUp = async (email, password, data) => {
      const e = (email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error("Enter a valid email address.");
      if (!password || password.length < 8) throw new Error("Use a password of at least 8 characters.");
      const res = must(await supabase.auth.signUp({ email: e, password, options: { data, emailRedirectTo: window.location.origin } }));
      if (!res.session) {
        // Supabase answers like this, without sending anything, when the email is already taken.
        if (!res.user?.identities?.length) throw new Error("An account already uses that email. Log in instead.");
        return { needsCode: e };
      }
      const d = await loadAll({ admin });
      version.current++;
      ref.current = d;
      setDb(d);
      return data.role === "business" ? d.businesses.find((b) => b.id === d.session.id) : d.creators.find((c) => c.id === d.session.id);
    };

    /** The signed-in user's Supabase access token, which the /api functions check. */
    const accessToken = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Log in again to continue.");
      return session.access_token;
    };

    /**
     * Pay with Paystack: the server notes the payment, Paystack's window takes it, then the server asks
     * Paystack whether it really went through before recording it. Returns { reference }.
     */
    const payIn = async ({ kind, amount, campaign }) => {
      const token = await accessToken();
      const checkoutInfo = await startPayment(token, { kind, amount, campaign });
      await payWithPaystack(checkoutInfo);
      const r = await confirmPayment(token, checkoutInfo.reference);
      await refresh();
      if (r.status !== "paid")
        throw new Error(
          r.status === "failed"
            ? "Paystack says the payment didn't go through. You haven't been charged."
            : `Paystack hasn't confirmed the payment yet. If you were charged, it will show here in a few minutes. Ref ${checkoutInfo.reference}`,
        );
      return { reference: checkoutInfo.reference };
    };

    const actions = {
      refresh,
      /* ---------- session ---------- */
      signOut: () => {
        local((d) => ({ ...d, session: { role: null, id: null }, user: null }));
        return supabase.auth.signOut().finally(refresh);
      },
      /* ---------- business ---------- */
      /** The 6-digit code from the sign-up email. */
      confirmCode: async (email, code, role) => {
        must(await supabase.auth.verifyOtp({ email, token: code, type: "email" }));
        return enterAs(role);
      },
      resendCode: async (email) => {
        must(await supabase.auth.resend({ type: "signup", email }));
      },
      logInBusiness: (email, password) => passwordLogIn(email, password, "business"),
      registerBusiness: ({ password, email, ...form }) =>
        signUp(email, password, { role: "business", name: form.name, area: form.area, category: form.category }),
      createCampaign: ({ noLimit, ...form }) => {
        const s = settingsOf(ref.current);
        const c = {
          id: uid("c"),
          businessId: ref.current.session.id,
          status: "draft",
          funded: 0,
          spent: 0,
          createdAt: Date.now(),
          ...form,
          // The business picks the pay rate (₦200–₦1,500 per 1,000 views). The fee and the usual cap come from the platform settings.
          rate: clampRate(form.rate ?? s.rate),
          fee: s.fee,
          capPct: noLimit ? 100 : s.capPct, // share it out, or one creator can earn it all
          videoPct: 0,
          maxPerVideo: 0,
          adRights: !!form.adRights,
        };
        if (!c.hashtag.startsWith("#")) c.hashtag = "#" + c.hashtag;
        update((d) => ({ ...d, campaigns: [c, ...d.campaigns] }));
        return c;
      },
      /** Pay with Paystack straight into a campaign's pool. Used for first funding and every top-up. */
      fundCampaign: (campaignId, amount) => payIn({ kind: "campaign", amount, campaign: campaignId }),
      /** Pay with Paystack into the business's own wallet. Campaigns are then funded from it. */
      topUpWallet: (amount) => payIn({ kind: "wallet", amount }),
      /** Back from Paystack's checkout page (?reference=…): confirm the payment and show it. */
      confirmPaystackReturn: async (reference) => {
        const r = await confirmPayment(await accessToken(), reference);
        await refresh();
        return r;
      },
      /** Move money from the business wallet into a campaign's pool (the server checks the balance). */
      fundFromWallet: async (campaignId, amount) => {
        const d0 = ref.current;
        const { balance } = bizWallet(d0.session.id, d0);
        if (amount > balance) throw new Error(`Your wallet has ${"₦" + Math.floor(balance).toLocaleString("en-NG")}. Fund it first.`);
        const reference = "WAL_" + Math.random().toString(36).slice(2, 10).toUpperCase();
        await enqueue(async () => must(await supabase.rpc("fund_campaign", { p_campaign: campaignId, p_amount: amount, p_source: "wallet", p_reference: reference })), silent);
        return { reference };
      },
      /** The signed-in business's category (also the default for its new campaigns). */
      setBusinessCategory: (category) => {
        const id = ref.current.session.id;
        update((d) => ({ ...d, businesses: d.businesses.map((b) => (b.id === id ? { ...b, category } : b)) }));
      },
      /**
       * The business changes its own campaign. Money and the fee stay as they were; once it's
       * funded the platforms stay too, the pay rate can only go up, and "share it out" can become
       * "no limit" but not go back.
       * The main hashtag can change: the old one is kept in pastHashtags, so videos already posted with
       * it can still be sent. The server holds the same rules (guard_campaign).
       */
      updateCampaign: (campaignId, patch) => {
        const d0 = ref.current;
        const c = d0.campaigns.find((x) => x.id === campaignId);
        if (d0.session.role !== "business" || !c || c.businessId !== d0.session.id) throw new Error("That isn't your campaign.");
        if (c.status === "finished" && c.endedBy) throw new Error("This campaign has ended, so it can't be changed.");
        const live = c.funded > 0;
        const { funded, fee, capPct, videoPct, maxPerVideo, spent, refunded, refundedFee, status, businessId, id, createdAt, pastHashtags, noLimit, ...rest } = patch; // eslint-disable-line no-unused-vars
        const next = { ...c, ...rest, editedAt: Date.now() };
        next.rate = clampRate(rest.rate ?? c.rate);
        if (noLimit && !isNoLimit(c)) Object.assign(next, { capPct: 100, videoPct: 0, maxPerVideo: 0 });
        if (noLimit === false && isNoLimit(c)) {
          if (live) throw new Error("Creators may already be filming for this gig, so you can't bring back a limit.");
          next.capPct = settingsOf(d0).capPct;
        }
        if (live) {
          if (next.rate < c.rate) throw new Error(`Creators already film for ${"₦" + c.rate} per 1,000 views, so the rate can only go up.`);
          if (!canChangeFollowers(c, next.minFollowers || 0)) throw new Error("Creators may already be filming, so you can lower the followers needed but not raise them.");
          if ((next.maxVideos || 0) !== (c.maxVideos || 0) && !canChangeVideos(c, next.maxVideos || 0)) throw new Error("Creators may already be filming, so you can allow more videos each but not fewer.");
          next.platforms = c.platforms;
          const past = c.pastHashtags || [];
          if (next.hashtag.toLowerCase() !== c.hashtag.toLowerCase() && !past.some((t) => t.toLowerCase() === c.hashtag.toLowerCase()))
            next.pastHashtags = [...past, c.hashtag];
        }
        update((d) => ({ ...d, campaigns: d.campaigns.map((x) => (x.id === campaignId ? next : x)) }));
        return next;
      },
      /** Delete a campaign that was never funded. The database refuses any other. */
      deleteCampaign: (id) =>
        enqueue(async () => {
          const gone = must(await supabase.from("campaigns").delete().eq("id", id).select("id"));
          if (!gone.length) throw new Error("Only a campaign you haven't funded can be deleted.");
        }, silent),
      /** Close a campaign nobody has sent a video to. All its money goes back to the wallet. Returns how much. */
      closeCampaign: (id) => enqueue(async () => Number(must(await supabase.rpc("close_campaign", { p_campaign: id }))), silent),
      setCampaignStatus: (campaignId, status) =>
        update((d) => ({ ...d, campaigns: d.campaigns.map((c) => (c.id === campaignId ? { ...c, status, pausedAt: status === "paused" ? Date.now() : null } : c)) })),
      /**
       * The business decides on a video submitted to its campaign, within 24 hours. Approving starts
       * the count: the server reads its views until day 7, then checks and pays them (api/tiktok/settle).
       * Declining needs a reason, which the creator sees. If the brief changed just before the video was
       * sent, or since, a decline goes to our team instead (the database decides that: decide_video).
       */
      decideVideo: (subId, approve, reason = "") => {
        const d0 = ref.current;
        const s = d0.subs.find((x) => x.id === subId);
        if (d0.session.role !== "business" || !s || !awaitingApproval(d0, d0.session.id).some((x) => x.id === subId))
          throw new Error("This video has already been decided.");
        if (!approve && !reason.trim()) throw new Error("Pick a reason, so the creator knows what went wrong.");
        const by = { decidedBy: "business", decidedAt: Date.now() };
        const next = approve
          ? { ...s, status: "approved", ...by }
          : briefEditsNear(d0, s).length
            ? { ...s, referredAt: Date.now(), referNote: reason.trim() }
            : { ...s, status: "declined", pay: 0, declineReason: reason.trim(), ...by };
        local((d) => ({ ...d, subs: d.subs.map((x) => (x.id === subId ? next : x)) }));
        enqueue(async () =>
          must(await supabase.rpc("decide_video", { p_sub: subId, p_approve: approve, p_reason: reason, p_check: null })),
        ).catch(() => {});
        return next;
      },
      /* ---------- creator ---------- */
      /** Save a gig to come back to, or take it off the list. Only this creator can see the list. */
      toggleSavedGig: (campaignId) => {
        const id = ref.current.session.id;
        let saved = false;
        update((d) => ({
          ...d,
          creators: d.creators.map((c) => {
            if (c.id !== id) return c;
            const list = c.savedGigs || [];
            saved = !list.includes(campaignId);
            return { ...c, savedGigs: saved ? [campaignId, ...list] : list.filter((x) => x !== campaignId) };
          }),
        }));
        return saved;
      },
      registerCreator: ({ password, email, ...form }) => signUp(email, password, { role: "creator", name: form.name, state: form.state }),
      logInCreator: (email, password) => passwordLogIn(email, password, "creator"),
      // Instagram's own log-in isn't set up yet, and a handle alone proves nothing.
      socialSignIn: async () => {
        throw new Error("Instagram log-in is coming soon. Continue with TikTok or your email for now.");
      },
      /** Back from TikTok's log-in page: swap the one-time code api/tiktok/callback made for a session. */
      tiktokLogIn: async (tokenHash) => {
        must(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" }));
        const d = await loadAll({ admin });
        if (d.session.role !== "creator") throw new Error("That TikTok account belongs to a business or admin login. Use your email to log in.");
        version.current++;
        ref.current = d;
        setDb(d);
        return d;
      },
      /** Back from TikTok's page on the Profile: link this TikTok account to the signed-in creator on the server. */
      /**
       * Re-read a submitted TikTok video's numbers from TikTok on the server (views by country,
       * watch time, where the views came from). Quietly does nothing if the creator connected
       * TikTok before the Business app was set up, or it isn't a TikTok video. With `say`, throws why.
       */
      refreshVideoStats: async (subId, say) => {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) return null;
        const show = (now) => local((d) => ({ ...d, subs: d.subs.map((x) => (x.id === subId ? { ...x, ...now } : x)) }));
        try {
          const r = await readVideoNumbers(subId, session.access_token, say);
          if (r?.stats) show({ stats: r.stats, statsCheckedAt: r.statsCheckedAt, missingAt: null });
          else if (r?.missingAt) show({ missingAt: r.missingAt });
          return r;
        } catch (e) {
          if (e.missingAt) show({ missingAt: e.missingAt });
          throw e;
        }
      },
      linkTikTokToAccount: async () => {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) throw new Error("Log in to your Createarn account first, then connect TikTok from your Profile.");
        await linkTikTokAccount(session.access_token);
      },
      // Real TikTok log-in came back (see src/lib/tiktok.js): save the profile on the signed-in creator.
      linkTikTok: ({ handle, tiktok }) => {
        const s = ref.current.session;
        if (s.role !== "creator") throw new Error("Log in to your Createarn account first, then connect TikTok from your Profile.");
        // Keep a short history of follower counts, so a sudden jump shows up in the account check.
        const withTikTok = (c) => ({
          ...c,
          accounts: { ...c.accounts, TikTok: handle },
          tiktok,
          tiktokHistory: [...(c.tiktokHistory || []), { at: Date.now(), followers: tiktok.followers ?? null, likes: tiktok.likes ?? null }].slice(-60),
        });
        update((d) => ({ ...d, creators: d.creators.map((c) => (c.id === s.id ? withTikTok(c) : c)) }));
        return { created: false, linked: true };
      },
      connectAccount: async (platform, handle) => {
        const res = await connectAccount(platform, handle);
        const id = ref.current.session.id;
        await update((d) => ({ ...d, creators: d.creators.map((c) => (c.id === id ? { ...c, accounts: { ...c.accounts, [platform]: res.handle } } : c)) }), silent);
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
            const accounts = { ...c.accounts };
            delete accounts[platform];
            return { ...c, accounts, ...(platform === "TikTok" ? { tiktok: null } : {}) };
          }),
        }));
      },
      /** Paystack confirms the account's name and the server saves it (the app can't write bank details). */
      saveBank: async ({ bankCode, bankName, accountNumber }) => {
        const id = ref.current.session.id;
        const { bank } = await saveBankAccount(await accessToken(), { bankCode, bankName, accountNumber });
        local((d) => ({ ...d, creators: d.creators.map((c) => (c.id === id ? { ...c, bank } : c)) }));
        return bank.accountName;
      },
      /** Creator picks one of their posts → we check hashtag + duplicates → pull stats → it waits for the business to approve it. */
      submitVideo: async (campaignId, post, { adsOk = false } = {}) => {
        const d0 = ref.current;
        const c = d0.campaigns.find((x) => x.id === campaignId);
        const me = d0.session.id;
        if (!c || c.status !== "active") throw new Error("This campaign is not taking videos right now");
        if (runningOut(c, d0.subs) === "full") throw new Error("This gig's money is almost finished, so it isn't taking new videos right now.");
        const allowed = campaignPlatforms(c);
        if (post.platform && !allowed.includes(post.platform)) throw new Error(`This gig only takes ${allowed.join(" or ")} videos`);
        if (![c.hashtag, ...(c.pastHashtags || [])].some((t) => post.caption.toLowerCase().includes(t.toLowerCase()))) throw new Error(`Add ${c.hashtag} to the caption so we know the video is for this campaign`);
        if (d0.subs.some((s) => s.postId === post.id || s.url === post.url)) throw new Error("This video has already been submitted");
        const block = joinBlock(c, d0.creators.find((x) => x.id === me), d0.subs);
        if (block) throw new Error(`${block.title}. ${block.text}`);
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
          check: null, // filled in once its views have been counted
          submittedAt: Date.now(),
          pay: 0,
          status: "awaiting",
          releaseAt: null,
          adsOk: !!c.adRights && adsOk, // the creator agreed to the business using it in ads
        };
        await update((d) => ({ ...d, subs: [...d.subs, sub] }), silent);
        // Swap the numbers the browser sent for ones the server reads from TikTok itself.
        if (sub.platform === "TikTok") actions.refreshVideoStats(sub.id).catch(() => {});
        return sub;
      },
      /** Ask our team to look at a video the business declined. Once per video. */
      askReview: async (subId, note) => {
        await enqueue(async () => must(await supabase.rpc("ask_review", { p_sub: subId, p_note: note })), silent);
      },
      /** Withdraw everything that's been paid. The server works out the amount and checks the account. */
      withdraw: async () => {
        const d0 = ref.current;
        const me = d0.creators.find((c) => c.id === d0.session.id);
        if (me.standing === "restricted") throw new Error("Withdrawals are paused while we review your account. We'll email you when it's done.");
        const w = walletFor(me.id, d0.subs, d0.withdrawals);
        if (Math.floor(w.available) < 100) throw new Error("Minimum withdrawal is ₦100");
        // The server works out the amount, sends the Paystack transfer and records it.
        const r = await requestWithdrawal(await accessToken());
        await refresh();
        return r;
      },
      /** Ask Paystack about this creator's withdrawals that are still on their way. */
      checkWithdrawals: async () => {
        await checkWithdrawals(await accessToken());
        await refresh();
      },
      /* ---------- complaints ---------- */
      /** A creator or business writes to the team. The database checks and saves it; returns its id. */
      openComplaint: ({ kind, topic, text, campaign, submission }) =>
        enqueue(async () => must(await supabase.rpc("open_complaint", { p_kind: kind, p_topic: topic, p_text: text, p_campaign: campaign || null, p_submission: submission || null }))),
      addToComplaint: (id, text) => enqueue(async () => must(await supabase.rpc("add_to_complaint", { p_id: id, p_text: text }))),
      settleComplaint: (id) => enqueue(async () => must(await supabase.rpc("settle_complaint", { p_id: id }))),
      /** They've read our reply. Not worth an error if it fails: it just stays marked as new. */
      seeComplaint: (id) => enqueue(async () => must(await supabase.rpc("see_complaint", { p_id: id })), silent).catch(() => {}),
      /** The team replies and/or closes it. The database logs it and emails them. */
      answerComplaint: (id, text, close) => {
        guard("complaints");
        return enqueue(async () => must(await supabase.rpc("answer_complaint", { p_id: id, p_text: text || null, p_close: !!close })));
      },
      /* ---------- admin ---------- */
      /**
       * One video, any status:
       *  approve  its views haven't been counted yet: it follows the brief, so the count starts and
       *           pays it on day 7. Already counted (review, flagged or rejected): pay it now.
       *  reject   no pay
       *  reverse  take back a payment still on hold (only payments from before December 2026 have one)
       *  release  end that hold now
       * `reason` says why it isn't paid. Needed to reject or reverse: the creator sees it.
       */
      adminVideo: (subId, action, reason = "") => {
        const m = guard("videos");
        const d0 = ref.current;
        const s0 = d0.subs.find((x) => x.id === subId);
        if (!s0) throw new Error("That video no longer exists.");
        if (action === "reverse" && !(s0.status === "paid" && s0.releaseAt > Date.now()))
          throw new Error("Only payments still on hold can be reversed. This one may already be withdrawn.");
        if (s0.status === "awaiting" && !withAdmin(s0)) throw new Error("The business still has time to decide on this one.");
        const why = reason.trim();
        if ((action === "reject" || action === "reverse") && !why) throw new Error("Pick a reason first. The creator will see it.");
        const unchecked = !s0.check;
        let result = s0;
        if (unchecked && (action === "approve" || action === "reject")) {
          const by = { decidedBy: "admin", decidedAt: Date.now() };
          result =
            action === "approve"
              ? { ...s0, status: "approved", declineReason: null, ...by }
              : s0.status === "approved"
                ? { ...s0, status: "rejected", pay: 0, declineReason: why, ...by }
                : { ...s0, status: "declined", pay: 0, declineReason: why, ...by };
          update((d) =>
            log(
              { ...d, subs: d.subs.map((x) => (x.id === subId ? result : x)) },
              m,
              action === "approve" ? "Approved video, counting views" : result.status === "rejected" ? "Stopped counting a video" : "Declined video",
              { type: "video", id: subId, label: `${crName(d, s0.creatorId)} · ${d.campaigns.find((x) => x.id === s0.campaignId)?.title || "campaign"}` },
              [why, s0.appealedAt ? "The creator asked for a review" : s0.referredAt ? "The business passed it on after changing the brief" : s0.status === "awaiting" ? "The business didn't answer in time" : ""].filter(Boolean).join(" · "),
            ),
          );
          return result;
        }
        update((d) => {
          const s = d.subs.find((x) => x.id === subId);
          const c = d.campaigns.find((x) => x.id === s.campaignId);
          const next =
            action === "approve"
              ? { ...s, status: "paid", pay: payFor({ ...c, spent: undefined }, d.subs, s.creatorId, s.check.payableViews, s.id), releaseAt: Date.now(), declineReason: null, decidedBy: "admin", decidedAt: Date.now() }
              : action === "release"
                ? { ...s, releaseAt: Date.now() - 1e3 }
                : { ...s, status: "rejected", pay: 0, declineReason: why, decidedBy: "admin", decidedAt: Date.now() };
          const what = { approve: "Approved video", reject: "Rejected video", reverse: "Reversed payment", release: "Released hold" }[action];
          const amount = action === "approve" ? next.pay : action === "reverse" ? -s.pay : null;
          const detail = action === "approve" ? `Paid ${naira(next.pay)} · score ${s.check?.score}` : action === "reverse" ? `Took back ${naira(s.pay)} · ${why}` : action === "release" ? "Creator can withdraw now" : `Score ${s.check?.score} · ${why}`;
          return log({ ...d, subs: d.subs.map((x) => (x.id === subId ? next : x)) }, m, what, { type: "video", id: subId, label: `${crName(d, s.creatorId)} · ${c?.title || "campaign"}` }, detail, amount);
        });
      },
      /** The rest of a video's pay, after its gig ran out of money and some came back. Returns the extra paid. */
      adminExtra: (subId, pay) => {
        guard("videos");
        return enqueue(async () => Number(must(await supabase.rpc("decide_extra", { p_sub: subId, p_pay: pay }))));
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
          return log({ ...d, campaigns: d.campaigns.map((x) => (x.id === id ? { ...x, ...patch, ...(patch.status ? { pausedAt: patch.status === "paused" ? Date.now() : null } : {}) } : x)) }, m, what, { type: "campaign", id, label: c.title }, changes || "No change");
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
        const m = guard(kind);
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
        const m = guard("creators");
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
      /** Something on a page's day-by-day view that has no decision of its own has been dealt with. */
      adminIssueDone: (page, x, note = "") => {
        const m = guard(page);
        const entry = { id: uid("i"), issue: x.id, page, at: Date.now(), byName: m.name || m.email, note };
        update((d) => log({ ...d, done: [...(d.done || []), entry] }, m, "Marked as done", { type: "issue", id: x.id, label: x.who }, [x.title, note].filter(Boolean).join(" · ")));
      },
      /* ---------- admin team ---------- */
      adminAddUser: ({ name, email, pages }) => {
        const m = guard("team");
        const e = (email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error("Enter a valid email address.");
        if (!pages.length) throw new Error("Tick at least one page for them.");
        if (ref.current.team.some((x) => x.email.toLowerCase() === e)) throw new Error("That email is already on the team.");
        update((d) =>
          log(
            { ...d, team: [...d.team, { id: uid("m"), name: (name || "").trim(), email: e, role: "staff", pages, status: "invited", addedAt: Date.now() }] },
            m,
            "Added admin user",
            { type: "member", label: name?.trim() || e },
            `${e}: ${pages.map(pageLabel).join(", ")}`,
          ),
        );
      },
      /** Change which pages an admin user has. The main admin always has them all. */
      adminSetPages: (id, pages) => {
        const m = guard("team");
        const x = ref.current.team.find((t) => t.id === id);
        if (!x) return;
        if (isMain(x)) throw new Error("The main admin always has every page.");
        if (!pages.length) throw new Error("Tick at least one page, or remove this person.");
        update((d) =>
          log({ ...d, team: d.team.map((t) => (t.id === id ? { ...t, pages } : t)) }, m, "Changed pages", { type: "member", id, label: x.name || x.email }, `${pagesText(x)} → ${pages.map(pageLabel).join(", ")}`),
        );
      },
      adminRemoveMember: (id) => {
        const m = guard("team");
        const x = ref.current.team.find((t) => t.id === id);
        if (!x) return;
        if (isMain(x)) throw new Error("The main admin can't be removed.");
        update((d) => log({ ...d, team: d.team.filter((t) => t.id !== id) }, m, "Removed admin user", { type: "member", label: x.name || x.email }, pagesText(x)));
      },
      /* ---------- admin sign-in ---------- */
      /** Email a sign-in link. Admin powers need this (a password session never counts as admin). */
      adminSendLink: async (email) => {
        const e = (email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error("Enter a valid email address.");
        await emailLink(e, { emailRedirectTo: window.location.origin + window.location.pathname, shouldCreateUser: true });
      },
      /** After the link: join the team if this email was invited. */
      adminClaim: async () => {
        must(await supabase.rpc("claim_admin"));
        const d = await loadAll({ admin });
        version.current++;
        ref.current = d;
        setDb(d);
        return d;
      },
    };
    return actions;
  }, [update, local, enqueue, refresh, admin]);

  const value = useMemo(
    () => ({ db, ...actions, toast, toastMsg, clearToast: () => setToastMsg(null) }),
    [db, actions, toast, toastMsg],
  );
  if (!db)
    return loadError ? (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
        <div>
          <p>Couldn't reach Createarn's server.</p>
          <small style={{ opacity: 0.6 }}>{loadError}</small>
          <p>
            <button onClick={refresh}>Try again</button>
          </p>
        </div>
      </div>
    ) : (
      <Loading />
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

