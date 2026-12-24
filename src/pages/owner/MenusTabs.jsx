import React from "react";
import { Link } from "react-router-dom";

/** The three parts of the Owner "Menus" screen (2026-12-24, Andre: "simplify as much as possible"). */
const TABS = [
  { id: "add", label: "Add", to: "/owner/menubot", hint: "Pick the restaurant, then give a link, photos, a PDF or the text. New menus go to CK. Then check them under Waiting." },
  { id: "waiting", label: "Waiting", to: "/owner/menus", hint: "Menus that need you. Nothing here is live yet." },
  { id: "log", label: "Log", to: "/owner/menus?tab=log", hint: "Menus added and rejected. A rejected menu can be edited and sent again." },
];

const MORE = [
  { to: "/owner/menu-cleanup", label: "Menu cleanup" },
  { to: "/owner/menu-items", label: "Menu Items" },
  { to: "/owner/menu-pipeline", label: "Menu Pipeline" },
];

export default function MenusTabs({ active }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <nav aria-label="Menus" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {TABS.map((t) => (
          <Link
            key={t.id}
            to={t.to}
            aria-current={t.id === active ? "page" : undefined}
            style={{
              borderRadius: 999, padding: "8px 20px", fontSize: 14, fontWeight: 700, textDecoration: "none",
              border: "1px solid #1f7a3d",
              background: t.id === active ? "#1f7a3d" : "#fff",
              color: t.id === active ? "#fff" : "#1f7a3d",
            }}
          >
            {t.label}
          </Link>
        ))}
        <span style={{ marginLeft: "auto", display: "flex", gap: 14, flexWrap: "wrap", fontSize: 13 }}>
          {MORE.map((m) => <Link key={m.to} to={m.to} style={{ color: "#1f7a3d" }}>{m.label}</Link>)}
        </span>
      </nav>
      <p style={{ margin: "8px 0 0", fontSize: 14 }}>{TABS.find((t) => t.id === active)?.hint}</p>
    </div>
  );
}
