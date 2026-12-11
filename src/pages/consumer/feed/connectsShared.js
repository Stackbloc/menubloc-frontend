/** Shared by the Connects dashboard, Meet Someone New, My Connects and People You May Know (website, R-027). */
export const MEALS = [
  { key: "breakfast", label: "Breakfast", color: "#9a4a07", soft: "#fdf1e1" },
  { key: "lunch", label: "Lunch", color: "#0f7a24", soft: "#e8f5e3" },
  { key: "dinner", label: "Dinner", color: "#1d4fbf", soft: "#e7eefc" },
  { key: "late", label: "Late night", color: "#6b2bc9", soft: "#f1eafd" },
];
export const EMPTY_AVAILABLE = "No Connects have set a vibe for this mealtime yet.";
export const EMPTY_MEET_NEW = "No new people are available for this mealtime yet.";
export const C = { accent: "#0f7a24", ink: "#111613", text: "#111613", muted: "#5c665f", border: "#e1e6e1", surface: "#f5f7f4", bg: "#ffffff", blue: "#2563EB" };
export const VIBE_EMOJI = { hungry: "🍽️", up_for: "🕒", feeling_social: "😊", custom: "💬", treat_me: "😋", my_treat: "🎁", on_the_way: "🚶" };

/**
 * Display wording only (Andre 2026-12-11): a meal status reads "Down for lunch", not "Open for lunch". The server's labels and the
 * stored vibe values are unchanged; this runs where the dashboard shows them.
 */
export const downFor = (label) => String(label || "").replace(/^Open for /i, "Down for ");

/** The vibe as the diner set it (the emoji is drawn as an icon). */
export function vibeText(p) {
  if (p.kind === "feeling_social") return "Feeling social";
  const l = downFor(p.label).replace(/^[^\p{L}\p{N}]+/u, "").trim();
  return l; // never generic availability text in place of a vibe
}

/** "Jessica is planning to eat at Chipotle" (the approved design's row). */
export function eatingHeadline(p) {
  const who = p.organizer?.name || "A Connect";
  if (p.at_home) return `${who} is eating at home`;
  const title = String(p.title || "").trim();
  return p.place_name ? `${who} is planning to eat at ${p.place_name}` : `${who} is planning ${title.charAt(0).toLowerCase()}${title.slice(1)}`;
}


const GREEN = "#1f9d3a";
const GREEN_DARK = "#17852f";
const PANEL = "#ecf8ea";
const BUTTON = "#d9f0d4";
export const sharedStyles = {
  page: { background: C.bg, minHeight: "100vh", maxWidth: 560, margin: "0 auto", padding: "16px 16px calc(var(--feed-primary-nav-h, 56px) + env(safe-area-inset-bottom, 0px) + 24px)", display: "flex", flexDirection: "column", gap: 14, boxSizing: "border-box", fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", color: C.text },
  titleRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 },
  title: { margin: 0, fontSize: 30, lineHeight: "36px", fontWeight: 800, letterSpacing: -0.5, color: C.ink },
  quick: { display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 14px", borderRadius: 12, fontSize: 15, fontWeight: 700, textDecoration: "none" },
  tiles: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 },
  tile: { minHeight: 112, borderRadius: 16, border: `1px solid ${C.border}`, background: C.bg, padding: "10px 6px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, textAlign: "center", textDecoration: "none", color: C.ink },
  tileIcon: { position: "relative", fontSize: 28, lineHeight: "30px" },
  tileBadge: { position: "absolute", top: -8, right: -14, minWidth: 20, height: 20, borderRadius: 10, color: "#fff", fontSize: 11, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 4px" },
  tileTitle: { fontSize: 13, lineHeight: "17px", fontWeight: 700 },
  tileLine: { fontSize: 12, lineHeight: "16px", color: C.muted },
  days: { display: "flex", justifyContent: "space-between", gap: 4 },
  day: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, background: "none", border: "none", cursor: "pointer", color: C.muted, fontSize: 13, padding: 0 },
  dayWeek: { fontSize: 13 },
  dayNum: { width: 38, height: 38, borderRadius: 19, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 700, color: C.ink },
  dot: { width: 6, height: 6, borderRadius: 3 },
  meals: { display: "flex", gap: 8 },
  meal: { flex: 1, minHeight: 44, borderRadius: 12, border: "none", fontSize: "clamp(13px, 3.9vw, 15px)", whiteSpace: "nowrap", padding: "0 4px", fontWeight: 700, cursor: "pointer" },
  // Comfortable air: heading to cards, and below the section (before What Your Connects Are Eating).
  panel: { background: PANEL, borderRadius: 16, padding: "18px 12px", margin: "0 -12px 20px", display: "flex", flexDirection: "column", gap: 18, containerType: "inline-size", containerName: "wa" },
  panelHead: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 },
  panelTitleRow: { display: "flex", alignItems: "center", gap: 8 },
  panelTitle: { margin: 0, fontSize: 26, lineHeight: "31px", fontWeight: 800, letterSpacing: -0.4, color: C.ink },
  count: { minWidth: 30, height: 30, borderRadius: 15, background: GREEN_DARK, color: "#fff", fontSize: 16, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 8px", boxSizing: "border-box" },
  seeAll: { color: GREEN, fontSize: 15, fontWeight: 700, textDecoration: "none", minHeight: 44, display: "inline-flex", alignItems: "center" },
  grid: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 },
  pager: { display: "flex", overflowX: "auto", scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch" },
  pagerPage: { flex: "0 0 100%", scrollSnapAlign: "start", minWidth: 0, boxSizing: "border-box" },
  dots: { display: "flex", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 14, minHeight: 28 },
  pagerDot: { width: 8, height: 8, borderRadius: 4, border: "none", padding: 0, cursor: "pointer" },
  pageText: { fontSize: 13, fontWeight: 700 },
  pagerBtn: { background: "none", border: "none", fontSize: 22, lineHeight: "22px", width: 32, height: 32, cursor: "pointer", fontWeight: 700 },
  // Identical cards: fixed height, two single-line rows with real space between them. The whole card is one link.
  card: { boxSizing: "border-box", height: 96, background: "#fff", borderRadius: 12, padding: "14px 10px", display: "flex", flexDirection: "column", justifyContent: "space-between", minWidth: 0, textDecoration: "none", color: C.ink },
  line: { display: "flex", alignItems: "center", gap: 5, minWidth: 0, minHeight: 26 },
  fit: { flex: 1, minWidth: 0, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "clip" },
  name: { fontWeight: 700, lineHeight: "20px", color: C.ink },
  vibe: { fontWeight: 600, lineHeight: "18px", color: GREEN_DARK },
  empty: { margin: 0, fontSize: 15, lineHeight: "21px", color: C.muted, padding: "8px 0" },
  eating: { display: "flex", flexDirection: "column", gap: 10 },
  eatTitle: { margin: 0, fontSize: 24, lineHeight: "30px", fontWeight: 800, letterSpacing: -0.4, color: C.ink },
  eatRow: { display: "flex", alignItems: "center", gap: 12 },
  eatText: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2, textDecoration: "none", color: C.ink },
  eatLine: { fontSize: 16, lineHeight: "21px", fontWeight: 700 },
  join: { minWidth: 76, minHeight: 40, borderRadius: 12, border: "1.5px solid", background: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer", padding: "0 12px" },
  muted: { margin: 0, fontSize: 13, color: C.muted },
  meetRow: { display: "flex", alignItems: "center", gap: 12, border: `1px solid ${C.border}`, borderRadius: 16, padding: 14, textDecoration: "none", color: C.ink },
};

export const MY_CONNECTS_ROWS = [
  { key: "summary", icon: "👥", title: "Connect Summary", line: "Everyone you’re connected with", to: "/feed/connects/all" },
  { key: "circles", icon: "🫂", title: "My Circles", line: "The groups you eat with", to: "/account/dining-crews" },
  { key: "eating", icon: "🍴", title: "What Connects Are Eating", line: "What your Connects plan to eat", to: "/feed/connects/eating" },
  // The website can't read a phone's contacts; Share My Profile on Profile brings friends in.
  { key: "invite", icon: "✉️", title: "Invite Contacts", line: "Bring friends who aren’t on Menuply yet", to: "/feed/profile" },
  { key: "discover", icon: "🔎", title: "Discover New Connects", line: "Search people and vibes", to: "/account/find-diners" },
  { key: "know", icon: "🤝", title: "People You May Know", line: "Friends of your Connects", to: "/feed/connects/may-know" },
];


export const peopleYouMayKnow = (results) =>
  (results || [])
    .filter((d) => !d.connection_status && Number(d.mutual_connection_count) > 0)
    .sort((a, b) => b.mutual_connection_count - a.mutual_connection_count || String(a.display_name || "").localeCompare(String(b.display_name || "")));


/**
 * Compact mode for very narrow panels (about a 320px phone): a little less air so that names and vibes still fit one
 * line at a readable size. Wider phones keep the full spacing. Class names: wa-grid, wa-card, wa-line.
 */
export const COMPACT_CSS = `
@container wa (max-width: 312px) {
  .wa-grid { gap: 8px !important; }
  .wa-card { padding: 12px 6px !important; }
  .wa-line { gap: 3px !important; }
  .wa-fit { --wa-min: 11.5; }
}`;

/** Hides the pager's scrollbar (it is a swipe / button pager). */
export const PAGER_CSS = `.wa-pager { scrollbar-width: none; } .wa-pager::-webkit-scrollbar { display: none; }`;
