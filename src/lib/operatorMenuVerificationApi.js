import { API_BASE } from "./api.js";

// R-025: a restaurant's own operator sees and verifies the menus CK holds for THEIR restaurant. The server applies the
// existing menu-upload authority (operator session with access to that restaurant); nothing here decides who may verify.
const BASE = `${API_BASE}/menu-upload/held-menus`;

async function call(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, { credentials: "include", ...options });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body?.error || "Request failed"), { status: res.status, payload: body });
  return body;
}

export const listHeldForRestaurant = (restaurantId) => call(`?restaurant_id=${encodeURIComponent(restaurantId)}`);
export const getHeldForRestaurant = (src, id) => call(`/${encodeURIComponent(src)}/${encodeURIComponent(id)}`);
export const verifyHeldForRestaurant = (src, id) =>
  call(`/${encodeURIComponent(src)}/${encodeURIComponent(id)}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ verified_against_sources: true }),
  });
