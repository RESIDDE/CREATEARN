import { useState } from "react";
import { PLATFORMS, SOON } from "../lib/social";
import { PlatformMark, SoonTag } from "../components/SocialIcons";
import { forgetTikTok, startTikTok } from "../lib/tiktok";
import { supabase } from "../lib/supabase";
import { useMe, useStore } from "../context/StoreContext";

export function ConnectAccounts() {
  const { connectAccount: connectAccount2, disconnectAccount, toast } = useStore();
  const me = useMe();
  const [handles, setHandles] = useState({});
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState("");
  const connect = async (p) => {
    // TikTok is real: TikTok's own log-in page, then back to this profile.
    if (p === "TikTok") return startTikTok("profile");
    setBusy(p);
    setErr("");
    try {
      const r = await connectAccount2(p, handles[p]);
      toast(`${p} connected as ${r.handle}`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  };
  const disconnect = async (p) => {
    if (p === "TikTok") forgetTikTok((await supabase.auth.getSession()).data.session?.access_token);
    disconnectAccount(p);
  };
  return (
    <div className="card">
      <h3>Social accounts</h3>
      <p className="mute small">
        We read your views, likes and audience straight from the platform – no screenshots. You log in on
        TikTok itself. We only read, never post.{" "}
        <a href="#privacy">What we read and why</a>
      </p>
      {PLATFORMS.map((p) => {
        const handle = me.accounts[p];
        return (
          <div className="connect-row" key={p}>
            <b>{p}</b>
            {handle ? (
              <>
                <span className="chip verified">{handle}</span>
                <button className="btn ghost" onClick={() => disconnect(p)}>
                  Disconnect
                </button>
              </>
            ) : p === "TikTok" ? (
              <button className="btn pri" onClick={() => connect(p)}>
                Connect with TikTok
              </button>
            ) : (
              <>
                <input
                  aria-label={`${p} handle`}
                  placeholder="@yourhandle"
                  value={handles[p] || ""}
                  onChange={(e) =>
                    setHandles({
                      ...handles,
                      [p]: e.target.value,
                    })
                  }
                />
                <button className="btn pri" disabled={busy === p} onClick={() => connect(p)}>
                  {busy === p ? "Connecting…" : "Connect"}
                </button>
              </>
            )}
          </div>
        );
      })}
      {SOON.map((p) => (
        <div className="connect-row is-soon" key={p}>
          <PlatformMark platforms={[p]} size={18} />
          <SoonTag />
        </div>
      ))}
      {err && <p className="err">{err}</p>}
    </div>
  );
}
