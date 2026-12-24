import { OWNER_API_BASE } from "./ownerApi.js";
import { apiErrorFromResponse } from "./apiErrorDisplay.js";

// Owner → Held menus (2026-12-12): menus CK is holding for review. Resolving goes through CK.
const BASE = `${OWNER_API_BASE}/api/owner/menu-uploads/ck`;

async function call(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, { credentials: "include", ...options });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

export const getHeldMenus = () => call("/held-menus");
export const getHeldMenu = (holdId) => call(`/held-menus/${encodeURIComponent(holdId)}`);

/** resolution: "approve" | "withdrawn" | "existing" (with existingId) */
export const resolveHeldMenu = (holdId, resolution, existingId = null, note = "") =>
  call(`/holds/${encodeURIComponent(holdId)}/resolve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resolution, ...(existingId ? { existing_id: existingId } : {}), ...(note ? { note } : {}) }),
  });
