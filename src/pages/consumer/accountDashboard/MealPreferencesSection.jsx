import React, { useEffect, useMemo, useState } from "react";
import { getMealPreferences, updateMealPreferences } from "../../../lib/consumerApi.js";
import { accountStyles as styles } from "./accountDashboardStyles.js";
import SummaryEditSection from "./SummaryEditSection.jsx";
import { TONES, countOf, normalizeMeal, pickPrice, priceRows, toggleFav, setNumber, toPayload, toggleBeveragesOnly, toggleChoice } from "./mealPreferencesModel.js";

// Mealtime Preferences (R-020), the approved colour-coded design. One matrix, every group open (Andre 2026-12-09: no
// Advanced section). A group appears only when the server says it works (options.operational), so nothing the diner can
// tap is a dead control. Beverages only pauses a meal's food choices without deleting them. Changes are held until Save
// (one request, so quick taps on a phone can never overwrite each other).

const cols = { display: "grid", gridTemplateColumns: "minmax(104px,1.65fr) repeat(4,minmax(0,1fr))", alignItems: "center", textAlign: "center" };
const g = {
  // Sticky like the approved design: the four mealtimes stay in view while the rows scroll under them.
  head: { ...cols, padding: "8px 0", fontWeight: 650, fontSize: 12, color: "#334155", position: "sticky", top: 0, zIndex: 2, background: "#fff" },
  section: { border: "1px solid #dce0e4", borderRadius: 12, overflow: "hidden", margin: "12px 0", background: "#fff" },
  h2: { fontSize: 16, margin: 0, padding: "10px 12px" },
  line: { ...cols, minHeight: 48, borderTop: "1px solid #edf0f2" },
  label: { textAlign: "left", padding: "6px 10px", fontSize: 14, color: "#18212b" },
  // 44 px tap area around a 24 px box; manipulation stops double-tap zoom from eating a tap on phones.
  hit: { appearance: "none", background: "transparent", border: 0, padding: 0, margin: "0 auto", width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", touchAction: "manipulation", WebkitTapHighlightColor: "transparent" },
  num: { width: "92%", maxWidth: 84, padding: "9px 4px", border: "1px solid #cdd3d8", borderRadius: 6, textAlign: "center", fontSize: 16 },
  part: { fontSize: 13, fontWeight: 800, letterSpacing: "0.04em", textTransform: "uppercase", color: "#334155", margin: "18px 0 0" },
  note: { fontSize: 13, color: "#66717b", margin: "8px 0" },
  save: { appearance: "none", background: "#a90028", color: "#fff", border: 0, borderRadius: 9, padding: "12px 20px", fontWeight: 700, cursor: "pointer", fontSize: 15, fontFamily: "inherit" },
  clear: { appearance: "none", background: "#fff", color: "#334155", border: "1.5px solid #d1d5db", borderRadius: 9, padding: "12px 16px", fontWeight: 700, cursor: "pointer", fontSize: 14, fontFamily: "inherit" },
};

function Box({ on, ink, label, onClick, disabled = false, paused = false }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} onClick={onClick} disabled={disabled} style={disabled || paused ? { ...g.hit, opacity: 0.35, cursor: disabled ? "default" : "pointer" } : g.hit}>
      <span style={{ width: 24, height: 24, borderRadius: 5, border: `1.5px solid ${ink}`, background: on ? ink : "#fff", color: "#fff", fontWeight: 700, fontSize: 16, lineHeight: "21px" }}>{on ? "✓" : ""}</span>
    </button>
  );
}

function Section({ title, tone, children }) {
  const [tint, ink] = TONES[tone];
  return (
    <section style={g.section}>
      <h3 style={{ ...g.h2, background: tint, color: ink }}>{title}</h3>
      {children}
    </section>
  );
}

export default function MealPreferencesSection() {
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [options, setOptions] = useState(null);
  // Today's "Customize" link lands here (/account#meal-preferences): open the grid and bring it into view.
  const fromLink = typeof window !== "undefined" && window.location.hash === "#meal-preferences";
  const [editing, setEditing] = useState(fromLink);
  useEffect(() => {
    if (fromLink) document.getElementById("meal-preferences")?.scrollIntoView?.({ block: "start" });
  }, [fromLink, options]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getMealPreferences()
      .then((res) => {
        if (!alive) return;
        setSaved(res?.preferences || {});
        setDraft(res?.preferences || {});
        setOptions(res?.options || null);
      })
      .catch(() => alive && setError("Customize Today could not load. Please try again."));
    return () => {
      alive = false;
    };
  }, []);

  const meals = options?.meals || [];
  const op = options?.operational || {};
  const dirty = useMemo(() => JSON.stringify(toPayload(draft, meals)) !== JSON.stringify(toPayload(saved, meals)), [draft, saved, meals]);

  const summary = useMemo(() => {
    if (!saved || !meals.length) return "Not set";
    const parts = meals.filter((m) => countOf(normalizeMeal(saved[m.key])) > 0).map((m) => `${m.label} ${countOf(normalizeMeal(saved[m.key]))}`);
    return parts.length ? parts.join(" · ") : "Not set";
  }, [saved, meals]);

  const update = (meal, next) => {
    setStatus("");
    setDraft((d) => ({ ...(d || {}), [meal]: next }));
  };
  const mealOf = (meal) => normalizeMeal(draft?.[meal]);

  async function save() {
    setBusy(true);
    setError("");
    setStatus("Saving…");
    try {
      const res = await updateMealPreferences(toPayload(draft, meals));
      const next = res?.preferences || toPayload(draft, meals);
      setSaved(next);
      setDraft(next);
      setStatus("Saved");
    } catch {
      setStatus("");
      setError("That could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <div style={g.head} aria-hidden="true">
      <span />
      {meals.map((m) => (
        <span key={m.key}>{m.label}</span>
      ))}
    </div>
  );

  // A list section: an "All …" row (checked when nothing specific is chosen) plus one row per choice.
  const drinks = (meal) => Boolean(op.beverages_only && mealOf(meal).beverages_only);

  const listSection = (kind, title, tone, rows, allLabel, lead = null) => {
    const ink = TONES[tone][1];
    // Beverage rows work only for a meal set to Beverages only; food rows are paused (kept) for that meal.
    const bev = kind === "beverage_types";
    const box = (m, label, key) => {
      const disabled = bev && !drinks(m.key);
      const have = mealOf(m.key)[kind];
      const on = !disabled && (key === null ? have.length === 0 : have.includes(key));
      return <Box key={m.key} ink={ink} on={on} disabled={disabled} paused={!bev && drinks(m.key)} label={`${label}, ${m.label}`} onClick={() => update(m.key, toggleChoice(mealOf(m.key), kind, key))} />;
    };
    return (
      <Section title={title} tone={tone}>
        {lead}
        {allLabel ? (
          <div style={g.line}>
            <span style={g.label}>{allLabel}</span>
            {meals.map((m) => box(m, allLabel, null))}
          </div>
        ) : null}
        {rows.map((r) => (
          <div style={g.line} key={r.key}>
            <span style={g.label}>{r.label}</span>
            {meals.map((m) => box(m, r.label, r.key))}
          </div>
        ))}
      </Section>
    );
  };

  const numberRow = (kind, label, placeholder) => (
    <div style={g.line}>
      <span style={g.label}>{label}</span>
      {meals.map((m) => (
        <input
          key={m.key}
          type="number"
          inputMode="decimal"
          min={options?.[kind]?.min}
          step="any"
          placeholder={placeholder}
          aria-label={`${label}, ${m.label}`}
          style={g.num}
          value={mealOf(m.key)[kind] ?? ""}
          onChange={(e) => update(m.key, setNumber(mealOf(m.key), kind, e.target.value))}
        />
      ))}
    </div>
  );

  // One tick per meal per row: used by the price limits and the two Fav switches.
  const tickRow = (key, label, tone, isOn, next) => (
    <div style={g.line} key={key}>
      <span style={g.label}>{label}</span>
      {meals.map((m) => (
        <Box key={m.key} ink={TONES[tone][1]} on={isOn(mealOf(m.key))} label={`${label}, ${m.label}`} onClick={() => update(m.key, next(mealOf(m.key)))} />
      ))}
    </div>
  );
  const prices = options?.price_choices || [];
  const priceSection = prices.length ? (
    <Section title="Price" tone="limits">
      {tickRow("any", "Any price", "limits", (m) => m.budget == null, (m) => pickPrice(m, null))}
      {priceRows(prices, draft, meals).map((n) => tickRow(n, `Under $${n}`, "limits", (m) => m.budget === n, (m) => pickPrice(m, n)))}
    </Section>
  ) : op.budget ? (
    <Section title="Price" tone="limits">{numberRow("budget", "Preferred budget", "$ Any")}</Section>
  ) : null;

  const beveragesRow = (
    <div style={g.line}>
      <span style={g.label}>Beverages only</span>
      {meals.map((m) => (
        <Box key={m.key} ink={TONES.beverages[1]} on={mealOf(m.key).beverages_only === true} label={`Beverages only, ${m.label}`} onClick={() => update(m.key, toggleBeveragesOnly(mealOf(m.key)))} />
      ))}
    </div>
  );

  return (
    <SummaryEditSection
      id="meal-preferences"
      title="Customize Today"
      summary={summary}
      description="Choose what you want at each time of day. Today shows only the restaurant types you choose, with cuisine and price matches first."
      editing={editing}
      onEdit={() => setEditing(true)}
      onDone={() => {
        setDraft(saved);
        setEditing(false);
      }}
      status={error || status}
      statusError={Boolean(error)}
    >
      {!options || !draft ? (
        <p style={styles.sectionDesc}>{error || "Loading…"}</p>
      ) : (
        <>
          {header}
          <h4 style={g.part}>What I want</h4>
          {op.cuisine ? listSection("cuisine", "Cuisines", "cuisine", options.cuisines || [], "All cuisines") : null}
          {op.restaurant_type ? listSection("restaurant_type", "Restaurant Type", "restaurant_type", options.restaurant_types || [], "All types") : null}
          {priceSection}
          {op.nutrition ? listSection("nutrition", "Nutrition", "nutrition", options.nutrition || [], null) : null}
          {op.diet ? listSection("diet", "Diet", "diet", options.diets || [], null) : null}
          {op.beverages_only ? listSection("beverage_types", "Beverages", "beverages", options.beverage_types || [], "All beverages", beveragesRow) : null}
          {meals.some((m) => drinks(m.key)) ? <p style={g.note}>Food choices are paused for meals set to Beverages only. They stay saved.</p> : null}
          {op.favorites || op.distance ? (
            <>
              <h4 style={g.part}>Defaults</h4>
              {op.favorites ? (
                <Section title="Favs" tone="diet">
                  {tickRow("fav_dishes", "Include my Fav dishes", "diet", (m) => m.fav_dishes !== false, (m) => toggleFav(m, "fav_dishes"))}
                  {tickRow("fav_places", "Include my Fav restaurants", "diet", (m) => m.fav_places !== false, (m) => toggleFav(m, "fav_places"))}
                </Section>
              ) : null}
              {op.distance ? <Section title="Distance" tone="limits">{numberRow("distance", "Max. distance", "mi Any")}</Section> : null}
            </>
          ) : null}
          <div style={{ display: "flex", gap: 10, justifyContent: "space-between", marginTop: 8 }}>
            <button type="button" style={g.clear} onClick={() => setDraft(Object.fromEntries(meals.map((m) => [m.key, normalizeMeal(null)])))}>
              Clear preferences
            </button>
            <button type="button" style={{ ...g.save, opacity: dirty && !busy ? 1 : 0.5 }} disabled={!dirty || busy} onClick={save}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </>
      )}
    </SummaryEditSection>
  );
}
