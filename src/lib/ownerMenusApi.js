import { OWNER_API_BASE } from "./ownerApi.js";
import { apiErrorFromResponse } from "./apiErrorDisplay.js";

// Owner → Menus (2026-12-24): what is waiting, the added/rejected log, and edit-and-resubmit.
// Sending an edited menu files a new proposal; only CK publishes.
const BASE = `${OWNER_API_BASE}/api/owner/menu-uploads/ck/menus`;

async function call(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, { credentials: "include", ...options });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

const one = (src, id) => `/${encodeURIComponent(src)}/${encodeURIComponent(id)}`;

/** view: "waiting" | "log" */
export const getMenus = (view) => call(`?view=${view}`);
export const getEditableMenu = (src, id) => call(one(src, id));
export const resubmitMenu = (src, id, lines) =>
  call(`${one(src, id)}/resubmit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lines }),
  });

/** Reject a menu that is waiting to be checked. CK records it; nothing is published. */
export const rejectMenu = (src, id, reason) =>
  call(`${one(src, id)}/reject`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason }),
  });
