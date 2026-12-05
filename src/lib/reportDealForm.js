/**
 * Report a Deal sheet (plan 78, Andre 2026-11-28; web follows the app's report-deal screen). Pure, no
 * imports, so node:test can check it.
 * - "Record up to 20 seconds" on screen with a 5-second buffer ("give a 5 second buffer - so 25 second
 *   max"): a clip over 25 s is refused.
 * - Diners type price, type, valid-until and details (informational only; never a deal or checkout price).
 * - 2026-12-04 (Andre): the clip keeps its sound so diners can talk about the deal; the screen still asks
 *   for no music or other copyrighted audio in the background.
 */

export const REPORT_DEAL_SHOWN_SECONDS = 20;
export const REPORT_DEAL_MAX_SECONDS = 25;
export const REPORT_DEAL_TOO_LONG = `Pick a clip ${REPORT_DEAL_MAX_SECONDS} seconds or shorter.`;
export const MAX_DEAL_DETAILS = 300;
export const MAX_VALID_DAYS = 365;

export const DEAL_TYPES = Object.freeze([
  { value: "special", label: "Special price" },
  { value: "bogo", label: "BOGO" },
  { value: "discount", label: "Discount" },
  { value: "combo", label: "Combo" },
  { value: "happy_hour", label: "Happy hour" },
  { value: "other", label: "Other" },
]);

export function dealTypeLabel(value) {
  return DEAL_TYPES.find((t) => t.value === value)?.label || null;
}

/** Unknown length is fine (the browser couldn't read it); +0.5 s for rounding, like the app. */
export function clipTooLong(seconds) {
  const n = Number(seconds);
  return Number.isFinite(n) && n > REPORT_DEAL_MAX_SECONDS + 0.5;
}

/** "YYYY-MM-DD" for the local day `days` from `from`. */
export function dayFromToday(days, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "Not sure", "Today", "Tomorrow", else "Sat, Dec 5". */
export function validUntilLabel(days, from = new Date()) {
  if (days == null) return "Not sure";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

/** Typed price → { priceCents, error }. Blank is fine (optional). */
export function checkDealPrice(text) {
  const t = String(text ?? "").replace(/[$,\s]/g, "");
  if (!t) return { priceCents: null, error: null };
  if (!/^\d{1,4}(\.\d{0,2})?$/.test(t)) return { priceCents: null, error: "Type the deal price, like 9.99." };
  const cents = Math.round(Number(t) * 100);
  return cents <= 100000 ? { priceCents: cents, error: null } : { priceCents: null, error: "Type the deal price, like 9.99." };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "$9.99 · BOGO · Until Dec 5" from a deal report row (what the diner typed); "" when none. */
export function reportTermsLine(row) {
  const parts = [];
  const cents = Number(row?.reported_price_cents);
  if (row?.reported_price_cents != null && Number.isInteger(cents) && cents >= 0) parts.push(`$${(cents / 100).toFixed(2)}`);
  const kind = String(row?.deal_type_label || "").trim();
  if (kind) parts.push(kind);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(row?.ends_on || ""));
  if (m) parts.push(`Until ${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}`);
  return parts.join(" · ");
}
