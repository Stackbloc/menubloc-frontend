import { OWNER_API_BASE } from "./ownerApi.js";
import { apiErrorFromResponse } from "./apiErrorDisplay.js";

// Owner → Reports (Play Store safety, 2026-11-02): diner reports on clips and dish video comments.
const BASE = `${OWNER_API_BASE}/api/owner/reports`;

export async function getOwnerContentReports(status = "open") {
  const res = await fetch(`${BASE}?status=${encodeURIComponent(status)}`, { credentials: "include" });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

/** action: "remove" | "disable" | "dismiss" */
export async function resolveOwnerContentReport(id, action, source) {
  // Diner profile reports have their own ids, so their own address.
  const res = await fetch(`${BASE}/${source === "diner" ? "diner/" : ""}${encodeURIComponent(id)}/resolve`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

// Cluster Wall review (mig 0393): clips waiting, copy-paste holds, posts hidden by 3 reports.
export async function getOwnerWallQueue() {
  const res = await fetch(`${BASE}/wall`, { credentials: "include" });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

/** action: "approve" | "remove" */
export async function actOnOwnerWallBlock(id, action) {
  const res = await fetch(`${BASE}/wall/${encodeURIComponent(id)}/${action === "approve" ? "approve" : "remove"}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action === "remove" ? { reason: "rejected" } : {}),
  });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

// The official Menuply brick on a Wall (mig 0395). GET works before the migration (default copy).
export async function getOwnerWallHouse(slug = "usc") {
  const res = await fetch(`${BASE}/wall/house/${encodeURIComponent(slug)}`, { credentials: "include" });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

/** settings: { body, size, style, link_path, active } */
export async function saveOwnerWallHouse(slug = "usc", settings = {}) {
  const res = await fetch(`${BASE}/wall/house/${encodeURIComponent(slug)}`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

// Wall bricks admin (mig 0398): recent bricks (pinned first), pin / unpin / remove any brick, and a
// "— Menuply" brick (pinned by default) for announcements.
export async function getOwnerWallBricks(slug = "usc", q = "") {
  const qs = q ? `?q=${encodeURIComponent(q)}` : "";
  const res = await fetch(`${BASE}/wall/bricks/${encodeURIComponent(slug)}${qs}`, { credentials: "include" });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

/** action: "pin" | "unpin" | "remove" */
export async function actOnOwnerWallBrick(publicId, action) {
  const ok = ["pin", "unpin", "remove"].includes(action) ? action : "remove";
  const res = await fetch(`${BASE}/wall/bricks/${encodeURIComponent(publicId)}/${ok}`, { method: "POST", credentials: "include" });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

export async function createOwnerOfficialBrick(slug = "usc", { body, style, pin = true } = {}) {
  const res = await fetch(`${BASE}/wall/official/${encodeURIComponent(slug)}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body, style, pin }),
  });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

// Held by CK screening (mig 0535): uploads and text waiting for a person.
export async function getOwnerScreenings(outcome = "review") {
  const res = await fetch(`${BASE}/screenings?outcome=${encodeURIComponent(outcome)}`, { credentials: "include" });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

/** action: "approve" | "reject" | "child-safety" (preserve restricted, never delete) */
export async function decideOwnerScreening(id, action) {
  // An unknown action must never fall back to "reject", which deletes the file.
  if (!["approve", "reject", "child-safety"].includes(action)) throw new Error("Unknown screening action");
  const res = await fetch(`${BASE}/screenings/${encodeURIComponent(id)}/${action}`, {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

// Restricted child safety records: what is held and for how long. Never the material.
export async function getRestrictedRecords() {
  const res = await fetch(`${BASE}/restricted`, { credentials: "include" });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}

/** action: "reported" | "hold" | "release-hold" | "dispose" (permanent) */
export async function actOnRestrictedRecord(id, action, body = {}) {
  if (!["reported", "hold", "release-hold", "dispose"].includes(action)) throw new Error("Unknown record action");
  const res = await fetch(`${BASE}/restricted/${encodeURIComponent(id)}/${action}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res.json();
}
