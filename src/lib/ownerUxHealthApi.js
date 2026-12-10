import { OWNER_API_BASE } from "./ownerApi.js";
import { apiErrorFromResponse } from "./apiErrorDisplay.js";

async function ownerGet(path, params = {}) {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ).toString();
  const res = await fetch(`${OWNER_API_BASE}/api/owner/ux-health${path}${search ? `?${search}` : ""}`, { credentials: "include" });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

export const getUxSummary = (params) => ownerGet("/summary", params);
export const getUxIncidents = (params) => ownerGet("/incidents", params);
export const getUxIncident = (id) => ownerGet(`/incidents/${encodeURIComponent(id)}`);
export const getUxUserHistory = (type, id) => ownerGet(`/users/${type}/${encodeURIComponent(id)}`);
