import React, { useEffect, useMemo, useState } from "react";
import OperatorLayout from "./OperatorLayout.jsx";
import { useOperator } from "../../context/OperatorContext.jsx";
import * as api from "../../lib/operatorApi.js";
import { useRouteRestaurantSync } from "../../lib/useRouteRestaurantSync.js";

const DIMENSIONS = [
  ["preparation_method", "Preparation method"], ["ingredient", "Ingredients"],
  ["food_classification", "Food classification"], ["food_form", "Food form"],
  ["culinary_style", "Food style"], ["dish_family", "Dish family"], ["meal_function", "Meal role"],
];
const panel = { background: "#fff", border: "1px solid #e4e9f0", borderRadius: 14, padding: 18 };
const field = { minHeight: 42, border: "1px solid #cbd5e1", borderRadius: 9, padding: "8px 10px", background: "#fff", font: "inherit", color: "#13231c" };
const primary = { minHeight: 42, border: 0, borderRadius: 9, padding: "8px 16px", color: "#fff", background: "#1f4e3d", fontWeight: 800, cursor: "pointer" };

function matches(item, dimension, value) {
  return (item.effective_attributes || []).some(attr => attr.dimension_type === dimension && String(attr.value_slug) === String(value));
}
function labelsFor(dimension) {
  return DIMENSIONS.find(([key]) => key === dimension)?.[1] || "Food information";
}
// Food classification is a single key that Menuply reviews; the other details are sets a restaurant can confirm as complete.
const PROPOSAL_ONLY = "food_classification";
function requestId() { return globalThis.crypto.randomUUID(); }

export default function OperatorFoodIntelligencePage() {
  const { selectedRestaurant } = useOperator();
  const restaurantId = selectedRestaurant?.id;
  // Opened from a Menu Worksheet row: ?restaurant=&item= keeps that restaurant and dish.
  const [linked] = useState(() => new URLSearchParams(window.location.search));
  useRouteRestaurantSync(linked.get("restaurant"));
  const [catalog, setCatalog] = useState([]);
  const [values, setValues] = useState([]);
  const [dimension, setDimension] = useState(DIMENSIONS[0][0]);
  const [value, setValue] = useState("");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("individual");
  const [itemId, setItemId] = useState(() => new URLSearchParams(window.location.search).get("item") || "");
  const [action, setAction] = useState("confirmed");
  const [priorValue, setPriorValue] = useState("");
  const [checked, setChecked] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    if (!restaurantId) { setCatalog([]); setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const response = await api.getRestaurantFoodIntelligence(restaurantId);
      setCatalog(response.items || []);
    } catch (err) { setError(err.message || "Unable to load your menu information."); }
    finally { setLoading(false); }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, [restaurantId]);
  useEffect(() => {
    let live = true;
    setValues([]); setValue("");
    if (!restaurantId || !dimension) return undefined;
    api.getRestaurantFoodIntelligenceValues(restaurantId, dimension).then(response => {
      if (!live) return;
      const list = response.values || [];
      setValues(list);
      setValue(current => list.some(row => String(row.value_slug) === String(current)) ? current : String(list[0]?.value_slug || ""));
    }).catch(err => { if (live) setError(err.message || "Approved food values could not be loaded."); });
    return () => { live = false; };
  }, [restaurantId, dimension]);

  const selectedItem = catalog.find(item => String(item.id) === String(itemId)) || null;
  const currentValues = selectedItem?.effective_attributes?.filter(attr => attr.dimension_type === dimension) || [];
  const visibleItems = useMemo(() => catalog.filter(item => `${item.name} ${item.section || ""}`.toLowerCase().includes(query.toLowerCase())), [catalog, query]);
  const currentlyAssigned = useMemo(() => new Set(catalog.filter(item => value && matches(item, dimension, value)).map(item => Number(item.id))), [catalog, dimension, value]);

  useEffect(() => {
    setChecked(new Set(currentlyAssigned));
  }, [currentlyAssigned]);

  async function saveIndividual(event) {
    event.preventDefault();
    if (!selectedItem || !value) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const result = await api.saveRestaurantFoodIntelligenceAssertion(restaurantId, {
        item_id: Number(selectedItem.id), dimension_type: dimension, value_slug: value,
        status: dimension === PROPOSAL_ONLY ? "added" : action, prior_value_slug: priorValue || null,
        request_id: requestId(),
      });
      setNotice(result?.held ? "Submitted for Menuply review. It will not change your listing until it is approved." : "Food information saved."); await refresh();
    } catch (err) { setError(err.message || "The update could not be saved."); }
    finally { setSaving(false); }
  }

  async function saveCompleteness(complete) {
    if (!selectedItem) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await api.saveRestaurantFoodIntelligenceAssertion(restaurantId, {
        item_id: Number(selectedItem.id), dimension_type: dimension, value_slug: "*",
        status: complete ? "complete" : "incomplete", request_id: requestId(),
      });
      setNotice(complete ? "Marked as the complete set for this dish." : "Reopened. More details can be added."); await refresh();
    } catch (err) { setError(err.message || "The update could not be saved."); }
    finally { setSaving(false); }
  }

  async function saveBulk(event) {
    event.preventDefault();
    if (!value) return;
    const changes = [];
    for (const item of catalog) {
      if (item.chain_menu_item_id && !item.chain_authorized_dimensions?.includes(dimension)) continue;
      const present = matches(item, dimension, value);
      const selected = checked.has(Number(item.id));
      if (selected) {
        const existing = item.effective_attributes?.find(attr => attr.dimension_type === dimension && String(attr.value_slug) === String(value));
        changes.push({ item_id: Number(item.id), status: existing ? "confirmed" : "added" });
      } else if (present) {
        const original = item.attributes?.find(attr => attr.dimension_type === dimension && String(attr.value_slug) === String(value));
        const restaurantConfirmed = original?.source === "restaurant_confirmed" || item.assertions?.some(a => a.dimension_type === dimension && String(a.value_slug) === String(value) && ["confirmed", "added", "corrected"].includes(a.status));
        changes.push({ item_id: Number(item.id), status: restaurantConfirmed ? "withdrawn" : "rejected_inference" });
      }
    }
    if (!changes.length) { setNotice("No menu items need an update."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const result = await api.saveRestaurantFoodIntelligenceBulk(restaurantId, { dimension_type: dimension, value_slug: value, changes, request_id: requestId() });
      setNotice(`${result.accepted} item${result.accepted === 1 ? "" : "s"} updated${result.rejected ? `; ${result.rejected} could not be updated` : ""}.`);
      if (result.rejected) setError(result.results.filter(row => !row.ok).map(row => row.error).join(" "));
      await refresh();
    } catch (err) { setError(err.message || "The updates could not be saved."); }
    finally { setSaving(false); }
  }

  const currentStatus = selectedItem?.assertions?.filter(row => row.dimension_type === dimension && String(row.value_slug) === String(value)).at(-1);
  const selectedItemAuthorized = !selectedItem?.chain_menu_item_id || selectedItem.chain_authorized_dimensions?.includes(dimension);
  const valueLabel = slug => values.find(row => String(row.value_slug) === String(slug))?.label || "Previously listed food detail";
  const statusText = status => ({ confirmed: "Confirmed by your restaurant", added: "Provided by your restaurant", corrected: "Corrected by your restaurant", rejected_inference: "Marked as not in this dish", withdrawn: "Restaurant confirmation withdrawn" }[status] || "");

  return <OperatorLayout title="Food Information">
    <main style={{ maxWidth: 1120, margin: "0 auto", display: "grid", gap: 16, paddingBottom: 30 }} data-testid="operator-food-intelligence">
      <section style={{ ...panel, background: "linear-gradient(120deg,#f3f8f5,#fff)" }}>
        <h1 style={{ margin: 0, fontSize: 24, color: "#173b2e" }}>Help people find the dishes they want</h1>
        <p style={{ color: "#52645b", lineHeight: 1.55, margin: "8px 0 0" }}>Confirm or add food details for your menu items. More complete information creates more opportunities for relevant food discovery. Your menu names, descriptions, prices and publication remain in Menu Worksheet.</p>
      </section>
      {error && <div role="alert" style={{ ...panel, borderColor: "#fecaca", color: "#991b1b", background: "#fff7f7" }}>{error}</div>}
      {notice && <div role="status" style={{ ...panel, borderColor: "#bbdfce", color: "#17613d", background: "#f3fbf6" }}>{notice}</div>}
      <section style={panel}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "end" }}>
          <label style={{ display: "grid", gap: 6, fontWeight: 700, color: "#294438" }}>Food detail
            <select aria-label="Food detail" value={dimension} onChange={event => setDimension(event.target.value)} style={field}>{DIMENSIONS.map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select>
          </label>
          <label style={{ display: "grid", gap: 6, fontWeight: 700, color: "#294438", minWidth: 220 }}>Approved value
            <select aria-label="Approved value" value={value} onChange={event => setValue(event.target.value)} style={{ ...field, minWidth: 220 }} disabled={!values.length}><option value="">Choose a value</option>{values.map(row => <option key={row.value_slug} value={row.value_slug}>{row.label}</option>)}</select>
          </label>
          <div style={{ display: "flex", gap: 6, marginLeft: "auto" }} role="group" aria-label="Management mode">
            <button type="button" aria-pressed={mode === "individual"} onClick={() => setMode("individual")} style={{ ...field, fontWeight: 750, background: mode === "individual" ? "#e8f2ec" : "#fff" }}>One item</button>
            <button type="button" aria-pressed={mode === "bulk"} disabled={dimension === PROPOSAL_ONLY} onClick={() => setMode("bulk")} style={{ ...field, fontWeight: 750, background: mode === "bulk" ? "#e8f2ec" : "#fff" }}>Several items</button>
          </div>
        </div>
        {!values.length && !loading && <p style={{ color: "#7c4a03", marginBottom: 0 }}>No approved values are available for this detail yet.</p>}
      </section>
      {mode === "individual" || dimension === PROPOSAL_ONLY ? <form onSubmit={saveIndividual} style={{ ...panel, display: "grid", gap: 14 }}>
        <label style={{ display: "grid", gap: 6, fontWeight: 700, color: "#294438" }}>Menu item
          <select aria-label="Menu item" value={itemId} onChange={event => { setItemId(event.target.value); setPriorValue(""); }} style={field}><option value="">Choose an item</option>{visibleItems.map(item => <option key={item.id} value={item.id}>{item.name}{item.section ? ` · ${item.section}` : ""}</option>)}</select>
        </label>
        {selectedItem && <>
          <div style={{ padding: 12, borderRadius: 9, background: "#f7f9f8", color: "#53645b" }}>
            <strong style={{ color: "#173b2e" }}>{labelsFor(dimension)} currently listed:</strong> {currentValues.length ? currentValues.map(row => valueLabel(row.value_slug)).join(", ") : "No information yet"}
            {currentValues.some(row => row.source === "inferred") && <div style={{ marginTop: 5 }}>Some information was inferred and needs your confirmation.</div>}
            {currentValues.some(row => row.source === "restaurant_confirmed") && <div style={{ marginTop: 5, color: "#17613d", fontWeight: 700 }}>Confirmed by your restaurant</div>}
            {selectedItem.assertions?.some(row => row.dimension_type === dimension && row.status === "rejected_inference") && <div style={{ marginTop: 5 }}>Your restaurant marked an inferred detail as not present.</div>}
            {!selectedItemAuthorized && <div style={{ marginTop: 5, color: "#8a5a00" }}>This chain menu item needs approval for your location before you can update it.</div>}
          </div>
          {dimension === PROPOSAL_ONLY && <div style={{ color: "#53645b" }}>
            {selectedItem.pending_classification ? "A classification you proposed is waiting for Menuply review." : "Propose a classification for this dish. Menuply reviews it before it is used."}
          </div>}
          <div style={{ display: dimension === PROPOSAL_ONLY ? "none" : "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12 }}>
            <label style={{ display: "grid", gap: 6, fontWeight: 700 }}>What should happen?
              <select aria-label="What should happen?" value={action} onChange={event => setAction(event.target.value)} style={field}>
                <option value="confirmed">Confirm this information</option><option value="added">Add missing information</option><option value="corrected">Correct an inferred value</option><option value="rejected_inference">Mark an inferred value as not in this dish</option><option value="withdrawn">Withdraw my previous confirmation</option>
              </select>
            </label>
            {action === "corrected" && <label style={{ display: "grid", gap: 6, fontWeight: 700 }}>Value being corrected
              <select aria-label="Value being corrected" value={priorValue} onChange={event => setPriorValue(event.target.value)} style={field}><option value="">Choose the inaccurate value</option>{currentValues.map(row => <option key={row.value_slug} value={row.value_slug}>{valueLabel(row.value_slug)}</option>)}</select>
            </label>}
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button type="submit" disabled={saving || !value || !selectedItemAuthorized || (action === "corrected" && (!priorValue || priorValue === value))} style={{ ...primary, opacity: saving ? 0.6 : 1 }}>{saving ? "Saving…" : "Save food information"}</button>
            {dimension !== PROPOSAL_ONLY && currentValues.some(row => row.source === "restaurant_confirmed") && (selectedItem.complete_dimensions?.includes(dimension)
              ? <button type="button" disabled={saving || !selectedItemAuthorized} onClick={() => saveCompleteness(false)} style={{ ...field, fontWeight: 750 }}>Reopen this set</button>
              : <button type="button" disabled={saving || !selectedItemAuthorized} onClick={() => saveCompleteness(true)} style={{ ...field, fontWeight: 750 }}>These are all of them</button>)}
            {selectedItem.complete_dimensions?.includes(dimension) && <span style={{ color: "#17613d", fontWeight: 700, fontSize: 13 }}>Complete set confirmed</span>}
            {currentStatus && <span style={{ color: "#52645b", fontSize: 13 }}>{statusText(currentStatus.status)}</span>}
          </div>
        </>}
      </form> : <form onSubmit={saveBulk} style={{ ...panel, display: "grid", gap: 12 }}>
        <div><strong style={{ color: "#173b2e" }}>Select every item that has this detail.</strong><div style={{ color: "#66756e", fontSize: 13, marginTop: 4 }}>Items already carrying this value are selected. Saving adds or confirms checked items and removes or withdraws unchecked assignments.</div></div>
        <label style={{ display: "grid", gap: 6, maxWidth: 340, fontWeight: 700 }}>Find menu items<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search your menu" style={field} /></label>
        {loading ? <p>Loading your menu…</p> : <div style={{ maxHeight: 440, overflow: "auto", border: "1px solid #e4e9f0", borderRadius: 10 }}>
          {visibleItems.map(item => {
            const assigned = matches(item, dimension, value);
            const machine = item.effective_attributes?.some(attr => attr.dimension_type === dimension && String(attr.value_slug) === String(value) && attr.source === "inferred");
            const canEdit = !item.chain_menu_item_id || item.chain_authorized_dimensions?.includes(dimension);
            return <label key={item.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 14px", borderBottom: "1px solid #edf0f2", cursor: "pointer" }}>
              <input type="checkbox" disabled={!canEdit} checked={checked.has(Number(item.id))} onChange={event => setChecked(old => { const next = new Set(old); event.target.checked ? next.add(Number(item.id)) : next.delete(Number(item.id)); return next; })} />
              <span style={{ flex: 1 }}><strong>{item.name}</strong>{item.section && <span style={{ color: "#75827c" }}> · {item.section}</span>}</span>
              {assigned && <small style={{ color: machine ? "#996600" : "#17613d", fontWeight: 700 }}>{machine ? "Inferred · confirm" : "Restaurant confirmed"}</small>}
              {!canEdit && <small style={{ color: "#8a5a00", fontWeight: 700 }}>Waiting for chain authorization</small>}
            </label>;
          })}
          {!visibleItems.length && <p style={{ padding: 16, color: "#66756e" }}>No matching menu items.</p>}
        </div>}
        <button type="submit" disabled={saving || !value || loading} style={{ ...primary, justifySelf: "start", opacity: saving ? 0.6 : 1 }}>{saving ? "Saving…" : `Save for ${checked.size} selected`}</button>
      </form>}
      <p style={{ color: "#68766f", fontSize: 12, lineHeight: 1.5, margin: 0 }}>Your food information is shown as supplied by your restaurant. It is not labeled as independently verified. Unsupported values and chain-managed items may be unavailable for editing.</p>
    </main>
  </OperatorLayout>;
}
