import React from "react";

/** Menuply is 18+ (Andre 2026-12-29). The server decides; this only collects the birthday. */
export default function DateOfBirthField({ id, value, onChange, styles }) {
  return (
    <div style={styles.fieldGroup}>
      <label htmlFor={id} style={styles.label}>Date of birth</label>
      <input
        id={id}
        type="date"
        autoComplete="bday"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        style={styles.input}
        aria-describedby={`${id}-hint`}
        required
      />
      <span id={`${id}-hint`} style={{ fontSize: 12, opacity: 0.75 }}>You must be 18 or older to use Menuply.</span>
    </div>
  );
}
