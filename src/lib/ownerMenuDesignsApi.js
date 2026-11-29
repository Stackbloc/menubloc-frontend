// 2026-11-29 (plan 83): staff calls for composed menu designs.
import { OWNER_API_BASE } from "./ownerApi.js";

async function req(path, method = "GET") {
  const res = await fetch(`${OWNER_API_BASE}${path}`, { method, credentials: "include", headers: { "Content-Type": "application/json" } });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json;
}

const BASE = "/api/owner/menu-designs";
export const listClusters = () => req("/public/clusters");
export const listDesigns = () => req(`${BASE}/compositions`);
export const installDesigns = () => req(`${BASE}/compositions/library/install`, "POST");
export const previewDesigns = (clusterId) => req(`${BASE}/compositions/clusters/${clusterId}/preview`);
export const applyDesigns = (clusterId) => req(`${BASE}/compositions/clusters/${clusterId}/apply`, "POST");
export const listBatches = () => req(`${BASE}/batches`);
export const undoBatch = (batchId) => req(`${BASE}/batches/${batchId}/undo`, "POST");
