import { useCallback, useEffect, useState } from "react";

// Pages about one thing keep its ID in the address (#gig/abc), so reloading, the Back button and
// shared links all open the same one. Other params only last until the page is left.
const WITH_ID = ["gig", "campaign", "edit-campaign", "a-campaign"];

const toHash = (name, params) => (WITH_ID.includes(name) && params?.id ? `${name}/${encodeURIComponent(params.id)}` : name);

function fromHash(hash, fallback) {
  const [name, id] = hash.replace(/^#/, "").split("/");
  if (!WITH_ID.includes(name) || !id) return { name: name || fallback, params: {} };
  try {
    return { name, params: { id: decodeURIComponent(id) } };
  } catch {
    return { name, params: {} }; // a broken address
  }
}

export function useRoute(fallback = "home") {
  const [route, setRoute] = useState(() => fromHash(window.location.hash, fallback));
  useEffect(() => {
    const onHash = () =>
      setRoute((r) => {
        const next = fromHash(window.location.hash, fallback);
        // Already there: `go` set it, with any extra params the address doesn't hold.
        return toHash(r.name, r.params) === toHash(next.name, next.params) ? r : next;
      });
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [fallback]);
  const go = useCallback((name, params = {}) => {
    setRoute({
      name,
      params,
    });
    const hash = toHash(name, params);
    if (window.location.hash.slice(1) !== hash) window.location.hash = hash;
    window.scrollTo({
      top: 0,
    });
  }, []);
  return {
    route,
    go,
  };
}
