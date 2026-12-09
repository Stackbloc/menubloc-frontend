import React, { useEffect, useMemo, useState } from "react";
import { getMealPreferences, updateMealPreferences } from "../../../lib/consumerApi.js";
import { accountStyles as styles } from "./accountDashboardStyles.js";
import SummaryEditSection from "./SummaryEditSection.jsx";

// Mealtime Preferences (R-020, Andre 2026-12-09): one grid, a column per meal. Every choice comes from the
// server's options (Today's cuisines, Menuply's food categories, diet and nutrition goals). Optional: nothing
// checked = Today as it is. Saves on every tap (one store shared with the app).

const KIND_ROWS = [
  ["cuisine", "Cuisines", "cuisines"],
  ["category", "Food categories", "categories"],
  ["diet", "Diet", "diets"],
  ["nutrition", "Nutrition", "nutrition"],
];

// Shown rows (Andre 2026-12-09). Food categories and Beverages only are built but hidden until approved-key
// coverage can support them (R-020 open requirement). Nutrition shows only when the server says nutrition
// checks are active (MEAL_PREFS_NUTRITION, held for R-007). Flip a value to show the row again.
export const MEAL_PREF_ROWS_SHOWN = { cuisine: true, category: false, diet: true, nutrition: "server", beverages_only: false };
const rowShown = (kind, options) => {
  const v = MEAL_PREF_ROWS_SHOWN[kind];
  return v === "server" ? options?.nutrition_active === true : v === true;
};

const emptyMeal = () => ({ cuisine: [], category: [], diet: [], nutrition: [], beverages_only: false });

function countOf(m) {
  if (!m) return 0;
  return m.cuisine.length + m.category.length + m.diet.length + m.nutrition.length + (m.beverages_only ? 1 : 0);
}

const grid = {
  wrap: { overflowX: "auto", WebkitOverflowScrolling: "touch" },
  table: { borderCollapse: "collapse", width: "100%", minWidth: 480, fontSize: 14 },
  th: { textAlign: "center", fontSize: 12, fontWeight: 700, color: "#64748b", padding: "8px 6px", borderBottom: "1px solid #e5e7eb" },
  thFirst: { textAlign: "left" },
  group: { textAlign: "left", fontSize: 12, fontWeight: 800, color: "#0f172a", padding: "14px 6px 6px", letterSpacing: "0.02em" },
  label: { textAlign: "left", padding: "8px 6px", color: "#0f172a", borderBottom: "1px solid #f1f5f9" },
  cell: { textAlign: "center", padding: "4px 6px", borderBottom: "1px solid #f1f5f9" },
  check: {
    appearance: "none",
    width: 26,
    height: 26,
    borderRadius: 999,
    border: "1.5px solid #cbd5e1",
    background: "#ffffff",
    color: "#ffffff",
    fontSize: 14,
    fontWeight: 800,
    lineHeight: "22px",
    cursor: "pointer",
    padding: 0,
  },
  checkOn: { border: "1.5px solid #16A34A", background: "#16A34A" },
  note: { fontSize: 12, color: "#64748b", margin: "4px 6px 0" },
  clear: {
    appearance: "none",
    width: "100%",
    minHeight: 40,
    marginTop: 14,
    borderRadius: 999,
    border: "1.5px solid #d1d5db",
    background: "#ffffff",
    color: "#334155",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
  },
};

export default function MealPreferencesSection() {
  const [prefs, setPrefs] = useState(null);
  const [options, setOptions] = useState(null);
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getMealPreferences()
      .then((res) => {
        if (!alive) return;
        setPrefs(res?.preferences || null);
        setOptions(res?.options || null);
      })
      .catch(() => alive && setError("Mealtime preferences could not load. Please try again."));
    return () => {
      alive = false;
    };
  }, []);

  const meals = options?.meals || [];

  const summary = useMemo(() => {
    if (!prefs || !meals.length) return "Not set";
    const parts = meals.filter((m) => countOf(prefs[m.key]) > 0).map((m) => `${m.label} ${countOf(prefs[m.key])}`);
    return parts.length ? parts.join(" · ") : "Not set";
  }, [prefs, meals]);

  async function save(next) {
    const previous = prefs;
    setPrefs(next);
    setError("");
    setStatus("Saving…");
    try {
      const res = await updateMealPreferences(next);
      if (res?.preferences) setPrefs(res.preferences);
      setStatus("Saved");
    } catch {
      setPrefs(previous);
      setStatus("");
      setError("That change could not be saved. Please try again.");
    }
  }

  function toggle(meal, kind, key) {
    const base = prefs || {};
    const m = { ...emptyMeal(), ...(base[meal] || {}) };
    if (kind === "beverages_only") m.beverages_only = !m.beverages_only;
    else m[kind] = m[kind].includes(key) ? m[kind].filter((k) => k !== key) : [...m[kind], key];
    save({ ...base, [meal]: m });
  }

  function clearAll() {
    save(Object.fromEntries(meals.map((m) => [m.key, emptyMeal()])));
  }

  const isOn = (meal, kind, key) => {
    const m = prefs?.[meal];
    if (!m) return false;
    return kind === "beverages_only" ? m.beverages_only === true : (m[kind] || []).includes(key);
  };

  const checkCell = (meal, kind, key, label) => {
    const on = isOn(meal.key, kind, key);
    return (
      <td key={meal.key} style={grid.cell}>
        <button
          type="button"
          role="checkbox"
          aria-checked={on}
          aria-label={`${label} for ${meal.label}`}
          onClick={() => toggle(meal.key, kind, key)}
          style={{ ...grid.check, ...(on ? grid.checkOn : null) }}
        >
          {on ? "✓" : ""}
        </button>
      </td>
    );
  };

  return (
    <SummaryEditSection
      id="meal-preferences"
      title="Mealtime preferences"
      summary={summary}
      description="Choose what you prefer at different times of the day. Today puts matching ideas first."
      editing={editing}
      onEdit={() => setEditing(true)}
      onDone={() => setEditing(false)}
      status={error || status}
      statusError={Boolean(error)}
    >
      {!options || !prefs ? (
        <p style={styles.sectionDesc}>{error || "Loading…"}</p>
      ) : (
        <>
          <p style={styles.sectionDesc}>Choose what you prefer at different times of the day. Each meal is separate.</p>
          <div style={grid.wrap}>
            <table style={grid.table}>
              <thead>
                <tr>
                  <th style={{ ...grid.th, ...grid.thFirst }}>Preference</th>
                  {meals.map((m) => (
                    <th key={m.key} style={grid.th} scope="col">
                      {m.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {KIND_ROWS.map(([kind, title, optKey]) => {
                  const rows = options[optKey] || [];
                  if (!rows.length || !rowShown(kind, options)) return null;
                  return (
                    <React.Fragment key={kind}>
                      <tr>
                        <th colSpan={meals.length + 1} style={grid.group} scope="colgroup">
                          {title}
                        </th>
                      </tr>
                      {kind === "nutrition" && options.nutrition_active === false ? (
                        <tr>
                          <td colSpan={meals.length + 1}>
                            <p style={grid.note}>Saved now. Today will use these once nutrition checks are complete.</p>
                          </td>
                        </tr>
                      ) : null}
                      {rows.map((o) => (
                        <tr key={`${kind}:${o.key}`}>
                          <th scope="row" style={{ ...grid.label, fontWeight: 600 }}>
                            {o.label}
                          </th>
                          {meals.map((m) => checkCell(m, kind, o.key, o.label))}
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
                {rowShown("beverages_only", options) ? (
                  <>
                    <tr>
                      <th colSpan={meals.length + 1} style={grid.group} scope="colgroup">
                        Restriction
                      </th>
                    </tr>
                    <tr>
                      <th scope="row" style={{ ...grid.label, fontWeight: 600 }}>
                        Beverages only
                      </th>
                      {meals.map((m) => checkCell(m, "beverages_only", "on", "Beverages only"))}
                    </tr>
                  </>
                ) : null}
              </tbody>
            </table>
          </div>
          <button type="button" onClick={clearAll} style={grid.clear}>
            Clear preferences
          </button>
        </>
      )}
    </SummaryEditSection>
  );
}
