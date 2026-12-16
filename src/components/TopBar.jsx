import { useEffect, useRef, useState } from "react";
import { useMe, useStore } from "../context/StoreContext";
import { unreadCount } from "../lib/complaints";
import { Logo } from "./Logo";
import "../support/help.css";

const NAV = {
  business: [
    ["campaigns", "Campaigns"],
    ["new-campaign", "New campaign"],
    ["wallet", "Wallet"],
    ["help", "Help"],
  ],
  creator: [
    ["gigs", "Gigs"],
    ["my-videos", "My videos"],
    ["wallet", "Wallet"],
    ["profile", "Profile"],
    ["help", "Help"],
  ],
};

export function TopBar({ route, go }) {
  const { db, signOut } = useStore();
  const me = useMe();
  const role = db.session.role;
  const links = NAV[role] || [];
  const replies = role ? unreadCount(db) : 0;
  const active = (k) =>
    route.name === k ||
    (k === "campaigns" && (route.name === "campaign" || route.name === "a-campaign")) ||
    (k === "gigs" && route.name === "gig");
  return (
    <header className={"top" + (role ? " " + role : "")}>
      <div className="row sp">
        <button className="brand" onClick={() => go(links[0]?.[0] || "home")}>
          <Logo size={30} />
        </button>
        <AccountMenu
          name={me?.name}
          role={role}
          onSignOut={() => {
            signOut();
            go("home");
          }}
          onProfile={role === "creator" ? () => go("profile") : null}
        />
      </div>
      {links.length > 0 && (
        <nav className="tabs">
          {links.map(([k, label]) => (
            <a
              href={"#" + k}
              aria-current={active(k) ? "page" : void 0}
              onClick={(e) => {
                e.preventDefault();
                go(k);
              }}
              key={k}
            >
              {label}
              {k === "help" && replies > 0 && (
                <span className="tab-n" aria-label={`${replies} new`}>
                  {replies}
                </span>
              )}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}

/** A small round menu button; the name, Profile and Sign out live in its dropdown. */
function AccountMenu({ name, role, onSignOut, onProfile }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const pick = (fn) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div className="top-acct" ref={box}>
      <button
        className={"menu-btn" + (open ? " on" : "")}
        aria-label="Account menu"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(!open)}
      >
        <span />
        <span />
        <span />
      </button>
      {open && (
        <div className="menu-pop" role="menu">
          {role && (
            <div className="menu-who">
              <small>Signed in as</small>
              <b>{name}</b>
            </div>
          )}
          {onProfile && (
            <button role="menuitem" onClick={pick(onProfile)}>
              Profile
            </button>
          )}
          {role && (
            <button role="menuitem" onClick={pick(onSignOut)}>
              Sign out
            </button>
          )}
        </div>
      )}
    </div>
  );
}
