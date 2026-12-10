import React from "react";
import { Link } from "react-router-dom";
import { OWNER_COLORS } from "../../pages/owner/OwnerLayout.jsx";

export const OUTCOME_LABELS = {
  failed: "Failed",
  partial: "Partly done",
  timed_out: "Timed out",
  abandoned: "Abandoned",
  rejected: "Refused",
  recovered: "Recovered",
};

export const words = (value) => String(value || "").replace(/[._]/g, " ");
export const when = (value) => (value ? new Date(value).toLocaleString() : "—");

export const th = { textAlign: "left", padding: "8px 10px", fontSize: 11, textTransform: "uppercase", color: OWNER_COLORS.muted, borderBottom: `1px solid ${OWNER_COLORS.line}`, whiteSpace: "nowrap" };
export const td = { padding: "8px 10px", fontSize: 13, borderBottom: `1px solid ${OWNER_COLORS.line}`, verticalAlign: "top", color: OWNER_COLORS.ink };

/** One row per failure or recovery. `showUser` adds the Who column (incident view). */
export default function UxEventsTable({ events, showUser = false }) {
  const headers = ["When", showUser ? "Who" : null, "Action", "Outcome", "What they saw", "Technical detail", "Where"].filter(Boolean);
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>{headers.map((h) => <th key={h} style={th}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id}>
              <td style={{ ...td, whiteSpace: "nowrap" }}>{when(e.occurred_at)}</td>
              {showUser ? (
                <td style={td}>
                  {e.consumer_user_id
                    ? <Link to={`/owner/diners/${e.consumer_user_id}`}>Diner #{e.consumer_user_id}</Link>
                    : e.operator_id ? `Operator #${e.operator_id}` : "Signed out"}
                </td>
              ) : null}
              <td style={td}>
                {words(e.action_key)}
                {e.stage ? <div style={{ fontSize: 11, color: OWNER_COLORS.muted }}>step: {e.stage}</div> : null}
              </td>
              <td style={td}>
                {OUTCOME_LABELS[e.outcome] || e.outcome}
                {e.attempt_no > 1 ? ` (try ${e.attempt_no})` : ""}
                {e.recovered_at ? <div style={{ fontSize: 11, color: "#067647" }}>later succeeded</div> : null}
              </td>
              <td style={td}>{e.user_message || "—"}</td>
              <td style={{ ...td, maxWidth: 320, overflowWrap: "anywhere" }}>
                {[e.error_code, e.http_status ? `HTTP ${e.http_status}` : null, e.error_kind].filter(Boolean).join(" · ") || "—"}
                {e.technical_error ? <div style={{ fontSize: 11, color: OWNER_COLORS.muted }}>{e.technical_error}</div> : null}
                {e.request_id ? (
                  <div style={{ fontSize: 11 }}>
                    <Link to={`/owner/errors?request_id=${encodeURIComponent(e.request_id)}`}>request {String(e.request_id).slice(0, 8)}</Link>
                  </div>
                ) : null}
              </td>
              <td style={td}>
                {e.platform}
                <div style={{ fontSize: 11, color: OWNER_COLORS.muted }}>
                  {[e.app_version, e.app_build, e.os_version, e.device_type].filter(Boolean).join(" · ")}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
