import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { OWNER_COLORS, PageCard, SectionTitle } from "../OwnerLayout.jsx";
import { fiApi } from "../../../lib/ownerFoodIntelligenceApi.js";
import { Banner, Btn, Loading, Tag, inputStyle, labelStyle, linkStyle, useLoad, when } from "./fiUi.jsx";

/**
 * 2026-11-28 (plan 81): Owner → Food Intelligence → Food Ontology, concept first.
 *
 *   By concept (default)  Chicken → its parts and kinds → every food type that is chicken (direct, inherited down the
 *                         key tree, or through a narrower concept) → the full knowledge record → its dishes in MIMS.
 *   By food form          food types grouped by their governed food-form facets (2026-12-23), same knowledge panel.
 *   Gaps                  missing knowledge as assignments: Andre picks items and assigns them to Agent 000, whose
 *                         findings are CK proposals (held for him). Nothing here writes knowledge directly.
 *
 * Reads GET /food_ontology/concepts, /concepts/:id, /keys/:key/knowledge, /gaps (one ontology graph, read-only).
 * Every change is POST /food_ontology/proposals → CK holds it → Andre decides in Proposals.
 * Menu items and their exceptions stay in MIMS (/owner/menu-items); this page never edits a dish.
 */

const BASE = "/owner/food-intelligence";
const C = OWNER_COLORS;
const errText = (e) => (e ? e.message || String(e) : "");
const RELATION_LABEL = {
  primary_protein: "Protein",
  foundational_concept: "Foundational concept",
  food_form: "Food form",
  preparation_method: "Preparation",
  ingredient: "Named ingredient",
};
const HOW = {
  direct: ["Direct", "info"],
  inherited: ["Inherited", "neutral"],
  via_narrower: ["Through a narrower concept", "neutral"],
};
const POLICY_TEXT = {
  refine: "inherited down the tree; a narrower one below replaces it",
  replace: "inherited; the nearest own value replaces it",
  nearest: "the nearest key's rule applies",
  accumulate: "adds up down the tree",
  none: "not inherited",
};
const MIMS = (params) => `/owner/menu-items?${new URLSearchParams({ metro_id: "all", ...params }).toString()}`;

function Row({ children, onClick, active }) {
  return (
    <button type="button" onClick={onClick} style={{ display: "block", width: "100%", textAlign: "left", background: active ? C.accentSoft : "transparent",
      border: "none", borderBottom: `1px solid ${C.line}`, padding: "8px 10px", cursor: "pointer", fontSize: 13, color: C.ink }}>
      {children}
    </button>
  );
}

function Section({ title, children, note }) {
  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>{title}{note ? <span style={{ fontWeight: 400, color: C.muted }}> · {note}</span> : null}</div>
      {children}
    </div>
  );
}

const Muted = ({ children }) => <div style={{ fontSize: 13, color: C.muted }}>{children}</div>;

// ---------------------------------------------------------------------------------------------
// Proposals from this page: always a CK hold for Andre, never a direct write.
// ---------------------------------------------------------------------------------------------

function useProposal(onDone) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function send(body) {
    setBusy(true);
    setMsg(null);
    try {
      const out = await fiApi.ontologyPropose(body);
      const r = out.result || {};
      if (r.decision === "hold") { setMsg({ tone: "ok", text: `Sent to CK. It waits for your approval in Proposals (hold #${r.hold_id}).` }); onDone?.(); }
      else setMsg({ tone: "error", text: `CK refused it, nothing was filed: ${(r.reasons || []).map((x) => x.message).join(" ")}` });
    } catch (e) {
      setMsg({ tone: "error", text: errText(e) });
    } finally {
      setBusy(false);
    }
  }
  return { busy, msg, send };
}

function DefinitionForm({ k, onDone }) {
  const [text, setText] = useState(k.definition.text || "");
  const [traits, setTraits] = useState((k.definition.distinguishing_traits || []).join("; "));
  const [excl, setExcl] = useState((k.definition.exclusions || []).join("; "));
  const [ex, setEx] = useState((k.definition.examples || []).join("; "));
  const p = useProposal(onDone);
  const list = (s) => String(s).split(";").map((x) => x.trim()).filter(Boolean);
  return (
    <div>
      <label style={labelStyle}>Definition</label>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} style={{ ...inputStyle, width: "100%" }} aria-label="Definition" />
      <label style={labelStyle}>What sets it apart (separate with ;)</label>
      <input value={traits} onChange={(e) => setTraits(e.target.value)} style={{ ...inputStyle, width: "100%" }} aria-label="Traits" />
      <label style={labelStyle}>Not this (separate with ;)</label>
      <input value={excl} onChange={(e) => setExcl(e.target.value)} style={{ ...inputStyle, width: "100%" }} aria-label="Exclusions" />
      <label style={labelStyle}>Examples (separate with ;)</label>
      <input value={ex} onChange={(e) => setEx(e.target.value)} style={{ ...inputStyle, width: "100%" }} aria-label="Examples" />
      <div style={{ marginTop: 8 }}>
        <Btn kind="primary" disabled={p.busy} onClick={() => p.send({ kind: "key_definition", action: "edit", target_id: k.key, fields: {
          product_key: k.key, definition: text.trim(), distinguishing_traits: list(traits), exclusions: list(excl), examples: list(ex), expected_record_version: k.record_version } })}>
          {p.busy ? "Checking with CK…" : "Propose definition"}
        </Btn>
      </div>
      {p.msg ? <Banner tone={p.msg.tone}>{p.msg.text}</Banner> : null}
    </div>
  );
}

function RelationshipForm({ k, onDone }) {
  const [type, setType] = useState("primary_protein");
  const [target, setTarget] = useState("");
  const p = useProposal(onDone);
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
      <label style={{ fontSize: 12 }}>Kind<br />
        <select value={type} onChange={(e) => setType(e.target.value)} style={inputStyle} aria-label="Relationship kind">
          {Object.entries(RELATION_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label style={{ fontSize: 12 }}>Concept or facet id<br />
        <input value={target} onChange={(e) => setTarget(e.target.value.trim())} placeholder="chicken, form:sandwich, prep:fried" style={inputStyle} aria-label="Target" />
      </label>
      <Btn disabled={p.busy || !target} onClick={() => p.send({ kind: "key_relationship", fields: { product_key: k.key, relation_type: type, target_id: target } })}>Propose</Btn>
      {p.msg ? <div style={{ width: "100%" }}><Banner tone={p.msg.tone}>{p.msg.text}</Banner></div> : null}
    </div>
  );
}

function NameForm({ k, onDone }) {
  const [text, setText] = useState("");
  const [locale, setLocale] = useState("");
  const p = useProposal(onDone);
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
      <label style={{ fontSize: 12 }}>Other name<br /><input value={text} onChange={(e) => setText(e.target.value)} style={inputStyle} aria-label="Other name" /></label>
      <label style={{ fontSize: 12 }}>Language (blank = English)<br /><input value={locale} onChange={(e) => setLocale(e.target.value.trim())} placeholder="es" style={{ ...inputStyle, width: 70 }} aria-label="Language code" /></label>
      <Btn disabled={p.busy || !text.trim()} onClick={() => p.send({ kind: "ontology_alias", fields: { product_key: k.key, alias_text: text.trim(), alias_kind: locale ? "foreign_name" : "alias", ...(locale ? { locale } : {}) } })}>Propose</Btn>
      {p.msg ? <div style={{ width: "100%" }}><Banner tone={p.msg.tone}>{p.msg.text}</Banner></div> : null}
    </div>
  );
}

function PartForm({ concept, onDone }) {
  const [name, setName] = useState("");
  const p = useProposal(onDone);
  const id = `${concept.id}_${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`;
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
      <label style={{ fontSize: 12 }}>Part of {concept.name}<br /><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Breast, Thigh, Wing" style={inputStyle} aria-label="Part name" /></label>
      <Btn disabled={p.busy || !name.trim()} onClick={() => p.send({ kind: "food_concept", fields: { canonical_ingredient_id: id, canonical_name: `${concept.name} ${name.trim()}`,
        parent_ingredient_id: concept.id, ingredient_family: concept.family, node_level: "variant", part_of: true } })}>Propose part</Btn>
      {p.msg ? <div style={{ width: "100%" }}><Banner tone={p.msg.tone}>{p.msg.text}</Banner></div> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Agent 000 assignment from a gap list
// ---------------------------------------------------------------------------------------------

function AssignButton({ gapType, items, label = "Assign to Agent 000", onDone }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  if (!gapType || !items.length) return null;
  async function go() {
    setBusy(true);
    setMsg(null);
    try {
      const out = await fiApi.ontologyAssignGaps({ gap_type: gapType, items });
      setMsg({ tone: "ok", text: `Assigned (#${out.assignment?.id}). Agent 000 investigates each item; what it finds goes to CK and waits for you in Proposals.` });
      onDone?.();
    } catch (e) {
      setMsg({ tone: "error", text: errText(e) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <span>
      <Btn small disabled={busy} onClick={go}>{busy ? "Assigning…" : `${label} (${items.length})`}</Btn>
      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------
// One food type: the full knowledge record
// ---------------------------------------------------------------------------------------------

function StatusTag({ r }) {
  if (r.status === "direct") return <Tag tone="info">Direct</Tag>;
  return <Tag>Inherited from {r.from_label || r.from_key}</Tag>;
}

function RecordList({ section, render, empty = "None yet." }) {
  if (!section?.active?.length && !section?.overridden?.length) return <Muted>{empty}</Muted>;
  return (
    <div style={{ fontSize: 13, lineHeight: 1.7 }}>
      {section.active.map((r, i) => <div key={`a${i}`}>{render(r)} {r.from_label ? <Tag>Inherited from {r.from_label}</Tag> : <Tag tone="info">Direct</Tag>}</div>)}
      {section.overridden.map((r, i) => <div key={`o${i}`} style={{ color: C.muted, textDecoration: "line-through" }}>{render(r)} <span style={{ textDecoration: "none" }}>(overridden, from {r.from_label || r.from_key})</span></div>)}
    </div>
  );
}

export function KeyKnowledge({ keyId, onOpenKey, onOpenConcept }) {
  const k = useLoad(() => fiApi.ontologyKeyKnowledge(keyId), [keyId]);
  const [form, setForm] = useState(null);
  if (k.loading && !k.data) return <Loading />;
  if (k.error) return <Banner tone="error">{errText(k.error)}</Banner>;
  const d = k.data;
  const rel = d.relationships;
  const done = () => k.reload();
  const formBtn = (name, label) => <Btn small kind={form === name ? "primary" : "plain"} onClick={() => setForm(form === name ? null : name)}>{label}</Btn>;
  return (
    <div>
      <div style={{ fontSize: 12, color: C.muted }}>
        {d.path.filter((p) => p.key !== d.key).map((p) => <span key={p.key}><button type="button" style={{ ...linkStyle, background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 12 }} onClick={() => onOpenKey(p.key)}>{p.label}</button> › </span>)}
      </div>
      <div style={{ fontWeight: 700, fontSize: 16, margin: "4px 0" }}>{d.label} <span style={{ fontWeight: 400, color: C.muted, fontSize: 12 }}>key {d.key} · level {d.level}</span></div>

      <Section title="Definition">
        {d.definition.text ? (
          <div style={{ fontSize: 13, lineHeight: 1.6 }}>
            <div>{d.definition.text}</div>
            {d.definition.distinguishing_traits.length ? <div><strong>Sets it apart:</strong> {d.definition.distinguishing_traits.join("; ")}</div> : null}
            {d.definition.exclusions.length ? <div><strong>Not this:</strong> {d.definition.exclusions.join("; ")}</div> : null}
            {d.definition.examples.length ? <div><strong>Examples:</strong> {d.definition.examples.join("; ")}</div> : null}
          </div>
        ) : <Muted>No definition yet. Definitions are never inherited.</Muted>}
      </Section>

      <Section title="What it is" note="relationships">
        {Object.keys(rel.active).length ? Object.entries(rel.active).map(([type, rows]) => (
          <div key={type} style={{ fontSize: 13, marginBottom: 4 }}>
            <span style={{ color: C.muted }}>{RELATION_LABEL[type] || type}:</span>{" "}
            {rows.map((r, i) => (
              <span key={i} style={{ marginRight: 10 }}>
                {type === "food_form" || type === "preparation_method" ? <strong>{r.label || r.target_id}</strong>
                  : <button type="button" style={{ ...linkStyle, background: "none", border: "none", padding: 0, cursor: "pointer" }} onClick={() => onOpenConcept(r.target_id)}>{r.label || r.target_id}</button>}{" "}
                <StatusTag r={r} />
              </span>
            ))}
          </div>
        )) : <Muted>No relationships yet, here or above it.</Muted>}
        {rel.overridden.length ? (
          <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>
            Overridden here: {rel.overridden.map((r, i) => <span key={i}>{r.label || r.target_id} (from {r.from_label || r.from_key}, replaced by {r.by?.label || r.by?.target_id}){i < rel.overridden.length - 1 ? "; " : ""}</span>)}
          </div>
        ) : null}
        {rel.not_inherited_from_ancestors.length ? (
          <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>
            Not inherited (belongs only to the key that names it): {rel.not_inherited_from_ancestors.map((r) => `${r.label || r.target_id} on ${r.on_label}`).join("; ")}
          </div>
        ) : null}
      </Section>

      <Section title="Other names">
        {d.names.length ? <div style={{ fontSize: 13 }}>{d.names.map((n) => `${n.text}${n.locale ? ` (${n.locale})` : ""}`).join(" · ")}</div> : <Muted>None yet.</Muted>}
      </Section>
      <Section title="Mealtime" note={POLICY_TEXT[d.inheritance_policy.meal_eligibility]}>
        <RecordList section={d.mealtime} render={(r) => (r.meals || []).join(", ")} />
      </Section>
      <Section title="Origin" note={POLICY_TEXT[d.inheritance_policy.key_origin]}>
        <RecordList section={d.origins} render={(r) => `${String(r.association_type || "").replace(/_/g, " ")} ${r.cuisine_slug || ""}${r.region ? ` (${r.region})` : ""}`} />
      </Section>
      <Section title="Ingredient groups" note={POLICY_TEXT[d.inheritance_policy.ingredient_group]}>
        <RecordList section={d.ingredient_groups} render={(r) => `${r.necessity || ""} ${r.label || r.group_code}`} />
      </Section>
      <Section title="Components" note={POLICY_TEXT[d.inheritance_policy.key_component]}>
        <RecordList section={d.components} render={(r) => `${r.role || ""} ${r.component_concept_id || (r.component_key ? `key ${r.component_key}` : "")}`} />
      </Section>
      <Section title="How it's made" note={POLICY_TEXT[d.inheritance_policy.key_process_steps]}>
        <RecordList section={d.process_steps} render={(r) => (r.steps || []).map((s) => s.process_facet_id).join(" → ")} />
      </Section>

      {d.children.length ? (
        <Section title="Narrower food types">
          <div style={{ fontSize: 13, lineHeight: 1.8 }}>
            {d.children.map((c) => <button key={c.key} type="button" style={{ ...linkStyle, background: "none", border: "none", padding: 0, marginRight: 12, cursor: "pointer" }} onClick={() => onOpenKey(c.key)}>{c.label}</button>)}
          </div>
        </Section>
      ) : null}

      <Section title="Dishes" note="menu items live in MIMS">
        <div style={{ fontSize: 13 }}>
          {d.dishes.approved.toLocaleString()} approved dish{d.dishes.approved === 1 ? "" : "es"} on this food type and below{" "}
          <Link style={{ color: C.accent, fontWeight: 600 }} to={MIMS({ food_key: String(d.key) })}>Open in MIMS ›</Link>
        </div>
        {(d.dish_samples || []).slice(0, 8).map((s) => (
          <div key={`${s.item_schema}${s.menu_item_id}`} style={{ fontSize: 12 }}>
            <Link style={linkStyle} to={MIMS({ food_key: String(d.key), item: String(s.menu_item_id) })}>{s.item_name}</Link> <span style={{ color: C.muted }}>· {s.restaurant_name}</span>
          </div>
        ))}
      </Section>

      <Section title="Propose a change" note="CK holds it for your approval">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          {formBtn("definition", d.definition.text ? "Edit definition" : "Add definition")}
          {formBtn("relationship", "Add relationship")}
          {formBtn("name", "Add other name")}
        </div>
        {form === "definition" ? <DefinitionForm k={d} onDone={done} /> : null}
        {form === "relationship" ? <RelationshipForm k={d} onDone={done} /> : null}
        {form === "name" ? <NameForm k={d} onDone={done} /> : null}
      </Section>

      {d.open_proposals.length ? (
        <Section title="Waiting for you">
          {d.open_proposals.map((h) => <div key={h.hold_id} style={{ fontSize: 13 }}>#{h.hold_id} · {h.kind.replace(/_/g, " ")} {h.action}</div>)}
          <Link style={{ color: C.accent, fontSize: 13, fontWeight: 600 }} to={`${BASE}/food_ontology/proposals`}>Review in Proposals ›</Link>
        </Section>
      ) : null}
      {d.history.length ? (
        <Section title="History">
          {d.history.slice(0, 10).map((h) => <div key={`${h.record_table}${h.id}`} style={{ fontSize: 12, color: C.muted }}>{when(h.created_at)} · {h.action} {h.record_table} · {h.proposer} (CK #{h.ck_decision_id})</div>)}
        </Section>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// By concept
// ---------------------------------------------------------------------------------------------

function ConceptList({ data, selected, onSelect }) {
  const [text, setText] = useState("");
  const byId = useMemo(() => new Map((data?.concepts || []).map((c) => [c.id, c])), [data]);
  const rows = useMemo(() => {
    const out = [];
    const walk = (id, depth) => {
      const c = byId.get(id);
      if (!c) return;
      out.push({ c, depth });
      for (const ch of c.children || []) walk(ch, depth + 1);
    };
    for (const r of data?.roots || []) walk(r, 0);
    return out;
  }, [data, byId]);
  const t = text.trim().toLowerCase();
  const shown = t ? rows.filter((r) => r.c.name.toLowerCase().includes(t) || r.c.id.includes(t)) : rows;
  return (
    <PageCard style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ padding: 10 }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a concept (chicken, rice…)" style={{ ...inputStyle, width: "100%" }} aria-label="Find a concept" />
      </div>
      <div style={{ maxHeight: "min(640px, 45vh)", overflowY: "auto" }}>
        {shown.map(({ c, depth }) => (
          <Row key={c.id} active={selected === c.id} onClick={() => onSelect(c.id)}>
            <span style={{ paddingLeft: t ? 0 : depth * 14 }}>{c.role === "part" ? "◦ " : ""}<strong style={{ fontWeight: depth ? 500 : 700 }}>{c.name}</strong></span>
            <span style={{ float: "right", color: C.muted, fontSize: 12 }}>{c.food_types ? `${c.food_types} food types` : "no food types"}{c.open_proposals ? ` · ${c.open_proposals} waiting` : ""}</span>
          </Row>
        ))}
        {!shown.length ? <div style={{ padding: 12 }}><Muted>No concept matches.</Muted></div> : null}
      </div>
    </PageCard>
  );
}

function ConceptChips({ title, items, onSelect, empty }) {
  return (
    <Section title={title}>
      {items.length ? (
        <div style={{ fontSize: 13, lineHeight: 1.8 }}>
          {items.map((c) => <button key={c.id} type="button" onClick={() => onSelect(c.id)} style={{ ...linkStyle, background: "none", border: "none", padding: 0, marginRight: 12, cursor: "pointer" }}>{c.name}{c.food_types ? ` (${c.food_types})` : ""}</button>)}
        </div>
      ) : <Muted>{empty}</Muted>}
    </Section>
  );
}

function ConceptDetail({ id, onSelect, onOpenKey }) {
  const c = useLoad(() => fiApi.ontologyConcept(id), [id]);
  const [partForm, setPartForm] = useState(false);
  if (c.loading && !c.data) return <Loading />;
  if (c.error) return <Banner tone="error">{errText(c.error)}</Banner>;
  const d = c.data;
  const g = d.gaps;
  return (
    <div>
      <div style={{ fontSize: 12, color: C.muted }}>
        {[...d.lineage].reverse().map((l, i, a) => <span key={l.id}>{i < a.length - 1 ? <><button type="button" onClick={() => onSelect(l.id)} style={{ ...linkStyle, background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 12 }}>{l.name}</button> › </> : null}</span>)}
      </div>
      <div style={{ fontWeight: 700, fontSize: 18, margin: "2px 0 4px" }}>{d.concept.name}</div>
      <div style={{ fontSize: 13, color: C.muted }}>
        {d.concept.family ? `${d.concept.family} · ` : ""}{d.totals.food_types} food type{d.totals.food_types === 1 ? "" : "s"} · {d.totals.dishes.toLocaleString()} approved dishes
        {d.totals.as_ingredient ? ` · named ingredient in ${d.totals.as_ingredient} more` : ""}
        {" "}<Link style={{ color: C.accent, fontWeight: 600 }} to={`${BASE}/food_ontology/proposals?concept=${encodeURIComponent(d.concept.id)}`}>Proposals for {d.concept.name}{d.open_proposals.length ? ` · ${d.open_proposals.length}` : ""} ›</Link>
      </div>
      {d.concept.description ? <div style={{ fontSize: 13, marginTop: 6 }}>{d.concept.description}</div> : null}
      {d.names.length ? <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>Also: {d.names.map((n) => `${n.text || n.alias_text}${n.locale ? ` (${n.locale})` : ""}`).join(" · ")}</div> : null}

      <ConceptChips title="Parts" items={d.parts} onSelect={onSelect} empty={g.needs_parts ? "No parts yet (breast, thigh, wing…)." : "None."} />
      <div style={{ marginTop: 6 }}>
        <Btn small kind={partForm ? "primary" : "plain"} onClick={() => setPartForm(!partForm)}>Propose a part</Btn>{" "}
        {g.needs_parts ? <AssignButton gapType="parts" items={[{ concept_id: d.concept.id }]} label="Ask Agent 000 for parts" /> : null}
      </div>
      {partForm ? <div style={{ marginTop: 8 }}><PartForm concept={d.concept} onDone={c.reload} /></div> : null}
      <ConceptChips title="Kinds" items={d.kinds} onSelect={onSelect} empty="None." />
      {d.analogs.length ? <ConceptChips title="Made to resemble it" items={d.analogs} onSelect={onSelect} empty="" /> : null}

      <Section title={`Food types that are ${d.concept.name}`} note="by knowledge links, not name matches">
        {d.food_types.length ? d.food_types.map((b) => (
          <PageCard key={b.key} style={{ padding: 0, marginBottom: 10, overflow: "hidden" }}>
            <div style={{ padding: "8px 10px", fontWeight: 700, fontSize: 13, borderBottom: `1px solid ${C.line}` }}>{b.label} <span style={{ fontWeight: 400, color: C.muted }}>· {b.food_types.length}{b.dishes ? ` · ${b.dishes.toLocaleString()} dishes` : ""}</span></div>
            {b.food_types.map((f) => (
              <Row key={f.key} onClick={() => onOpenKey(f.key)}>
                <span style={{ paddingLeft: Math.max(0, f.level - 2) * 14 }}>{f.label}</span>{" "}
                <Tag tone={HOW[f.how]?.[1]}>{f.how === "inherited" ? `Inherited from ${f.inherited_from?.label}` : f.how === "via_narrower" ? `Through ${f.via_concept}` : HOW[f.how]?.[0] || f.how}</Tag>{" "}
                <span style={{ color: C.muted, fontSize: 12 }}>{RELATION_LABEL[f.relation_type] || f.relation_type}{f.has_definition ? "" : " · no definition"}{f.dishes ? ` · ${f.dishes} dishes` : ""}</span>
              </Row>
            ))}
          </PageCard>
        )) : <Muted>No food type is linked to {d.concept.name} yet.</Muted>}
      </Section>

      <Section title="Knowledge to develop" note="assign it; Agent 000's findings wait for you in Proposals">
        {g.name_suggests_link.length ? (
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 13 }}>{g.name_suggests_link.length} food type{g.name_suggests_link.length === 1 ? "" : "s"} mention {d.concept.name} in the name but have no link (a suggestion only, not knowledge):</div>
            <div style={{ fontSize: 12, color: C.muted, margin: "4px 0" }}>{g.name_suggests_link.slice(0, 12).map((x) => x.label).join(" · ")}{g.name_suggests_link.length > 12 ? " …" : ""}</div>
            <AssignButton gapType="concept_link" items={g.name_suggests_link.map((x) => ({ key: x.key }))} label="Ask Agent 000 to check links" />
          </div>
        ) : null}
        {g.food_types_without_definition.length ? (
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 13 }}>{g.food_types_without_definition.length} of its food types have no definition.</div>
            <AssignButton gapType="definition" items={g.food_types_without_definition.map((x) => ({ key: x.key }))} label="Ask Agent 000 to draft definitions" />
          </div>
        ) : null}
        {g.no_names_in_other_languages ? <Muted>No names in other languages yet.</Muted> : null}
        {!g.name_suggests_link.length && !g.food_types_without_definition.length && !g.needs_parts ? <Muted>Nothing to develop here right now.</Muted> : null}
      </Section>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// By food form: the SAME food intelligence seen by physical format. Each food type is listed under the governed food
// form(s) recorded for it (its own, or the nearest parent key's). It is not the identity tree: Breakfast, Seafood, Indian
// and the like are never forms. Unknown (nothing recorded) is kept apart from "no physical form applies" (a governed record).
// Read-only: GET /food_ontology/forms. Changes are CK proposals.
// ---------------------------------------------------------------------------------------------

function FormKeyRow({ k, onOpenKey }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "baseline", padding: "5px 4px", borderBottom: `1px solid ${C.line}`, fontSize: 13 }}>
      <button type="button" style={{ ...linkStyle, background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left" }} onClick={() => onOpenKey(k.key)}>{k.label}</button>
      {k.inherited ? <Tag>inherited</Tag> : null}
      <span style={{ color: C.muted, fontSize: 12 }}>{k.path.slice(0, -1).join(" › ")}{k.dishes ? ` · ${k.dishes.toLocaleString()} dishes` : ""}</span>
    </div>
  );
}

function FormsView({ onOpenKey }) {
  const view = useLoad(() => fiApi.ontologyForms(), []);
  const [open, setOpen] = useState(null);
  if (view.loading && !view.data) return <Loading />;
  if (view.error) return <Banner tone="error">{errText(view.error)}</Banner>;
  const { forms = [], not_applicable: na = { keys: [] }, unknown = { keys: [] }, stats = {} } = view.data || {};
  const section = (id, title, note, keys) => (
    <div key={id} style={{ borderBottom: `1px solid ${C.line}` }}>
      <button type="button" onClick={() => setOpen(open === id ? null : id)} style={{ ...linkStyle, background: "none", border: "none", padding: "8px 4px", cursor: "pointer", width: "100%", textAlign: "left", fontWeight: 600 }}>
        {open === id ? "▾" : "▸"} {title} <span style={{ color: C.muted, fontWeight: 400 }}>· {note}</span>
      </button>
      {open === id ? <div style={{ maxHeight: 420, overflowY: "auto", paddingLeft: 12 }}>{keys.map((k) => <FormKeyRow key={k.key} k={k} onOpenKey={onOpenKey} />)}</div> : null}
    </div>
  );
  return (
    <PageCard style={{ padding: 18 }}>
      <SectionTitle title="By food form" subtitle={`${stats.with_form ?? 0} of ${stats.leaf_keys ?? 0} food types have a governed form (${stats.coverage_pct ?? 0}%) · ${stats.unknown ?? 0} unknown · ${stats.not_applicable ?? 0} no form applies`} />
      <Muted>The same food intelligence by physical format. A food type can appear under more than one form. Cuisine, protein, mealtime and meal role are separate dimensions.</Muted>
      {forms.filter((f) => f.key_count > 0).map((f) => section(f.facet_id, f.label, `${f.key_count} food types${f.dish_count ? ` · ${f.dish_count.toLocaleString()} dishes` : ""}`, f.keys))}
      {na.keys.length ? section("__na", "No physical form applies", `${na.key_count} food types (recorded)`, na.keys) : null}
      {section("__unknown", "Unknown: no form recorded", `${unknown.key_count} food types · not a finding that no form applies`, unknown.keys)}
    </PageCard>
  );
}

// ---------------------------------------------------------------------------------------------
// Gaps: assignments, not reports
// ---------------------------------------------------------------------------------------------

function GapsView({ onOpenKey, onOpenConcept }) {
  const g = useLoad(() => fiApi.ontologyGaps({ limit: 500 }), []);
  const a = useLoad(() => fiApi.ontologyAssignments().catch(() => ({ assignments: [] })), []);
  const [open, setOpen] = useState("name_suggests_concept");
  const [picked, setPicked] = useState(() => new Set());
  if (g.loading) return <Loading />;
  if (g.error) return <Banner tone="error">{errText(g.error)}</Banner>;
  const type = g.data.types.find((t) => t.type === open) || g.data.types[0];
  const idOf = (i) => (i.concept_id ? `c:${i.concept_id}` : `k:${i.key}`);
  const items = type?.items || [];
  const chosen = items.filter((i) => picked.has(idOf(i)));
  const toAssign = chosen.map((i) => (i.concept_id ? { concept_id: i.concept_id } : { key: i.key }));
  const toggle = (i) => setPicked((s) => { const n = new Set(s); if (n.has(idOf(i))) n.delete(idOf(i)); else n.add(idOf(i)); return n; });
  return (
    <div className="owner-responsive-grid-2" style={{ display: "grid", gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)", gap: 16 }}>
      <PageCard style={{ padding: 18 }}>
        <SectionTitle title="Knowledge to develop" subtitle={`${g.data.totals.keys} food types · ${g.data.totals.concepts} concepts · ${g.data.totals.open_proposals} proposals waiting`} />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {g.data.types.map((t) => <Btn key={t.type} small kind={t.type === type?.type ? "primary" : "plain"} onClick={() => { setOpen(t.type); setPicked(new Set()); }}>{t.label} · {t.count}</Btn>)}
        </div>
        {type ? (
          <>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
              {type.agent ? (
                <>
                  <Btn small onClick={() => setPicked(new Set(items.slice(0, 25).map(idOf)))}>Pick first 25</Btn>
                  <Btn small onClick={() => setPicked(new Set())}>Clear</Btn>
                  <AssignButton gapType={type.agent} items={toAssign} onDone={() => { setPicked(new Set()); a.reload(); }} />
                </>
              ) : <Muted>Agent 000 doesn't work on this gap yet; propose from each food type.</Muted>}
            </div>
            {items.length < type.count ? <Muted>Showing {items.length} of {type.count}.</Muted> : null}
            <div style={{ maxHeight: 560, overflowY: "auto", borderTop: `1px solid ${C.line}` }}>
              {items.map((i) => (
                <div key={idOf(i)} style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 4px", borderBottom: `1px solid ${C.line}`, fontSize: 13 }}>
                  {type.agent ? <input type="checkbox" checked={picked.has(idOf(i))} onChange={() => toggle(i)} aria-label={`Pick ${i.label}`} /> : null}
                  <button type="button" style={{ ...linkStyle, background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left" }} onClick={() => (i.concept_id ? onOpenConcept(i.concept_id) : onOpenKey(i.key))}>{i.label}</button>
                  <span style={{ color: C.muted, fontSize: 12 }}>{i.path ? i.path.slice(0, -1).join(" › ") : ""}{i.concepts ? ` · name says ${i.concepts.join(", ")}` : ""}{i.dishes ? ` · ${i.dishes} dishes` : ""}{i.food_types != null ? ` · ${i.food_types} food types` : ""}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </PageCard>
      <PageCard style={{ padding: 18 }}>
        <SectionTitle title="Agent 000 assignments" subtitle="Findings are CK proposals; nothing is written until you approve" />
        {a.loading ? <Loading /> : (a.data?.assignments || []).length ? a.data.assignments.map((x) => (
          <div key={x.id} style={{ fontSize: 13, padding: "6px 0", borderBottom: `1px solid ${C.line}` }}>
            <strong>#{x.id}</strong> {String(x.gap_type || "").replace(/_/g, " ")} · {x.items} item{x.items === 1 ? "" : "s"} · <Tag>{x.status}</Tag>
            <div style={{ fontSize: 12, color: C.muted }}>{when(x.created_at)}{x.error_message ? ` · ${x.error_message}` : ""}</div>
          </div>
        )) : <Muted>No assignments yet.</Muted>}
        <div style={{ marginTop: 10 }}><Link style={{ color: C.accent, fontSize: 13, fontWeight: 600 }} to="/owner/agent-000">Agent 000 page ›</Link></div>
      </PageCard>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

const VIEWS = [["concepts", "By concept"], ["forms", "By food form"], ["gaps", "Gaps"]];

export default function FoodOntologyHome() {
  const [params, setParams] = useSearchParams();
  const view = VIEWS.some(([v]) => v === params.get("view")) ? params.get("view") : "concepts";
  const concept = params.get("concept") || "";
  const key = Number(params.get("key")) || null;
  const concepts = useLoad(() => fiApi.ontologyConcepts(), []);
  const set = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v == null || v === "") next.delete(k); else next.set(k, String(v)); }
    setParams(next);
  };
  const openKey = (k) => set({ key: k });
  const openConcept = (id) => set({ view: "concepts", concept: id, key: null });
  const firstConcept = concept || concepts.data?.concepts?.find((c) => c.id === "chicken")?.id || concepts.data?.roots?.[0] || "";
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {VIEWS.map(([v, l]) => <Btn key={v} small kind={view === v ? "primary" : "plain"} onClick={() => set({ view: v === "concepts" ? null : v, key: null })}>{l}</Btn>)}
        </div>
        <div style={{ display: "flex", gap: 12, fontSize: 13 }}>
          <Link style={{ color: C.accent, fontWeight: 600 }} to={`${BASE}/food_ontology/proposals`}>Proposals ›</Link>
          <Link style={{ color: C.muted }} to={`${BASE}/versions?system=food_ontology`}>Version history (read-only)</Link>
        </div>
      </div>
      <Banner tone="info">Every change here is a proposal to CK, which holds it for your approval. Dishes and their exceptions are edited in MIMS.</Banner>
      {view === "gaps" && !key ? <GapsView onOpenKey={openKey} onOpenConcept={openConcept} /> : (
        <div className="owner-responsive-grid-2" style={{ display: "grid", gridTemplateColumns: view === "concepts" ? "minmax(220px,1fr) minmax(0,2fr)" : "minmax(0,1fr) minmax(0,1fr)", gap: 16 }}>
          <div>
            {view === "concepts" ? (
              concepts.loading ? <Loading /> : concepts.error ? <Banner tone="error">{errText(concepts.error)}</Banner>
                : <ConceptList data={concepts.data} selected={firstConcept} onSelect={openConcept} />
            ) : view === "forms" ? <FormsView onOpenKey={openKey} /> : null}
          </div>
          <PageCard style={{ padding: 18 }}>
            {key ? (
              <>
                <div style={{ marginBottom: 8 }}><Btn small onClick={() => set({ key: null })}>‹ Back{view === "concepts" && firstConcept ? " to concept" : ""}</Btn></div>
                <KeyKnowledge key={key} keyId={key} onOpenKey={openKey} onOpenConcept={openConcept} />
              </>
            ) : view === "concepts" ? (
              firstConcept ? <ConceptDetail key={firstConcept} id={firstConcept} onSelect={openConcept} onOpenKey={openKey} /> : <Muted>No concepts yet.</Muted>
            ) : <Muted>Pick a food type to see everything known about it.</Muted>}
          </PageCard>
        </div>
      )}
    </>
  );
}
