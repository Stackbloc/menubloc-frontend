import React from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import OwnerLayout, { OWNER_COLORS } from "./OwnerLayout.jsx";
import OwnerDealsOverview from "./OwnerDealsOverview.jsx";

/**
 * Restaurant Manager → Deals: every deal's live status plus deal analytics, with search (?q=, ?status=)
 * (2026-11-18, Andre). 2026-12-27 (Andre): a restaurant's deals are edited in one place only, the Deals
 * section of its restaurant page. The old per-restaurant addresses here lead there.
 */
const editorHref = (restaurantId) =>
  `/owner/restaurant-manager?${restaurantId ? `restaurant=${encodeURIComponent(restaurantId)}&` : ""}section=deals`;

export default function OwnerDeals() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const paramId = Number(searchParams.get("restaurant")) || null;
  if (paramId || searchParams.get("view") === "manage") return <Navigate to={editorHref(paramId)} replace />;

  function updateParams(mutate) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        mutate(params);
        return params;
      },
      { replace: true }
    );
  }

  return (
    <OwnerLayout title="Deals">
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
        <Link to={editorHref()} style={{ fontSize: 13, fontWeight: 700, color: OWNER_COLORS.accent }}>
          Add or edit a restaurant&apos;s deals →
        </Link>
      </div>
      <OwnerDealsOverview
        q={searchParams.get("q") || ""}
        onQueryChange={(next) => updateParams((p) => (next ? p.set("q", next) : p.delete("q")))}
        status={searchParams.get("status") || "all"}
        onStatusChange={(next) => updateParams((p) => (next && next !== "all" ? p.set("status", next) : p.delete("status")))}
        onManageRestaurant={(row) => navigate(editorHref(row.restaurant_id))}
      />
    </OwnerLayout>
  );
}
