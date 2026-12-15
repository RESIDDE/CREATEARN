import { useState } from "react";
import { compact } from "../lib/format";
import { fetchTikTok, startTikTok, toTikTokAccount } from "../lib/tiktok";
import { useMe, useStore } from "../context/StoreContext";

/** The creator's real TikTok account, read through TikTok's API: profile, stats and recent videos. */
export function TikTokCard() {
  const { linkTikTok, toast } = useStore();
  const me = useMe();
  const [busy, setBusy] = useState(false);
  const t = me.tiktok;
  if (!t || t.sample) return null; // sample creators' numbers are only for the admin's account check

  const refresh = async () => {
    setBusy(true);
    try {
      linkTikTok(toTikTokAccount(await fetchTikTok()));
      toast("TikTok numbers updated");
    } catch {
      // The TikTok session lasts a day; after that, log in on TikTok again.
      startTikTok("profile");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card tt-card">
      <div className="tt-head">
        {t.avatar && <img className="tt-avatar" src={t.avatar} alt="" width="56" height="56" />}
        <div className="tt-who">
          <b>
            {t.name} {t.verified && <span className="chip verified">Verified</span>}
          </b>
          <span className="mute small">{me.accounts.TikTok} · from TikTok</span>
        </div>
        <button className="btn ghost" disabled={busy} onClick={refresh}>
          {busy ? "Updating…" : "Refresh"}
        </button>
      </div>

      {t.followers != null && (
        <dl className="tt-stats">
          <div>
            <dt>Followers</dt>
            <dd>{compact(t.followers)}</dd>
          </div>
          <div>
            <dt>Likes</dt>
            <dd>{compact(t.likes || 0)}</dd>
          </div>
          <div>
            <dt>Videos</dt>
            <dd>{compact(t.videoCount || 0)}</dd>
          </div>
        </dl>
      )}

      {t.videos?.length > 0 ? (
        <>
          <h3>Recent videos</h3>
          <ul className="tt-videos">
            {t.videos.map((v) => (
              <li key={v.id}>
                <a href={v.url} target="_blank" rel="noreferrer">
                  {v.photo ? (
                    <span className="tt-photo" aria-label="Photo post">
                      <PhotoIcon />
                      <small>Photo post</small>
                    </span>
                  ) : (
                    v.cover && <img src={v.cover} alt="" loading="lazy" />
                  )}
                  <span className="tt-v-title">{v.title}</span>
                  <span className="tt-v-stats small">
                    {compact(v.views || 0)} views · {compact(v.likes || 0)} likes · {compact(v.comments || 0)} comments
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mute small">No public videos yet.</p>
      )}
    </section>
  );
}

/** Photo posts: TikTok doesn't let their pictures be shown outside TikTok. */
function PhotoIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="m4 17 5-5 4 4 2.5-2.5L20 17" />
    </svg>
  );
}
