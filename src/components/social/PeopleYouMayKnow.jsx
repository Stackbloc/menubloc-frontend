/**
 * People You May Know (plan 88 Phase 1, Andre 2026-12-21): one list for the Connects dashboard, its own page
 * and the introduction. The server decides who and why (GET /api/consumer/connects/people-you-may-know);
 * hooks/usePeopleYouMayKnow.js loads it and this shows photo, name, reason, Connect, and × (don't suggest again, with a short Undo). Same as the app.
 */
import { Link } from "react-router-dom";
import DinerAvatar from "./DinerAvatar.jsx";

export default function PeopleYouMayKnowList({ state, color = "#0f7a24" }) {
  return (
    <>
      {(state.people || []).map((p) => {
        const asked = state.asked.has(p.user_id);
        return (
          <div key={p.user_id} style={styles.row} data-testid={`may-know-${p.user_id}`}>
            <Link to={`/account/diners/${p.user_id}`} style={styles.open} aria-label={`${p.name}, ${p.reason}`}>
              <DinerAvatar avatarUrl={p.avatar_url} displayName={p.name} size={44} />
              <span style={styles.text}>
                <span style={styles.name}>{p.name}</span>
                <span style={styles.muted}>{p.reason}</span>
              </span>
            </Link>
            <button
              type="button"
              disabled={asked}
              onClick={() => state.connect(p)}
              aria-label={asked ? `Requested ${p.name}` : `Connect with ${p.name}`}
              style={{ ...styles.connect, borderColor: asked ? "#e1e6e1" : color, color: asked ? "#5c665f" : color, cursor: asked ? "default" : "pointer" }}
              data-testid={`may-know-${p.user_id}-connect`}
            >
              {asked ? "Requested" : "Connect"}
            </button>
            <span style={styles.slot}>
              {asked ? null : (
                <button type="button" onClick={() => state.dismiss(p)} aria-label={`Don’t suggest ${p.name}`} style={styles.dismiss} data-testid={`may-know-${p.user_id}-dismiss`}>
                  <span style={styles.x} aria-hidden>×</span>
                </button>
              )}
            </span>
          </div>
        );
      })}
      {state.undo ? (
        <div style={styles.undo} role="status" data-testid="may-know-undo">
          <span style={styles.muted}>{`${state.undo.name} won’t be suggested`}</span>
          <button type="button" onClick={state.undoDismiss} style={{ ...styles.link, color }} data-testid="may-know-undo-button">Undo</button>
        </div>
      ) : null}
      {state.error ? <p role="alert" style={styles.error}>{state.error}</p> : null}
    </>
  );
}

const styles = {
  row: { display: "flex", alignItems: "center", gap: 8 },
  open: { flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, textDecoration: "none", color: "#111613" },
  text: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 },
  name: { fontSize: 16, lineHeight: "21px", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  muted: { margin: 0, fontSize: 13, color: "#5c665f" },
  connect: { width: 96, flexShrink: 0, minHeight: 40, borderRadius: 12, borderWidth: 1.5, borderStyle: "solid", background: "#fff", fontSize: 15, fontWeight: 700, padding: 0 },
  slot: { width: 32, flexShrink: 0, display: "flex", justifyContent: "center" },
  dismiss: { width: 32, height: 40, padding: 0, border: "none", background: "none", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" },
  x: { width: 22, height: 22, borderRadius: 11, background: "#5c665f", color: "#fff", fontSize: 17, lineHeight: "20px", fontWeight: 700, textAlign: "center" },
  undo: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 40 },
  link: { border: "none", background: "none", padding: 8, fontSize: 15, fontWeight: 700, cursor: "pointer" },
  error: { margin: 0, fontSize: 13, color: "#b42318" },
};
