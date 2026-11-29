// 2026-11-29 (plan 83 P2): which composition this menu shows, and the viewer's Designed / Standard choice.
import { useEffect, useState } from "react";
import { apiGet } from "../../lib/api.js";
import { getConsumerProfile } from "../../lib/consumerApi.js";
import sample from "../../lib/menuComposition/sample-neutral.json";

/**
 * Standard (the design) or Data is a setting on the diner's account (Settings → Menu view), not a button on the menu.
 * Signed out (or if it can't be read): designed. Only asked when the menu has a design.
 */
export function useMenuView(hasDesign) {
  const [view, setView] = useState("designed");
  useEffect(() => {
    if (!hasDesign) return undefined;
    let cancelled = false;
    getConsumerProfile()
      .then((r) => { if (!cancelled) setView((r?.profile || r)?.diner_social_defaults?.menu_view === "data" ? "data" : "designed"); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [hasDesign]);
  return view;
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
