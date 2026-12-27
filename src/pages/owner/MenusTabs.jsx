import React from "react";
import { Link } from "react-router-dom";

/** The three parts of the Owner "Menus" screen (2026-12-24, Andre: "simplify as much as possible"). */
const TABS = [
  { id: "add", label: "Add a menu", to: "/owner/menubot", hint: "Pick the restaurant, then give a link, photos, a PDF or the text. Then check it under Check new menus." },
  { id: "waiting", label: "Check new menus", to: "/owner/menus", hint: "Menus that need you. Nothing here is live yet." },
  { id: "log", label: "Past menus", to: "/owner/menus?tab=log", hint: "Menus added and rejected. A rejected menu can be edited and sent again." },
];

const MORE = [
  { to: "/owner/menubot/cluster", label: "Add menus for a whole cluster" },
  { to: "/owner/menubot/history", label: "Menubot runs" },
  { to: "/owner/menu-cleanup", label: "Menu cleanup" },
  { to: "/owner/platform-menu-items", label: "Menu Items" },
  { to: "/owner/menu-pipeline", label: "Menu Pipeline" },
  { to: "/owner/restaurant-manager?tab=activity&status=all", label: "All uploads" },
];

// 2026-12-27 (Andre): Platform → Menus covers every restaurant; Restaurant Manager → Menus only the picked one.
const PLATFORM_TAB_PATHS = { waiting: "/owner/platform-menus", log: "/owner/platform-menus?tab=log" };

export default function MenusTabs({ active, platform = false }) {
  const tabs = platform ? TABS.filter((t) => PLATFORM_TAB_PATHS[t.id]).map((t) => ({ ...t, to: PLATFORM_TAB_PATHS[t.id] })) : TABS;
  return (
    <div style={{ marginBottom: 14 }}>
      <nav aria-label="Menus" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {tabs.map((t) => (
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
        {platform ? <details style={{ marginLeft: "auto", fontSize: 13 }}>
          <summary style={{ cursor: "pointer", color: "#1f7a3d", fontWeight: 700 }}>More</summary>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            {MORE.map((m) => <Link key={m.to} to={m.to} style={{ color: "#1f7a3d" }}>{m.label}</Link>)}
          </div>
        </details> : null}
      </nav>
      <p style={{ margin: "8px 0 0", fontSize: 14 }}>{TABS.find((t) => t.id === active)?.hint}</p>
    </div>
  );
}
