/**
 * 2026-12-06 (Menu Cleanup): Owner → Menu cleanup. Find recurring unwanted text in menu item names ("IN:"),
 * preview exactly what changes, confirm, keep approved rules, undo a correction. Only item names change.
 * Every change is a CK proposal on the server; Menubot only suggests new rules here, it never approves them.
 */
import { useCallback, useEffect, useState } from "react";
import OwnerLayout, { PageCard } from "./OwnerLayout.jsx";
import * as api from "../../lib/ownerMenuCleanupApi.js";
import { useActiveRestaurant } from "./OwnerRestaurantContextHeader.jsx";
import { useOwner } from "../../context/OwnerContext.jsx";
import { setActiveRestaurant, setScreenRestaurant } from "../../lib/ownerRestaurantContext.js";

const button = { border: "1px solid #111827", borderRadius: 8, padding: "10px 16px", fontSize: 16, fontWeight: 600, cursor: "pointer", background: "#111827", color: "#fff" };
const quiet = { ...button, background: "#fff", color: "#111827" };
const field = { fontSize: 16, padding: 9, borderRadius: 8, border: "1px solid #9ca3af" };
const cell = { padding: "6px 10px", borderBottom: "1px solid #e5e7eb", textAlign: "left", fontSize: 15, verticalAlign: "top" };
const REASONS = { empty_name: "would leave an empty name", would_duplicate: "would match another dish on the same menu", bad_rule: "rule not valid" };

export default function OwnerMenuCleanup() {
  const [pattern, setPattern] = useState("IN:");
  const [mode, setMode] = useState("prefix");
  const [action, setAction] = useState("remove");
  const [replacement, setReplacement] = useState("");
  const [scopeAll, setScopeAll] = useState(false);
  const [restaurant, setRestaurant] = useState(null);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState([]);
  const [plan, setPlan] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [rules, setRules] = useState([]);
  const [runs, setRuns] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);

  const rule = { pattern, mode, action, ...(action === "replace" ? { replacement } : {}) };
  const restaurantId = scopeAll ? api.ALL_RESTAURANTS : restaurant?.id || null;
  const scopeReady = scopeAll || Boolean(restaurant);

  const reload = useCallback(async () => {
    const [r, u, s] = await Promise.all([api.listRules(), api.listRuns(), api.getSuggestions().catch(() => ({ suggestions: [] }))]);
    setRules(r.rules || []);
    setRuns(u.runs || []);
    setSuggestions(s.suggestions || []);
  }, []);
  useEffect(() => { reload().catch((e) => setMessage(e.message)); }, [reload]);

  const run = async (fn) => {
    setBusy(true);
    setMessage("");
    try { await fn(); } catch (e) { setMessage(e.message); } finally { setBusy(false); }
  };
  const changed = () => { setPlan(null); setConfirming(false); };
  const loadRule = (r) => {
    setPattern(r.pattern); setMode(r.mode); setAction(r.action); setReplacement(r.replacement || ""); changed();
  };

  // R-026: "One restaurant" starts on the active restaurant. "All restaurants" is only ever chosen by hand.
  const { owner } = useOwner();
  const active = useActiveRestaurant();
  useEffect(() => {
    setRestaurant(active ? { id: active.id, name: active.name || `Restaurant #${active.id}`, city: active.city, state: active.state } : null);
    setPlan(null); setConfirming(false); setEditing(null);
  }, [active?.id, active?.name]);
  useEffect(() => {
    setScreenRestaurant(scopeAll ? null : restaurant?.id);
    return () => setScreenRestaurant(null);
  }, [scopeAll, restaurant?.id]);
  const confirmAll = (what) => !scopeAll || window.confirm(`${what} for ALL restaurants?`);

  return (
    <OwnerLayout title="Menu cleanup">
      <PageCard>
        <p style={{ fontSize: 16, marginTop: 0 }}>Remove or replace recurring text in menu item names. Only the name changes; prices, descriptions, ids and classifications stay as they are. Nothing happens until you preview and confirm.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <label>Text <input aria-label="Text to find" value={pattern} onChange={(e) => { setPattern(e.target.value); changed(); }} style={{ ...field, width: 150 }} /></label>
          <label>Where <select aria-label="Where in the name" value={mode} onChange={(e) => { setMode(e.target.value); changed(); }} style={field}>
            <option value="prefix">Start of name</option><option value="suffix">End of name</option><option value="anywhere">Anywhere in name</option>
          </select></label>
          <label>Do <select aria-label="Remove or replace" value={action} onChange={(e) => { setAction(e.target.value); changed(); }} style={field}>
            <option value="remove">Remove it</option><option value="replace">Replace it with</option>
          </select></label>
          {action === "replace" ? <input aria-label="Replacement text" value={replacement} onChange={(e) => { setReplacement(e.target.value); changed(); }} style={{ ...field, width: 150 }} /> : null}
        </div>
        <p style={{ fontSize: 14, color: "#4b5563" }}>Capitals don't matter, and spacing variations match ("IN:" also finds "IN :").</p>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
          <label><input type="radio" checked={!scopeAll} onChange={() => { setScopeAll(false); changed(); }} /> One restaurant</label>
          <label><input type="radio" checked={scopeAll} onChange={() => { setScopeAll(true); changed(); }} /> All restaurants</label>
          {!scopeAll ? (
            <>
              <input aria-label="Find restaurant" placeholder="Restaurant name or id" value={query} onChange={(e) => setQuery(e.target.value)} style={{ ...field, width: 220 }} />
              <button type="button" style={quiet} disabled={busy || query.trim().length < 2} onClick={() => run(async () => setFound((await api.searchRestaurants(query.trim())).restaurants || []))}>Find</button>
              {restaurant ? <strong style={{ fontSize: 16 }}>{restaurant.name}{restaurant.city ? ` · ${restaurant.city}` : ""} (#{restaurant.id})</strong> : null}
            </>
          ) : null}
        </div>
        {!scopeAll && found.length && !restaurant ? (
          <div style={{ marginTop: 8 }}>
            {found.slice(0, 8).map((r) => (
              <button key={r.id} type="button" style={{ ...quiet, margin: "0 8px 8px 0", fontWeight: 500 }} onClick={() => { setRestaurant(r); setActiveRestaurant(r, owner?.id); setFound([]); changed(); }}>{r.name} · {r.city || ""}{r.state ? `, ${r.state}` : ""} (#{r.id})</button>
            ))}
          </div>
        ) : null}
        {restaurant && !scopeAll ? <button type="button" style={{ ...quiet, marginTop: 8 }} onClick={() => { setRestaurant(null); changed(); }}>Change restaurant</button> : null}

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
          <button type="button" style={button} disabled={busy || !scopeReady} onClick={() => run(async () => { setConfirming(false); setPlan(await api.previewCleanup(rule, restaurantId)); })}>1. Preview</button>
          {plan?.will_change ? <button type="button" style={button} disabled={busy || confirming} onClick={() => setConfirming(true)}>2. Apply to {plan.will_change} names</button> : null}
          <button type="button" style={quiet} disabled={busy || !scopeReady} onClick={() => confirmAll("Save this permanent rule") && run(async () => {
            await api.saveRule(rule, restaurantId);
            setMessage("Saved as a permanent rule. Menubot applies it to new menus before publishing."); await reload();
          })}>Save as permanent rule</button>
        </div>
        {confirming && plan ? (
          <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 16 }}>{scopeAll ? "ALL RESTAURANTS: " : ""}Change {plan.will_change} names in {plan.restaurants} restaurant{plan.restaurants === 1 ? "" : "s"}? You can undo it.</span>
            <button type="button" style={button} disabled={busy} onClick={() => run(async () => {
              setConfirming(false);
              const out = await api.applyCleanup(rule, restaurantId, plan.will_change);
              setMessage(`Done. Changed ${out.changed} names in ${out.restaurants} restaurants${out.blocked ? `; ${out.blocked} left alone` : ""}.`);
              setPlan(null); await reload();
            })}>Yes, apply</button>
            <button type="button" style={quiet} disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        ) : null}
        {message ? <p role="status" style={{ fontSize: 17, fontWeight: 600, border: "1px solid #111827", borderRadius: 8, padding: "10px 14px", marginTop: 12 }}>{message}</p> : null}

        {plan ? (
          <div style={{ overflowX: "auto", marginTop: 12 }}>
            <p style={{ fontSize: 16 }}>{plan.will_change} names would change in {plan.restaurants} restaurants{plan.blocked ? `; ${plan.blocked} will be left alone` : ""}{plan.truncated ? " (too many to run at once; narrow it to one restaurant)" : ""}.</p>
            {plan.per_restaurant.length > 1 ? <p style={{ fontSize: 14, color: "#4b5563" }}>{plan.per_restaurant.slice(0, 8).map((r) => `${r.restaurant_name || `#${r.restaurant_id}`}: ${r.count}`).join(" · ")}{plan.per_restaurant.length > 8 ? " · …" : ""}</p> : null}
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead><tr>{["Restaurant", "Before", "After"].map((h) => <th key={h} style={cell}>{h}</th>)}</tr></thead>
              <tbody>
                {plan.items.map((i) => <tr key={i.id}><td style={cell}>{i.restaurant_name || `#${i.restaurant_id}`}</td><td style={cell}>{i.before}</td><td style={{ ...cell, fontWeight: 600 }}>{i.after}</td></tr>)}
                {plan.blocked_items.map((i) => <tr key={`b${i.id}`} style={{ color: "#6b7280" }}><td style={cell}>{i.restaurant_name || `#${i.restaurant_id}`}</td><td style={cell}>{i.before}</td><td style={cell}>left alone: {REASONS[i.reason] || i.reason}</td></tr>)}
              </tbody>
            </table>
          </div>
        ) : null}
      </PageCard>

      {suggestions.length ? (
        <PageCard>
          <h3 style={{ marginTop: 0 }}>Menubot and the database suggest</h3>
          <p style={{ fontSize: 14, color: "#4b5563" }}>Text that repeats at the start of names. Nothing is applied until you choose it, preview it and confirm.</p>
          {suggestions.map((s) => (
            <div key={s.pattern} style={{ display: "flex", gap: 12, alignItems: "center", padding: "6px 0", fontSize: 15, flexWrap: "wrap" }}>
              <strong>{s.pattern}</strong><span>{s.items} names in {s.restaurants} restaurants · e.g. “{s.examples[0]?.before}” → “{s.examples[0]?.after}”</span>
              <button type="button" style={quiet} onClick={() => loadRule(s)}>Use this</button>
            </div>
          ))}
        </PageCard>
      ) : null}

      <PageCard>
        <h3 style={{ marginTop: 0 }}>Permanent rules</h3>
        {rules.length ? (
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr>{["On", "Rule", "Applies to", "Names fixed", ""].map((h) => <th key={h} style={cell}>{h}</th>)}</tr></thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td style={cell}><input type="checkbox" aria-label={`Rule ${r.id} enabled`} checked={r.enabled} disabled={busy} onChange={(e) => {
                    const on = e.target.checked;
                    const everywhere = on && !r.restaurant_id;
                    if (everywhere && !window.confirm("Switch this rule on for ALL restaurants?")) return;
                    run(async () => { await api.setRuleEnabled(r.id, on, everywhere); await reload(); });
                  }} /></td>
                  <td style={cell}>{r.action === "remove" ? "Remove" : `Replace with “${r.replacement}”:`} “{r.pattern}” ({r.mode === "prefix" ? "start" : r.mode === "suffix" ? "end" : "anywhere"})</td>
                  <td style={cell}>{r.restaurant_id ? r.restaurant_name || `#${r.restaurant_id}` : "All restaurants"}</td>
                  <td style={cell}>{r.items_corrected}</td>
                  <td style={cell}>
                    <button type="button" style={quiet} disabled={busy} onClick={() => { loadRule(r); setEditing(r.id); setScopeAll(!r.restaurant_id); if (r.restaurant_id) setRestaurant({ id: r.restaurant_id, name: r.restaurant_name || `#${r.restaurant_id}` }); }}>Edit</button>{" "}
                    <button type="button" style={quiet} disabled={busy} onClick={() => { if (window.confirm("Delete this rule? Names already corrected stay as they are.")) run(async () => { await api.deleteRule(r.id); await reload(); }); }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p style={{ fontSize: 15 }}>No rules yet. Menubot applies enabled rules to new menus before they publish, and reports what it fixed.</p>}
        {editing ? (
          <div style={{ marginTop: 10 }}>
            <span style={{ fontSize: 15 }}>Editing rule #{editing} with the values above.</span>{" "}
            <button type="button" style={button} disabled={busy || !scopeReady} onClick={() => confirmAll("Save this rule") && run(async () => { await api.updateRule(editing, rule, restaurantId, true); setEditing(null); setMessage("Rule updated."); await reload(); })}>Save changes</button>{" "}
            <button type="button" style={quiet} onClick={() => setEditing(null)}>Cancel</button>
          </div>
        ) : null}
      </PageCard>

      <PageCard>
        <h3 style={{ marginTop: 0 }}>Past corrections</h3>
        {runs.length ? runs.map((r) => (
          <div key={r.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "6px 0", fontSize: 15, flexWrap: "wrap" }}>
            <span>{new Date(r.created_at).toLocaleString()} · “{r.rule?.pattern}” · {r.changed_count} names · {r.kind === "rule_run" ? "rule" : "one-time"} · {r.status}</span>
            <button type="button" style={quiet} onClick={() => run(async () => setDetail({ id: r.id, rows: (await api.listRunChanges(r.id)).changes }))}>Details</button>
            {r.status === "applied" ? <button type="button" style={quiet} disabled={busy} onClick={() => { if (window.confirm("Put the original names back? Names edited since stay as they are.")) run(async () => { const out = await api.undoRun(r.id); setMessage(`Restored ${out.restored} names${out.skipped_edited_since ? `; ${out.skipped_edited_since} were edited since and stay as they are` : ""}.`); await reload(); }); }}>Undo</button> : null}
          </div>
        )) : <p style={{ fontSize: 15 }}>None yet.</p>}
        {detail ? (
          <div style={{ overflowX: "auto", marginTop: 8 }}>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead><tr>{["Restaurant", "Original", "Corrected"].map((h) => <th key={h} style={cell}>{h}</th>)}</tr></thead>
              <tbody>{detail.rows.map((c) => <tr key={c.id}><td style={cell}>{c.restaurant_name || `#${c.restaurant_id}`}</td><td style={cell}>{c.before_name}</td><td style={cell}>{c.after_name}{c.undone_at ? " (undone)" : ""}</td></tr>)}</tbody>
            </table>
            <button type="button" style={quiet} onClick={() => setDetail(null)}>Close</button>
          </div>
        ) : null}
      </PageCard>
    </OwnerLayout>
  );
}
