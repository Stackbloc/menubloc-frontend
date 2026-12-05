/**
 * 2026-12-04 · Plan 85 (Andre, app wins): 🚶 On the Way — a right-now vibe naming the restaurant (and
 * maybe the dish) I'm heading to. Lasts 1 hour. Connects may Ask to join. No GPS, no order.
 * Mirrors the app's api/onTheWay.ts.
 */
import { askToJoinSocialPlan } from "./consumerApi.js";

export const PLUM = { fill: "#6E4A6B", soft: "#F1E8F0", border: "#E3D3E1" };

const text = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
const id = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);

/** The server's on_the_way object → { id, restaurantId, restaurantName, address, menuItemId, itemName, join }.
 * 2026-12-04 (Andre): restaurantId null = a place typed in because it isn't on Menuply. */
export function parseOnTheWay(v) {
  const runId = id(v?.id);
  const restaurantId = id(v?.restaurant_id);
  const restaurantName = text(v?.restaurant_name);
  if (!runId || !restaurantName) return null;
  const join = v.join === "ask" || v.join === "asked" || v.join === "accepted" ? v.join : null;
  return { id: runId, restaurantId, restaurantName, address: text(v.place_address), menuItemId: id(v.menu_item_id), itemName: text(v.item_name), join };
}

/** 2026-12-05 (Andre): what comes before the restaurant's name: "OTW to " or "OTW to try <dish> at ". */
export const onTheWayLead = (run) => (run.itemName ? `🚶 OTW to try ${run.itemName} at ` : "🚶 OTW to ");
/** "🚶 OTW to try Pasta at Bossa Nova" / "🚶 OTW to Bossa Nova". */
export const onTheWayLabel = (run) => `${onTheWayLead(run)}${run.restaurantName}`;

export const askOnTheWay = (runId) => askToJoinSocialPlan("on_the_way", String(runId));
