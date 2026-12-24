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
  // Max distance: nothing saved reads as the row's default (3 miles); "any" is an explicit choice.
  if (row.stored === "distance") return m.distance === "any" ? [] : m.distance == null ? (row.default_key ? [String(row.default_key)] : []) : [String(m.distance)];
  // A switch that is on by default (Fav): only "off" is a choice; Any (the default) means included.
  if (typeof m[row.stored] === "boolean") return m[row.stored] === false ? ["off"] : [];
  return [...(m[row.stored] || [])];
}

/** What the default (nothing chosen) is called: "Any", or the row's own word (Fav rows read "Included"). */
export const anyLabel = (row) => row.any_label || "Any";

/** The options of a row for a meal; a budget the diner saved earlier (e.g. $12) stays listed so it is never dropped. */
export function cellOptions(meal, row) {
  const own = cellValues(meal, row).filter((k) => !row.options.some((o) => o.key === k));
  return [...row.options, ...own.map((k) => ({ key: k, label: row.stored === "budget" ? `$${k}` : row.stored === "distance" ? `${k} mi` : k }))];
}

/** Any / the one chosen option / "N selected". */
export function cellLabel(meal, row) {
  const have = cellValues(meal, row);
  if (have.length === 0) return anyLabel(row);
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
  if (row.stored === "distance") return { ...m, distance: key === null ? "any" : Number(key) };
  if (typeof m[row.stored] === "boolean") return { ...m, [row.stored]: key !== "off" };
  return { ...m, [row.stored]: key === null ? [] : [key] };
}

export const applyChoice = (meal, row, key) => (row.control === "multi" ? toggleMulti(meal, row, key) : pickSingle(meal, row, key));

/**
 * Reset clears only what this screen shows. Saved choices the screen no longer shows (restaurant type, Fav switches,
 * distance, beverages, per-meal diet and nutrition) are kept: existing preferences are preserved.
 */
export function resetMeal(meal, rows) {
  return rows.reduce((m, row) => {
    if (row.stored === "budget") return { ...m, budget: null };
    if (row.stored === "distance") return { ...m, distance: null }; // back to the default
    if (typeof m[row.stored] === "boolean") return { ...m, [row.stored]: true }; // Fav switches back to Included
    return { ...m, [row.stored]: [] };
  }, normalizeMeal(meal));
}

export const resetAll = (prefs, meals, rows) => Object.fromEntries(meals.map(({ key }) => {
  const m = resetMeal(prefs?.[key], rows);
  return [key, rows.some((r) => r.modes) ? { ...m, prefer: [] } : m]; // back to Require
}));

/** Require is the default for a row with modes; the meal's `prefer` list names the rows set to Prefer. */
export const isRequired = (meal, row) => Boolean(row.modes) && !(meal?.prefer || []).includes(row.stored);

export function setRequired(meal, row, required) {
  const rest = (meal?.prefer || []).filter((x) => x !== row.stored);
  return { ...normalizeMeal(meal), prefer: required ? rest : [...rest, row.stored] };
}

/** Each mealtime column's colours come from the Today screen's own definition (MEAL_WINDOWS): colour, soft tint. */
export function columnTones(mealWindows) {
  return Object.fromEntries(mealWindows.map((w) => [w.key, { ink: w.color, tint: w.soft }]));
}
