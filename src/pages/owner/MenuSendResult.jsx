// 2026-12-30 (Andre: "nothing is apparent as to how to actually publish the menu"): what happened to a sent menu,
// said the same way on every screen that sends one. Reads only the job's apply_result.
import React from "react";

const box = (border, ink) => ({ border: `1px solid ${border}`, borderRadius: 12, padding: "14px 16px", background: "#fff", color: ink, fontSize: 14, marginBottom: 12, display: "grid", gap: 6 });
const money = (v) => (v == null || v === "" ? "no price" : `$${Number(v).toFixed(2)}`);

/** One sentence each. `result` = job.apply_result. */
export function sendOutcome(result = {}) {
  const reason = String(result.ck_reason || "");
  if (result.ck_status === "rejected") return { tone: "bad", title: "Not published. CK rejected it.", detail: reason };
  if (result.ck_status === "held") return { tone: "wait", title: "Not published yet. CK is holding it for a decision.", detail: reason };
  if (result.ck_status === "error") return { tone: "bad", title: "Not published. CK could not publish it.", detail: reason };
  if (result.held_for_ck) return { tone: "wait", title: "Sent. CK is checking it.", detail: "It publishes by itself, usually within 10 minutes." };
  if (result.nothing_new) return { tone: "wait", title: "Nothing was sent.", detail: "Every dish read is already on the menu." };
  const place = result.ck_placement;
  if (place?.error) return { tone: "bad", title: "Published, but one step failed.", detail: place.error };
  let detail = "";
  if (place?.mode === "replace") {
    const restore = place.restore_point_id ? ` Restore point #${place.restore_point_id} was saved first.` : "";
    detail = `${place.hidden || 0} earlier items were hidden.${restore}`;
  } else if (place?.tab) {
    detail = place.tab.note || `New tab: “${place.tab.label}”.`;
  }
  return { tone: "good", title: "Published. The menu is live.", detail };
}

export default function MenuSendResult({ result, children }) {
  const { tone, title, detail } = sendOutcome(result);
  const colors = { good: ["#bbf7d0", "#166534"], wait: ["#fde68a", "#92400e"], bad: ["#fecaca", "#b91c1c"] }[tone];
  const prices = result?.price_differences || [];
  return (
    <div style={box(...colors)} role="status" data-testid="menu-send-result">
      <strong style={{ fontSize: 16 }}>{title}</strong>
      {detail ? <div>{detail}</div> : null}
      {prices.length ? (
        <div>
          <strong>Prices that differ were not changed</strong> (change them with Edit live menu):
          <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
            {prices.map((p, i) => (
              <li key={`${p.name}-${i}`}>
                {p.name}: {money(p.on_menu)} on the menu, {money(p.in_sources)} in what you sent
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {children}
    </div>
  );
}
