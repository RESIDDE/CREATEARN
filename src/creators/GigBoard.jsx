import { useEffect, useRef, useState } from "react";
import { EmptyState } from "../components/EmptyState";
import { Deck3D } from "../components/Deck3D";
import { FACES } from "../components/faces";
import { byPay, campaignMoney, isOpenGig, isNoLimit, runningOut } from "../lib/payouts";
import { compact, naira, rateBoth, usd } from "../lib/format";
import { useMe, useStore } from "../context/StoreContext";
import { PlatformMark } from "../components/SocialIcons";
import { PLATFORMS, campaignPlatforms, onLiveApp } from "../lib/social";
import { CATEGORIES, categoryLabel, categoryOf } from "../lib/categories";
import { endDateLabel } from "../lib/format";
import { followersText, joinBlock } from "../lib/joining";
import { gigIsFor, statesText } from "../lib/nigeria";
import { usePages } from "../admin/parts";
import "./dash.css";

const money = (n) => "₦" + compact(n);

/** Label, big condensed title and a line of copy: the head of every creator page. */
export function CreatorHead({ label, title, children, className = "" }) {
  return (
    <header className={"cd-head " + className}>
      <span className="cd-label">{label}</span>
      <h1>{title}</h1>
      {children && <p className="cd-dim">{children}</p>}
    </header>
  );
}

/** The campaign's cover (its first photo) and logo, from the files the business uploaded. */
export function campaignImages(c) {
  const files = (c?.assets || []).filter((a) => a?.url && /^image\//.test(a.type || "image/"));
  return { cover: files.find((a) => a.kind === "photo")?.url || null, logo: files.find((a) => a.kind === "logo")?.url || null };
}

/** Front of a gig card: business, title, hashtag, pay rate and how much of the pool is left. */
export function GigFront({ g, i = 0 }) {
  const vars = { "--a": g.face[0], "--b": g.face[1], "--c": g.face[2], "--delay": `${-i * 1.4}s` };
  const { cover, logo } = campaignImages(g.c);
  return (
    <div className={"cd-gig" + (cover ? " has-cover" : "")} style={vars}>
      {cover ? (
        <>
          <img className="cd-gig-cover" src={cover} alt="" decoding="async" draggable="false" />
          <span className="cd-gig-shade" />
        </>
      ) : (
        <span className="dk-art" />
      )}
      <span className="dk-sheen" />
      <span className="cd-gig-top">
        {logo ? (
          <img className="cd-avatar is-logo" src={logo} alt={`${g.b?.name || "Business"} logo`} loading="lazy" draggable="false" />
        ) : (
          <span className="cd-avatar">{(g.b?.name || "?").slice(0, 1)}</span>
        )}
        <PlatformMark platforms={campaignPlatforms(g.c)} className="cd-plat" stack />
      </span>
      <span className="cd-gig-mid">
        <small className="dk-mono">{g.b?.name}</small>
        <b>{g.c.title}</b>
        <span className="cd-tag dk-mono">{g.c.hashtag}</span>
      </span>
      <span className="cd-gig-foot">
        <span className="cd-rate">
          <span className="cd-rate-row">
            <span className="dk-big">{naira(g.c.rate)}</span>
            <span className="cd-usd dk-mono">{usd(g.c.rate)}</span>
          </span>
          <small className="dk-cap">per 1,000 views</small>
        </span>
        <span className="cd-gig-bar">
          <i style={{ width: `${100 - g.m.usedPct}%` }} />
        </span>
        <span className="cd-gig-meta dk-mono">
          <span>{money(g.m.left)} left</span>
          <span>{g.earned == null ? `${g.c.hashtag}` : `you ${money(g.earned)}`}</span>
        </span>
      </span>
    </div>
  );
}

/** A gig's card colours: the same ones it has on the gigs deck. */
export function gigFace(db, campaignId) {
  const live = db.campaigns.filter((c) => isOpenGig(c, db)).sort(byPay);
  const i = Math.max(0, live.findIndex((c) => c.id === campaignId));
  return FACES[i % FACES.length];
}

const BookmarkIcon = ({ on }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 3.5h12v17l-6-4.2-6 4.2z" />
  </svg>
);

/** Save a gig to come back to later. `icon`: just the bookmark, for tight rows. */
export function SaveGig({ id, title, icon = false, className = "" }) {
  const { toggleSavedGig, toast } = useStore();
  const me = useMe();
  const on = !!me?.savedGigs?.includes(id);
  const click = () => {
    try {
      toast(toggleSavedGig(id) ? "Saved. You'll find it under Saved gigs." : "Removed from your saved gigs.");
    } catch (e) {
      toast(e.message, "err");
    }
  };
  return (
    <button
      type="button"
      className={"cd-save" + (icon ? " icon" : "") + (on ? " on" : "") + (className ? " " + className : "")}
      aria-pressed={on}
      aria-label={icon ? (on ? `Saved: ${title}. Tap to remove` : `Save ${title} for later`) : undefined}
      title={icon ? (on ? "Saved" : "Save for later") : undefined}
      onClick={click}
    >
      <BookmarkIcon on={on} />
      {!icon && <span>{on ? "Saved" : "Save for later"}</span>}
    </button>
  );
}

/** Why a saved gig can't take videos right now, or null when it can. */
function closedReason(c, db, me) {
  if (db.businesses.find((b) => b.id === c.businessId)?.suspended) return "Not available right now";
  if (c.status === "paused") return "Paused for now";
  if (c.status === "finished") return c.endedBy ? "Closed" : "Closed: the money ran out";
  if (runningOut(c, db.subs) === "full") return "Not taking new videos: the money is almost finished";
  if (!onLiveApp(c)) return `${campaignPlatforms(c).join(" and ")} is coming soon`;
  if (!gigIsFor(c, me)) return "Not open to your state";
  return joinBlock(c, me, db.subs)?.short || null;
}

/** Gigs this creator saved to come back to, open ones first. */
function SavedGigs({ db, me, open }) {
  const list = (me.savedGigs || [])
    .map((id) => db.campaigns.find((c) => c.id === id))
    .filter((c) => c && c.status !== "draft")
    .map((c) => ({ c, b: db.businesses.find((x) => x.id === c.businessId), m: campaignMoney(c, db.subs), why: closedReason(c, db, me) }))
    .sort((a, b) => !!a.why - !!b.why);
  const [page, pager] = usePages(list, PER_PAGE, "saved");
  if (!list.length) return null;
  return (
    <section className="cd-below cd-saved" id="saved-gigs" aria-labelledby="saved-h">
      <div className="gf-head">
        <h2 className="cd-h2" id="saved-h">
          Saved gigs <small>{list.length}</small>
        </h2>
      </div>
      <ul className="cd-list">
        {page.map((g) => (
          <li key={g.c.id} className="cd-row">
            <button className={"cd-opt" + (g.why ? " off" : "")} onClick={() => open(g)}>
              <span className="cd-opt-logo">
                <PlatformMark platforms={campaignPlatforms(g.c)} named={false} size={24} />
              </span>
              <span className="cd-opt-text">
                <span className="cd-opt-label">
                  <b>{g.c.title}</b> <small>({g.b?.name})</small>
                </span>
                <span className="cd-opt-desc">
                  {g.why ? g.why : `${rateBoth(g.c.rate)} per 1,000 views · ${naira(g.m.left)} left`}
                  {!g.why && g.c.endDate ? ` · ${endDateLabel(g.c.endDate)}` : ""}
                </span>
              </span>
            </button>
            <SaveGig id={g.c.id} title={g.c.title} icon />
          </li>
        ))}
      </ul>
      {pager}
    </section>
  );
}

/**
 * Open gigs as a turning deck of tall cards, like the creator log-in screen.
 * The front card's details sit beside it; tap a card (or "Open gig") to open it.
 * Every gig is also listed underneath for a quick scan.
 * Creators only get gigs that are open to their state, or to all of Nigeria.
 */
export function GigBoard({ go }) {
  const { db } = useStore();
  const me = useMe();
  const deck = useRef(null);
  const [active, setActive] = useState(0);
  const connected = PLATFORMS.some((p) => me.accounts[p]);

  const all = db.campaigns
    .filter((c) => isOpenGig(c, db))
    .sort(byPay) // highest pay first: better-paying gigs get seen first
    .map((c, i) => {
      const m = campaignMoney(c, db.subs);
      const b = db.businesses.find((x) => x.id === c.businessId);
      const earned = db.subs.filter((s) => s.campaignId === c.id && s.creatorId === me.id).reduce((a, s) => a + s.pay, 0);
      return { c, b, m, earned, block: joinBlock(c, me, db.subs), cap: (m.pool * c.capPct) / 100, face: FACES[i % FACES.length] };
    });
  const gigs = all.filter((g) => gigIsFor(g.c, me));
  const open = (g) => go("gig", { id: g.c.id });

  if (!gigs.length)
    return (
      <div className="cd-page">
        <CreatorHead label="Gigs" title="Open gigs" />
        {all.length && !me.state ? (
          <EmptyState
            title="Choose your state to see gigs"
            action={
              <button className="cd-btn" onClick={() => go("profile")}>
                Choose my state
              </button>
            }
          >
            Businesses choose which states see their gigs.
          </EmptyState>
        ) : (
          <EmptyState title={all.length ? `No gigs for ${me.state} right now` : "No live gigs right now"}>
            New campaigns show up here as soon as a business funds them.
          </EmptyState>
        )}
        <SavedGigs db={db} me={me} open={open} />
      </div>
    );

  // The deck needs a few cards to fold nicely; repeat short lists.
  const cards = [...gigs];
  while (cards.length < 5) cards.push(...gigs.slice(0, 5 - cards.length));
  const cur = cards[active] || cards[0];
  const vars = (g, i) => ({ "--a": g.face[0], "--b": g.face[1], "--c": g.face[2], "--delay": `${-i * 1.4}s` });

  return (
    <div className="cd">
      <section className="cd-hero">
        <div className="cd-side">
          <CreatorHead label={`Gigs · ${gigs.length} live`} title="Open gigs" className="soft">
            Pick a gig, post a video with its hashtag, then submit it. You're paid for every 1,000 verified views.
          </CreatorHead>

          {!connected && (
            <button className="cd-opt cd-connect" onClick={() => go("profile")}>
              <span className="cd-opt-logo">
                <PlatformMark platforms={PLATFORMS} named={false} size={24} />
              </span>
              <span className="cd-opt-text">
                <span className="cd-opt-label">
                  <b>Connect TikTok</b> <small>(first step)</small>
                </span>
                <span className="cd-opt-desc">We read your real view counts from there. Instagram and X are coming soon.</span>
              </span>
              <span className="cd-opt-go" aria-hidden="true">→</span>
            </button>
          )}

          {!me.state && (
            <button className="cd-opt cd-connect" onClick={() => go("profile")}>
              <span className="cd-opt-text">
                <span className="cd-opt-label">
                  <b>Choose your state</b>
                </span>
                <span className="cd-opt-desc">Some gigs are only for certain states. Add yours to see them.</span>
              </span>
              <span className="cd-opt-go" aria-hidden="true">→</span>
            </button>
          )}

          {/* The front card, in words, as a soft option card */}
          <div className="cd-focus" aria-live="polite">
            <span className="cd-focus-cap">In the spotlight</span>
            <div className="cd-focus-card">
              <div className="cd-focus-row">
                <span className="cd-opt-logo">
                  <PlatformMark platforms={campaignPlatforms(cur.c)} named={false} size={24} />
                </span>
                <span className="cd-opt-text">
                  <span className="cd-opt-label">
                    <b>{cur.c.title}</b> <small>({cur.b?.name})</small>
                  </span>
                  <span className="cd-opt-desc">
                    {[cur.b?.area, `${rateBoth(cur.c.rate)} per 1,000 views`, cur.c.hashtag, followersText(cur.c)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </div>
              <div className="cd-pool">
                <div className="cd-bar thin">
                  <i style={{ width: `${100 - cur.m.usedPct}%` }} />
                </div>
                <span className="cd-opt-desc">
                  {naira(cur.m.pool)} for creators · {isNoLimit(cur.c) ? "no limit per creator" : `your share ${naira(cur.cap)}`}{cur.earned > 0 ? ` (${naira(cur.earned)} earned)` : ""}
                </span>
              </div>
              <div className="cd-btns">
                <button className="cd-btn sm" onClick={() => open(cur)}>
                  Open gig
                </button>
                <button className="cd-btn sm ghost" onClick={() => deck.current?.next()}>
                  Next gig
                </button>
                <SaveGig id={cur.c.id} title={cur.c.title} />
              </div>
            </div>
          </div>
        </div>

        <div className="cd-stage-wrap">
          <Deck3D
            ref={deck}
            className="cd-stage"
            axis="x"
            aspect={9 / 16}
            fill={0.3}
            fillSmall={0.5}
            maxW={300}
            autoplay={4500}
            items={cards}
            onActive={setActive}
            onSelect={(i) => open(cards[i])}
            label="Open gigs. Swipe, scroll or use the arrow keys; press Enter or tap the front card to open it."
            renderFront={(g, i) => <GigFront g={g} i={i} />}
            renderBack={(g, i) => (
              <div className="cd-gig" style={vars(g, i)}>
                <span className="dk-blur" />
                <span className="cd-gig-back dk-mono">
                  <b>The brief</b>
                  <small>{g.c.brief}</small>
                  {g.c.materials && <small>Provided: {g.c.materials}</small>}
                </span>
              </div>
            )}
          />
          <p className="cd-hint cd-mono" aria-hidden="true">
            <span className="cd-wide">Scroll or drag · click a card to open it</span>
            <span className="cd-small">Swipe · tap a card to open it</span>
          </p>
        </div>
      </section>

      <SavedGigs db={db} me={me} open={open} />
      <AllGigs gigs={gigs} db={db} cur={cur} open={open} />
    </div>
  );
}
GigBoard.bleed = true;

const PER_PAGE = 6;
const SORTS = [
  ["pay", "Highest pay"],
  ["new", "Newest"],
  ["pool", "Most left to earn"],
  ["ending", "Ending soon"],
];

const NO_FILTERS = { cat: "all", plat: "any", sort: "pay" };
const PLATS = [["any", "Any app"], ...PLATFORMS.map((p) => [p, p])];

/** Gigs that pass the search and filters, in the chosen order. */
function applyFilters(list, f, words) {
  return list
    .filter((g) => f.cat === "all" || g.cat === f.cat)
    .filter((g) => f.plat === "any" || campaignPlatforms(g.c).includes(f.plat))
    .filter((g) => !words || [g.c.title, g.b?.name, ...(g.c.hashtags || [g.c.hashtag])].join(" ").toLowerCase().includes(words))
    .sort((a, b) =>
      f.sort === "pool"
        ? b.m.left - a.m.left
        : f.sort === "ending"
          ? (a.c.endDate ? Date.parse(a.c.endDate) : Infinity) - (b.c.endDate ? Date.parse(b.c.endDate) : Infinity)
          : f.sort === "new"
            ? b.c.createdAt - a.c.createdAt
            : byPay(a.c, b.c),
    );
}

const FilterIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M4 6h16M7 12h10M10 18h4" />
  </svg>
);

/**
 * Every live gig, searchable, a page at a time. Filters (category, app, sort) live behind
 * one filter button: pick them in the panel, tap "Show", and the panel closes on the result.
 */
function AllGigs({ gigs, db, cur, open }) {
  const [q, setQ] = useState("");
  const [f, setF] = useState(NO_FILTERS); // applied
  const [draft, setDraft] = useState(NO_FILTERS); // being picked in the panel
  const [panel, setPanel] = useState(false);
  const [page, setPage] = useState(1);
  const top = useRef(null);
  const btn = useRef(null);
  const box = useRef(null);

  const withCat = gigs.map((g) => ({ ...g, cat: categoryOf(g.c, db) }));
  const counts = withCat.reduce((a, g) => ({ ...a, [g.cat]: (a[g.cat] || 0) + 1 }), {});
  const cats = CATEGORIES.filter((c) => counts[c.key]);
  const words = q.trim().toLowerCase();
  const shown = applyFilters(withCat, f, words);
  const preview = applyFilters(withCat, draft, words).length;
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const p = Math.min(page, pages);
  const list = shown.slice((p - 1) * PER_PAGE, p * PER_PAGE);

  // The filters in use, as removable tags under the search.
  const active = [
    f.cat !== "all" && ["cat", categoryLabel(f.cat)],
    f.plat !== "any" && ["plat", f.plat],
    f.sort !== "pay" && ["sort", SORTS.find(([k]) => k === f.sort)[1]],
  ].filter(Boolean);

  const openPanel = () => {
    setDraft(f);
    setPanel(true);
  };
  const apply = (next) => {
    setF(next);
    setPage(1);
    setPanel(false);
    btn.current?.focus();
  };
  const goPage = (n) => {
    setPage(n);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  useEffect(() => {
    if (!panel) return;
    const esc = (e) => e.key === "Escape" && (setPanel(false), btn.current?.focus());
    const away = (e) => !box.current?.contains(e.target) && !btn.current?.contains(e.target) && setPanel(false);
    document.addEventListener("keydown", esc);
    document.addEventListener("pointerdown", away);
    return () => {
      document.removeEventListener("keydown", esc);
      document.removeEventListener("pointerdown", away);
    };
  }, [panel]);

  const pick = (k, v) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <section className="cd-below" ref={top} aria-labelledby="all-gigs">
      <div className="gf-head">
        <h2 className="cd-h2" id="all-gigs">
          All gigs <small>{shown.length === gigs.length ? gigs.length : `${shown.length} of ${gigs.length}`}</small>
        </h2>
        <div className="gf-tools">
          <label className="gf-search">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search gigs, businesses, hashtags"
              aria-label="Search gigs"
            />
          </label>
          <div className="gf-anchor">
            <button
              ref={btn}
              type="button"
              className={"gf-btn" + (active.length ? " on" : "")}
              onClick={() => (panel ? setPanel(false) : openPanel())}
              aria-expanded={panel}
              aria-controls="gf-panel"
              aria-label={active.length ? `Filters, ${active.length} on` : "Filters"}
            >
              <FilterIcon />
              <span className="gf-btn-text">Filters</span>
              {active.length > 0 && <i className="gf-badge">{active.length}</i>}
            </button>

            {panel && (
              <>
                <div className="gf-scrim" aria-hidden="true" />
                <div className="gf-panel" id="gf-panel" ref={box} role="dialog" aria-label="Filter gigs">
                  <div className="gf-panel-head">
                    <b>Filter gigs</b>
                    <button type="button" className="gf-x" onClick={() => setPanel(false)} aria-label="Close filters">
                      ×
                    </button>
                  </div>

                  <fieldset className="gf-group">
                    <legend>Category</legend>
                    <div className="gf-cats">
                      <button type="button" aria-pressed={draft.cat === "all"} className={"gf-cat" + (draft.cat === "all" ? " on" : "")} onClick={() => pick("cat", "all")}>
                        All <small>{gigs.length}</small>
                      </button>
                      {cats.map((c) => (
                        <button type="button" aria-pressed={draft.cat === c.key} key={c.key} className={"gf-cat" + (draft.cat === c.key ? " on" : "")} onClick={() => pick("cat", c.key)}>
                          {c.label} <small>{counts[c.key]}</small>
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  {PLATFORMS.length > 1 && (
                    <fieldset className="gf-group">
                      <legend>App</legend>
                      <div className="gf-seg">
                        {PLATS.map(([k, l]) => (
                          <button type="button" aria-pressed={draft.plat === k} key={k} className={draft.plat === k ? "on" : ""} onClick={() => pick("plat", k)}>
                            {k !== "any" && <PlatformMark platforms={[k]} named={false} size={14} />}
                            {l}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  )}

                  <fieldset className="gf-group">
                    <legend>Sort by</legend>
                    <div className="gf-seg">
                      {SORTS.map(([k, l]) => (
                        <button type="button" aria-pressed={draft.sort === k} key={k} className={draft.sort === k ? "on" : ""} onClick={() => pick("sort", k)}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <div className="gf-panel-foot">
                    <button type="button" className="gf-reset" onClick={() => setDraft(NO_FILTERS)}>
                      Reset
                    </button>
                    <button type="button" className="cd-btn" onClick={() => apply(draft)} disabled={!preview}>
                      {preview ? `Show ${preview} gig${preview === 1 ? "" : "s"}` : "No gigs match"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {active.length > 0 && (
        <div className="gf-active" aria-label="Filters in use">
          {active.map(([k, l]) => (
            <button type="button" key={k} className="gf-tag" onClick={() => apply({ ...f, [k]: NO_FILTERS[k] })} aria-label={`Remove filter: ${l}`}>
              {l} <span aria-hidden="true">×</span>
            </button>
          ))}
          <button type="button" className="gf-clear" onClick={() => apply(NO_FILTERS)}>
            Clear all
          </button>
        </div>
      )}

      {list.length ? (
        <ul className="cd-list">
          {list.map((g) => {
            const on = cur.c.id === g.c.id;
            return (
              <li key={g.c.id} className="cd-row">
                <button className={"cd-opt" + (on ? " on" : "") + (g.block ? " off" : "")} onClick={() => open(g)}>
                  <span className="cd-opt-logo">
                    <PlatformMark platforms={campaignPlatforms(g.c)} named={false} size={24} />
                  </span>
                  <span className="cd-opt-text">
                    <span className="cd-opt-label">
                      <b>{g.c.title}</b> <small>({g.b?.name})</small>
                    </span>
                    <span className="cd-opt-desc">
                      {categoryLabel(g.cat)} · {rateBoth(g.c.rate)} per 1,000 views · {naira(g.m.left)} left
                      {g.c.endDate ? ` · ${endDateLabel(g.c.endDate)}` : ""}
                      {g.c.states?.length ? ` · For ${statesText(g.c)}` : ""}
                      {g.c.minFollowers > 0 ? ` · ${followersText(g.c)}` : ""}
                      {g.block?.why === "videos" ? ` · ${g.block.short}` : ""}
                    </span>
                  </span>
                  <span className="cd-opt-radio" aria-hidden="true" />
                </button>
                <SaveGig id={g.c.id} title={g.c.title} icon />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="gf-none">No gigs match {words ? `“${q.trim()}”` : "these filters"} yet. Try another search, or clear the filters.</p>
      )}

      {pages > 1 && (
        <nav className="gf-pages" aria-label="Gig pages">
          <button type="button" className="gf-pg" onClick={() => goPage(p - 1)} disabled={p === 1} aria-label="Previous page">
            ←
          </button>
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <button type="button" key={n} className={"gf-pg" + (n === p ? " on" : "")} aria-current={n === p ? "page" : undefined} onClick={() => goPage(n)}>
              {n}
            </button>
          ))}
          <button type="button" className="gf-pg" onClick={() => goPage(p + 1)} disabled={p === pages} aria-label="Next page">
            →
          </button>
          <span className="gf-range">
            {(p - 1) * PER_PAGE + 1}–{Math.min(p * PER_PAGE, shown.length)} of {shown.length}
          </span>
        </nav>
      )}
    </section>
  );
}
