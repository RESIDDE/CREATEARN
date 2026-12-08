import { useRef, useState } from "react";

const MAX_SIDE = 900; // photos are shrunk so they fit in the browser's storage
const MAX_FILE = 700 * 1024; // other files (e.g. a PDF price list) are kept only if they're small

/** Shrink an image to a JPEG data URL. */
function shrink(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const g = c.getContext("2d");
      // logos may be transparent PNGs: keep PNG for small images so the background survives
      const png = file.type === "image/png" && c.width * c.height < 300 * 300;
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL(png ? "image/png" : "image/jpeg", 0.74));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Couldn't read that image"));
    };
    img.src = url;
  });
}
const readAll = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Couldn't read that file"));
    r.readAsDataURL(file);
  });

/**
 * A drop zone for one kind of brand file (logo, photos, price list), with previews.
 * Files become `{ id, kind, name, type, size, url }`; `url` is a data URL (or null if too big to keep).
 */
export function UploadField({ kind, label, hint, accept = "image/*", max = 1, files, onChange, icon = "＋" }) {
  const input = useRef(null);
  const [err, setErr] = useState("");
  const [over, setOver] = useState(false);
  const mine = files.filter((f) => f.kind === kind);
  const others = files.filter((f) => f.kind !== kind);

  const take = async (list) => {
    setErr("");
    const room = max - mine.length;
    const picked = [...list].slice(0, Math.max(0, room));
    if (!picked.length) return setErr(max === 1 ? "Remove the current file first." : `Up to ${max} files.`);
    try {
      const added = await Promise.all(
        picked.map(async (f) => ({
          id: Math.random().toString(36).slice(2, 9),
          kind,
          name: f.name,
          type: f.type,
          size: f.size,
          url: f.type.startsWith("image/") ? await shrink(f) : f.size <= MAX_FILE ? await readAll(f) : null,
        })),
      );
      onChange([...others, ...mine, ...added]);
      if (added.some((a) => !a.url)) setErr("Large files are listed by name only in this prototype.");
    } catch (e) {
      setErr(e.message);
    }
  };

  return (
    <div className="up">
      <span className="up-label">{label}</span>
      <div className="up-row">
        {mine.map((f) => (
          <span className="up-file" key={f.id} title={f.name}>
            {f.url && f.type.startsWith("image/") ? <img src={f.url} alt={f.name} /> : <span className="up-doc">{(f.name.split(".").pop() || "file").toUpperCase()}</span>}
            <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter((x) => x.id !== f.id))}>
              ×
            </button>
          </span>
        ))}
        {mine.length < max && (
          <button
            type="button"
            className={"up-drop" + (over ? " over" : "")}
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              take(e.dataTransfer.files);
            }}
          >
            <span aria-hidden="true">{icon}</span>
            <small>{mine.length ? "Add more" : "Upload"}</small>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept={accept} multiple={max > 1} hidden onChange={(e) => take(e.target.files).then(() => (e.target.value = ""))} />
      {hint && <small className="up-hint">{hint}</small>}
      {err && <small className="up-err">{err}</small>}
    </div>
  );
}
