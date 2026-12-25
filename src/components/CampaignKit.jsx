import { followersText } from "../lib/joining";
import { PlatformMark } from "./SocialIcons";
import { campaignPlatforms } from "../lib/social";
import { lengthOf, placesOf } from "../lib/nigeria";
import { advertOf, advertStartOf, lengthRow } from "../lib/advert";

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

const KIND = { logo: "Logo", pricelist: "Price list", photo: "Photo" };
const extOf = (f) => (f.name.split(".").pop() || "file").toUpperCase();

/**
 * Save a file instead of opening it. Supabase Storage sends it as a download when asked
 * (?download=name); anything else is fetched and saved through a temporary link.
 */
export async function downloadFile(f) {
  const save = (href) => {
    const a = document.createElement("a");
    a.href = href;
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  if (/\/storage\/v1\/object\/public\//.test(f.url)) return save(f.url + (f.url.includes("?") ? "&" : "?") + "download=" + encodeURIComponent(f.name));
  if (f.url.startsWith("data:")) return save(f.url);
  const blob = await fetch(f.url).then((r) => r.blob());
  const u = URL.createObjectURL(blob);
  save(u);
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}

const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
  </svg>
);

/** The business's files (logo, photos, price list), each with a download button, and "Download all". */
export function KitFiles({ c }) {
  const files = (c.assets || []).filter((f) => f.url);
  if (!files.length) return null;
  const all = async () => {
    for (const f of files) {
      await downloadFile(f);
      await new Promise((r) => setTimeout(r, 350)); // browsers drop downloads started at the same moment
    }
  };
  return (
    <section className="gd-sec" aria-labelledby="gd-files">
      <div className="gd-sec-head">
        <h2 id="gd-files">Files</h2>
        {files.length > 1 && (
          <button className="gd-link" onClick={all}>
            <DownloadIcon /> Download all
          </button>
        )}
      </div>
      <ul className="gd-files">
        {files.map((f) => (
          <li key={f.id}>
            {f.type?.startsWith("image/") ? <img src={f.url} alt="" loading="lazy" /> : <span className="gd-doc">{extOf(f)}</span>}
            <span className="gd-file-name">
              <b>{KIND[f.kind] || "File"}</b>
              <small>{extOf(f)}</small>
            </span>
            <button className="gd-dl" onClick={() => downloadFile(f)} aria-label={`Download ${KIND[f.kind] || f.name}`} title="Download">
              <DownloadIcon />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What a campaign says about itself, as [label, value] rows. */
const detailRows = (c) =>
  [
    lengthRow(c),
    c.address && ["Address", <a {...ext({ href: mapLink(c.address) })}>{c.address} ↗</a>],
    c.whatsapp && ["WhatsApp", <a {...ext({ href: waLink(c.whatsapp) })}>{c.whatsapp} ↗</a>],
    ["For creators in", placesOf(c)?.join(", ") || "All of Nigeria"],
    c.minFollowers > 0 && ["Followers needed", followersText(c)],
    c.maxVideos > 0 && ["Videos per creator", `Up to ${c.maxVideos}`],
    c.endDate && ["Runs until", new Date(c.endDate).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })],
  ].filter(Boolean);
const linkRows = (c) =>
  (c.links || []).map((l, i) => [i ? "" : "Links", <a {...ext({ href: /^https?:/i.test(l) ? l : "https://" + l })}>{l.replace(/^https?:\/\//i, "")} ↗</a>]);
/** The same, led by what creators must tag: for the business, looking back at its own brief. */
export function briefRows(c) {
  const { handles, tags } = campaignRules(c);
  return [
    [tags.length > 1 ? "Hashtags" : "Hashtag", tags.join(" ")],
    ...handles.map(([p, h]) => [`Tag on ${p}`, h]),
    c.collab && ["Instagram Collab", "Creators send an invite when they post"],
    ...detailRows(c),
    ...linkRows(c),
  ].filter(Boolean);
}

/** Quiet label and value rows. */
export function KitRows({ rows }) {
  return (
    <dl className="gd-rows">
      {rows.map(([k, v], i) => (
        <div key={i}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Length, address, WhatsApp, the states it's open to, end date and links, as quiet rows. */
export function KitDetails({ c }) {
  const rows = [...detailRows(c), ...linkRows(c)];
  return (
    <section className="gd-sec" aria-labelledby="gd-details">
      <h2 id="gd-details">Details</h2>
      <KitRows rows={rows} />
    </section>
  );
}

/** The brand kit as a pastel card's body: files to download, then length, address, WhatsApp, links. */
export function CampaignKit({ c }) {
  const files = c.assets || [];
  const rows = detailRows(c);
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
      {advertOf(c) && (
        <li>
          {/* one span: the list lays its children out in a row */}
          <span>
            {c.advert === "all" ? "Make " : "Show the product for "}
            <b>{advertOf(c).label.toLowerCase()}</b>
            {c.advert === "all" && " about the product"}
            {advertStartOf(c)?.key === "start" && (
              <>
                , starting in the <b>first 10 seconds</b>
              </>
            )}
            . Your video can be any length.
          </span>
        </li>
      )}
      {!advertOf(c) && lengthOf(c.length) && (
        <li>
          Keep it <b>{lengthOf(c.length).label}</b> long
        </li>
      )}
      {placesOf(c) && (
        <li>
          For creators in <b>{placesOf(c).join(", ")}</b>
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
