import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "../context/StoreContext";
import { HorizontalTrack } from "./motion/HorizontalTrack";
import { useNavigate } from "./motion/Transition";
import { Intro } from "./motion/Intro";
import { C, PAGES, pageOf } from "./content";
import "./landing.css";
import { Logo } from "../components/Logo";

/**
 * Shell for the public pages: the sideways track, the top-left Menu button that opens
 * a full-screen menu of pages, the page name bottom-left and the progress button bottom-right.
 */
export function MarketingLayout({ name, Page }) {
  const root = useRef(null);
  const trackApi = useRef(null);
  const [open, setOpen] = useState(false);
  const [tone, setTone] = useState("light");
  const navigate = useNavigate();

  const close = useCallback(() => setOpen(false), []);
  const onProgress = useCallback((p) => root.current?.style.setProperty("--p", p.toFixed(4)), []);
  const onTone = useCallback((t) => setTone(t || "dark"), []);

  useEffect(() => {
    document.body.dataset.menu = open ? "open" : "";
    return () => delete document.body.dataset.menu;
  }, [open]);

  useEffect(() => {
    document.documentElement.classList.add("mk-page");
    return () => document.documentElement.classList.remove("mk-page");
  }, []);

  useEffect(() => setOpen(false), [name]);

  return (
    <div className="mk" ref={root} data-tone={tone} data-menu={open || undefined}>
      <Intro color={pageOf(name).color} />
      <HorizontalTrack key={name} ref={trackApi} onProgress={onProgress} onTone={onTone}>
        <Page />
      </HorizontalTrack>

      <MenuButton open={open} onClick={() => setOpen((o) => !o)} />
      <Menu open={open} current={name} onClose={close} />

      {/* Bottom-left: the logo, which takes you home. The pages are in the Menu (top left). */}
      <div className="mk-nav mk-chrome mk-serif" aria-hidden={open || undefined}>
        <button
          type="button"
          className="mk-nav-name mk-home"
          aria-label="Createarn home"
          onClick={(e) => (name === "home" ? trackApi.current?.start() : navigate("home", e))}
        >
          <Logo size={22} />
        </button>
      </div>

      <button className="mk-next mk-chrome" onClick={() => trackApi.current?.next()} aria-label="Next section">
        <svg viewBox="0 0 44 44" aria-hidden="true">
          <circle className="mk-next-bg" cx="22" cy="22" r="20" pathLength="100" />
          <circle className="mk-next-ring" cx="22" cy="22" r="20" pathLength="100" />
          <path d="M16 22h12M23.5 17.5 28 22l-4.5 4.5" />
        </svg>
      </button>
    </div>
  );
}

function MenuButton({ open, onClick }) {
  return (
    <button
      className={"mk-menu-btn mk-chrome" + (open ? " is-open" : "")}
      onClick={onClick}
      aria-expanded={open}
      aria-controls="mk-menu"
    >
      <span className="mk-burger" aria-hidden="true">
        <i />
        <i />
      </span>
      <span className="mk-serif">{open ? "Close" : "Menu"}</span>
    </button>
  );
}

function Menu({ open, current, onClose }) {
  const ref = useRef(null);
  const navigate = useNavigate();
  const { db, signIn, resetDemo } = useStore();
  const biz = db.businesses[0];
  const creator = db.creators[0];

  useEffect(() => {
    const el = ref.current;
    if (open) {
      el.removeAttribute("inert");
      const t = setTimeout(() => el.querySelector("a")?.focus({ preventScroll: true }), 300);
      const onKey = (e) => e.key === "Escape" && onClose();
      window.addEventListener("keydown", onKey);
      return () => {
        clearTimeout(t);
        window.removeEventListener("keydown", onKey);
      };
    }
    el.setAttribute("inert", "");
  }, [open, onClose]);

  const to = (target, color) => (e) => {
    e.preventDefault();
    onClose();
    if (target === current) return;
    navigate(target, e, color);
  };
  const demo = (role, id, route) => (e) => {
    onClose();
    navigate(
      () => {
        signIn(role, id);
        window.location.hash = route;
      },
      e,
      C.ink,
    );
  };

  return (
    <div id="mk-menu" ref={ref} className="mk-menu" data-open={open || undefined} role="dialog" aria-modal="true" aria-label="Site menu">
      <nav className="mk-menu-pages" aria-label="Pages">
        {PAGES.map((p, i) => (
          <a
            key={p.name}
            href={"#" + p.name}
            onClick={to(p.name, p.color)}
            aria-current={p.name === current ? "page" : undefined}
            style={{ "--i": i, "--c": p.color }}
          >
            <small>{String(i + 1).padStart(2, "0")}</small>
            <span>{p.label}</span>
          </a>
        ))}
      </nav>
      <div className="mk-menu-side" style={{ "--i": PAGES.length }}>
        <div>
          <span className="mk-caps-label">Get started</span>
          <a href="#business-signup" onClick={to("business-signup", C.ink)}>
            Create a business account
          </a>
          <a href="#business-login" onClick={to("business-login", C.ink)}>
            Business log in
          </a>
          <a href="#creator-signup" onClick={to("creator-signup", C.ink)}>
            Join as a creator
          </a>
          <a href="#creator-login" onClick={to("creator-login", C.ink)}>
            Creator log in
          </a>
        </div>
        <div>
          <span className="mk-caps-label">Try the demo</span>
          {biz && <button onClick={demo("business", biz.id, "campaigns")}>As {biz.name}</button>}
          {creator && <button onClick={demo("creator", creator.id, "gigs")}>As {creator.name}</button>}
          <button
            className="mk-muted"
            onClick={() => {
              resetDemo();
              onClose();
            }}
          >
            Reset demo data
          </button>
        </div>
        <div>
          <span className="mk-caps-label">Legal</span>
          <a href="#privacy" onClick={to("privacy", C.paper)}>
            Privacy policy
          </a>
          <a href="#terms" onClick={to("terms", C.paper)}>
            Terms of service
          </a>
        </div>
      </div>
    </div>
  );
}
