import { API_BASE } from "./api.js";

// Brand-versus-location (A-MENUBOT 2026-12-22). The server is the one authority on whether an activity about a
// chain restaurant needs a specific location; forms ask it and never keep their own list.
// activity: menu_content | new_dishes | dish_search | price_tier | chain_menu  (brand level)
//           store_prices | hours | availability | ordering | address | claim      (needs a location)
export async function getSubjectScope(restaurantId, activity) {
  const q = new URLSearchParams({ restaurant_id: String(restaurantId), activity: String(activity) });
  const res = await fetch(`${API_BASE}/api/subject-scope?${q}`, { credentials: "include" });
  if (!res.ok) throw new Error("Could not check the restaurant");
  return res.json();
}
