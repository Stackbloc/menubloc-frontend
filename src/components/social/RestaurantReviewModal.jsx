/**
 * 2026-12-04 · Plan 85: Review on a menu opened with no dish — the restaurant's written comments (the
 * same thread as its profile) and a box to add mine. Mirrors the app's RestaurantReviewSheet.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { useConsumer } from "../../context/ConsumerContext.jsx";
import { createFoodComment, listPublicFoodComments } from "../../lib/foodCommentsApi.js";
import { socialModal as st } from "./socialModalStyles.js";

const MAX = 1000;

export default function RestaurantReviewModal({ restaurant, onClose }) {
  const { isAuthenticated } = useConsumer();
  const navigate = useNavigate();
  const location = useLocation();
  const [list, setList] = useState(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [posted, setPosted] = useState(0);

  useEffect(() => {
    let alive = true;
    listPublicFoodComments({ restaurantId: restaurant.id, limit: 20 })
      .then((rows) => alive && setList(rows))
      .catch(() => alive && setList([]));
    return () => {
      alive = false;
    };
  }, [restaurant.id, posted]);

  const clean = text.trim();
  async function post() {
    if (!clean || busy) return;
    setBusy(true);
    setError("");
    try {
      await createFoodComment({ restaurant_id: restaurant.id, content: clean });
      setText("");
      setPosted((n) => n + 1);
    } catch (err) {
      setError(err?.message || "Your endorsement didn't post. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div role="presentation" style={st.backdrop} onClick={(e) => { e.stopPropagation(); onClose?.(); }}>
      <div role="dialog" aria-modal="true" aria-label={`Endorse ${restaurant.name}`} style={st.panel} onClick={(e) => e.stopPropagation()} data-testid="restaurant-review-sheet">
        {/* 2026-12-05 (Andre): Review reads Endorse, with a thumbs-up. */}
        <h2 style={st.title}>{`Endorse ${restaurant.name}`}</h2>
        <div style={{ maxHeight: 240, overflowY: "auto", flex: "0 1 auto" }}>
          {(list || []).map((c, i) => (
            <div key={c.id ?? i} style={{ padding: "8px 0", borderBottom: "1px solid #EAECF0" }}>
              <p style={{ ...st.note, fontWeight: 700 }}>{c.author_label || c.author_display_name || "Diner"}</p>
              <p style={st.body}>{c.content}</p>
            </div>
          ))}
          {list && !list.length ? <p style={st.note}>No endorsements yet.</p> : null}
        </div>
        {isAuthenticated ? (
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="What do you like about it?" aria-label="Your endorsement" maxLength={MAX} rows={3} style={{ ...st.input, flexShrink: 0 }} data-testid="restaurant-review-input" />
        ) : null}
        {error ? <p role="alert" style={st.error}>{error}</p> : null}
        <div style={st.actions}>
          <button type="button" style={st.quiet} onClick={() => onClose?.()}>Close</button>
          {isAuthenticated ? (
            <button type="button" style={{ ...st.go, opacity: !clean || busy ? 0.45 : 1 }} disabled={!clean || busy} onClick={post} data-testid="restaurant-review-post">Post ›</button>
          ) : (
            <button type="button" style={st.go} onClick={() => navigate(`/account/login?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`)} data-testid="restaurant-review-sign-in">Sign in to endorse ›</button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
