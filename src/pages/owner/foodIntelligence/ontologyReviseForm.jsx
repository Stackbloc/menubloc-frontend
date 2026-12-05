import React, { useState } from "react";
import { OWNER_COLORS } from "../OwnerLayout.jsx";
import { fiApi } from "../../../lib/ownerFoodIntelligenceApi.js";
import { Banner, Btn, inputStyle, labelStyle } from "./fiUi.jsx";

/**
 * 2026-12-04 (plan 81 first wave): the revise form, shared by the grouped review and the list by type
 * (moved out of OntologyReview.jsx unchanged).
 */

const MEALS = ["breakfast", "lunch", "dinner", "late_night"];
// What Andre may change on a revision (matches REVISABLE in src/services/ck/ontologyReview.js).
const REVISE_FIELDS = {
  ontology_key: [["canonical_name", "Name"], ["parent_key", "Parent key", "number"], ["definition", "Definition", "long"], ["distinguishing_traits", "Traits", "list"], ["exclusions", "Not this (exclusions)", "list"], ["examples", "Examples", "list"]],
  ontology_alias: [["alias_text", "Term"], ["product_key", "Key", "number"], ["alias_kind", "Kind"], ["locale", "Language code"]],
  key_relationship: [["product_key", "Key", "number"], ["relation_type", "Kind"], ["target_id", "Concept or facet"]],
  meal_eligibility: [["meals", "Meals", "meals"], ["note", "Note"]],
  ontology_gap: [["summary", "Summary", "long"], ["suggested_key", "Suggested key", "number"]],
  food_concept: [["canonical_name", "Name"], ["parent_ingredient_id", "Parent concept"], ["ingredient_family", "Family"]],
  food_concept_alias: [["alias_text", "Name"], ["locale", "Language code"]],
  // 2026-11-28 (plan 81)
  key_definition: [["definition", "Definition", "long"], ["distinguishing_traits", "Traits", "list"], ["exclusions", "Not this (exclusions)", "list"], ["examples", "Examples", "list"]],
  food_facet: [["label", "Label"], ["definition", "Definition", "long"]],
  concept_link: [["role", "Role (defining / secondary / optional / incidental)"]],
};
export const errText = (e) => (e ? e.message || String(e) : "");
export const show = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === "object" ? JSON.stringify(x) : x)).join("; ") : v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

export function ReviseForm({ hold, onDone, onCancel }) {
  const fields = REVISE_FIELDS[hold.kind] || [];
  const [vals, setVals] = useState(() => Object.fromEntries(fields.map(([k, , t]) => [k, t === "list" ? (hold.fields[k] || []).join("; ") : t === "meals" ? hold.fields[k] || [] : hold.fields[k] ?? ""])));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  async function save() {
    const changed = {};
    for (const [k, , t] of fields) {
      let v = vals[k];
      if (t === "list") v = String(v).split(";").map((s) => s.trim()).filter(Boolean);
      if (t === "number") v = v === "" ? null : Number(v);
      if (JSON.stringify(v) !== JSON.stringify(hold.fields[k] ?? (t === "list" || t === "meals" ? [] : t === "number" ? null : ""))) changed[k] = v;
    }
    if (!Object.keys(changed).length) { setErr("Nothing changed."); return; }
    setBusy(true);
    setErr(null);
    try {
      const out = await fiApi.ontologyReviewRevise(hold.hold_id, changed, note);
      if (out.result?.revised === false) setErr(`CK would refuse this revision, so nothing changed: ${(out.result.reasons || []).map((r) => r.message).join(" ")}`);
      else onDone(`Revised. The new version waits for your approval (hold #${out.result?.hold_id}).`);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div style={{ borderTop: `1px solid ${OWNER_COLORS.line}`, marginTop: 10, paddingTop: 10 }}>
      {err ? <Banner tone="error">{err}</Banner> : null}
      {fields.map(([k, label, t]) => (
        <div key={k}>
          <label style={labelStyle} htmlFor={`rv-${hold.hold_id}-${k}`}>{label}{t === "list" ? " (separate with ;)" : ""}</label>
          {t === "meals" ? (
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 13 }}>
              {MEALS.map((m) => (
                <label key={m} style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                  <input type="checkbox" checked={vals.meals.includes(m)} onChange={(e) => setVals((v) => ({ ...v, meals: e.target.checked ? [...v.meals, m] : v.meals.filter((x) => x !== m) }))} />
                  {m.replace("_", " ")}
                </label>
              ))}
            </div>
          ) : t === "long" ? (
            <textarea id={`rv-${hold.hold_id}-${k}`} value={vals[k]} onChange={(e) => setVals((v) => ({ ...v, [k]: e.target.value }))} rows={3} style={{ ...inputStyle, width: "100%" }} />
          ) : (
            <input id={`rv-${hold.hold_id}-${k}`} value={vals[k]} onChange={(e) => setVals((v) => ({ ...v, [k]: e.target.value }))} style={{ ...inputStyle, width: "100%", maxWidth: 420 }} />
          )}
        </div>
      ))}
      <label style={labelStyle} htmlFor={`rv-${hold.hold_id}-note`}>Why (optional)</label>
      <input id={`rv-${hold.hold_id}-note`} value={note} onChange={(e) => setNote(e.target.value)} style={{ ...inputStyle, width: "100%", maxWidth: 420 }} />
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <Btn kind="primary" onClick={save} disabled={busy}>{busy ? "Checking with CK…" : "Save revision"}</Btn>
        <Btn onClick={onCancel} disabled={busy}>Cancel</Btn>
      </div>
    </div>
  );
}
