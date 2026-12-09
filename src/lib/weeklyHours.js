/**
 * Weekly hours editing helpers shared by the owner Profile Manager and the operator Hours page
 * (2026-10-20, Andre: set Mon–Fri hours at once; add an "Open 24 hrs" option).
 *
 * Rows: { day_of_week 0=Sun…6=Sat, opens_at "HH:MM", closes_at "HH:MM", is_closed, label }.
 * Open 24 hours is stored as 00:00–00:00 with label "Open 24 hours": the backend already treats
 * opens = closes as all day (ordering, search) and the public profile prints the label.
 */

export const OPEN_24_LABEL = "Open 24 hours";

/** Mon-first order for pickers; values are day_of_week. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const DAY_PRESETS = [
  { key: "weekdays", label: "Mon–Fri", days: [1, 2, 3, 4, 5] },
  { key: "weekend", label: "Sat–Sun", days: [6, 0] },
  { key: "every", label: "Every day", days: [1, 2, 3, 4, 5, 6, 0] },
];

const hhmm = (v) => String(v || "").slice(0, 5);
const is24Label = (label) => /\b24\s*(?:hr|hrs|hour|hours)\b/i.test(String(label || ""));

/**
 * Split hours (2026-12-08): `periods` lists the day's shifts; opens_at is the first open and
 * closes_at the last close. A row says nothing about periods unless it has (or had) a split.
 */
export function shiftsOf(row) {
  if (Array.isArray(row?.periods) && row.periods.length > 1) {
    return row.periods.map((p) => ({ opens_at: hhmm(p.opens_at), closes_at: hhmm(p.closes_at) }));
  }
  return [{ opens_at: hhmm(row?.opens_at), closes_at: hhmm(row?.closes_at) }];
}

function withShifts(row, shifts) {
  return {
    ...row,
    opens_at: shifts[0].opens_at,
    closes_at: shifts[shifts.length - 1].closes_at,
    ...(shifts.length > 1 ? { periods: shifts } : noSplit(row)),
  };
}

export function setShift(row, index, key, value) {
  const shifts = shiftsOf(row);
  shifts[index] = { ...shifts[index], [key]: value };
  return withShifts(row, shifts);
}

export function addShift(row) {
  const [day] = shiftsOf(row);
  return withShifts(row, [
    { opens_at: day.opens_at || "11:00", closes_at: "14:00" },
    { opens_at: "17:00", closes_at: day.closes_at || "21:00" },
  ]);
}

/** Back to one stretch: first open to last close. */
export function removeShift(row) {
  const shifts = shiftsOf(row);
  return withShifts(row, [{ opens_at: shifts[0].opens_at, closes_at: shifts[shifts.length - 1].closes_at }]);
}

/** Drop a split when the whole day is being set another way. */
export const noSplit = (row) => (row?.periods ? { periods: null } : {});

export function isOpen24(row) {
  if (!row || row.is_closed) return false;
  if (is24Label(row.label)) return true;
  const open = hhmm(row.opens_at);
  return Boolean(open) && open === hhmm(row.closes_at);
}

/** Turn one day's 24-hour flag on or off (off restores default times). */
export function setOpen24(row, on, { opens = "09:00", closes = "21:00" } = {}) {
  if (on) return { ...row, ...noSplit(row), is_closed: false, opens_at: "00:00", closes_at: "00:00", label: OPEN_24_LABEL };
  return {
    ...row,
    opens_at: opens,
    closes_at: closes,
    label: is24Label(row.label) ? null : row.label ?? null,
  };
}

/**
 * Apply one setting to several days.
 * @param {object[]} schedule
 * @param {number[]} days day_of_week values
 * @param {{ mode: "hours"|"open24"|"closed", opens_at?: string, closes_at?: string }} setting
 */
export function applyHoursToDays(schedule, days, setting) {
  const pick = new Set((days || []).map(Number));
  return schedule.map((row) => {
    if (!pick.has(Number(row.day_of_week))) return row;
    if (setting.mode === "closed") {
      return { ...row, ...noSplit(row), is_closed: true, label: is24Label(row.label) ? null : row.label ?? null };
    }
    if (setting.mode === "open24") return setOpen24(row, true);
    return {
      ...row,
      ...noSplit(row),
      is_closed: false,
      opens_at: setting.opens_at,
      closes_at: setting.closes_at,
      label: is24Label(row.label) ? null : row.label ?? null,
    };
  });
}

// ---- Split hours are offered only when the server can save them (2026-12-08) ----
// The hours GET answers carry `split_hours_supported` (migration 0501 applied and the CK ledger in place).
// Until then no "Add second shift" control is shown anywhere. Default: not supported.
let splitSupported = false;
const splitListeners = new Set();

/** Remember what a weekly-hours GET answer says; returns the answer unchanged. */
export function noteSplitHoursSupport(answer) {
  const next = answer?.split_hours_supported === true;
  if (next !== splitSupported) {
    splitSupported = next;
    splitListeners.forEach((fn) => fn());
  }
  return answer;
}

export const splitHoursSupported = () => splitSupported;
export function subscribeSplitHoursSupport(fn) {
  splitListeners.add(fn);
  return () => splitListeners.delete(fn);
}
