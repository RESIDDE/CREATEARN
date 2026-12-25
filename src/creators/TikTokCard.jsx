import { useState } from "react";
import { compact } from "../lib/format";
import { fetchTikTok, startTikTok, toTikTokAccount } from "../lib/tiktok";
import { useMe, useStore } from "../context/StoreContext";
import { Modal } from "../components/Modal";

/** The creator's real TikTok account, read through TikTok's API: profile, stats and recent videos. */
export function TikTokCard() {
  const { linkTikTok, toast } = useStore();
  const me = useMe();
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState(null); // the photo post open in TikTok's own player
  const t = me.tiktok;
  if (!t || t.sample) return null; // sample creators' numbers are only for the admin's account check

  const refresh = async () => {
    setBusy(true);
    try {
      linkTikTok(toTikTokAccount(await fetchTikTok()));
      toast("TikTok numbers updated");
    } catch (e) {
      if (e.expired) startTikTok("profile"); // the connection really is over: log in on TikTok again
      else toast(e.message, "err");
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
                {v.photo ? (
                  // TikTok won't let other sites load photo-post pictures, so the tile shows the caption,
                  // and tapping it opens the post in TikTok's own embed player.
                  <button type="button" className="tt-v-link" onClick={() => setViewing(v)} aria-label={`View photo post: ${v.title}`}>
                    <span className={`tt-photo tone-${toneOf(v.id)}`}>
                      <span className="tt-photo-tag">
                        <PhotoIcon size={16} /> Photo post
                      </span>
                      <span className="tt-photo-cap">{photoCaption(v.title)}</span>
                      <span className="tt-photo-view">Tap to view</span>
                    </span>
                    <Meta v={v} />
                  </button>
                ) : (
                  <a className="tt-v-link" href={v.url} target="_blank" rel="noreferrer">
                    {v.cover && <img src={v.cover} alt="" loading="lazy" />}
                    <Meta v={v} />
                  </a>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mute small">No public videos yet.</p>
      )}

      {viewing && (
        <Modal title="Photo post" onClose={() => setViewing(null)}>
          <div className="tt-embed">
            <iframe
              src={`https://www.tiktok.com/embed/v2/${encodeURIComponent(viewing.id)}`}
              title={`TikTok photo post: ${viewing.title}`}
              allow="encrypted-media; fullscreen"
              loading="lazy"
            />
          </div>
          <a className="btn wide" href={viewing.url} target="_blank" rel="noreferrer">
            Open on TikTok
          </a>
        </Modal>
      )}
    </section>
  );
}

function Meta({ v }) {
  return (
    <>
      <span className="tt-v-title">{v.title}</span>
      <span className="tt-v-stats small">
        {compact(v.views || 0)} views · {compact(v.likes || 0)} likes · {compact(v.comments || 0)} comments
      </span>
    </>
  );
}

/** The same post always gets the same of four colours, so tiles are easy to tell apart. */
const toneOf = (id) => [...String(id)].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 4;

/** The caption without its hashtags, unless that's all it is. */
function photoCaption(title) {
  const t = (title || "").trim();
  const words = t.replace(/#\S+/g, "").trim();
  return words || t || "Photo post";
}

function PhotoIcon({ size = 28 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="m4 17 5-5 4 4 2.5-2.5L20 17" />
    </svg>
  );
}
