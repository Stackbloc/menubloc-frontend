/**
 * My Connects (R-027, Andre 2026-12-11; the app's My Connects screen). Navigation only, in this order:
 * Connect Summary · Circles · What Your Connects Are Eating · Invite Contacts · Discover New Connects ·
 * People You May Know. Every row opens a page that already exists (My Circles is the existing Dining Crews
 * page, unchanged, so all circles and their management stay). Route: /feed/connects/my.
 */
import { Link } from "react-router-dom";
import CirclesIcon from "../../../components/icons/CirclesIcon.jsx";
import { MY_CONNECTS_ROWS } from "./connectsShared.js";
import { useFeedShellDesktop } from "../../../lib/useFeedShellDesktop.js";

export default function FeedMyConnectsPage() {
  const isDesktop = useFeedShellDesktop();
  return (
    <div style={{ ...styles.page, paddingTop: isDesktop ? 16 : "max(56px, calc(env(safe-area-inset-top, 0px) + 52px))" }} data-testid="my-connects-page">
      <Link to="/feed/connects" style={styles.back}>‹ Connects</Link>
      <h1 style={styles.title}>My Connects</h1>
      {MY_CONNECTS_ROWS.map((r) => (
        <Link key={r.key} to={r.to} style={styles.row} data-testid={`my-connects-${r.key}`}>
          <span style={styles.icon} aria-hidden>{r.key === "circles" ? <CirclesIcon size={28} /> : r.icon}</span>
          <span style={styles.text}>
            <span style={styles.rowTitle}>{r.title}</span>
            <span style={styles.line}>{r.line}</span>
          </span>
          <span style={styles.line} aria-hidden>›</span>
        </Link>
      ))}
    </div>
  );
}

const styles = {
  page: { background: "#f5f7f4", minHeight: "100vh", maxWidth: 560, margin: "0 auto", padding: "16px 16px calc(var(--feed-primary-nav-h, 56px) + env(safe-area-inset-bottom, 0px) + 24px)", display: "flex", flexDirection: "column", gap: 10, boxSizing: "border-box", fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", color: "#111613" },
  back: { color: "#0f7a24", fontWeight: 700, fontSize: 15, textDecoration: "none" },
  title: { margin: 0, fontSize: 24, lineHeight: "30px", fontWeight: 700 },
  row: { display: "flex", alignItems: "center", gap: 12, background: "#fff", border: "1px solid #e1e6e1", borderRadius: 12, padding: 14, textDecoration: "none", color: "#111613" },
  icon: { fontSize: 24 },
  text: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: 700 },
  line: { fontSize: 13, color: "#5c665f" },
};
