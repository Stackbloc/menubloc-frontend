/**
 * Deals → "+ Report a Deal" (plan 78). 2026-11-28 (Andre): it sits at the bottom of each deal clip, under
 * the deal text ("Promoted deal"), like the app. Opens the normal Post with Report a Deal ticked
 * (FeedShellPage listens for OPEN_REPORT_DEAL_EVENT). Guests are told to sign in. Informational only.
 */
import { useState } from "react";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import { openReportDeal } from "../../../lib/dealReportsApi.js";

export default function ReportDealButton() {
  const { isAuthenticated } = useConsumer();
  const [note, setNote] = useState("");
  return (
    <div style={styles.wrap} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        style={styles.btn}
        data-testid="feed-deals-report-deal"
        onClick={() => {
          if (!isAuthenticated) {
            setNote("Sign in to report a deal.");
            return;
          }
          setNote("");
          openReportDeal();
        }}
      >
        + Report a Deal
      </button>
      {note ? (
        <span style={styles.note} role="status" data-testid="feed-deals-report-deal-note">
          {note}
        </span>
      ) : null}
    </div>
  );
}

const styles = {
  // Small dark box, left-aligned (no pill, no green, not full width).
  wrap: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, margin: "6px 0 4px", pointerEvents: "auto" },
  btn: {
    padding: "5px 10px",
    borderRadius: 8,
    border: "1px solid rgba(255,255,255,0.35)",
    background: "rgba(0,0,0,0.55)",
    color: "#fff",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  note: { fontSize: 12, color: "#fff", background: "rgba(0,0,0,0.6)", padding: "4px 8px", borderRadius: 8 },
};
