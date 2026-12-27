import React from "react";
import { Link } from "react-router-dom";
import { clearActiveRestaurant, confirmLeaveUnsaved } from "../../lib/ownerRestaurantContext.js";

/** Adding a restaurant starts blank: the one being worked on is cleared first. */
export default function AddRestaurantLink() {
  return (
    <Link
      to="/owner/restaurant-manager?create=1"
      onClick={(e) => {
        if (!confirmLeaveUnsaved()) return e.preventDefault();
        clearActiveRestaurant();
      }}
      style={{ border: "1px solid #1f7a3d", borderRadius: 10, padding: "8px 14px", fontSize: 13, fontWeight: 700, color: "#1f7a3d", textDecoration: "none", whiteSpace: "nowrap" }}
    >
      + Add restaurant
    </Link>
  );
}
