import { useState } from "react";
import { BudgetBreakdown } from "./components/BudgetBreakdown";
import { MAX_RATE, MIN_FUNDING, MIN_RATE, REACH, budgetMoney, isNoLimit, videoLimit, clampRate, reachFor, settingsOf, splitBudget, tiktokPayFor } from "../lib/payouts";
import { Field } from "../components/Field";
import { FundModal } from "./components/FundModal";
import { UploadField } from "./components/UploadField";
import { MoneyInput } from "../components/MoneyInput";
import { TagInput } from "../components/TagInput";
import { useMe, useStore } from "../context/StoreContext";
import { PLATFORMS, SOON } from "../lib/social";
import { naira, usd } from "../lib/format";
import { PlatformMark, SoonTag } from "../components/SocialIcons";
import { CreatorHead } from "../creators/GigBoard";
import { CampaignFront } from "./CampaignCard";
import { StatePicker } from "../components/StatePicker";
import { CategoryPicker } from "../components/CategoryPicker";
import { lengthOf } from "../lib/nigeria";
import { ADVERTS, ADVERT_STARTS, DEFAULT_ADVERT, advertOf } from "../lib/advert";
import { FOLLOWERS, VIDEO_LIMITS, canChangeFollowers, canChangeVideos } from "../lib/joining";
import "../creators/dash.css";
import "./biz.css";

const asTag = (s) => {
  const t = s.trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "");
  return t ? "#" + t : "";
};
const asHandle = (s) => {
  const t = s.trim().replace(/^@+/, "").replace(/[^\w.]/g, "");
  return t ? "@" + t : "";
};

/** One choice from a few, each with a line about it. */
function Picks({ options, value, label, onPick, off }) {
  return (
    <div className="bz-lens" role="radiogroup" aria-labelledby={label}>
      {options.map((o) => (
        <button type="button" role="radio" key={o.key} disabled={!!off?.(o.key)} aria-checked={value === o.key} className={"bz-len" + (value === o.key ? " on" : "")} onClick={() => onPick(o.key)}>
          <b>
            {o.label}
            {o.best && <i className="bz-best">Recommended</i>}
          </b>
          <small>{o.note}</small>
        </button>
      ))}
    </div>
  );
}

/** One titled group of fields. */
function Group({ n, title, sub, children }) {
  return (
    <fieldset className="bz-group">
      <legend>
        <span className="bz-group-n">{n}</span>
        <span>
          <b>{title}</b>
          {sub && <small>{sub}</small>}
        </span>
      </legend>
      {children}
    </fieldset>
  );
}

/** Editing a campaign: the same form, filled in, with what can't change locked. */
export function EditCampaign({ go, params }) {
  return <NewCampaign go={go} params={params} edit />;
}

export function NewCampaign({ go, params = {}, edit = false }) {
  const { db, createCampaign, updateCampaign, setBusinessCategory, toast } = useStore();
  const old = edit ? db.campaigns.find((x) => x.id === params.id && x.businessId === db.session.id) : null;
  const live = !!old && old.funded > 0; // creators may already be filming: hashtag and platforms stay, rate only goes up
  // The business picks what creators earn (₦200–₦1,500 per 1,000 views). The fee and the limit per creator are set by Createarn.
  const { rate: DEFAULT, fee: FEE, capPct: CAP } = settingsOf(db);
  const me = useMe();
  const base = (me?.name || "Brand").replace(/[^a-z0-9]/gi, "");
  const [f, setF] = useState(() =>
    old
      ? {
          title: old.title || "",
          category: old.category || me?.category || "",
          brief: old.brief || "",
          points: old.points || [],
          platforms: old.platforms?.length ? old.platforms : [...PLATFORMS],
          tagHandles: { ...Object.fromEntries(PLATFORMS.map((p) => [p, ""])), ...(old.tagHandles || {}) },
          collab: !!old.collab,
          hashtags: old.hashtags?.length ? old.hashtags : [old.hashtag],
          assets: old.assets || [],
          address: old.address || "",
          links: old.links || [],
          whatsapp: old.whatsapp || "",
          states: old.states || [],
          length: old.length || "",
          advert: old.advert || (old.length ? "" : DEFAULT_ADVERT.advert),
          advertStart: old.advertStart || (old.length ? "" : DEFAULT_ADVERT.advertStart),
          endDate: old.endDate || "",
          budget: old.funded,
          rate: old.rate,
          noLimit: isNoLimit(old),
          minFollowers: old.minFollowers || 0,
          maxVideos: old.maxVideos || 0,
          adRights: !!old.adRights,
        }
      : {
    title: "",
    category: me?.category || "",
    brief: "",
    points: [],
    platforms: [...PLATFORMS],
    tagHandles: Object.fromEntries(PLATFORMS.map((p) => [p, ""])),
    collab: false,
    hashtags: ["#" + base],
    assets: [],
    address: me?.area || "",
    links: [],
    whatsapp: "",
    states: [],
    ...DEFAULT_ADVERT,
    endDate: "",
    budget: 5e5,
    rate: clampRate(DEFAULT),
    noLimit: false, // share it out: each creator can earn up to the usual cap
    adRights: false,
    minFollowers: 0, // anyone can join
    maxVideos: 0, // as many videos as they like
  },
  );
  const RATE = clampRate(f.rate);
  // What creators share, and the most one can earn when it's shared out.
  const forCreators = splitBudget(f.budget, old ? old.fee : FEE).creators;
  const money = edit && !old?.funded ? 0 : forCreators; // a draft's budget isn't known yet
  const SHARE = old && !isNoLimit(old) ? old.capPct : CAP;
  const reach = reachFor(RATE);
  const picked = advertOf(f); // the advert length, with what it does for the business
  const who = FOLLOWERS.find((o) => o.key === f.minFollowers);
  const [created, setCreated] = useState(null);
  const [err, setErr] = useState("");
  if (edit && !old)
    return (
      <div className="cd-page">
        <CreatorHead label="Campaigns" title="Campaign not found" className="soft">
          It may have been deleted.
        </CreatorHead>
        <button type="button" className="cd-btn" onClick={() => go("campaigns")}>
          Back to campaigns
        </button>
      </div>
    );
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const put = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const togglePlat = (p) => {
    if (live) return; // creators already post where the gig said
    const has = f.platforms.includes(p);
    if (has && f.platforms.length === 1) return; // at least one platform
    const platforms = has ? f.platforms.filter((x) => x !== p) : PLATFORMS.filter((x) => x === p || f.platforms.includes(x));
    setF({ ...f, platforms, collab: platforms.includes("Instagram") ? f.collab : false });
  };

  const submit = (e) => {
    e.preventDefault();
    const missing = f.platforms.filter((p) => !asHandle(f.tagHandles[p] || ""));
    if (missing.length) return setErr(`Add your ${missing.join(" and ")} handle – creators have to tag you.`);
    if (!f.category) return setErr("Pick a category so creators can find this gig.");
    if (!f.hashtags.length) return setErr("Add at least one hashtag.");
    if (!edit && f.budget < MIN_FUNDING) return setErr(`The smallest budget is ${naira(MIN_FUNDING)}.`);
    if (live && RATE < old.rate) return setErr(`Creators already film for ${naira(old.rate)} per 1,000 views, so the rate can only go up.`);
    setErr("");
    if (!me?.category) setBusinessCategory(f.category); // first campaign sets the business's category
    const { budget, ...rest } = f;
    const kit = [
      f.assets.some((a) => a.kind === "logo") && "logo",
      f.assets.filter((a) => a.kind === "photo").length && `${f.assets.filter((a) => a.kind === "photo").length} photos`,
      f.assets.some((a) => a.kind === "pricelist") && "price list",
      f.address && "address",
    ].filter(Boolean);
    const fields = {
      ...rest,
      hashtag: f.hashtags[0],
      tagHandles: Object.fromEntries(f.platforms.map((p) => [p, asHandle(f.tagHandles[p])])),
      materials: kit.length ? kit.join(", ").replace(/^./, (s) => s.toUpperCase()) : "",
      endDate: f.endDate || null,
      length: f.advert ? null : f.length, // an advert length replaces an older gig's video length
      advertStart: f.advert && f.advert !== "all" ? f.advertStart : null,
      rate: RATE,
      minFollowers: f.minFollowers || null,
      maxVideos: f.maxVideos || null,
    };
    if (edit) {
      try {
        updateCampaign(old.id, fields);
        toast(live ? "Saved. Creators see the updated gig straight away." : "Saved.");
        go("campaign", { id: old.id });
      } catch (e2) {
        setErr(e2.message);
      }
      return;
    }
    setCreated(createCampaign(fields));
  };

  const preview = {
    c: { ...f, hashtag: f.hashtags[0] || "#YourHashtag", title: f.title || "Your campaign title", status: "active", rate: RATE, fee: FEE, funded: f.budget },
    m: budgetMoney({ funded: f.budget, fee: FEE, rate: RATE, id: "_" }, []),
    subs: [],
    views: 0,
    creators: 0,
    flagged: 0,
    face: ["#f7a823", "#e0482a", "#7a3fd6"],
  };

  return (
    <form className="split bz-new" onSubmit={submit} noValidate={false}>
      <div className="bz-form">
        {edit ? (
          <CreatorHead label="Campaigns · edit" title="Edit campaign" className="soft">
            {live
              ? "Creators see your changes straight away. Videos sent before you save are still checked against the brief they were made for."
              : "Change anything you like before you fund it."}
          </CreatorHead>
        ) : (
          <CreatorHead label="Campaigns · new" title="New campaign" className="soft">
            Tell creators what to film. We handle the pay, the checks and the creators.
          </CreatorHead>
        )}

        <Group n="1" title="The video" sub="What creators should make">
          <Field label="Campaign title" required value={f.title} onChange={set("title")} placeholder="e.g. Jollof Friday lunch rush" maxLength={70} />
          <div className="field">
            <span>Category</span>
            <CategoryPicker value={f.category} onChange={(v) => put("category", v)} label="Campaign category" />
            <small className="mute">{me?.category ? "Your business category, picked for you. Change it if this campaign is different." : "Creators filter gigs by category."}</small>
          </div>
          <Field
            label="Brief for creators"
            as="textarea"
            rows={4}
            required
            value={f.brief}
            onChange={set("brief")}
            placeholder="What to film, the feel you want, the story"
          />
          <div className="field">
            <span>Must say or show</span>
            <TagInput
              values={f.points}
              onChange={(v) => put("points", v)}
              placeholder="e.g. Show the shop sign · Mention free delivery in Garki"
              label="Must say or show"
              max={8}
            />
            <small className="mute">Press Enter after each one. Creators see them as a checklist.</small>
          </div>
          <div className="field">
            <span id="bz-len">Advert length</span>
            <small className="mute">How long should your product be in the video? The video itself can be any length, so creators can fit it into what their followers already enjoy.</small>
            {f.length && !f.advert && (
              <p className="bz-advice">
                This gig asks for a <b>{lengthOf(f.length)?.label}</b> video. It stays that way unless you pick an advert length.
              </p>
            )}
            <Picks options={ADVERTS} value={f.advert} label="bz-len" onPick={(advert) => setF({ ...f, advert, advertStart: f.advertStart || DEFAULT_ADVERT.advertStart })} />
            {picked && (
              <div className={"bz-advert-note" + (picked.risky ? " warn" : "")} aria-live="polite">
                <p>
                  <b>Good for you:</b> {picked.good}
                </p>
                <p>
                  <b>Keep in mind:</b> {picked.mind}
                </p>
                {picked.risky && (
                  <button type="button" className="bz-amt" onClick={() => setF({ ...f, ...DEFAULT_ADVERT })}>
                    Use at least 10 seconds instead
                  </button>
                )}
              </div>
            )}
          </div>
          {f.advert && f.advert !== "all" && (
            <div className="field">
              <span id="bz-start">Where should it appear?</span>
              <Picks options={ADVERT_STARTS} value={f.advertStart} label="bz-start" onPick={(v) => put("advertStart", v)} />
              <small className="mute">You check this when you watch the video, before you approve it.</small>
            </div>
          )}
        </Group>

        <Group n="2" title="Where it's posted" sub="Platforms, your handles and hashtags">
          <div className="field plat-pick">
            <span>Platforms</span>
            <div className="row tight">
              {PLATFORMS.map((p) => (
                <button
                  type="button"
                  key={p}
                  aria-pressed={f.platforms.includes(p)}
                  disabled={live}
                  className={"plat-opt" + (f.platforms.includes(p) ? " on" : "")}
                  onClick={() => togglePlat(p)}
                >
                  <PlatformMark platforms={[p]} size={20} />
                </button>
              ))}
              {SOON.map((p) => (
                <span key={p} className="plat-opt is-soon">
                  <PlatformMark platforms={[p]} size={20} />
                  <SoonTag />
                </span>
              ))}
            </div>
          </div>

          <div className="bz-must">
            <span className="bz-lock" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <rect x="5" y="11" width="14" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
            </span>
            <span>
              <b>Creators always tag you.</b> Every video must tag your account, so the views lead back to you.
            </span>
          </div>
          <div className="g2">
            {f.platforms.map((p) => (
              <label className="field" key={p}>
                <span>
                  Your {p} handle <i className="bz-req">required</i>
                </span>
                <input
                  value={f.tagHandles[p]}
                  placeholder={"@" + base.toLowerCase()}
                  autoComplete="off"
                  onChange={(e) => put("tagHandles", { ...f.tagHandles, [p]: e.target.value })}
                  onBlur={(e) => put("tagHandles", { ...f.tagHandles, [p]: asHandle(e.target.value) })}
                />
              </label>
            ))}
          </div>

          {f.platforms.includes("Instagram") && (
            <label className="bz-switch">
              <input type="checkbox" checked={f.collab} onChange={(e) => put("collab", e.target.checked)} />
              <span className="bz-switch-ui" aria-hidden="true" />
              <span>
                <b>Ask for an Instagram Collab post</b>
                <small>Creators invite you as a collaborator, so the video also shows on your page. Optional.</small>
              </span>
            </label>
          )}

          <label className="bz-switch">
            <input type="checkbox" checked={f.adRights} onChange={(e) => put("adRights", e.target.checked)} />
            <span className="bz-switch-ui" aria-hidden="true" />
            <span>
              <b>Ask to use approved videos in your ads</b>
              <small>Each creator chooses whether to agree when they submit. You'll see who said yes beside each video.</small>
            </span>
          </label>

          <div className="field">
            <span>Campaign hashtags</span>
            <TagInput values={f.hashtags} onChange={(v) => put("hashtags", v)} clean={asTag} placeholder="#YourBrand" label="Campaign hashtags" max={6} first="main" words />
            <small className="mute">
              Creators must put the main hashtag in their caption, so we know the video is for this campaign. Tap "Make main" on another hashtag to choose it instead. Add up to 5 more.
            </small>
            {live && f.hashtags[0] && f.hashtags[0].toLowerCase() !== old.hashtag.toLowerCase() && (
              <p className="bz-locked" role="status">
                Your main hashtag will change from <b>{old.hashtag}</b> to <b>{f.hashtags[0]}</b>. Creators who already posted with {old.hashtag} can still send those videos.
              </p>
            )}
          </div>
        </Group>

        <Group n="3" title="Brand kit" sub="Files and details creators can use">
          <div className="bz-uploads">
            <UploadField kind="logo" label="Logo" files={f.assets} onChange={(v) => put("assets", v)} hint="PNG or JPG" />
            <UploadField kind="photo" label="Photos" max={6} files={f.assets} onChange={(v) => put("assets", v)} hint="Products, shop, menu – up to 6" />
            <UploadField
              kind="pricelist"
              label="Price list"
              accept="image/*,application/pdf"
              files={f.assets}
              onChange={(v) => put("assets", v)}
              hint="Photo or PDF"
            />
          </div>
          <Field label="Address" value={f.address} onChange={set("address")} placeholder="Shop 4, Jabi Lake Mall, Abuja" autoComplete="street-address" />
          <div className="g2">
            <Field label="WhatsApp for orders" type="tel" value={f.whatsapp} onChange={set("whatsapp")} placeholder="0803 000 0000" autoComplete="tel" />
            <div className="field">
              <span>Links</span>
              <TagInput
                values={f.links}
                onChange={(v) => put("links", v)}
                clean={(s) => s.trim().replace(/\s/g, "")}
                placeholder="Website, menu, photo folder"
                label="Links"
                max={4}
              />
            </div>
          </div>
        </Group>

        <Group n="4" title="Who can join, and when" sub="Optional">
          <div className="field">
            <span id="bz-who">Who can join this gig?</span>
            <small className="mute">We read each creator's followers from TikTok, so nobody can type in their own.</small>
            <Picks options={FOLLOWERS} value={f.minFollowers} label="bz-who" onPick={(v) => put("minFollowers", v)} off={(v) => live && !canChangeFollowers(old, v)} />
            {who && (
              <div className={"bz-advert-note" + (who.risky ? " warn" : "")} aria-live="polite">
                <p>
                  <b>Good for you:</b> {who.good}
                </p>
                <p>
                  <b>Keep in mind:</b> {who.mind}
                </p>
              </div>
            )}
            {live && <small className="mute">You can lower this, but not raise it: creators may already be filming.</small>}
          </div>
          <div className="field">
            <span id="bz-max">How many videos can each creator send?</span>
            <Picks options={VIDEO_LIMITS} value={f.maxVideos} label="bz-max" onPick={(v) => put("maxVideos", v)} off={(v) => live && !canChangeVideos(old, v)} />
            <small className="mute">
              A limit means fewer videos for you to check. Videos you decline count too.{live ? " You can allow more, but not fewer: creators may already be filming." : ""}
            </small>
          </div>
          <div className="field">
            <span>Which states should see this gig?</span>
            <StatePicker value={f.states} onChange={(v) => put("states", v)} label="States that see this gig" />
            <small className="mute">Only creators in the states you pick can see this gig and send videos. Leave it on all of Nigeria to reach the most creators.</small>
          </div>
          <Field
            label="Run until"
            type="date"
            value={f.endDate}
            min={new Date().toISOString().slice(0, 10)}
            onChange={set("endDate")}
            hint="Leave empty to run until the budget is used up."
          />
        </Group>

        <Group n="5" title="Pay and budget" sub="What creators earn and what you spend">
          <div className="field bz-rate">
            <label htmlFor="bz-rate">
              <span>Pay creators per 1,000 views</span>
              <b className="bz-rate-val">{naira(RATE)}</b>
            </label>
            <input
              id="bz-rate"
              type="range"
              min={live ? old.rate : MIN_RATE}
              max={MAX_RATE}
              step={10}
              value={RATE}
              onChange={(e) => put("rate", Math.max(live ? old.rate : MIN_RATE, +e.target.value))}
              style={{ "--p": `${((RATE - (live ? old.rate : MIN_RATE)) / (MAX_RATE - (live ? old.rate : MIN_RATE) || 1)) * 100}%` }}
            />
            <div className="row chips-row">
              {[200, 500, 1000, 1500].filter((v) => !live || v >= old.rate).map((v) => (
                <button type="button" className={"bz-amt" + (RATE === v ? " on" : "")} onClick={() => put("rate", v)} key={v}>
                  {naira(v)}
                </button>
              ))}
              <span className="bz-usd">≈ {usd(RATE)}</span>
            </div>
            <div className={"bz-reach " + reach.key} aria-live="polite">
              <div className="bz-reach-head">
                <span>Visibility</span>
                <b>{reach.label}</b>
              </div>
              <div className="bz-reach-bars" aria-hidden="true">
                {REACH.map((t) => (
                  <i key={t.key} className={RATE >= t.min ? "on" : ""} />
                ))}
              </div>
              <small>{reach.note}</small>
            </div>
            <small className="mute">
              From {naira(MIN_RATE)} to {naira(MAX_RATE)} (about $1). Higher-paying gigs are shown to creators first, so more of them join and your brand is seen by
              more people. Each ₦ buys fewer paid views, but views keep counting free after a creator reaches their limit. 100,000 views pays a creator{" "}
              {naira(100 * RATE)}; TikTok would pay about {naira(tiktokPayFor(1e5, db))}.
            </small>
          </div>

          {edit ? (
            <p className="bz-locked">
              {live ? `You can raise the pay rate, but not lower it: creators are already filming for ${naira(old.rate)}. ` : ""}
              To add money, use <b>Top up</b> on the campaign page.
              {videoLimit(old) > 0 ? ` One video can earn at most ${naira(videoLimit(old))}; that limit stays as you set it.` : ""}
            </p>
          ) : (
            <>
          <label className="field" htmlFor="bz-budget">
            <span>Budget</span>
          </label>
          <MoneyInput id="bz-budget" value={f.budget} onChange={(v) => put("budget", v)} />
          <div className="row chips-row">
            {[1e5, 25e4, 5e5, 1e6, 25e5].map((v) => (
              <button type="button" className="bz-amt" onClick={() => put("budget", v)} key={v}>
                {naira(v)}
              </button>
            ))}
          </div>
          <small className="mute">Next you move it in from your wallet, or pay with Paystack. You approve each video before it can earn, and creators are only paid for verified views.</small>

            </>
          )}

          <div className="field bz-share" role="group" aria-labelledby="bz-share-l">
            <span id="bz-share-l">How should creators share the money?</span>
            <div className="bz-share-opts">
              {[
                [false, "Share it out", `Each creator can earn up to ${SHARE}%${money ? ` (${naira((money * SHARE) / 100)})` : ""}.`, "More creators get paid, so you get more videos and reach different audiences.", "Bigger creators may skip it, because their pay stops at the limit."],
                [true, "No limit", `One great video can earn everything${money ? ` (${naira(money)})` : ""}.`, "More attractive to bigger creators, and to anyone whose video takes off.", "The money can run out quickly, so fewer creators may get paid. You could end up with just one or two videos."],
              ].map(([v, name, what, good, catchy]) => {
                const on = f.noLimit === v;
                const stuck = live && isNoLimit(old) && !v; // it can't go back once creators can see the gig
                return (
                  <button type="button" aria-pressed={on} className={"bz-share-opt" + (on ? " on" : "")} disabled={stuck} onClick={() => put("noLimit", v)} key={name}>
                    <b>
                      {name}
                      {!v && !edit && <small>Recommended</small>}
                    </b>
                    <span>{what}</span>
                    <span>
                      <i>Good for you:</i> {good}
                    </span>
                    <span>
                      <i>Keep in mind:</i> {catchy}
                    </span>
                  </button>
                );
              })}
            </div>
            {live && !isNoLimit(old) && f.noLimit && (
              <p className="bz-limit-sum warn" role="status">
                You can't go back to sharing it out after you save, because creators may already be filming.{videoLimit(old) > 0 ? " This also removes the limit per video." : ""}
              </p>
            )}
            {live && isNoLimit(old) && <small className="mute">This gig has no limit. It can't go back, because creators may already be filming.</small>}
          </div>
        </Group>

        {err && (
          <p className="err" role="alert">
            {err}
          </p>
        )}
        {live && (
          <p className="cd-dim">
            We keep what the gig said before each edit. Only you and Createarn can see it. For 7 days after you change the brief, creators see a short note of what's different. If a video is sent within 24 hours of a change to the brief, you can still approve it, but our team decides if you want to decline it.
          </p>
        )}
        <div className="cd-btns">
          <button className="cd-btn">{edit ? "Save changes" : "Save and fund"}</button>
          {edit && (
            <button type="button" className="cd-btn ghost" onClick={() => go("campaign", { id: old.id })}>
              Cancel
            </button>
          )}
        </div>
      </div>

      <div className="sticky-col">
        <div className="bz-preview" aria-hidden="true">
          <span className="cd-focus-cap">How creators will see it</span>
          <div className="bz-static flat">
            <CampaignFront v={preview} />
          </div>
        </div>
        <div className="cd-pc sky bz-break">
          <span className="cd-pc-badge">Your budget</span>
          <BudgetBreakdown amount={f.budget} fee={FEE} rate={RATE} />
          <p className="cd-pc-note">Only views on videos you approve that also pass our fake-view checks are paid. We tell you when 20% is left. At 5%, creators can't send new videos until you top up.</p>
        </div>
      </div>

      {created && (
        <FundModal
          campaign={created}
          defaultAmount={f.budget}
          go={go}
          onClose={() =>
            go("campaign", {
              id: created.id,
            })
          }
        />
      )}
    </form>
  );
}
