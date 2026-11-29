// 2026-11-29 (plan 83 P2): which composition this menu shows, and the viewer's Designed / Standard choice.
import { useEffect, useState } from "react";
import { apiGet } from "../../lib/api.js";
import sample from "../../lib/menuComposition/sample-neutral.json";

const KEY = "menuply.menuView";

const readView = () => {
  try { return window.localStorage.getItem(KEY) === "standard" ? "standard" : "designed"; } catch { return "designed"; }
};

export function useMenuView() {
  const [view, setView] = useState(readView);
  const choose = (next) => {
    setView(next);
    try { window.localStorage.setItem(KEY, next); } catch { /* choice lasts for this page */ }
  };
  return [view, choose];
}

export function useMenuComposition(restaurantId) {
  const [composition, setComposition] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setComposition(null);
    // Sample-data preview page only: ?previewComposition=neutral
    const params = new URLSearchParams(window.location.search);
    if (window.location.pathname === "/menu-template-preview") {
      if (params.get("previewComposition")) setComposition({ document: sample, assets: {}, variant: { palette: "p1", font: "f1", heading: "rule-under", density: "regular" } });
      return undefined;
    }
    const id = Number(restaurantId);
    if (!Number.isInteger(id) || id <= 0) return undefined;
    apiGet(`/public/menu-compositions/restaurant/${id}`)
      .then((body) => { if (!cancelled && body?.composition) setComposition(body.composition); })
      .catch(() => { /* no composition: the standard menu stays */ });
    return () => { cancelled = true; };
  }, [restaurantId]);
  return composition;
}
