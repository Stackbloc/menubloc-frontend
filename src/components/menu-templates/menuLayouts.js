/**
 * 2026-11-28 (plan 83 D2): layouts added to the public menu, beyond v1/v12–v17. Reviewed at phone size;
 * Chalkboard, Cinematic, Refined Editorial (broken) and Editorial Dark, Editorial QSR, Refined Dark
 * (near copies) were left out. Their files stay unrouted.
 * Data only (no components) so menuPresentationUtils / menuThemeSettings can read it without an import cycle.
 * PublicMenuMainContent maps each id to its template. Keep ids in step with the backend
 * (src/lib/menuDisplayThemeUtils.js, src/routes/operator/menuThemes.js, CK rules/menuDesignRules.js).
 *
 *   tone  light | dark : which shell colors and footer text the page uses around the layout
 *   shell              : outer page color behind the layout
 */
export const ADDED_MENU_LAYOUTS = Object.freeze({
  v18: { name: "Bold Casual", tone: "light", shell: "#f7f5ef" },
  v19: { name: "Editorial Casual", tone: "light", shell: "#F5EEE3" },
  v20: { name: "Editorial Steakhouse", tone: "dark", shell: "#221C17" },
  v21: { name: "Family Diner", tone: "light", shell: "#fffaf0" },
  v22: { name: "Takeout", tone: "light", shell: "#f7f5ef" },
  v23: { name: "Modern Fast Casual", tone: "light", shell: "#f8faf7" },
});

export const ADDED_MENU_LAYOUT_IDS = Object.freeze(Object.keys(ADDED_MENU_LAYOUTS));

export function isAddedMenuLayout(style) {
  return Object.prototype.hasOwnProperty.call(ADDED_MENU_LAYOUTS, String(style || ""));
}

export function addedMenuLayoutTone(style) {
  return ADDED_MENU_LAYOUTS[String(style || "")]?.tone || null;
}
