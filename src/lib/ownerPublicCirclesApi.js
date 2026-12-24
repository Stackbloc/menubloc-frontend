import { OWNER_API_BASE } from "./ownerApi.js";
import { apiErrorFromResponse } from "./apiErrorDisplay.js";

// Menuply operator tools for Public Circles (Andre 2026-12-20): minimum screen, no community dashboard.
const BASE = `${OWNER_API_BASE}/api/owner/public-circles`;

async function call(path, method = "GET", body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

export const listOwnerCircles = ({ q = "", status = "", needsAdministrator = false } = {}) => {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (status) p.set("status", status);
  if (needsAdministrator) p.set("needs_administrator", "1");
  const qs = p.toString();
  return call(qs ? `?${qs}` : "");
};
export const seedOwnerCircle = (body) => call("", "POST", body);
export const getOwnerCircle = (id) => call(`/${encodeURIComponent(id)}`);
export const editOwnerCircle = (id, body) => call(`/${encodeURIComponent(id)}`, "PATCH", body);
export const assignOwnerCircleAdministrator = (id, userId) => call(`/${encodeURIComponent(id)}/administrator`, "POST", { user_id: userId });
/** status: suspended | active | archived */
export const setOwnerCircleStatus = (id, status) => call(`/${encodeURIComponent(id)}/status`, "POST", { status });
/** action: remove | reinstate */
export const ownerCircleMemberAction = (id, userId, action) => call(`/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`, "POST", { action });
export const archiveOwnerCircleEvent = (id, groupId) => call(`/${encodeURIComponent(id)}/events/${encodeURIComponent(groupId)}/archive`, "POST", {});
