/**
 * Dairy free was removed as a selectable filter (Andre 2027-01-02). Choices saved in an account or in this browser
 * are ignored. Dairy and allergen information is still shown.
 */
export const RETIRED_DIET_KEYS = Object.freeze(["dairy_free"]);
export const RETIRED_ALLERGEN_KEYS = Object.freeze(["dairy"]);

export const isRetiredAllergenKey = (key) => RETIRED_ALLERGEN_KEYS.includes(String(key || "").trim().toLowerCase());

/** Allergen exclusions kept in this browser, without the retired ones. */
export const withoutRetiredAllergens = (keys) => (Array.isArray(keys) ? keys : []).filter((key) => !isRetiredAllergenKey(key));
