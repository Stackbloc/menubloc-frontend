/**
 * Diner deal reports, restaurant side (plan 78, Andre 2026-11-28: "restaurant can modify data structure and
 * delete video"). Edit details → only what changed is sent (null clears); the report then reads
 * "Confirmed by restaurant". Remove = the report only; the diner's clip stays their post. CK decides.
 */
import { checkDealPrice } from "./reportDealForm.js";
import {
  editOwnerDealReport,
  extendOwnerDealReport,
  linkOwnerDealReportDish,
  linkOwnerDealReportRestaurant,
  listOwnerDealReports,
  listOwnerUnlistedDealReports,
  removeOwnerDealReport,
  respondOwnerDealReport,
} from "./ownerApi.js";

/** Menuply staff (Restaurant Manager → Deals). The operator page passes its own (no Unlisted, no linking). */
export const ownerDealReportsApi = Object.freeze({
  list: (rid) => listOwnerDealReports(rid),
  listUnlisted: () => listOwnerUnlistedDealReports(),
  extend: (id, showUntil) => extendOwnerDealReport(id, showUntil),
  respond: (id, response) => respondOwnerDealReport(id, response),
  linkDish: (id, menuItemId, source) => linkOwnerDealReportDish(id, menuItemId, source),
  linkRestaurant: (id, rid) => linkOwnerDealReportRestaurant(id, rid),
  edit: (id, body) => editOwnerDealReport(id, body),
  remove: (id) => removeOwnerDealReport(id),
});

/** The edit form's starting values from a report row. */
export function dealReportEditStart(report) {
  const cents = report?.reported_price_cents;
  return {
    menuItemId: report?.menu_item_id ? String(report.menu_item_id) : "",
    dishName: report?.menu_item_id ? "" : String(report?.dish_name || ""),
    price: cents != null && Number.isFinite(Number(cents)) ? (Number(cents) / 100).toFixed(2) : "",
    dealType: String(report?.deal_type || ""),
    endsOn: String(report?.ends_on || ""),
    details: String(report?.description || ""),
  };
}

/** Only what changed → the /edit body. `null` clears a field. {} when nothing changed. */
export function dealReportEditBody(start, form, source = "public") {
  const body = {};
  if (form.menuItemId !== start.menuItemId) {
    if (form.menuItemId) {
      body.menu_item_id = Number(form.menuItemId);
      body.linked_items_source = source;
    } else {
      body.menu_item_id = null;
    }
  }
  if (!form.menuItemId && form.dishName.trim() !== start.dishName.trim()) body.dish_name = form.dishName.trim() || null;
  if (form.price.trim() !== start.price.trim()) body.reported_price_cents = checkDealPrice(form.price).priceCents;
  if (form.dealType !== start.dealType) body.deal_type = form.dealType || null;
  if (form.endsOn !== start.endsOn) body.ends_on = form.endsOn || null;
  if (form.details.trim() !== start.details.trim()) body.description = form.details.trim() || null;
  return body;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Reported Nov 27" (profile rows). */
export function reportedOnLine(iso) {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? `Reported ${MONTHS[d.getMonth()]} ${d.getDate()}` : "";
}
