/**
 * R-026 Persistent Restaurant Context (docs: 2026-12-10 persistent-restaurant-context contract).
 *
 * The one active restaurant of this browser tab, identified by public.restaurants.id.
 *   - sessionStorage only (per tab), tagged with the signed-in owner. Never localStorage, never the server session.
 *   - Drafts, unsaved marks and running work are kept against the restaurant they started with.
 *   - Owner writes carry X-Owner-Restaurant-Id so the server can refuse a different target.
 */

export const ACTIVE_RESTAURANT_KEY = "menuply.owner.activeRestaurant";
export const RESTAURANT_HEADER = "X-Owner-Restaurant-Id";

const listeners = new Set();
let version = 0;

let screenRestaurantId = null; // what the current screen says it is working on
let overrideRestaurantId = null; // a call made on behalf of work already started
let recordRestaurantId = null; // the restaurant of an opened record (upload, Menubot job)
const running = new Map(); // token -> { id, label }
const unsaved = new Map(); // key -> { id, label }
const drafts = new Map(); // restaurant id -> { [part]: value }

const positiveId = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

function changed() {
  version += 1;
  listeners.forEach((fn) => fn());
}

export function subscribeRestaurantContext(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const restaurantContextVersion = () => version;

// ── active restaurant ─────────────────────────────────────────────────────────

/** Restaurant row or record from any owner search or profile read, in one shape. */
export function toActiveRestaurant(row) {
  const id = positiveId(row?.id ?? row?.restaurant_id);
  if (!id) return null;
  return {
    id,
    name: String(row.restaurant_name || row.name || "").trim(),
    address_line1: String(row.address_line1 || row.address || "").trim(),
    city: row.city || "",
    state: row.state || "",
    postal_code: row.postal_code || "",
    menuply_public_id: row.menuply_public_id || "",
    is_brand: row.business_type?.is_brand_record === true || row.is_canonical_parent === true || row.is_brand_record === true,
    // False for a bare id or a search row (no Menuply ID): the header then reads the record.
    full: Boolean(row.restaurant_name || row.name) && "address_line1" in row && "menuply_public_id" in row,
  };
}

export function readActiveRestaurant(ownerId) {
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(ACTIVE_RESTAURANT_KEY) || "null");
    if (!stored || String(stored.owner) !== String(ownerId ?? "")) return null;
    return positiveId(stored.restaurant?.id) ? stored.restaurant : null;
  } catch {
    return null;
  }
}

export function setActiveRestaurant(row, ownerId) {
  const restaurant = toActiveRestaurant(row);
  if (!restaurant) return;
  const previous = readActiveRestaurant(ownerId);
  // A bare id or short row must not wipe the name and address already known for that restaurant.
  const next = !restaurant.full && previous?.id === restaurant.id && previous.full ? previous : restaurant;
  if (previous && JSON.stringify(previous) === JSON.stringify(next)) return;
  try {
    window.sessionStorage.setItem(ACTIVE_RESTAURANT_KEY, JSON.stringify({ owner: ownerId ?? "", restaurant: next }));
  } catch {
    return;
  }
  changed();
}

export function clearActiveRestaurant() {
  try {
    window.sessionStorage.removeItem(ACTIVE_RESTAURANT_KEY);
  } catch {
    // storage blocked: nothing is held
  }
  changed();
}

/** Sign-out: nothing carries over to the next person. */
export function resetRestaurantContext() {
  drafts.clear();
  unsaved.clear();
  screenRestaurantId = null;
  clearActiveRestaurant();
}

/** An opened record keeps its own restaurant; the header says so when it differs from the active one. */
export function setRecordRestaurant(restaurantId) {
  const id = positiveId(restaurantId);
  if (id === recordRestaurantId) return;
  recordRestaurantId = id;
  changed();
}

export const recordRestaurant = () => recordRestaurantId;

// ── drafts and unsaved changes ────────────────────────────────────────────────

export function saveRestaurantDraft(restaurantId, part, value) {
  const id = positiveId(restaurantId);
  if (!id) return;
  const mine = drafts.get(id) || {};
  if (value) mine[part] = value;
  else delete mine[part];
  if (Object.keys(mine).length) drafts.set(id, mine);
  else drafts.delete(id);
}

export function takeRestaurantDraft(restaurantId, part) {
  const value = drafts.get(positiveId(restaurantId))?.[part] || null;
  saveRestaurantDraft(restaurantId, part, null);
  return value;
}

export function setUnsavedChanges(key, restaurantId, label) {
  if (label) unsaved.set(key, { id: positiveId(restaurantId), label });
  else if (!unsaved.delete(key)) return;
  changed();
}

export const unsavedChanges = () => [...unsaved.values()];

/** True when it is fine to leave: nothing unsaved, or the owner says so. */
export function confirmLeaveUnsaved(ask = (message) => window.confirm(message)) {
  if (!unsaved.size) return true;
  const what = [...new Set(unsavedChanges().map((u) => (u.id ? `${u.label} (restaurant #${u.id})` : u.label)))];
  return ask(`Unsaved changes:\n• ${what.join("\n• ")}\n\nLeave without saving? They will never be applied to another restaurant.`);
}

// ── running work and the server check ─────────────────────────────────────────

/** Marks work (an upload, a bulk action) as belonging to a restaurant until the returned function is called. */
export function beginRestaurantWork(restaurantId, label) {
  const id = positiveId(restaurantId);
  if (!id) return () => {};
  const token = Symbol(label);
  running.set(token, { id, label });
  changed();
  return () => {
    if (running.delete(token)) changed();
  };
}

export const runningRestaurantWork = () => [...running.values()];

export function setScreenRestaurant(restaurantId) {
  screenRestaurantId = positiveId(restaurantId);
}

/** Runs one call on behalf of the restaurant the work started with, whatever the screen now shows. */
export function asRestaurant(restaurantId, call) {
  const previous = overrideRestaurantId;
  overrideRestaurantId = positiveId(restaurantId);
  try {
    return call(); // owner requests call fetch before their first await
  } finally {
    overrideRestaurantId = previous;
  }
}

const PATH_ID = /\/(?:restaurants|qr-stickers)\/(\d+)(?:\/|$|\?)/i;

export function restaurantHeaderFor(path, body) {
  if (overrideRestaurantId) return overrideRestaurantId;
  // The menu file upload names its restaurant in the form instead of the path.
  const named = positiveId(path.match(PATH_ID)?.[1] ?? body?.get?.("restaurant_id"));
  if (named && runningRestaurantWork().some((work) => work.id === named)) return named;
  return screenRestaurantId;
}

/**
 * Adds the header to owner writes and the owner's menu file upload. Every other request, including any path with "video" in it, is passed on untouched
 * (Video Upload System Protection Contract).
 */
export function installOwnerRestaurantFetch(apiBase, target = window) {
  if (!target.fetch || target.fetch.ownerRestaurantAware) return;
  const send = target.fetch.bind(target);
  const prefix = `${apiBase}/api/owner/`;
  const upload = `${apiBase}/menu-upload/pdf`;
  const wrapped = (input, init) => {
    const method = String(init?.method || "GET").toUpperCase();
    if (typeof input !== "string" || method === "GET" || method === "HEAD" || !(input.startsWith(prefix) || input === upload)) {
      return send(input, init);
    }
    const path = input.slice(apiBase.length);
    if (/video/i.test(path.split("?")[0])) return send(input, init);
    const id = restaurantHeaderFor(path, init.body);
    if (!id) return send(input, init);
    return send(input, { ...init, headers: { ...(init.headers || {}), [RESTAURANT_HEADER]: String(id) } });
  };
  wrapped.ownerRestaurantAware = true;
  target.fetch = wrapped;
}
