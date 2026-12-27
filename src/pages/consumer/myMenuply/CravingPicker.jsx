/**
 * Craving on the website (app CravingSheet, Andre 2026-12-26): how people talk about food, set in seconds.
 * A short list of choices from the server in two columns, then optionally a restaurant and a meal.
 * No food search. Plain radio marks, no pills (Andre 2026-11-06/12).
 */
import { useEffect, useRef, useState } from "react";
import { getCravingRestaurants } from "../../../lib/consumerApi.js";
import { DEFAULT_VIBE_HOURS, VIBE_HOURS } from "../../../lib/myVibe.js";
import { RadioMark } from "./MyVibeCard.jsx";

const MEALS = [
  { key: null, label: "Now" },
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "late", label: "Late night" },
];

const text = { margin: 0, fontSize: 16, color: "#111613" };
const label = { margin: "8px 0 2px", fontSize: 13, fontWeight: 700, color: "#5c665f" };
const plain = { border: "none", background: "transparent", padding: 0, cursor: "pointer", fontFamily: "inherit", textAlign: "left" };
const row = { display: "flex", flexWrap: "wrap", columnGap: 16 };

function Option({ on, children, onClick, testId }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} data-testid={testId} style={{ ...plain, display: "flex", alignItems: "center", gap: 10, minHeight: 40 }}>
      <RadioMark on={on} />
      <span style={text}>{children}</span>
    </button>
  );
}

export default function CravingPicker({ choices, busy, onCancel, onSet }) {
  const [food, setFood] = useState(null); // a choice's key; 0 is "Something good"
  const [q, setQ] = useState("");
  const [places, setPlaces] = useState([]);
  const [place, setPlace] = useState(null);
  const [meal, setMeal] = useState(null);
  const [hours, setHours] = useState(DEFAULT_VIBE_HOURS);
  const asked = useRef(0);
  const typed = q.trim();

  useEffect(() => {
    const n = ++asked.current;
    if (food === null || place || typed.length < 2) return undefined;
    const timer = setTimeout(() => {
      getCravingRestaurants(food, typed)
        .then((b) => n === asked.current && setPlaces(Array.isArray(b?.results) ? b.results : []))
        .catch(() => n === asked.current && setPlaces([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [food, place, typed]);

  const shown = typed.length >= 2 ? places.slice(0, 5).flatMap((r) => {
    const id = Number(r.restaurant_id ?? r.id);
    const name = String(r.restaurant_name || r.name || "").trim();
    return id > 0 && name ? [{ id, name }] : [];
  }) : [];

  return (
    <div style={{ padding: "4px 0 8px 12px", borderLeft: "2px solid #e1e6e1", marginBottom: 4 }} data-testid="craving-picker">
      <p style={{ ...text, fontSize: 17, fontWeight: 700, margin: "4px 0" }}>Craving</p>
      <div role="radiogroup" aria-label="What are you craving?" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 12 }}>
        {choices.map((c) => (
          <Option key={c.key} on={food === c.key} onClick={() => setFood(c.key)} testId={`craving-food-${c.key}`}>
            {c.label}
          </Option>
        ))}
      </div>

      {food !== null ? (
        <>
          <p style={label}>From (optional)</p>
          {place ? (
            <button type="button" style={{ ...plain, ...text, fontWeight: 700, minHeight: 40 }} onClick={() => setPlace(null)} data-testid="craving-place-picked">
              {place.name} <span style={{ color: "#0f7a24", fontSize: 14 }}>Change</span>
            </button>
          ) : (
            <>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Restaurant"
                autoComplete="off"
                aria-label="Restaurant"
                style={{ width: "100%", boxSizing: "border-box", minHeight: 44, padding: "0 12px", fontSize: 16, fontFamily: "inherit", border: "1px solid #e1e6e1", borderRadius: 8 }}
                data-testid="craving-place-input"
              />
              {shown.map((p) => (
                <button key={p.id} type="button" style={{ ...plain, ...text, display: "block", width: "100%", minHeight: 40, borderTop: "1px solid #e1e6e1" }} onClick={() => setPlace(p)} data-testid={`craving-place-${p.id}`}>
                  {p.name}
                </button>
              ))}
            </>
          )}
          <p style={label}>For</p>
          <div role="radiogroup" aria-label="Meal" style={row}>
            {MEALS.map((m) => (
              <Option key={m.label} on={meal === m.key} onClick={() => setMeal(m.key)} testId={`craving-meal-${m.key || "now"}`}>
                {m.label}
              </Option>
            ))}
          </div>
          {meal === null ? (
            <div role="radiogroup" aria-label="How long" style={row}>
              {VIBE_HOURS.map((h) => (
                <Option key={h} on={hours === h} onClick={() => setHours(h)} testId={`craving-hours-${h}`}>
                  {h} hours
                </Option>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 44 }}>
        <button type="button" style={{ ...plain, fontSize: 14, fontWeight: 600, color: "#5c665f" }} onClick={onCancel} data-testid="craving-cancel">
          Cancel
        </button>
        <button
          type="button"
          disabled={food === null || busy}
          style={{ ...plain, fontSize: 16, fontWeight: 700, color: food === null || busy ? "#5c665f" : "#0f7a24" }}
          onClick={() => onSet({ kind: "craving", food_key: food, ...(place ? { restaurant_id: place.id } : {}), ...(meal ? { meal } : {}), hours })}
          data-testid="craving-set"
        >
          {busy ? "Setting…" : "Set ›"}
        </button>
      </div>
    </div>
  );
}
