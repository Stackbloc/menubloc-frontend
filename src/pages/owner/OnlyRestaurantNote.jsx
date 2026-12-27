import React from "react";

export default function OnlyRestaurantNote({ only, onShowAll }) {
  if (!only) return null;
  return (
    <div role="status" style={{ fontSize: 13, marginBottom: 12 }}>
      Only {only.name || `restaurant #${only.id}`}{" "}
      <button
        type="button"
        onClick={onShowAll}
        style={{ border: "1px solid #d0d5dd", background: "#fff", borderRadius: 8, padding: "3px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
      >
        Show all
      </button>
    </div>
  );
}
