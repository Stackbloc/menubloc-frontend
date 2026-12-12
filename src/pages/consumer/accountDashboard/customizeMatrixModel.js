// Customize Today matrix (R-020): the rules as plain data, so they are testable without React.
// The rows come from the server (options.matrix): one definition for website and app. Nothing is defined here.
// Any = nothing chosen. Each cell is one mealtime's value for one row, stored in the existing fields.

import { normalizeMeal } from "./mealPreferencesModel.js";

/** Rows the server says work. Unsupported rows are never shown. */
export const visibleRows = (options) => (options?.matrix || []).filter((r) => r.operational);

/** The chosen option keys of a cell ([] = Any). Budget is stored as one number; it reads as one option key. */
export function cellValues(meal, row) {
  const m = normalizeMeal(meal);
  if (row.stored === "budget") return m.budget == null ? [] : [String(m.budget)];
  return [...(m[row.stored] || [])];
}

/** The options of a row for a meal; a budget the diner saved earlier (e.g. $12) stays listed so it is never dropped. */
export function cellOptions(meal, row) {
  const own = cellValues(meal, row).filter((k) => !row.options.some((o) => o.key === k));
  return [...row.options, ...own.map((k) => ({ key: k, label: row.stored === "budget" ? `$${k}` : k }))];
}

/** Any / the one chosen option / "N selected". */
export function cellLabel(meal, row) {
  const have = cellValues(meal, row);
  if (have.length === 0) return "Any";
  if (have.length === 1) return cellOptions(meal, row).find((o) => o.key === have[0])?.label ?? have[0];
  return `${have.length} selected`;
}

/**
 * Multi-select: key === null is "Any" (clears the rest). Picking an option drops Any; clearing every option is Any again.
 */
export function toggleMulti(meal, row, key) {
  const m = normalizeMeal(meal);
  if (key === null) return { ...m, [row.stored]: [] };
  const have = m[row.stored] || [];
  return { ...m, [row.stored]: have.includes(key) ? have.filter((k) => k !== key) : [...have, key] };
}

/** Single-select: key === null is "Any". */
export function pickSingle(meal, row, key) {
  const m = normalizeMeal(meal);
  if (row.stored === "budget") return { ...m, budget: key === null ? null : Number(key) };
  return { ...m, [row.stored]: key === null ? [] : [key] };
}

export const applyChoice = (meal, row, key) => (row.control === "multi" ? toggleMulti(meal, row, key) : pickSingle(meal, row, key));

/**
 * Reset clears only what this screen shows. Saved choices the screen no longer shows (restaurant type, Fav switches,
 * distance, beverages, per-meal diet and nutrition) are kept: existing preferences are preserved.
 */
export function resetMeal(meal, rows) {
  return rows.reduce((m, row) => (row.control === "multi" ? { ...m, [row.stored]: [] } : row.stored === "budget" ? { ...m, budget: null } : { ...m, [row.stored]: [] }), normalizeMeal(meal));
}

export const resetAll = (prefs, meals, rows) => Object.fromEntries(meals.map(({ key }) => [key, resetMeal(prefs?.[key], rows)]));

/** Each mealtime column's colours come from the Today screen's own definition (MEAL_WINDOWS): colour, soft tint. */
export function columnTones(mealWindows) {
  return Object.fromEntries(mealWindows.map((w) => [w.key, { ink: w.color, tint: w.soft }]));
}
