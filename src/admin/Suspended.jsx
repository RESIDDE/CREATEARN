import { useState } from "react";
import { useStore } from "../context/StoreContext";
import { Logo } from "../components/Logo";
import { Help } from "../support/Help";
import { unreadCount } from "../lib/complaints";
import "../creators/dash.css";
import "./admin.css";

/** What a suspended creator or business sees instead of their dashboard. */
export function Suspended({ go, role }) {
  const { db, signOut } = useStore();
  const [help, setHelp] = useState(false);
  if (help)
    return (
      <main className="wrap">
        <button type="button" className="hp-back" onClick={() => setHelp(false)}>
          ← Back
        </button>
        <Help />
      </main>
    );
  return (
    <main className="ad-locked">
      <Logo size={30} />
      <div className="cd-pc peach">
        <span className="cd-pc-badge">Account suspended</span>
        <h3>Your account is on hold</h3>
        <p>
          {role === "creator"
            ? "Our team has paused your creator account, so you can't take gigs or withdraw for now. Money already earned stays safe."
            : "Our team has paused your business account, so your gigs are hidden from creators for now. Money in your wallet and campaigns stays safe."}
        </p>
        <p>Write to us to find out why and how to restore it.</p>
        <button className="cd-btn" onClick={() => setHelp(true)}>
          {unreadCount(db) ? "Read our reply" : "Talk to us"}
        </button>
        <button
          className="cd-btn"
          onClick={() => {
            signOut();
            go("home");
          }}
        >
          Sign out
        </button>
        <span className="cd-pc-art hash" aria-hidden="true">
          !
        </span>
      </div>
    </main>
  );
}
