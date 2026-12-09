import { useSyncExternalStore } from "react";
import { addShift, removeShift, setShift, shiftsOf, splitHoursSupported, subscribeSplitHoursSupport } from "../../lib/weeklyHours.js";

/**
 * Split hours: the second shift of a day, e.g. 11–2 then 5–10 (2026-12-08). The day's first pair of
 * time boxes is the first shift; this adds, edits or removes the second.
 */
export default function ShiftFields({ row, onChange, dayName, inputStyle }) {
  const supported = useSyncExternalStore(subscribeSplitHoursSupport, splitHoursSupported, () => false);
  // Not offered until the server can save split hours (nothing here that would do nothing).
  if (!supported) return null;
  const shifts = shiftsOf(row);
  const link = { padding: 0, border: "none", background: "none", textDecoration: "underline", cursor: "pointer", fontSize: 12, fontFamily: "inherit", color: "inherit" };
  if (shifts.length < 2) {
    return (
      <div style={{ gridColumn: "1 / -1", textAlign: "right" }}>
        <button type="button" data-testid="hours-add-shift" style={link} onClick={() => onChange(addShift(row))}>
          Add second shift
        </button>
      </div>
    );
  }
  return (
    <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8, justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap" }}>
      <span style={{ fontSize: 12 }}>and</span>
      {shifts.slice(1).map((shift, i) => (
        <span key={i} style={{ display: "flex", gap: 6 }}>
          <input type="time" aria-label={`${dayName} second shift opens`} value={shift.opens_at} onChange={(e) => onChange(setShift(row, i + 1, "opens_at", e.target.value))} style={{ ...inputStyle, width: 120 }} />
          <input type="time" aria-label={`${dayName} second shift closes`} value={shift.closes_at} onChange={(e) => onChange(setShift(row, i + 1, "closes_at", e.target.value))} style={{ ...inputStyle, width: 120 }} />
        </span>
      ))}
      <button type="button" data-testid="hours-remove-shift" style={link} onClick={() => onChange(removeShift(row))}>
        Remove
      </button>
    </div>
  );
}
