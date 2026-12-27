import React from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import OwnerLayout, { OWNER_COLORS } from "./OwnerLayout.jsx";
import OwnerDealsOverview from "./OwnerDealsOverview.jsx";
import { useActiveRestaurant } from "./OwnerRestaurantContextHeader.jsx";

/**
 * Deals has two pages (2026-12-27, Andre).
 * Platform → Deals (/owner/platform-deals): every restaurant's deal status, analytics and search (?q=, ?status=).
 * Restaurant Manager → Deals (/owner/deals): one restaurant's deals, edited in one place only, the Deals section
 * of its restaurant page. It opens the picked restaurant, or that page's search when none is picked.
 */
const editorHref = (restaurantId) =>
  `/owner/restaurant-manager?${restaurantId ? `restaurant=${encodeURIComponent(restaurantId)}&` : ""}section=deals`;

export default function OwnerDeals({ platform = false }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const paramId = Number(searchParams.get("restaurant")) || null;
  const active = useActiveRestaurant();
  if (paramId || searchParams.get("view") === "manage") return <Navigate to={editorHref(paramId)} replace />;
  if (!platform) {
    // Saved search and status links belong to the system-wide page.
    const forAll = ["q", "status", "scope"].some((key) => searchParams.has(key));
    return <Navigate to={forAll ? `/owner/platform-deals?${searchParams}` : editorHref(active?.id)} replace />;
  }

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
