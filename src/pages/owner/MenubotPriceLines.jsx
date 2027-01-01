// 2026-12-31 (Andre: "i cannot correct anything here"): correct a price list before it goes to CK, and show CK's answer
// price by price. Menubot writes no price; CK decides each one.
import React, { useEffect, useState } from "react";
import { OWNER_COLORS } from "./OwnerLayout.jsx";
import { getKnowledgeBotPriceDishes, resolveKnowledgeBotPriceHold, saveKnowledgeBotPriceLines } from "../../lib/ownerApi.js";

const box = { border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 12, padding: "12px 16px", display: "grid", gap: 8 };
const button = { border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 8, background: "transparent", color: OWNER_COLORS.ink, padding: "6px 12px", fontSize: 13, cursor: "pointer" };
const field = { border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, background: "#fff", color: OWNER_COLORS.ink };
const money = (v) => (v == null || v === "" ? "no price" : `$${Number(v).toFixed(2)}`);
const dishLabel = (d) => `${d.name}${d.section ? ` · ${d.section}` : ""} (${money(d.price)})${d.sized ? " · has sizes" : ""}`;

export function PriceLineEditor({ jobId, plan, onSaved, onCancel }) {
  const [dishes, setDishes] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState(() => [
    ...(plan.changes || []).map((c) => ({ key: `c${c.id}`, id: String(c.id), after: String(c.after), source: c.source_name || c.name, wasId: String(c.id) })),
    ...[...(plan.not_on_menu || []), ...(plan.ambiguous || [])].map((r, i) => ({ key: `u${i}`, id: "", after: r.price == null ? "" : String(r.price), source: r.name, wasId: "" })),
  ]);

  useEffect(() => {
    let stopped = false;
    getKnowledgeBotPriceDishes(jobId)
      .then((data) => !stopped && setDishes(data.dishes || []))
      .catch((err) => !stopped && setMessage(err.message));
    return () => {
      stopped = true;
    };
  }, [jobId]);

  const change = (key, patch) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      // A line with no menu item chosen is left off. Choosing a different item says which one was meant.
      const lines = rows.filter((r) => r.id).map((r) => ({ id: Number(r.id), after: r.after, source_name: r.source, picked: r.id !== r.wasId }));
      await saveKnowledgeBotPriceLines(jobId, lines);
      await onSaved();
    } catch (err) {
      setMessage(err.message);
      setBusy(false);
    }
  }

  return (
    <div style={box} data-testid="menubot-price-editor">
      <div style={{ fontSize: 13, color: OWNER_COLORS.muted }}>
        Choose the menu item each line means and fix its price. A line with no menu item chosen is not sent.
      </div>
      {rows.map((r) => (
        <div key={r.key} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <span style={{ flex: "1 1 160px", fontSize: 13, overflowWrap: "anywhere" }}>Read as “{r.source}”</span>
          <select aria-label={`Menu item for ${r.source}`} value={r.id} onChange={(e) => change(r.key, { id: e.target.value })} style={{ ...field, flex: "2 1 220px", minWidth: 0 }}>
            <option value="">Leave out</option>
            {(dishes || []).map((d) => (
              <option key={d.id} value={d.id} disabled={d.sized}>
                {dishLabel(d)}
              </option>
            ))}
          </select>
          <input aria-label={`New price for ${r.source}`} inputMode="decimal" value={r.after} onChange={(e) => change(r.key, { after: e.target.value })} style={{ ...field, width: 90, textAlign: "right" }} />
        </div>
      ))}
      {message ? <div style={{ fontSize: 13, color: "#b91c1c" }}>{message}</div> : null}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" style={button} disabled={busy || !dishes} onClick={save}>
          {busy ? "Saving…" : "Save corrections"}
        </button>
        <button type="button" style={button} disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

const STATUS = {
  accepted: ["Updated", "#166534"],
  held: ["Held for your review", "#92400e"],
  rejected: ["Rejected", "#b91c1c"],
  dismissed: ["Dismissed", OWNER_COLORS.muted],
};

export function PriceCkResult({ jobId, lines, onChanged }) {
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState("");
  const count = (s) => lines.filter((l) => l.status === s).length;

  async function answer(line, action) {
    setBusy(line.hold_id);
    setMessage("");
    try {
      await resolveKnowledgeBotPriceHold(jobId, line.hold_id, action);
      await onChanged();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div style={{ ...box, marginBottom: 12 }} role="status" data-testid="menubot-price-ck-result">
      <strong style={{ fontSize: 16 }}>
        CK updated {count("accepted")} of {lines.length} price{lines.length === 1 ? "" : "s"}
        {count("held") ? `, held ${count("held")}` : ""}
        {count("rejected") ? `, rejected ${count("rejected")}` : ""}.
      </strong>
      {lines.map((line) => {
        const [label, color] = STATUS[line.status] || [line.status, OWNER_COLORS.ink];
        return (
          <div key={line.id} style={{ display: "grid", gap: 4, fontSize: 14 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <span style={{ flex: 1, minWidth: 160, fontWeight: 600 }}>{line.name}</span>
              <span>
                {money(line.before)} → <strong>{money(line.after)}</strong>
              </span>
              <span style={{ color, fontWeight: 700 }}>{label}</span>
            </div>
            {line.reason && line.status !== "accepted" ? <div style={{ fontSize: 12, color: OWNER_COLORS.muted }}>{line.reason}</div> : null}
            {line.status === "held" ? (
              <div style={{ display: "flex", gap: 8 }}>
                {line.can_approve ? (
                  <button type="button" style={button} disabled={Boolean(busy)} onClick={() => answer(line, "approve")}>
                    Approve {money(line.after)}
                  </button>
                ) : null}
                <button type="button" style={button} disabled={Boolean(busy)} onClick={() => answer(line, "dismiss")}>
                  Dismiss
                </button>
              </div>
            ) : null}
          </div>
        );
      })}
      {message ? <div style={{ fontSize: 13, color: "#b91c1c" }}>{message}</div> : null}
    </div>
  );
}
