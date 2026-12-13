import { PlatformMark } from "./SocialIcons";
import { campaignPlatforms } from "../lib/social";
import { lengthOf, placesOf } from "../lib/nigeria";

/** Everything a campaign asks of creators beyond the brief: tags, hashtags, collab, and the brand kit. */
export function campaignRules(c) {
  const handles = Object.entries(c.tagHandles || {}).filter(([p, h]) => h && campaignPlatforms(c).includes(p));
  const tags = c.hashtags?.length ? c.hashtags : [c.hashtag];
  return { handles, tags };
}

/** A Nigerian phone number as a wa.me link: 0803 000 0000 → 2348030000000. */
const waLink = (n) => {
  const d = (n || "").replace(/\D/g, "");
  return "https://wa.me/" + (d.startsWith("0") ? "234" + d.slice(1) : d);
};
const mapLink = (a) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(a);
const ext = (props) => ({ target: "_blank", rel: "noreferrer noopener", ...props });

/** The brand kit as a pastel card's body: files to download, then length, address, WhatsApp, links. */
export function CampaignKit({ c }) {
  const files = c.assets || [];
  const rows = [
    lengthOf(c.length) && ["Video length", lengthOf(c.length).label],
    c.address && ["Address", <a {...ext({ href: mapLink(c.address) })}>{c.address} ↗</a>],
    c.whatsapp && ["WhatsApp", <a {...ext({ href: waLink(c.whatsapp) })}>{c.whatsapp} ↗</a>],
    ["Viewers in", placesOf(c)?.join(", ") || "All of Nigeria"],
    c.endDate && ["Runs until", new Date(c.endDate).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })],
  ].filter(Boolean);
  if (!files.length && !rows.length && !c.links?.length) return <p className="kit-empty">The business hasn't added files or details.</p>;
  return (
    <div className="kit">
      {files.length > 0 && (
        <ul className="kit-files">
          {files.map((f) => (
            <li key={f.id}>
              {f.url ? (
                <a href={f.url} download={f.name} title={`Download ${f.name}`}>
                  {f.type.startsWith("image/") ? <img src={f.url} alt="" /> : <span className="kit-doc">{(f.name.split(".").pop() || "file").toUpperCase()}</span>}
                  <small>{f.kind === "logo" ? "Logo" : f.kind === "pricelist" ? "Price list" : "Photo"}</small>
                </a>
              ) : (
                <span>
                  <span className="kit-doc">{(f.name.split(".").pop() || "file").toUpperCase()}</span>
                  <small>{f.name}</small>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 && (
        <dl className="kit-rows">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {c.links?.length > 0 && (
        <ul className="kit-links">
          {c.links.map((l) => (
            <li key={l}>
              <a href={/^https?:/i.test(l) ? l : "https://" + l} target="_blank" rel="noreferrer noopener">
                {l.replace(/^https?:\/\//i, "")} ↗
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** "Tag @handle on TikTok", the hashtags, and the collab ask, as a short list. */
export function CampaignRules({ c }) {
  const { handles, tags } = campaignRules(c);
  return (
    <ul className="kit-rules">
      {handles.map(([p, h]) => (
        <li key={p}>
          <PlatformMark platforms={[p]} named={false} size={16} /> Tag <b>{h}</b> in your {p} caption
        </li>
      ))}
      <li>
        Use {tags.length > 1 ? "these hashtags" : "the hashtag"}: {tags.map((t) => <b key={t}>{t} </b>)}
      </li>
      {lengthOf(c.length) && (
        <li>
          Keep it <b>{lengthOf(c.length).label}</b> long
        </li>
      )}
      {placesOf(c) && (
        <li>
          Made for viewers in <b>{placesOf(c).join(", ")}</b>
        </li>
      )}
      {c.collab && <li>Send {handles.find(([p]) => p === "Instagram")?.[1] || "the business"} an Instagram Collab invite when you post</li>}
    </ul>
  );
}

/** What the business wants said or shown in the video, as a numbered list under its own heading. */
export function CampaignPoints({ c }) {
  if (!c.points?.length) return null;
  return (
    <div className="kit-must">
      <h4>Must say or show</h4>
      <ol>
        {c.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>
    </div>
  );
}
