/**
 * 2026-12-04 · Plan 85 (Andre, app wins): what a Connect's 🚶 On the Way offers — View menu and Ask to
 * join. Their answer comes back as a notification; a yes puts both on one plan.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { trackSocialAction } from "../../lib/engagementTracking.js";
import { askOnTheWay, PLUM } from "../../lib/onTheWay.js";

export default function OnTheWayActions({ run, testId = `on-the-way-${run.id}` }) {
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const join = asked ? "asked" : run.join;
  // A named dish opens the menu at that dish.
  const href = `/restaurants/${run.restaurantId}/menu${run.menuItemId ? `?highlightItem=${run.menuItemId}&from=vibe` : "?from=vibe"}`;

  async function ask() {
    setBusy(true);
    setError("");
    try {
      await askOnTheWay(run.id);
      trackSocialAction(run.restaurantId, run.menuItemId, "ask_to_join");
      setAsked(true);
    } catch (err) {
      setError(err?.message || "That didn't send. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-testid={testId} onClick={(e) => e.stopPropagation()}>
      <div style={st.row}>
        <Link to={href} aria-label={`View the ${run.restaurantName} menu`} style={st.link} onClick={() => trackSocialAction(run.restaurantId, run.menuItemId, "otw_view_menu")} data-testid={`${testId}-menu`}>
          View menu
        </Link>
        {join === "ask" ? (
          <button type="button" style={st.ask} disabled={busy} onClick={ask} data-testid={`${testId}-ask`}>Ask to join</button>
        ) : join ? (
          <span style={st.state} data-testid={`${testId}-state`}>{join === "asked" ? "Asked" : "You’re going"}</span>
        ) : null}
      </div>
      {error ? <p role="alert" style={st.error}>{error}</p> : null}
    </div>
  );
}

const st = {
  row: { display: "flex", alignItems: "center", gap: 14, minHeight: 36 },
  link: { fontSize: 13, fontWeight: 700, color: PLUM.fill, textDecoration: "none" },
  ask: { border: "none", borderRadius: 10, background: PLUM.fill, color: "#fff", fontSize: 13, fontWeight: 700, padding: "8px 12px", cursor: "pointer" },
  state: { fontSize: 13, fontWeight: 700, color: "#667085" },
  error: { margin: "2px 0 0", fontSize: 12, color: "#B42318" },
};
