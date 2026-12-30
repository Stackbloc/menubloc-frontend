import { useEffect, useState } from "react";

const WIDE = "(min-width: 1200px)";

/** True when the window has room for the panel beside the menu. */
export default function useWideScreen() {
  const [wide, setWide] = useState(() => Boolean(window.matchMedia?.(WIDE).matches));
  useEffect(() => {
    const query = window.matchMedia?.(WIDE);
    if (!query) return undefined;
    const change = () => setWide(query.matches);
    change();
    query.addEventListener?.("change", change);
    return () => query.removeEventListener?.("change", change);
  }, []);
  return wide;
}
