import { useState } from "react";
import { BudgetBreakdown } from "./components/BudgetBreakdown";
import { DEFAULT_CAP, DEFAULT_FEE, MIN_FUNDING, campaignMoney } from "../lib/payouts";
import { Field } from "../components/Field";
import { FundModal } from "./components/FundModal";
import { UploadField } from "./components/UploadField";
import { MoneyInput } from "../components/MoneyInput";
import { TagInput } from "../components/TagInput";
import { useMe, useStore } from "../context/StoreContext";
import { PLATFORMS } from "../lib/social";
import { naira } from "../lib/format";
import { PlatformMark } from "../components/SocialIcons";
import { CreatorHead } from "../creators/GigBoard";
import { CampaignFront } from "./CampaignCard";
import { StatePicker } from "../components/StatePicker";
import { CategoryPicker } from "../components/CategoryPicker";
import { LENGTHS, lengthAdvice } from "../lib/nigeria";
import "../creators/dash.css";
import "./biz.css";

// What creators earn is set by Createarn, not the business.
const RATE = 100;
const asTag = (s) => {
  const t = s.trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "");
  return t ? "#" + t : "";
};
const asHandle = (s) => {
  const t = s.trim().replace(/^@+/, "").replace(/[^\w.]/g, "");
  return t ? "@" + t : "";
};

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

export function NewCampaign({ go }) {
  const { createCampaign, setBusinessCategory } = useStore();
  const me = useMe();
  const base = (me?.name || "Brand").replace(/[^a-z0-9]/gi, "");
  const [f, setF] = useState({
    title: "",
    category: me?.category || "",
    brief: "",
    points: [],
    platforms: [...PLATFORMS],
    tagHandles: { TikTok: "", Instagram: "" },
    collab: false,
    hashtags: ["#" + base],
    assets: [],
    address: me?.area || "",
    links: [],
    whatsapp: "",
    states: [],
    length: "15-30",
    endDate: "",
    budget: 5e5,
  });
  const [created, setCreated] = useState(null);
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const put = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const togglePlat = (p) => {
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
    if (f.budget < MIN_FUNDING) return setErr(`The smallest budget is ${naira(MIN_FUNDING)}.`);
    setErr("");
    if (!me?.category) setBusinessCategory(f.category); // first campaign sets the business's category
    const { budget, ...rest } = f;
    const kit = [
      f.assets.some((a) => a.kind === "logo") && "logo",
      f.assets.filter((a) => a.kind === "photo").length && `${f.assets.filter((a) => a.kind === "photo").length} photos`,
      f.assets.some((a) => a.kind === "pricelist") && "price list",
      f.address && "address",
    ].filter(Boolean);
    // Files live in the browser's storage in this prototype, which holds about 5 MB in all.
    if (JSON.stringify(f.assets).length > 2.5e6) return setErr("Those files are too big to save in this prototype. Remove a photo or two and try again.");
    {
      setCreated(
        createCampaign({
          ...rest,
          hashtag: f.hashtags[0],
          tagHandles: Object.fromEntries(f.platforms.map((p) => [p, asHandle(f.tagHandles[p])])),
          materials: kit.length ? kit.join(", ").replace(/^./, (s) => s.toUpperCase()) : "",
          rate: RATE,
          capPct: DEFAULT_CAP,
          endDate: f.endDate || null,
        }),
      );
    }
  };

  const preview = {
    c: { ...f, hashtag: f.hashtags[0] || "#YourHashtag", title: f.title || "Your campaign title", status: "active", rate: RATE, fee: DEFAULT_FEE, funded: f.budget },
    m: campaignMoney({ funded: f.budget, fee: DEFAULT_FEE, rate: RATE, id: "_" }, []),
    subs: [],
    views: 0,
    creators: 0,
    flagged: 0,
    face: ["#f7a823", "#e0482a", "#7a3fd6"],
  };

  return (
    <form className="split bz-new" onSubmit={submit} noValidate={false}>
      <div className="bz-form">
        <CreatorHead label="Campaigns · new" title="New campaign" className="soft">
          Tell creators what to film. We handle the pay, the checks and the creators.
        </CreatorHead>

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
            <span id="bz-len">Video length</span>
            <div className="bz-lens" role="radiogroup" aria-labelledby="bz-len">
              {LENGTHS.map((l) => (
                <button
                  type="button"
                  role="radio"
                  key={l.key}
                  aria-checked={f.length === l.key}
                  className={"bz-len" + (f.length === l.key ? " on" : "")}
                  onClick={() => put("length", l.key)}
                >
                  <b>
                    {l.label}
                    {l.best && <i className="bz-best">Recommended</i>}
                  </b>
                  <small>{l.note}</small>
                </button>
              ))}
            </div>
            <p className="bz-advice">
              <b>Why 15–30s?</b> {lengthAdvice(f.platforms)}
            </p>
          </div>
        </Group>

        <Group n="2" title="Where it's posted" sub="Platforms, your handles and hashtags">
          <div className="field plat-pick">
            <span>Platforms</span>
            <div className="row tight">
              {PLATFORMS.map((p) => (
                <button type="button" key={p} aria-pressed={f.platforms.includes(p)} className={"plat-opt" + (f.platforms.includes(p) ? " on" : "")} onClick={() => togglePlat(p)}>
                  <PlatformMark platforms={[p]} size={20} />
                </button>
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

          <div className="field">
            <span>Campaign hashtags</span>
            <TagInput values={f.hashtags} onChange={(v) => put("hashtags", v)} clean={asTag} placeholder="#YourBrand" label="Campaign hashtags" max={6} first="main" words />
            <small className="mute">The first one is how we match each video to this campaign. Add up to 5 more.</small>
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

        <Group n="4" title="Audience and timing" sub="Optional">
          <div className="field">
            <span>Where should viewers be?</span>
            <StatePicker value={f.states} onChange={(v) => put("states", v)} label="States where viewers should be" />
            <small className="mute">Pick any states, or leave it on all of Nigeria. Creators see this before they film.</small>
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

        <Group n="5" title="Budget" sub="What you want to spend">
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
          <small className="mute">Next you move it in from your wallet, or pay with Paystack. Creators are only paid for verified views.</small>
        </Group>

        {err && (
          <p className="err" role="alert">
            {err}
          </p>
        )}
        <div className="cd-btns">
          <button className="cd-btn">Save and fund</button>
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
          <BudgetBreakdown amount={f.budget} fee={DEFAULT_FEE} rate={RATE} />
          <p className="cd-pc-note">Only views that pass our fake-view checks are paid. When the budget runs out, the campaign pauses until you top up.</p>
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
