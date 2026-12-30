// 2026-12-28 (Andre): "everything is currently too complex to be useful". One list, one row per restaurant,
// and what to do next. The bots feed it; you work from here.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { OWNER_COLORS } from "./OwnerLayout.jsx";
import OwnerMenuRestaurantFinder from "./OwnerMenuRestaurantFinder.jsx";
import { getMenuWorkList } from "../../lib/ownerApi.js";

const GROUPS = [
  { id: "ready", label: "Ready to review", action: "Review and send", match: (r) => r.next === "ready" || r.next === "send_failed" || r.next === "sending" },
  { id: "source", label: "Needs a better source", action: "Add photos or text", match: (r) => r.next === "needs_source" },
  { id: "rejected", label: "Rejected by CK", action: "See why", match: (r) => r.next === "ck_rejected" },
  { id: "none", label: "No menu", action: "Find it", match: (r) => r.next === "no_menu" },
  { id: "ck", label: "With CK", action: "Look", match: (r) => r.next === "with_ck" },
  { id: "live", label: "Live", action: "View or edit", match: (r) => r.live && !r.next },
];

const card = { border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 12, padding: "12px 16px", background: "#fff" };
const chip = (on) => ({ border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 999, padding: "8px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", background: on ? OWNER_COLORS.accent : "#fff", color: on ? "#fff" : OWNER_COLORS.ink });

export default function OwnerMenuList({ onSelect }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [group, setGroup] = useState("ready");
  const [filter, setFilter] = useState("");

  useEffect(() => {
    getMenuWorkList()
      .then((data) => setRows(data?.restaurants || []))
      .catch((err) => setError(err?.payload?.error || err?.message || "Could not load the menu list."));
  }, []);

  const current = GROUPS.find((g) => g.id === group);
  const text = filter.trim().toLowerCase();
  // Typing a name looks through every row, not only the open group.
  const shown = (rows || []).filter((r) => (text ? `${r.name} ${r.restaurant_id}`.toLowerCase().includes(text) : current.match(r)));
  const actionFor = (r) => GROUPS.find((g) => g.match(r))?.action || "Open";

  return (
    <div style={{ display: "grid", gap: 14, maxWidth: 820 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {GROUPS.map((g) => (
          <button key={g.id} type="button" aria-pressed={g.id === group} style={chip(g.id === group && !text)} onClick={() => { setGroup(g.id); setFilter(""); }}>
            {g.label}{rows ? ` (${rows.filter(g.match).length})` : ""}
          </button>
        ))}
      </div>
      <input aria-label="Find in this list" placeholder="Find in this list by name or ID" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ ...card, fontSize: 14 }} />
      <div style={{ fontSize: 12, color: OWNER_COLORS.muted }}>Lists restaurants with menu work. Search below for any other.</div>
      {error ? <div role="alert" style={{ ...card, color: "#b91c1c" }}>{error}</div> : null}
      {!rows && !error ? <div style={{ fontSize: 13, color: OWNER_COLORS.muted }}>Loading…</div> : null}
      {shown.map((r) => (
        <Link key={r.restaurant_id} to={`/owner/restaurant-menu?restaurant=${r.restaurant_id}`} style={{ ...card, display: "flex", justifyContent: "space-between", gap: 12, textDecoration: "none", color: OWNER_COLORS.ink }}>
          <span>
            <strong>{r.name}</strong> <span style={{ fontSize: 12, color: OWNER_COLORS.muted }}>#{r.restaurant_id}{r.live ? " · live" : ""}{r.item_count && r.next ? ` · ${r.item_count} items read` : ""}</span>
            <span style={{ display: "block", fontSize: 12, color: OWNER_COLORS.muted }}>{r.address}</span>
          </span>
          <span style={{ fontSize: 13, fontWeight: 700, color: OWNER_COLORS.accent, whiteSpace: "nowrap" }}>{actionFor(r)} →</span>
        </Link>
      ))}
      {rows && !shown.length ? <div style={card}>{text ? "Not in this list. Search all restaurants below." : "Nothing here."}</div> : null}
      <OwnerMenuRestaurantFinder selectedRestaurant={null} onSelect={onSelect} onClear={() => {}} title="Another restaurant" subtitle="Search every restaurant by name, address, city or ID." />
    </div>
  );
}
