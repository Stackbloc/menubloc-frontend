// Mealtime Preferences (R-020) — the screen's choices as plain data, so the rules are testable without React.
// "All …" rows are not stored: they are checked when nothing specific is chosen, and checking one clears the others.

export const emptyMeal = () => ({ cuisine: [], diet: [], nutrition: [], restaurant_type: [], budget: null, distance: null, beverages_only: false });

export const normalizeMeal = (m) => ({ ...emptyMeal(), ...(m || {}), cuisine: [...(m?.cuisine || [])], diet: [...(m?.diet || [])], nutrition: [...(m?.nutrition || [])], restaurant_type: [...(m?.restaurant_type || [])] });

/** Restaurant type is one choice per meal (the approved design); everything else is a multi-choice list. */
const SINGLE = new Set(["restaurant_type"]);

export function toggleChoice(meal, kind, key) {
  const m = normalizeMeal(meal);
  if (key === null) m[kind] = []; // the "All …" row
  else if (SINGLE.has(kind)) m[kind] = m[kind].includes(key) ? [] : [key];
  else m[kind] = m[kind].includes(key) ? m[kind].filter((k) => k !== key) : [...m[kind], key];
  return m;
}

export function setNumber(meal, kind, raw) {
  const m = normalizeMeal(meal);
  const text = String(raw ?? "").trim();
  const n = Number(text);
  m[kind] = text === "" || !Number.isFinite(n) || n <= 0 ? null : n;
  return m;
}

/** What is sent: only the fields the screen owns. Food categories are no longer a diner setting, so they are cleared. */
export function toPayload(prefs, meals) {
  const out = {};
  for (const { key } of meals) {
    const m = normalizeMeal(prefs?.[key]);
    out[key] = { cuisine: m.cuisine, category: [], diet: m.diet, nutrition: m.nutrition, restaurant_type: m.restaurant_type, budget: m.budget, distance: m.distance, beverages_only: m.beverages_only === true };
  }
  return out;
}

export const countOf = (m) => (m ? m.cuisine.length + m.diet.length + m.nutrition.length + m.restaurant_type.length + (m.budget != null ? 1 : 0) + (m.distance != null ? 1 : 0) : 0);

// Approved colours (design file menuply-preferences.html).
export const TONES = {
  cuisine: ["#DCEBFA", "#174B83"],
  nutrition: ["#CDEEF0", "#176C75"],
  limits: ["#FCEAC4", "#875600"],
  restaurant_type: ["#F4DFCC", "#995A2D"],
  diet: ["#D4EFDF", "#256A48"],
};
