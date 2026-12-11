/**
 * Create a Post (flag unified_post), same five choices as the app's CreatePostScreen: the soft green
 * Post card with food doodles, white tiles, and the Deal icon on Report a Deal.
 */
import { createPortal } from "react-dom";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import DealIcon from "../../icons/DealIcon.jsx";
import { DOODLE_BG, POST_COLORS as C } from "../../../lib/postArtTheme.js";

const ICONS = {
  utensils: "M6 3v6a2 2 0 0 0 4 0V3M8 3v18M17 21V3c-2 1-3 4-3 8h3",
  thumbsUp: "M7 10v11H3V10h4zm0 0 4-7c1.5 0 2.5 1 2.5 2.5L13 9h6a2 2 0 0 1 2 2.3l-1.4 8a2 2 0 0 1-2 1.7H7",
  chefHat: "M7 14a4 4 0 1 1 1-7.9 4 4 0 0 1 8 0A4 4 0 1 1 17 14v6H7v-6zm0 3h10",
  chat: "M4 5h16v11H10l-5 4v-4H4V5zM8 10.5h.01M12 10.5h.01M16 10.5h.01",
};

const OPTIONS = [
  { type: "eating", title: "What I'm Eating", description: "Share what's on your plate.", icon: "utensils", color: "#B85D16" },
  { type: "endorsement", title: "Endorse", description: "Recommend a menu item or restaurant.", icon: "thumbsUp", color: "#187A53" },
  { type: "deal", title: "Report a Deal", description: "Share a great food deal.", icon: "deal" },
  { type: "cooking", title: "What I'm Cooking", description: "Share what's happening in your kitchen.", icon: "chefHat", color: "#7650B0" },
  { type: "general", title: "General Post", description: "Ask questions, share experiences, discuss food news, offer tips or start a conversation.", icon: "chat", color: "#236BAA", wide: true },
];

// Signed-out visitors can post what they're eating; these three need an account.
const SIGN_IN_FIRST = ["endorsement", "cooking", "general"];

export default function CreatePostScreen({ onSelect, onClose, onMore = null }) {
  const { isAuthenticated } = useConsumer();
  function select(type) {
    if (!isAuthenticated && SIGN_IN_FIRST.includes(type)) {
      window.location.assign(`/account/login?next=${encodeURIComponent("/feed")}`);
      return;
    }
    onSelect(type);
  }
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      role="presentation"
      style={styles.backdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Create a Post" style={styles.sheet} data-testid="create-post">
        <div style={styles.head}>
          <span style={styles.side} />
          <span style={styles.logo}>
            <img src="/menuply-qr-logo-x.svg" alt="" style={styles.logoX} />
            <span style={styles.wordmark}>Menuply</span>
          </span>
          <span style={{ ...styles.side, justifyContent: "flex-end" }}>
            <button type="button" style={styles.roundBtn} onClick={onClose} aria-label="Close" data-testid="create-post-close">
              ✕
            </button>
          </span>
        </div>
        <h2 style={styles.title}>Create a Post</h2>
        <p style={styles.subtitle}>What&apos;s happening in your food world?</p>
        <div style={styles.grid}>
          {OPTIONS.map((o) => (
            <button
              key={o.type}
              type="button"
              style={{ ...styles.tile, ...(o.wide ? styles.wide : null) }}
              onClick={() => select(o.type)}
              data-testid={`create-post-${o.type}`}
            >
              {o.icon === "deal" ? (
                <DealIcon size={34} />
              ) : (
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke={o.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={ICONS[o.icon]} />
                </svg>
              )}
              <span style={styles.tileTitle}>{o.title}</span>
              <span style={styles.description}>{o.description}</span>
            </button>
          ))}
        </div>
        {onMore ? (
          <button type="button" style={styles.more} onClick={onMore} data-testid="create-post-more">
            Plans, invites &amp; more
          </button>
        ) : null}
      </div>
    </div>,
    document.body
  );
}

const styles = {
  backdrop: { position: "fixed", inset: 0, zIndex: 1310, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px 12px calc(var(--feed-primary-nav-h, 72px) + 12px)" },
  sheet: { width: "min(440px, 100%)", maxHeight: "100%", overflowY: "auto", boxSizing: "border-box", background: `${DOODLE_BG} repeat, ${C.card}`, backgroundSize: "220px 320px, auto", color: C.ink, borderRadius: 32, border: `6px solid ${C.cardEdge}`, boxShadow: "0 18px 50px rgba(0,0,0,0.35)", paddingBottom: 16 },
  head: { display: "flex", alignItems: "center", padding: "12px 14px 0" },
  side: { width: 46, flex: "0 0 auto", display: "flex" },
  logo: { flex: 1, minWidth: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 },
  logoX: { width: 30, height: 30, objectFit: "contain" },
  wordmark: { fontSize: 30, lineHeight: 1.1, fontWeight: 800, color: C.logoInk, letterSpacing: -0.5 },
  roundBtn: { appearance: "none", width: 42, height: 42, borderRadius: 21, border: "none", background: "#fff", color: C.ink, fontSize: 18, fontWeight: 700, cursor: "pointer", padding: 0, boxShadow: "0 2px 6px rgba(0,0,0,0.12)" },
  title: { margin: "10px 16px 0", fontSize: 28, lineHeight: 1.2, fontWeight: 800, color: C.logoInk, textAlign: "center" },
  subtitle: { margin: "6px 16px 14px", fontSize: 15, color: C.muted, textAlign: "center" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 12, padding: "0 16px" },
  tile: { appearance: "none", minWidth: 0, minHeight: 146, border: "1px solid #dfe5dc", borderRadius: 16, background: "#fff", color: C.ink, padding: 14, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, cursor: "pointer", fontFamily: "inherit", textAlign: "center", boxShadow: "0 3px 8px rgba(91,74,42,0.1)" },
  more: { display: "block", margin: "12px auto 0", appearance: "none", border: "none", background: "transparent", padding: 6, fontSize: 15, fontWeight: 700, color: C.accent, cursor: "pointer", fontFamily: "inherit" },
  wide: { gridColumn: "1 / -1", minHeight: 120 },
  tileTitle: { fontSize: 16, fontWeight: 800 },
  description: { fontSize: 13, lineHeight: 1.35, color: C.muted },
};
