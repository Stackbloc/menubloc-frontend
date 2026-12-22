export const cs = {
  page: { background: "#f5f7f4", minHeight: "100vh", maxWidth: 560, margin: "0 auto", padding: "16px 16px 96px", display: "flex", flexDirection: "column", gap: 12, boxSizing: "border-box", fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", color: "#111613" },
  back: { color: "#0f7a24", fontWeight: 700, fontSize: 15, textDecoration: "none" },
  title: { margin: 0, fontSize: 24, lineHeight: "30px", fontWeight: 700 },
  row: { display: "flex", alignItems: "center", gap: 12, background: "#fff", border: "1px solid #e1e6e1", borderRadius: 12, padding: 14, textDecoration: "none", color: "#111613" },
  card: { background: "#fff", border: "1px solid #e1e6e1", borderRadius: 12, padding: 14, display: "flex", flexDirection: "column", gap: 6, color: "#111613", textDecoration: "none" },
  rowTitle: { fontSize: 16, fontWeight: 700 },
  muted: { fontSize: 13, color: "#5c665f", margin: 0 },
  error: { fontSize: 14, color: "#b42318", margin: 0 },
  badge: { display: "inline-block", fontSize: 12, fontWeight: 700, borderRadius: 999, padding: "2px 10px" },
  input: { width: "100%", boxSizing: "border-box", minHeight: 44, borderRadius: 10, border: "1px solid #cfd8cf", padding: "10px 12px", fontSize: 16, fontFamily: "inherit" },
  label: { fontSize: 14, fontWeight: 700 },
  // Compact outlined buttons everywhere (Andre 2026-12-21, as in the app): 36 px, sized to the words.
  primary: { minHeight: 36, alignSelf: "flex-start", borderRadius: 10, border: "1.5px solid #0f7a24", background: "#fff", color: "#0f7a24", fontSize: 15, fontWeight: 700, cursor: "pointer", padding: "0 14px", textDecoration: "none", display: "inline-flex", alignItems: "center" },
  secondary: { minHeight: 36, alignSelf: "flex-start", borderRadius: 10, border: "1.5px solid #0f7a24", background: "#fff", color: "#0f7a24", fontSize: 15, fontWeight: 700, cursor: "pointer", padding: "0 14px", textDecoration: "none", display: "inline-flex", alignItems: "center" },
  danger: { minHeight: 36, alignSelf: "flex-start", borderRadius: 10, border: "1.5px solid #b42318", background: "#fff", color: "#b42318", fontSize: 15, fontWeight: 700, cursor: "pointer", padding: "0 14px", display: "inline-flex", alignItems: "center" },
  tab: { minHeight: 36, borderRadius: 999, border: "1px solid #cfd8cf", background: "#fff", color: "#111613", fontSize: 15, fontWeight: 700, cursor: "pointer", padding: "0 14px" },
  tabOn: { minHeight: 36, borderRadius: 999, border: "1.5px solid #0f7a24", background: "#e3f3e6", color: "#0b5a1a", fontSize: 15, fontWeight: 700, cursor: "pointer", padding: "0 14px" },
  form: { display: "flex", flexDirection: "column", gap: 10, background: "#fff", border: "1px solid #e1e6e1", borderRadius: 12, padding: 14 },
  actions: { display: "flex", gap: 8, flexWrap: "wrap" },
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 },
  dialog: { background: "#fff", borderRadius: 14, padding: 18, maxWidth: 420, width: "100%", display: "flex", flexDirection: "column", gap: 12 },
};
export const publicBadge = { ...cs.badge, background: "#e3f3e6", color: "#0b5a1a" };
export const privateBadge = { ...cs.badge, background: "#eceef0", color: "#3f464d" };
export const adminBadge = { ...cs.badge, background: "#fff3d6", color: "#7a5200" };
