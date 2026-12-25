import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { editRows, fieldLabel } from "../lib/edits";
import { shortDate } from "../lib/format";

/** What changed in a gig's brief in the last 7 days (migration brief_changes), or null. */
export function useBriefChanges(c) {
  const [found, setFound] = useState(null);
  const id = c?.id;
  const editedAt = c?.editedAt;
  useEffect(() => {
    let on = true;
    setFound(null);
    if (id && editedAt)
      supabase.rpc("brief_changes", { p_campaign: id }).then(
        ({ data }) => on && setFound(data || null),
        () => {}, // the gig still works without it
      );
    return () => {
      on = false;
    };
  }, [id, editedAt]);
  return found;
}

/** Tells a creator the brief changed, so they don't film to the old one. */
export function BriefChanged({ change }) {
  if (!change) return null;
  return (
    <div className="bc" role="note">
      <b>The brief changed on {shortDate(Date.parse(change.at))}</b>
      <ul>
        {editRows(change).map(([label, from, to]) => (
          <li key={label}>
            {label}: {to === "Nothing" ? <>no longer asked for</> : from === "Nothing" ? to : <><s>{from}</s> <span aria-label="is now">→</span> {to}</>}
          </li>
        ))}
        {change.updated.length > 0 && <li>Also check: {change.updated.map(fieldLabel).join(", ")}</li>}
      </ul>
    </div>
  );
}
