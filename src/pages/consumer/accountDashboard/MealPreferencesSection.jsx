import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getMealPreferences, updateMealPreferences } from "../../../lib/consumerApi.js";
import { MEAL_WINDOWS, viewedPlace } from "../../../lib/todayHome.js";
import { accountStyles as styles } from "./accountDashboardStyles.js";
import SummaryEditSection from "./SummaryEditSection.jsx";
import { toPayload, normalizeMeal } from "./mealPreferencesModel.js";
import { anyLabel, applyChoice, cellLabel, cellOptions, cellValues, columnTones, isRequired, resetAll, setRequired, visibleRows } from "./customizeMatrixModel.js";

// Customize Today (R-020 matrix). One screen: a matrix of preferences (rows) by mealtime (columns), then the global
// sections. Rows and options come from the server (options.matrix), so website and app show the same thing; a row
// appears only when the server says it works. Each mealtime column wears its Today colour (MEAL_WINDOWS, the same
// definition Today uses). Changes save automatically (one queued request at a time, so taps never overwrite each other).

const TONES = columnTones(MEAL_WINDOWS);
// The whole matrix fits one phone screen and uses its space (Andre 2026-12-12): the four mealtimes share the full width,
// each row's name sits on its own line above them, and the buttons are large. No sideways scroll.
/** A long cuisine name is shortened inside a narrow cell only; the dropdown and screen readers keep the full name. */
const CELL_SHORT = { Mediterranean: "Medit." };
const g = {
  wrap: { border: "1px solid #dce0e4", borderRadius: 12, background: "#fff" },
  grid: (n) => ({ display: "grid", gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }),
  head: (ink) => ({ background: ink, color: "#fff", fontWeight: 700, fontSize: 14, lineHeight: 1.2, textAlign: "center", padding: "12px 2px", display: "flex", alignItems: "center", justifyContent: "center" }),
  label: { gridColumn: "1 / -1", background: "#fff", borderTop: "1px solid #edf0f2", padding: "8px 10px 4px", fontSize: 15, fontWeight: 700, color: "#18212b" },
  cell: (tint) => ({ background: tint, padding: "3px 3px 6px", display: "flex", alignItems: "center", minWidth: 0 }),
  trigger: (ink, active) => ({ appearance: "none", width: "100%", minWidth: 0, minHeight: 54, padding: "2px", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff", color: active ? ink : "#475569", border: `1.5px solid ${active ? ink : "#cdd3d8"}`, borderRadius: 10, fontSize: 15, lineHeight: 1.2, fontWeight: active ? 700 : 500, fontFamily: "inherit", cursor: "pointer", textAlign: "center", overflowWrap: "anywhere" }),
  pop: { position: "fixed", zIndex: 50, background: "#fff", border: "1px solid #cdd3d8", borderRadius: 10, boxShadow: "0 8px 24px rgba(15,23,42,0.18)", padding: 4, maxHeight: 280, overflowY: "auto", minWidth: 170 },
  opt: { display: "flex", alignItems: "center", gap: 8, width: "100%", appearance: "none", background: "transparent", border: 0, padding: "8px 10px", fontSize: 14, color: "#18212b", cursor: "pointer", fontFamily: "inherit", textAlign: "left", borderRadius: 6 },
  part: { fontSize: 13, fontWeight: 800, letterSpacing: "0.04em", textTransform: "uppercase", color: "#334155", margin: "18px 0 8px" },
  note: { fontSize: 13, color: "#66717b", margin: "8px 0" },
  reset: { appearance: "none", background: "#fff", color: "#334155", border: "1.5px solid #d1d5db", borderRadius: 9, padding: "10px 16px", fontWeight: 700, cursor: "pointer", fontSize: 14, fontFamily: "inherit" },
  danger: { appearance: "none", background: "#a90028", color: "#fff", border: 0, borderRadius: 9, padding: "10px 16px", fontWeight: 700, cursor: "pointer", fontSize: 14, fontFamily: "inherit" },
};

function CellDropdown({ row, meal, mealLabel, ink, onChoose, onMode }) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState(null);
  const btn = useRef(null);
  const pop = useRef(null);
  const values = cellValues(meal, row);
  const multi = row.control === "multi";

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => {
      if (!pop.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false);
    };
    const key = (e) => e.key === "Escape" && setOpen(false);
    const close = () => setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btn.current) {
      const r = btn.current.getBoundingClientRect();
      const left = Math.max(8, Math.min(r.left, window.innerWidth - 190));
      const below = r.bottom + 4;
      setRect({ left, top: below + 280 > window.innerHeight ? Math.max(8, r.top - 284) : below });
    }
    setOpen((o) => !o);
  };
  const choose = (key) => {
    onChoose(key);
    if (!multi) setOpen(false); // multi-select stays open so several can be ticked
  };
  const options = cellOptions(meal, row);

  return (
    <>
      <button ref={btn} type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${row.label}, ${mealLabel}: ${cellLabel(meal, row)}`} style={g.trigger(ink, values.length > 0)} onClick={toggle}>
        <span>{values.length && isRequired(meal, row) ? "Only " : ""}{CELL_SHORT[cellLabel(meal, row)] || cellLabel(meal, row)}</span>
      </button>
      {open && rect ? (
        <div ref={pop} role="listbox" aria-multiselectable={multi} aria-label={`${row.label}, ${mealLabel}`} style={{ ...g.pop, left: rect.left, top: rect.top }}>
          {row.modes && values.length ? (
            <div style={{ display: "flex", gap: 6, padding: 4 }}>
              {[false, true].map((required) => {
                const on = isRequired(meal, row) === required;
                return (
                  <button key={String(required)} type="button" aria-pressed={on} onClick={() => onMode(required)} style={{ flex: 1, minHeight: 36, borderRadius: 8, border: "1px solid #cdd3d8", background: on ? ink : "#fff", color: on ? "#fff" : "inherit" }}>
                    {required ? "Require" : "Prefer"}
                  </button>
                );
              })}
            </div>
          ) : null}
          <button type="button" role="option" aria-selected={values.length === 0} style={g.opt} onClick={() => choose(null)}>
            <Mark on={values.length === 0} ink={ink} multi={multi} />
            {anyLabel(row)}
          </button>
          {options.map((o) => (
            <button key={o.key} type="button" role="option" aria-selected={values.includes(o.key)} style={g.opt} onClick={() => choose(o.key)}>
              <Mark on={values.includes(o.key)} ink={ink} multi={multi} />
              {o.label}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}

function Mark({ on, ink, multi }) {
  return (
    <span aria-hidden="true" style={{ width: 18, height: 18, flex: "0 0 18px", borderRadius: multi ? 4 : 9, border: `1.5px solid ${on ? ink : "#94a3b8"}`, background: on ? ink : "#fff", color: "#fff", fontSize: 12, lineHeight: "15px", textAlign: "center", fontWeight: 700 }}>
      {on ? "✓" : ""}
    </span>
  );
}

export default function MealPreferencesSection() {
  const [prefs, setPrefs] = useState(null);
  const [options, setOptions] = useState(null);
  const fromLink = typeof window !== "undefined" && window.location.hash === "#meal-preferences";
  const [editing, setEditing] = useState(fromLink);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const latest = useRef(null);
  const inFlight = useRef(false);
  const dirty = useRef(false);
  const timer = useRef(null);
  const mounted = useRef(true);

  useEffect(() => {
    if (fromLink) document.getElementById("meal-preferences")?.scrollIntoView?.({ block: "start" });
  }, [fromLink, options]);

  useEffect(() => {
    mounted.current = true;
    getMealPreferences(typeof window !== "undefined" ? viewedPlace(window.localStorage) : null)
      .then((res) => {
        if (!mounted.current) return;
        latest.current = res?.preferences || {};
        setPrefs(latest.current);
        setOptions(res?.options || null);
      })
      .catch(() => mounted.current && setError("Customize Today could not load. Please try again."));
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const meals = options?.meals || [];
  const rows = useMemo(() => visibleRows(options), [options]);

  // Auto-save: one request at a time, always the newest choices; taps made while saving go out right after.
  const flush = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      while (dirty.current) {
        dirty.current = false;
        setStatus("Saving…");
        await updateMealPreferences(toPayload(latest.current, options?.meals || []));
        setError("");
      }
      if (mounted.current) setStatus("Saved");
    } catch {
      if (mounted.current) {
        setStatus("");
        setError("That could not be saved. Please try again.");
      }
    } finally {
      inFlight.current = false;
    }
  }, [options]);

  const commit = useCallback(
    (next) => {
      latest.current = next;
      setPrefs(next);
      dirty.current = true;
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 350);
    },
    [flush]
  );

  // After a failed save the choices stay on screen; this sends them again.
  const retry = () => {
    dirty.current = true;
    setError("");
    flush();
  };

  const choose = (mealKey, row, key) => commit({ ...(latest.current || {}), [mealKey]: applyChoice(normalizeMeal(latest.current?.[mealKey]), row, key) });
  const setMode = (mealKey, row, required) => commit({ ...(latest.current || {}), [mealKey]: setRequired(latest.current?.[mealKey], row, required) });
  const doReset = () => {
    setConfirmReset(false);
    commit({ ...(latest.current || {}), ...resetAll(latest.current, meals, rows) });
  };

  const summary = useMemo(() => {
    if (!prefs || !meals.length) return "Not set";
    const parts = meals.map((m) => [m, rows.filter((r) => cellValues(prefs[m.key], r).length > 0).length]).filter(([, n]) => n > 0).map(([m, n]) => `${m.label} ${n}`);
    return parts.length ? parts.join(" · ") : "Not set";
  }, [prefs, meals, rows]);

  return (
    <SummaryEditSection
      id="meal-preferences"
      title="Customize Today"
      summary={summary}
      description="Choose what you want at each time of day. Any means no preference."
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
          {error ? (
            <div role="alert" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 10 }}>
              <span style={{ fontSize: 14, color: "#a90028" }}>{error}</span>
              <button type="button" style={g.reset} onClick={retry}>Try again</button>
            </div>
          ) : null}
          <h4 style={{ ...g.part, marginTop: 4 }}>Mealtime preferences</h4>
          <div style={g.wrap} data-testid="preference-matrix">
            <div style={g.grid(meals.length)}>
              {meals.map((m) => (
                <div key={m.key} style={g.head(TONES[m.key]?.ink || "#334155")} data-testid={`head-${m.key}`}>
                  {m.label}
                </div>
              ))}
              {rows.map((row) => (
                <React.Fragment key={row.key}>
                  {/* The row's name sits on its own line above its four buttons. */}
                  <div style={g.label}>{row.label}</div>
                  {meals.map((m) => {
                    const tone = TONES[m.key] || { ink: "#334155", tint: "#f8fafc" };
                    return (
                      <div key={m.key} style={g.cell(tone.tint)} data-testid={`cell-${row.key}-${m.key}`}>
                        <CellDropdown row={row} meal={prefs[m.key]} mealLabel={m.label} ink={tone.ink} onChoose={(key) => choose(m.key, row, key)} onMode={(required) => setMode(m.key, row, required)} />
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
          {rows.some((r) => r.key === "budget") ? <p style={g.note}>Budget is the highest price for a single menu item, not the whole order. Today shows only the restaurant types you choose, with cuisine and price matches first.</p> : null}

          {options.global_sections?.dietary_lifestyle?.operational ? <h4 style={g.part}>Dietary Lifestyle</h4> : null}
          {options.global_sections?.allergens?.operational ? (
            <>
              <h4 style={g.part}>Allergens to Avoid</h4>
              <p style={g.note}>{options.global_sections.allergens.notice}</p>
            </>
          ) : null}

          <div style={{ marginTop: 12 }}>
            {confirmReset ? (
              <div role="alertdialog" aria-label="Reset preferences" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontSize: 14 }}>Reset every mealtime to Any?</span>
                <button type="button" style={g.danger} onClick={doReset}>Reset</button>
                <button type="button" style={g.reset} onClick={() => setConfirmReset(false)}>Cancel</button>
              </div>
            ) : (
              <button type="button" style={g.reset} onClick={() => setConfirmReset(true)}>Reset preferences</button>
            )}
          </div>
        </>
      )}
    </SummaryEditSection>
  );
}
