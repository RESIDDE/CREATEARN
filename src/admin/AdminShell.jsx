import { useEffect, useRef, useState } from "react";
import { useStore } from "../context/StoreContext";
import { LogoMark, Wordmark } from "../components/Logo";
import { platformTotals, riskyCreators } from "./adminData";
import { ROLES } from "../lib/adminRoles";
import { AdminSearch } from "./AdminSearch";
import "./admin.css";

const I = {
  overview: <path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z" />,
  campaigns: <path d="M4 9v6h3l6 4V5L7 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />,
  videos: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m10 9.5 5 2.5-5 2.5z" />
    </>
  ),
  businesses: <path d="M4 20V8l8-4 8 4v12M9 20v-6h6v6M3 20h18" />,
  creators: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.5A6.5 6.5 0 0 1 21.5 20" />
    </>
  ),
  money: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6 9.5v5M18 9.5v5" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </>
  ),
  out: <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10" />,
  team: (
    <>
      <path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  audit: (
    <>
      <path d="M7 3h7l5 5v13H7z" />
      <path d="M14 3v5h5M10 13h6M10 17h6" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
};

export const Icon = ({ name, size = 20 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {I[name]}
  </svg>
);

const NAV = [
  ["", [["overview", "Overview"]]],
  [
    "Operations",
    [
      ["videos", "Videos"],
      ["campaigns", "Campaigns"],
      ["creators", "Creators"],
      ["businesses", "Businesses"],
    ],
  ],
  ["Finance", [["money", "Money"]]],
  [
    "Admin",
    [
      ["team", "Team"],
      ["audit", "Audit log"],
      ["settings", "Settings"],
    ],
  ],
];
const FLAT = NAV.flatMap(([, items]) => items);

const THEME_KEY = "createarn-admin-theme";
/** Light or dark: the saved choice, else the device's setting. Kept on <html> too so the page behind matches. */
function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch {}
    return typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("dark-app", theme === "dark");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#f4f4f1" : "#0b0b0e");
  }, [theme]);
  const toggle = () =>
    setTheme((t) => {
      const n = t === "light" ? "dark" : "light";
      try {
        localStorage.setItem(THEME_KEY, n);
      } catch {}
      return n;
    });
  return [theme, toggle];
}

function ThemeBtn({ theme, onClick }) {
  const next = theme === "light" ? "dark" : "light";
  return (
    <button type="button" className="ad-iconbtn ad-themebtn" onClick={onClick} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}>
      <Icon name={theme === "light" ? "moon" : "sun"} size={18} />
    </button>
  );
}

/** The admin side's frame: a sidebar on wide screens, a top bar with a slide-out menu on phones. */
/**
 * On phones the tables stack into cards and each cell shows its column name from `data-l`.
 * Fill those in from the table's headings, including rows that appear later.
 */
function useStackLabels(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const label = () =>
      el.querySelectorAll("table.stack").forEach((t) => {
        const heads = [...t.querySelectorAll("thead th")].map((th) => th.textContent.trim());
        t.querySelectorAll(":scope > tbody > tr:not(.detail)").forEach((tr) =>
          [...tr.children].forEach((td, i) => {
            if (heads[i] && td.getAttribute("data-l") !== heads[i]) td.setAttribute("data-l", heads[i]);
          }),
        );
      });
    label();
    const mo = new MutationObserver(label);
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [ref]);
}

export function AdminShell({ route, go, children }) {
  const { db, adminActAs } = useStore();
  const [open, setOpen] = useState(false);
  const [finding, setFinding] = useState(false);
  const [theme, toggleTheme] = useTheme();
  const me = db.team?.find((m) => m.id === db.adminAs) || db.team?.[0];
  const main = useRef(null);
  useStackLabels(main);
  const t = platformTotals(db);
  const badge = { videos: t.review, campaigns: t.drafts, creators: riskyCreators(db).length };
  const active = (k) => route.name === k || (k === "campaigns" && route.name === "a-campaign");
  useEffect(() => setOpen(false), [route.name, route.params]);
  useEffect(() => {
    if (!open) return;
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);
  useEffect(() => {
    const k = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setFinding((f) => !f);
      }
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, []);
  const current = FLAT.find(([k]) => active(k))?.[1] || "Admin";
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <div className={"ad-shell" + (open ? " menu-open" : "")} data-theme={theme}>
      <header className="ad-mbar">
        <button className="ad-brand" onClick={() => go("overview")} aria-label="Createarn admin home">
          <LogoMark size={30} />
        </button>
        <b>{current}</b>
        <ThemeBtn theme={theme} onClick={toggleTheme} />
        <button className="ad-iconbtn" aria-label="Search" onClick={() => setFinding(true)}>
          <Icon name="search" />
        </button>
        <button className="ad-burger" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
          <span />
          <span />
        </button>
      </header>
      <div className="ad-scrim" onClick={() => setOpen(false)} aria-hidden="true" />

      <aside className="ad-side" aria-label="Admin menu">
        <div className="ad-side-top">
          <button className="ad-brand" onClick={() => go("overview")}>
            <LogoMark size={34} />
            <span>
              <Wordmark />
              <small>Admin</small>
            </span>
          </button>
          <ThemeBtn theme={theme} onClick={toggleTheme} />
        </div>
        <button className="ad-find" onClick={() => setFinding(true)}>
          <Icon name="search" size={17} />
          <span>Search</span>
          <kbd>{mac ? "⌘" : "Ctrl"} K</kbd>
        </button>
        <nav className="ad-nav">
          {NAV.map(([group, items]) => (
            <div className="ad-nav-group" key={group || "main"}>
              {group && <span className="ad-nav-label">{group}</span>}
              {items.map(([k, label]) => (
                <a
                  key={k}
                  href={"#" + k}
                  aria-current={active(k) ? "page" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    go(k);
                  }}
                >
                  <Icon name={k} />
                  <span>{label}</span>
                  {badge[k] > 0 && (
                    <em className={k === "videos" ? "hot" : k === "creators" ? "risk" : ""} aria-label={`${badge[k]} waiting`}>
                      {badge[k]}
                    </em>
                  )}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="ad-me">
          <div className="ad-me-row">
            <span className="ad-ava" aria-hidden="true">
              {(me?.name || me?.email || "A").slice(0, 1).toUpperCase()}
            </span>
            <span>
              <b>{me?.name || me?.email || "Admin"}</b>
              <small>{ROLES[me?.role]?.label || "Admin"}</small>
            </span>
          </div>
          {db.team?.length > 1 && (
            <label className="ad-preview">
              <span>Preview as</span>
              <select className="ad-select" value={me?.id} onChange={(e) => adminActAs(e.target.value)}>
                {db.team
                  .filter((m) => m.status === "active")
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {(m.name || m.email) + " · " + ROLES[m.role]?.label}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>
      </aside>

      <main className="ad-main" ref={main}>
        {me && me.id !== db.team?.[0]?.id && (
          <div className="ad-previewbar" role="status">
            Previewing as <b>{me.name || me.email}</b> ({ROLES[me.role]?.label}). Buttons this role can't use are hidden.
            <button type="button" onClick={() => adminActAs(db.team[0].id)}>
              Back to {db.team[0].name || "Owner"}
            </button>
          </div>
        )}
        {children}
      </main>
      <AdminSearch open={finding} onClose={() => setFinding(false)} go={go} />
    </div>
  );
}
