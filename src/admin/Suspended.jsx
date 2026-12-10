import { useStore } from "../context/StoreContext";
import { Logo } from "../components/Logo";
import "../creators/dash.css";
import "./admin.css";

/** What a suspended creator or business sees instead of their dashboard. */
export function Suspended({ go, role }) {
  const { signOut } = useStore();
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
        <p>Email support to find out why and how to restore it.</p>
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
