import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AddRestaurantLink from "./AddRestaurantLink.jsx";
import { useActiveRestaurant } from "./OwnerRestaurantContextHeader.jsx";
import OwnerLayout, { OWNER_COLORS } from "./OwnerLayout.jsx";
import OwnerMenuCreateWorkspace from "./OwnerMenuCreateWorkspace.jsx";
import OwnerMenuUploadActivity from "./OwnerMenuUploadActivity.jsx";

function resolveMenuManagerTab(searchParams) {
  const explicit = String(searchParams.get("tab") || "").trim().toLowerCase();
  if (explicit === "workspace" || explicit === "activity") return explicit;
  // Review inbox when filtering upload status / date windows.
  if (
    searchParams.get("status") ||
    searchParams.get("today") === "1" ||
    searchParams.get("last7days") === "1"
  ) {
    return "activity";
  }
  // Default: find restaurant → upload PDF/photos → edit dishes.
  return "workspace";
}

function TabButton({ active, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: "10px 16px",
        borderRadius: 10,
        border: `1px solid ${active ? OWNER_COLORS.accent : OWNER_COLORS.line}`,
        background: active ? OWNER_COLORS.accentSoft : "#fff",
        color: active ? OWNER_COLORS.accent : OWNER_COLORS.ink,
        fontWeight: active ? 700 : 600,
        fontSize: 13,
        cursor: "pointer",
      }}
    >
      {label}
    </button>
  );
}

/**
 * Profiles & Menus (renamed from Restaurant Manager 2026-11-20, plan 70). Built 2026-10-20 ( Andre: "Search, Add Restaurant, Profile Manager, and Menu
 * Manager should be a cohesive workflow. Every restaurant addition starts with search.").
 * One page: search → pick a restaurant (Details · Public profile · Menus) or, when search
 * finds nothing, Add Restaurant. Needs review is the held-OCR inbox. No separate left-nav
 * Add Restaurant / Profile Manager / Menu Manager entries any more.
 */
export default function OwnerMenuUploads() {
  const active = useActiveRestaurant();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = useMemo(() => resolveMenuManagerTab(searchParams), [searchParams]);
  const workspaceKey = searchParams.get("fresh") || searchParams.get("create") || "workspace";
  // R-026: leaving a restaurant (switch, clear, Back) starts a fresh workspace. Work already running for the old
  // one keeps its own restaurant and can no longer touch what is on screen.
  const restaurantId = searchParams.get("restaurant") || "";
  const [held, setHeld] = useState({ id: restaurantId, epoch: 0 });
  if (tab === "workspace" && held.id !== restaurantId) {
    setHeld({ id: restaurantId, epoch: held.id ? held.epoch + 1 : held.epoch });
  }

  function setTab(nextTab) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", nextTab);
      if (nextTab === "activity") {
        next.delete("restaurant");
        next.delete("section");
        next.delete("create");
        next.delete("fresh");
        next.delete("name");
        next.delete("city");
        next.delete("state");
        if (!next.get("status")) next.set("status", "needs_review");
      } else {
        next.delete("status");
        next.delete("today");
        next.delete("last7days");
      }
      return next;
    });
  }

  return (
    <OwnerLayout
      title="Restaurant"
    >
      {!active ? (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <Link to="/owner/restaurant-management?scope=all" style={{ fontSize: 13, fontWeight: 700, color: "#1f7a3d" }}>‹ All restaurants</Link>
          <AddRestaurantLink />
        </div>
      ) : null}
      {/* The upload history is opened from Menus → More; these two only lead back and forth from it. */}
      {tab === "activity" ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20, alignItems: "center" }}>
          <TabButton active={false} label="Restaurant" onClick={() => setTab("workspace")} />
          <TabButton active label="All uploads" onClick={() => setTab("activity")} />
        </div>
      ) : null}

      {tab === "activity" ? (
        <OwnerMenuUploadActivity />
      ) : (
        <OwnerMenuCreateWorkspace key={`${workspaceKey}:${held.epoch}`} embedded />
      )}
    </OwnerLayout>
  );
}
