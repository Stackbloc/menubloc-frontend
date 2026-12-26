/**
 * Today on menuply.com — the same screen as the app's Today tab (menuply-mobile src/api/today.ts;
 * web follows the app, Andre 2026-11-13). Parsing and the small helpers are a straight port so both
 * read the server the same way:
 *   GET  /api/consumer/today?window=&style=|food=&lat=&lng=&tz=&date=
 *   POST /api/consumer/today/yes | /skip | /events
 */
import {
  getTodayHome,
  postTodayEvent,
  postTodaySkip,
  postTodayYes,
} from "./consumerApi.js";
import { API_BASE } from "./api.js";
import { readDetectedLocation } from "./discoveryLocationPersistence.js";
import { getAnalyticsSessionId, getAnalyticsVisitorId, isAnalyticsStaffSession } from "./analyticsSessionId.js";

const text = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const strings = (v) => (Array.isArray(v) ? v.map(text).filter((x) => x != null) : []);

// ── Meal windows (Today only) ────────────────────────────────────────────────
// Same colors as the app's meal tokens (theme/tokens.ts).
export const DAY_START = 4 * 60;
export const MEAL_WINDOWS = [
  { key: "breakfast", label: "Breakfast", hours: "7–10 AM", start: 7 * 60, end: 10 * 60, color: "#9a4a07", soft: "#fdf1e1" },
  { key: "lunch", label: "Lunch", hours: "11 AM–2 PM", start: 11 * 60, end: 14 * 60, color: "#0f7a24", soft: "#e8f5e3" },
  { key: "dinner", label: "Dinner", hours: "5–9 PM", start: 17 * 60, end: 21 * 60, color: "#1d4fbf", soft: "#e7eefc" },
  { key: "late", label: "Late night", hours: "9 PM–4 AM", start: 21 * 60, end: 24 * 60 + DAY_START, color: "#6b2bc9", soft: "#f1eafd" },
];
/** Quick Invite codes per meal (app QuickInviteCard MEAL_INVITE). */
export const MEAL_INVITE = { breakfast: "LDB", lunch: "LDL", dinner: "LDD", late: "LLN" };

/** 12:00–3:59 AM: last night's Late night is still going (blended with the new day). */
export function lateCarry(now) {
  return now.getHours() * 60 + now.getMinutes() < DAY_START;
}

export function windowMinutes(now, w) {
  const m = now.getHours() * 60 + now.getMinutes();
  return w?.key === "late" && m < DAY_START ? m + 1440 : m;
}

/**
 * The meal tabs, always Breakfast, Lunch, Dinner, Late night (Andre 2026-12-12: the order never follows the clock).
 * 12–4 AM today, Late night reads "until 4 AM": last night's is still going.
 */
export function mealTabs(now, isToday = true) {
  if (!isToday || !lateCarry(now)) return MEAL_WINDOWS;
  return MEAL_WINDOWS.map((w) => (w.key === "late" ? { ...w, hours: "until 4 AM" } : w));
}

/** The window we're in, else the next one today, else tomorrow's breakfast. */
export function currentWindowKey(now) {
  const inside = MEAL_WINDOWS.find((w) => {
    const m = windowMinutes(now, w);
    return m >= w.start && m < w.end;
  });
  if (inside) return inside.key;
  const m = windowMinutes(now);
  return MEAL_WINDOWS.find((w) => m < w.start)?.key ?? "breakfast";
}

export function windowState(w, now) {
  const m = windowMinutes(now, w);
  if (m >= w.end) return "done";
  if (m >= w.start) return "now";
  return "later";
}

/** "12:40" → "12:40 PM". */
export function timeLabel(hhmm) {
  const m = typeof hhmm === "string" ? hhmm.match(/^(\d{2}):(\d{2})/) : null;
  if (!m) return null;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

/** "Maya", "Maya & Jordan", "Maya, Jordan & Alex". */
export function namesText(names) {
  if (!names?.length) return "";
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const weekday = (ymd) => WEEKDAYS[new Date(`${ymd}T12:00:00Z`).getUTCDay()] ?? "";
export const dayShort = (ymd, index) => (index === 0 ? "Today" : weekday(ymd).slice(0, 3));
export function dayLong(ymd, index) {
  if (index === 0) return "Today";
  return index === 1 ? "Tomorrow" : weekday(ymd);
}
export const dayNumber = (ymd) => String(Number(ymd.slice(8, 10)));
export function dayDate(ymd) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [, m, d] = ymd.split("-").map(Number);
  return `${months[(m ?? 1) - 1]} ${d}`;
}

/** Reason tag look: fave green, Wishlist blue, Fave + wish purple, new orange, others neutral. */
export function reasonTone(tag) {
  switch (tag) {
    case "fave":
    case "shared_fave":
      return MEAL_WINDOWS[1].color;
    case "wish":
      return MEAL_WINDOWS[2].color;
    case "fave_wish":
      return MEAL_WINDOWS[3].color;
    case "new":
    case "newly_added":
    case "for_you":
      return MEAL_WINDOWS[0].color;
    default:
      return "#5c665f";
  }
}

// ── Parsing (app parseToday) ─────────────────────────────────────────────────
// newly_added / for_you / sponsored (app 9d3a32d + 04ac9be, Andre 2026-11-13).
const TAGS = new Set(["fave_wish", "fave", "wish", "go_to", "nearby", "new", "newly_added", "for_you", "sponsored", "shared_fave", "group_go_to", "group_plan"]);
const KEYS = new Set(["breakfast", "lunch", "dinner", "late"]);
const ACTIONS = new Set(["join", "ask", "asked"]);

function parseFriendPlan(r) {
  const ref = text(r?.ref);
  const action = text(r?.action);
  if (!r || !ref || !ACTIONS.has(action)) return null;
  return { source: text(r.source) ?? "eating_plan", ref, time: text(r.time), people: strings(r.people), peopleCount: num(r.people_count) ?? 0, action };
}

function parseDish(r) {
  const id = num(r?.id);
  const name = text(r?.name);
  if (!r || !id || !name) return null;
  return { id, name, photoUrl: text(r.photo_url), price: num(r.price), saved: r.saved === "wish" || r.saved === "love" ? r.saved : null };
}

function parsePick(r) {
  const rest = r?.restaurant ?? null;
  const reason = r?.reason ?? null;
  const id = num(rest?.id);
  const tag = text(reason?.tag);
  if (!id || !tag || !TAGS.has(tag)) return null;
  return {
    rank: num(r.rank) ?? 0,
    kind: r.kind === "dish" || r.kind === "discovery" ? r.kind : "place",
    dish: parseDish(r.dish),
    hoursKnown: r.hours_known !== false,
    closesAt: text(r.closes_at),
    style: text(r.style),
    foodTruck: r.food_truck === true,
    restaurant: { id, name: text(rest?.name) ?? "Restaurant", slug: text(rest?.slug), cuisine: text(rest?.cuisine), logoUrl: text(rest?.logo_url) },
    miles: num(r.miles),
    reason: { tag, label: text(reason?.label) ?? "", line: text(reason?.line) ?? "" },
    plan: parseFriendPlan(r.plan),
    // Sponsored idea (#4 / #7): its views and taps are counted for the advertiser.
    sponsorshipId: tag === "sponsored" ? num(r.sponsorship_id) : null,
  };
}

export function parsePlan(r) {
  const ref = text(r?.ref);
  if (!r || !ref) return null;
  return {
    source: "eating_plan",
    ref,
    title: text(r.title) ?? "Meal",
    placeName: text(r.place_name),
    restaurantId: num(r.restaurant_id),
    date: text(r.date),
    time: text(r.time),
    going: strings(r.going),
    asked: strings(r.asked),
    lat: num(r.lat),
    lng: num(r.lng),
    walkMinutes: num(r.walk_minutes),
  };
}

function happyHourPlace(v) {
  const name = text(v?.name);
  if (!name) return null;
  return { name, restaurantId: num(v?.restaurant_id) ?? null, slug: text(v?.slug), city: text(v?.city), state: text(v?.state) };
}

function parsePerson(p, vibe) {
  const userId = num(p?.user_id);
  if (!userId) return null;
  const bl = p.both_like ?? null;
  const blId = bl ? num(bl.restaurant_id) : null;
  const blName = bl ? text(bl.name) : null;
  return {
    userId,
    name: text(p.name) ?? "A Connect",
    avatarUrl: text(p.avatar_url),
    vibe: vibe ?? (p.vibe === "hungry" ? "hungry" : "open"),
    label: text(p.label) ?? (vibe === "up_for" ? "Up for it" : "Open"),
    both: p.both === true,
    bothLike: blId && blName ? { restaurantId: blId, name: blName } : null,
    // Up for coffee (mig 0430) / Happy Hour (mig 0436) rows: Invite asks for coffee / drinks, not the tab's meal.
    window: text(p.window),
    // Already invited for this meal and day, no answer yet: Invite is gray (Andre 2026-11-16).
    invitePending: p.invite_pending === true,
    // Happy Hour bound 🍸 · where (Andre 2026-11-28, mig 0483): a Menuply restaurant links to its page.
    place: text(p.window) === "happy_hour" ? happyHourPlace(p.place) : null,
  };
}

export function parseOpen(r) {
  if (!r || typeof r !== "object") return null;
  const plans = (Array.isArray(r.plans) ? r.plans : [])
    .map((p) => {
      const ref = text(p?.ref);
      const action = text(p?.action);
      // Eating at home (mig 0427): Ask to join only; the place is never shown.
      const atHome = p?.at_home === true;
      const placeName = atHome ? "Home" : text(p?.place_name);
      if (!ref || !placeName || !ACTIONS.has(action)) return null;
      return { source: text(p.source) ?? "eating_plan", ref, people: strings(p.people), peopleCount: num(p.people_count) ?? 0, avatarUrl: text(p.avatar_url), ...(num(p.avatar_user_id) ? { avatarUserId: num(p.avatar_user_id) } : {}), placeName, atHome, time: text(p.time), action: atHome && action === "join" ? "ask" : action };
    })
    .filter(Boolean);
  return {
    plans,
    people: (Array.isArray(r.people) ? r.people : []).map((p) => parsePerson(p, null)).filter(Boolean),
    upFor: (Array.isArray(r.up_for) ? r.up_for : []).map((p) => parsePerson(p, "up_for")).filter(Boolean),
  };
}

/** Today dynamic availability: false once a place that was open when listed has closed. */
export function stillOpen(pick, now) {
  const closes = Date.parse(pick?.closesAt ?? "");
  return !Number.isFinite(closes) || closes > now.getTime();
}

export function parseToday(b) {
  const body = b ?? {};
  const key = text(body.window?.key);
  if (!key || !KEYS.has(key)) throw new Error("today: missing window");
  const chips = (list) =>
    (Array.isArray(list) ? list : [])
      .map((c) => ({ key: text(c?.key) ?? "", label: text(c?.label) ?? "", count: num(c?.count) ?? 0, kind: c?.kind === "style" ? "style" : "food" }))
      .filter((c) => c.key && c.label);
  const picks = (list) => (Array.isArray(list) ? list.map(parsePick).filter(Boolean) : []);
  const days = (Array.isArray(body.days) ? body.days : [])
    .map((d) => {
      const date = text(d?.date);
      return date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? { date, hasPlans: d.has_plans === true } : null;
    })
    .filter(Boolean);
  const social =
    body.social && typeof body.social === "object"
      ? {
          open: parseOpen(body.social.open),
          // A picked later day: meal tabs with something on, so a dotted day opens there (2026-11-14).
          activeWindows: Array.isArray(body.social.active_windows) ? body.social.active_windows.filter((k) => KEYS.has(k)) : null,
        }
      : null;
  return {
    window: key,
    date: text(body.date),
    days,
    planTime: text(body.plan_time?.time),
    planDate: text(body.plan_time?.date),
    hasSaves: body.has_saves === true,
    hasLocation: body.has_location === true,
    cravings: chips(body.cravings),
    picks: picks(body.picks),
    more: picks(body.more),
    refreshAt: text(body.refresh_at),
    myPlan: parsePlan(body.my_plan),
    social,
  };
}

function timeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/** The city the diner is viewing as "City, ST" (from the detected/chosen location), or null when the state is unknown. */
export function viewedPlace(storage) {
  const d = readDetectedLocation(storage);
  const city = String(d?.city || "").trim();
  const state = String(d?.state || "").trim();
  return city && /^[A-Za-z]{2}$/.test(state) ? `${city}, ${state.toUpperCase()}` : null;
}

export function todayQuery(windowKey, where, chip, day = null, place = null) {
  const q = new URLSearchParams({ window: windowKey });
  if (day) q.set("date", day);
  if (chip) q.set(chip.kind === "style" ? "style" : "food", chip.key);
  if (where && Number.isFinite(where.lat) && Number.isFinite(where.lng)) {
    q.set("lat", String(where.lat));
    q.set("lng", String(where.lng));
  }
  // The city the diner is viewing: the server sets some Customize Today defaults per market.
  const m = /^\s*(.+?)\s*,\s*([A-Za-z]{2})\s*$/.exec(place || "");
  if (m) {
    q.set("city", m[1]);
    q.set("state", m[2].toUpperCase());
  }
  const tz = timeZone();
  if (tz) q.set("tz", tz);
  return q.toString();
}

/** Today Responsiveness Contract: no Today request may wait longer than this (the app gives up at 15 s). */
export const TODAY_TIMEOUT_MS = 15_000;

/**
 * One Today read. It always ends: answered, failed, cancelled by `signal` (the diner moved to another
 * meal) or timed out. Never left pending, so the page can never be stuck on "Loading…".
 */
export async function fetchToday(windowKey, where, chip, day = null, { signal = null, timeoutMs = TODAY_TIMEOUT_MS, place = null } = {}) {
  const controller = new AbortController();
  const onOuter = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onOuter);
  }
  let timer;
  const gaveUp = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(Object.assign(new Error("Today is taking too long. Try again."), { code: "TODAY_TIMEOUT" }));
    }, timeoutMs);
  });
  try {
    const body = await Promise.race([getTodayHome(todayQuery(windowKey, where, chip, day, place), { signal: controller.signal }), gaveUp]);
    return parseToday(body);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onOuter);
  }
}

/** One row per Today tap (plan 36) — fire-and-forget, never blocks the tap. */
export function logTodayEvent(action, windowKey, day, { pick = null, targetUserId = null } = {}) {
  postTodayEvent({
    action,
    window: windowKey,
    tz: timeZone(),
    ...(day ? { date: day } : {}),
    ...(pick ? { restaurant_id: pick.restaurant.id, menu_item_id: pick.dish?.id ?? null, rank: pick.rank, reason_tag: pick.reason.tag, kind: pick.kind } : {}),
    ...(targetUserId ? { target_user_id: targetUserId } : {}),
  }).catch(() => undefined);
}

/** Skip = "not today": this place sorts to the bottom of this meal for 3 days. */
export const notToday = (pick, windowKey, day = null) =>
  postTodaySkip({ restaurant_id: pick.restaurant.id, menu_item_id: pick.dish?.id ?? null, window: windowKey, tz: timeZone(), ...(day ? { date: day } : {}) });

/** Going here (or Go here instead): adds the meal to My Social Calendar. */
export async function sayYes(pick, windowKey, swapped, day = null) {
  const b = await postTodayYes({ restaurant_id: pick.restaurant.id, window: windowKey, rank: pick.rank, swapped, tz: timeZone(), ...(day ? { date: day } : {}) });
  const plan = parsePlan(b?.plan);
  if (!plan) throw new Error("today: missing plan");
  return plan;
}

/** "Couldn't …" text for a failed call, never a raw status code. */
export function todayErrorMessage(err) {
  if (err?.status === 401) return "Sign in again to see Today.";
  return String(err?.payload?.message || err?.message || "Something went wrong. Try again.");
}

/**
 * Sponsored Today idea: one view or tap (POST /public/sponsorships/:id/event, placement "today"),
 * the same event the app sends. Staff browsing is not counted. Never throws.
 */
export function trackTodaySponsorship(sponsorshipId, type, viewId, clickTarget) {
  if (!sponsorshipId || typeof window === "undefined" || isAnalyticsStaffSession()) return;
  const mobile = /Mobi|Android|iPhone/i.test(navigator.userAgent || "");
  fetch(`${API_BASE}/public/sponsorships/${sponsorshipId}/event`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      event_id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : undefined,
      type,
      placement: "today",
      view_id: viewId,
      ...(type === "click" ? { click_target: clickTarget || "other" } : {}),
      session_id: getAnalyticsSessionId(),
      visitor_id: getAnalyticsVisitorId(),
      platform: "web",
      device_type: mobile ? "mobile" : "desktop",
    }),
  }).catch(() => undefined);
}
