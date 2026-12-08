import { useState } from "react";
import { PLATFORMS } from "../lib/social";
import { useMe, useStore } from "../context/StoreContext";

export function ConnectAccounts() {
  const { connectAccount: connectAccount2, disconnectAccount, toast } = useStore();
  const me = useMe();
  const [handles, setHandles] = useState({});
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState("");
  const connect = async (p) => {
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
  return (
    <div className="card">
      <h3>Social accounts</h3>
      <p className="mute small">
        We read your views, likes and audience straight from the platform – no screenshots. In the real app
        this opens the TikTok or Instagram login. We only read, never post.{" "}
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
                <button className="btn ghost" onClick={() => disconnectAccount(p)}>
                  Disconnect
                </button>
              </>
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
      {err && <p className="err">{err}</p>}
      {!me.accounts.Instagram && (
        <p className="note">
          Tip: Instagram tells us where your viewers are, so your Nigerian views are easier to verify.
        </p>
      )}
    </div>
  );
}
