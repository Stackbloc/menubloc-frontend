import { OWNER_API_BASE } from "./ownerApi.js";
import { apiErrorFromResponse } from "./apiErrorDisplay.js";

// R-025: submissions CK has read and accepted that wait for a person to verify them against the original pages.
// Verifying goes to CK (process-held); this file and its screen write nothing themselves.
const BASE = `${OWNER_API_BASE}/api/owner/menu-uploads/ck`;

async function call(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, { credentials: "include", ...options });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

export const getHeldForVerification = () => call("/held?limit=100");
export const getHeldSubmission = (src, id) => call(`/held/${encodeURIComponent(src)}/${encodeURIComponent(id)}`);

/** One menu the person checked against its pages. Never a batch. */
export const verifyHeldSubmission = (src, id) =>
  call("/process-held", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ src, session_id: String(id), verified_against_sources: true }),
  });
