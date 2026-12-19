// Mealtime Preferences (R-020) — the screen's choices as plain data, so the rules are testable without React.
// "All …" rows are not stored: they are checked when nothing specific is chosen, and checking one clears the others.

export const emptyMeal = () => ({ cuisine: [], diet: [], nutrition: [], restaurant_type: [], budget: null, distance: null, beverages_only: false, beverage_types: [], fav_dishes: true, fav_places: true });

export const normalizeMeal = (m) => ({ ...emptyMeal(), ...(m || {}), cuisine: [...(m?.cuisine || [])], diet: [...(m?.diet || [])], nutrition: [...(m?.nutrition || [])], restaurant_type: [...(m?.restaurant_type || [])], beverage_types: [...(m?.beverage_types || [])] });

/** Every list is multi-choice (Andre 2026-12-09: e.g. Café and Table service together). */
export function toggleChoice(meal, kind, key) {
  const m = normalizeMeal(meal);
  if (key === null) m[kind] = []; // the "All …" row
  else m[kind] = m[kind].includes(key) ? m[kind].filter((k) => k !== key) : [...m[kind], key];
  return m;
}

export function toggleBeveragesOnly(meal) {
  const m = normalizeMeal(meal);
  return { ...m, beverages_only: m.beverages_only !== true };
}

export function toggleFav(meal, kind) {
  const m = normalizeMeal(meal);
  return { ...m, [kind]: m[kind] === false };
}

/** One price limit per meal; null = any price. Picking the chosen one again clears it. */
export function pickPrice(meal, value) {
  const m = normalizeMeal(meal);
  return { ...m, budget: value === m.budget ? null : value };
}

/** The suggested limits, plus any amount a diner typed before (kept and shown, never dropped). */
export function priceRows(choices, prefs, meals) {
  const own = meals.map(({ key }) => prefs?.[key]?.budget).filter((n) => typeof n === "number");
  return [...new Set([...(choices || []), ...own])].sort((a, b) => a - b);
}

export function setNumber(meal, kind, raw) {
  const m = normalizeMeal(meal);
  const text = String(raw ?? "").trim();
  const n = Number(text);
  m[kind] = text === "" || !Number.isFinite(n) || n <= 0 ? null : n;
  return m;
}

/**
 * What is sent: everything loaded, so a server matrix row this file has never heard of (Primary Protein, later rows) is saved
 * back instead of being dropped. Food categories are no longer a diner setting, so they are cleared.
 */
export function toPayload(prefs, meals) {
  const out = {};
  for (const { key } of meals) {
    const { beverage_types, fav_dishes, fav_places, ...rest } = normalizeMeal(prefs?.[key]);
    out[key] = { ...rest, category: [], beverages_only: rest.beverages_only === true };
    // Sent only when chosen, so a server without beverage rows never refuses the save.
    if (beverage_types.length) out[key].beverage_types = beverage_types;
    // The switches are on by default and sent only when off.
    if (fav_dishes === false) out[key].fav_dishes = false;
    if (fav_places === false) out[key].fav_places = false;
  }
  return out;
}

export const countOf = (m) => (m ? m.cuisine.length + m.diet.length + m.nutrition.length + m.restaurant_type.length + (m.budget != null ? 1 : 0) + (m.distance != null ? 1 : 0) + (m.beverages_only ? 1 : 0) + (m.fav_dishes === false ? 1 : 0) + (m.fav_places === false ? 1 : 0) : 0);

// Approved colours (design file menuply-preferences.html).
export const TONES = {
  beverages: ["#E7DDF5", "#52358C"],
  cuisine: ["#DCEBFA", "#174B83"],
  nutrition: ["#CDEEF0", "#176C75"],
  limits: ["#FCEAC4", "#875600"],
  restaurant_type: ["#F4DFCC", "#995A2D"],
  diet: ["#D4EFDF", "#256A48"],
};
