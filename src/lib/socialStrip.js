/** 2026-12-04 · Plan 85: the open social strip's six actions (fixed order) and where a menu was opened from. */
export const SOCIAL_ACTIONS = [
  { key: "invite", label: "Invite", icon: "invite", strong: true },
  // 2026-12-04 (Andre): On the Way keeps its walking figure.
  { key: "on_the_way", label: "On the Way", emoji: "🚶", strong: true },
  { key: "share", label: "Share", icon: "share", strong: false },
  // 2026-12-05 (Andre): Review reads Endorse, with a thumbs-up. The key stays "review" (analytics).
  { key: "review", label: "Endorse", icon: "like", strong: false },
  { key: "wish_list", label: "Wish List", icon: "wishList", strong: false },
  { key: "fav", label: "Fav", icon: "fav", strong: false },
];

/** The strip's circle and label, for a leading item (the profile's Menu) drawn to match. */
export const STRIP_LOOK = {
  circle: { width: "clamp(24px, 7.8vw, 30px)", aspectRatio: "1", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" },
  label: { fontSize: "clamp(9px, 2.6vw, 10px)", lineHeight: "13px", whiteSpace: "nowrap", letterSpacing: 0, textTransform: "none" },
};

/** 2026-12-04 (Andre): on the restaurant profile the icons fit the page — see-through on the dark banner, no plum. */
export const STRIP_QUIET = {
  ink: "rgba(250,250,249,0.9)",
  strip: { background: "rgba(28,25,23,0.55)", borderColor: "rgba(250,250,249,0.18)" },
  circle: "rgba(250,250,249,0.14)",
};

/** Strips already counted: once per restaurant:dish:source per page load. */
export const seenStrips = new Set();

export function findMenuDish(sections, target) {
  if (!target) return null;
  const want = String(target);
  for (const section of sections || []) {
    for (const item of section?.items || []) {
      if ([item?.id, item?.menu_item_id, item?.canonical_menu_item_id].some((v) => v != null && String(v) === want)) return item;
    }
  }
  return null;
}

/** Where the link came from (?from=). */
export function stripSourceFrom(from) {
  const f = String(from || "");
  return ["search", "deal", "wall", "feed", "clip", "vibe", "mealtime", "profile"].find((k) => k === f) || "link";
}
