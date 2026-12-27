// R-026: the persistent restaurant header. Reuses the existing context bar and restaurant finder.
import React, { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useOwner } from "../../context/OwnerContext.jsx";
import OwnerRestaurantContextBar from "./OwnerRestaurantContextBar.jsx";
import OwnerMenuRestaurantFinder from "./OwnerMenuRestaurantFinder.jsx";
import { getMenuConsoleRestaurant, OWNER_API_BASE } from "../../lib/ownerApi.js";
import { isPlatformPage, ownerScreen } from "../../lib/ownerScopeRegistry.js";
import {
  clearActiveRestaurant,
  confirmLeaveUnsaved,
  installOwnerRestaurantFetch,
  readActiveRestaurant,
  recordRestaurant,
  restaurantContextVersion,
  runningRestaurantWork,
  setActiveRestaurant,
  setScreenRestaurant,
  subscribeRestaurantContext,
  toActiveRestaurant,
  unsavedChanges,
} from "../../lib/ownerRestaurantContext.js";

installOwnerRestaurantFetch(OWNER_API_BASE);

export function useActiveRestaurant() {
  const { owner } = useOwner();
  useSyncExternalStore(subscribeRestaurantContext, restaurantContextVersion);
  return readActiveRestaurant(owner?.id);
}

const linkButton = {
  border: "1px solid #bbf7d0",
  background: "#fff",
  borderRadius: 8,
  padding: "6px 12px",
  fontWeight: 700,
  fontSize: 12,
  cursor: "pointer",
  fontFamily: "inherit",
};

// These lists start on the active restaurant and say so themselves (OnlyRestaurantNote or their own "Show all").
const NARROWED = ["/owner/menus", "/owner/held-menus", "/owner/menu-items", "/owner/restaurant-management", "/owner/restaurants", "/owner/menu-pipeline"];

const SCOPE_NOTE = {
  global: "This page is not limited to one restaurant. Your restaurant is kept.",
  filter: "This page covers all restaurants. Your restaurant is kept.",
  chain: "This page works on a franchise and its stores, not just this restaurant.",
};

/** Keeps the address, the stored restaurant and the server check in step, and shows the header. */
export default function OwnerRestaurantContextHeader() {
  const { owner } = useOwner();
  const location = useLocation();
  const navigate = useNavigate();
  const active = useActiveRestaurant();
  const [changing, setChanging] = useState(false);
  const [problem, setProblem] = useState("");
  const screen = ownerScreen(location.pathname, location.search);
  const { restaurantId: addressId, scope, follows } = screen;

  // The server check compares writes with what this screen says. "page" screens say it themselves.
  useLayoutEffect(() => {
    if (scope === "page") return undefined;
    setScreenRestaurant(scope === "restaurant" || scope === "record" ? addressId : null);
    return () => setScreenRestaurant(null);
  }, [scope, addressId]);

  // An address that names a restaurant sets it. A record (menu editor) never replaces another selection.
  // Runs when the address changes, not when the selection does, so Clear can't be undone by the old address.
  useEffect(() => {
    if (!addressId) return;
    const current = readActiveRestaurant(owner?.id);
    if (scope === "record" && current && current.id !== addressId) return;
    setActiveRestaurant({ id: addressId }, owner?.id);
  }, [addressId, scope, owner?.id]);

  // Name and address are always read from the server by id.
  useEffect(() => {
    if (!active?.id || active.full) return undefined;
    const id = active.id;
    let cancelled = false;
    getMenuConsoleRestaurant(id)
      .then((res) => {
        if (cancelled || !res?.restaurant || readActiveRestaurant(owner?.id)?.id !== id) return;
        setActiveRestaurant({ address_line1: "", menuply_public_id: "", ...res.restaurant, id }, owner?.id);
        setProblem("");
      })
      .catch((err) => {
        if (cancelled || err?.status !== 404) return;
        clearActiveRestaurant();
        setProblem(`Restaurant #${id} no longer exists, so it was cleared.`);
      });
    return () => {
      cancelled = true;
    };
  }, [active?.id, active?.full, owner?.id]);

  // A restaurant screen opened without one (a sidebar link) picks up the active restaurant.
  useEffect(() => {
    if (!follows || addressId || !active?.id) return;
    const params = new URLSearchParams(location.search);
    params.set("restaurant", String(active.id));
    navigate({ pathname: location.pathname, search: `?${params}` }, { replace: true });
  }, [follows, addressId, active?.id, location.pathname, location.search, navigate]);

  function go(row) {
    if (!confirmLeaveUnsaved()) return;
    setChanging(false);
    if (row) setActiveRestaurant(row, owner?.id);
    else clearActiveRestaurant();
    const params = new URLSearchParams(location.search);
    if (row) params.set("restaurant", String(toActiveRestaurant(row).id));
    else params.delete("restaurant");
    params.delete("create");
    params.delete("fresh");
    // Only a screen whose address is one restaurant's record (the menu editor) has to be left.
    if (scope === "record" && addressId) {
      navigate(row ? `/owner/restaurant-manager?restaurant=${toActiveRestaurant(row).id}` : "/owner/restaurant-manager");
    } else if (follows) {
      navigate({ pathname: location.pathname, search: params.toString() ? `?${params}` : "" });
    }
  }

  // 2026-12-27 (Andre): one button, and never a restaurant and a search together. The two Restaurants pages have
  // their own search, so there it clears and leaves that search; elsewhere it opens the finder under the header.
  const onRestaurantList = location.pathname === "/owner/restaurant-management";
  const hasOwnSearch = onRestaurantList || location.pathname === "/owner/restaurant-manager";
  function changeRestaurant() {
    if (!hasOwnSearch) return setChanging((open) => !open);
    if (!onRestaurantList) return go(null);
    if (!confirmLeaveUnsaved()) return undefined;
    clearActiveRestaurant();
    return navigate("/owner/restaurant-management");
  }

  const running = runningRestaurantWork();
  const pending = unsavedChanges();
  const recordId = addressId && scope === "record" ? addressId : recordRestaurant();
  const differs = recordId && active && active.id !== recordId;

  // Restaurant work with nothing selected says so. The restaurant page has its own search right below.
  const offerPick = !active && !changing && scope !== "global" && !hasOwnSearch && !isPlatformPage(location.pathname);
  // The full list is a search of its own.
  const listingAll = onRestaurantList && new URLSearchParams(location.search).get("scope") === "all";
  // Platform pages are about no one restaurant: no bar. Work still running or a problem is still reported.
  const platform = isPlatformPage(location.pathname);
  if (platform && !running.length && !problem) return null;
  if ((!active || listingAll) && !changing && !running.length && !problem && !offerPick) return null;

  if (offerPick && !running.length && !problem) {
    return (
      <div data-testid="owner-no-restaurant" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 16, padding: "12px 14px", borderRadius: 10, border: "1px dashed #94a3b8", background: "#fff" }}>
        <strong style={{ fontSize: 18, marginRight: "auto" }}>No restaurant selected</strong>
        <button type="button" style={linkButton} onClick={() => setChanging(true)}>Find a restaurant</button>
        <Link to="/owner/restaurant-manager?create=1" style={{ ...linkButton, textDecoration: "none", color: "inherit" }}>+ Add restaurant</Link>
      </div>
    );
  }

  return (
    <div data-testid="owner-active-restaurant" style={{ display: "grid", gap: 8, marginBottom: 16 }}>
      {active && !listingAll && !platform ? (
        <OwnerRestaurantContextBar
          name={active.name || `Restaurant #${active.id}`}
          id={active.id}
          menuplyPublicId={active.menuply_public_id}
          addressLine1={active.is_brand || (!active.full && !active.address_line1) ? undefined : active.address_line1}
          city={active.is_brand ? "" : active.city}
          state={active.is_brand ? "" : active.state}
          postalCode={active.is_brand ? "" : active.postal_code}
          prominent
          note={[active.is_brand ? "Brand record" : "", NARROWED.includes(location.pathname) ? "" : SCOPE_NOTE[scope] || ""].filter(Boolean).join(" · ")}
        >
          <button type="button" style={linkButton} onClick={changeRestaurant}>
            {changing ? "Cancel" : "Change restaurant"}
          </button>
        </OwnerRestaurantContextBar>
      ) : null}
      {differs && !platform ? (
        <div role="status" style={{ fontSize: 13, color: "#9a3412", fontWeight: 700 }}>
          What is open below belongs to restaurant #{recordId}, not the one above. Changes below apply to #{recordId}.{" "}
          <button type="button" style={linkButton} onClick={() => setActiveRestaurant({ id: recordId }, owner?.id)}>
            Switch to #{recordId}
          </button>
        </div>
      ) : null}
      {running.map((work, i) => (
        <div key={i} role="status" style={{ fontSize: 13, color: "#1d4ed8" }}>
          Still working: {work.label} for restaurant #{work.id}.
        </div>
      ))}
      {pending.length ? <div style={{ fontSize: 12, color: "#9a3412" }}>Unsaved: {pending.map((p) => p.label).join(", ")}</div> : null}
      {problem ? <div role="alert" style={{ fontSize: 13, color: "#991b1b" }}>{problem}</div> : null}
      {changing ? (
        <OwnerMenuRestaurantFinder
          selectedRestaurant={null}
          loading={false}
          onSelect={go}
          onClear={() => setChanging(false)}
          title="Change restaurant"
          subtitle="Search by name, address, city, state, or restaurant ID."
        />
      ) : null}
    </div>
  );
}
