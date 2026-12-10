// 2026-12-06 (Menu Cleanup): owner calls for fixing recurring unwanted text in menu item names.
import { OWNER_API_BASE } from "./ownerApi.js";

async function req(path, method = "GET", body) {
  const res = await fetch(`${OWNER_API_BASE}${path}`, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json;
}

const BASE = "/api/owner/menu-cleanup";
export const searchRestaurants = (q) => req(`/api/owner/menu-pipeline/restaurants?q=${encodeURIComponent(q)}`);
// R-026: the scope is always said. `ALL_RESTAURANTS` must be passed on purpose; a missing restaurant is refused.
export const ALL_RESTAURANTS = "all";
const scopeBody = (restaurantId) =>
  restaurantId === ALL_RESTAURANTS ? { restaurant_id: "all", confirm_all: true } : { restaurant_id: restaurantId || null };
export const previewCleanup = (rule, restaurantId) => req(`${BASE}/preview`, "POST", { rule, ...scopeBody(restaurantId) });
export const applyCleanup = (rule, restaurantId, expectedCount, ruleId) =>
  req(`${BASE}/apply`, "POST", { rule, ...scopeBody(restaurantId), expected_count: expectedCount, rule_id: ruleId || null, confirm: true });
export const listRuns = () => req(`${BASE}/runs`);
export const listRunChanges = (id) => req(`${BASE}/runs/${id}/changes`);
export const undoRun = (id) => req(`${BASE}/runs/${id}/undo`, "POST");
export const listRules = () => req(`${BASE}/rules`);
export const saveRule = (rule, restaurantId, note) => req(`${BASE}/rules`, "POST", { rule, ...scopeBody(restaurantId), note: note || null });
export const updateRule = (id, rule, restaurantId, enabled, note) => req(`${BASE}/rules/${id}`, "PATCH", { rule, ...scopeBody(restaurantId), enabled, note: note || null });
export const setRuleEnabled = (id, enabled, confirmAll) => req(`${BASE}/rules/${id}`, "PATCH", { enabled, ...(confirmAll ? { confirm_all: true } : {}) });
export const deleteRule = (id) => req(`${BASE}/rules/${id}`, "DELETE");
export const getSuggestions = () => req(`${BASE}/suggestions`);
