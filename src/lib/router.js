import { useCallback, useEffect, useState } from "react";

export function useRoute(fallback = "home") {
  const read = () => window.location.hash.replace(/^#/, "") || fallback;
  const [route, setRoute] = useState(() => ({
    name: read(),
    params: {},
  }));
  useEffect(() => {
    const onHash = () =>
      setRoute((r) =>
        r.name === read()
          ? r
          : {
              name: read(),
              params: {},
            },
      );
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const go = useCallback((name, params = {}) => {
    setRoute({
      name,
      params,
    });
    if (window.location.hash.slice(1) !== name) window.location.hash = name;
    window.scrollTo({
      top: 0,
    });
  }, []);
  return {
    route,
    go,
  };
}
