import { useActiveRestaurant } from "./OwnerRestaurantContextHeader.jsx";
import { asRestaurant, clearActiveRestaurant, setActiveRestaurant, setRecordRestaurant, setUnsavedChanges } from "../../lib/ownerRestaurantContext.js";
import { useOwner } from "../../context/OwnerContext.jsx";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import OwnerLayout, { OWNER_COLORS, PageCard } from "./OwnerLayout.jsx";
import MenusTabs from "./MenusTabs.jsx";
import OwnerFilePicker from "../../components/files/OwnerFilePicker.jsx";
import {
  applyKnowledgeBotJob,
  createKnowledgeBotJob,
  findKnowledgeBotMenu,
  getKnowledgeBotJob,
  listKnowledgeBotClusters,
  lookupKnowledgeBotRestaurant,
  saveKnowledgeBotMenuItems,
  updateKnowledgeBotJob,
  uploadKnowledgeBotEvidence,
} from "../../lib/ownerApi.js";
import MenuAddChoices from "./MenuAddChoices.jsx";
import MenuSendResult from "./MenuSendResult.jsx";
import MenuRestorePanel from "./MenuRestorePanel.jsx";
import MenubotVerification from "./MenubotVerification.jsx";
import MenubotSavedSources from "./MenubotSavedSources.jsx";
import { PriceCkResult, PriceLineEditor } from "./MenubotPriceLines.jsx";
import BrandOrLocationChoice from "../../components/BrandOrLocationChoice.jsx";
import OwnerBrandStorePicker from "./OwnerBrandStorePicker.jsx";

/**
 * Menubot (formerly Knowledge Bot) — three steps:
 *   1. Restaurant       — which profile (existing or new), type, optional cluster
 *   2. Menu sources     — links / photos / PDFs / pasted menu text, or leave empty and Menubot finds the website + menu
 *   3. Review & publish — readable plan; nothing is written until Publish
 */
const STEPS = [
  { id: "restaurant", label: "Restaurant" },
  { id: "sources", label: "Menu sources" },
  { id: "review", label: "Review & publish" },
];

const TYPE_OPTIONS = [
  { value: "restaurant", label: "One restaurant" },
  { value: "mle", label: "Several locations, one shared menu" },
  { value: "franchise", label: "Franchise / chain (all locations)" },
  { value: "location", label: "One franchise location" },
];

// One file per request, a few at a time: each photo/PDF is OCR'd while the request is open
// (~30 s each), and 10 in one request ran past the browser's 5-minute limit ("Failed to fetch").
const PARALLEL_UPLOADS = 3;
const MAX_FILE_MB = 25;
// Notes like "update … prices" turn on price mode until the checkbox is touched (same rule as the server).
const PRICE_NOTE_PATTERN = /\b(update|change|new|current|correct|fix)\b[^.\n]{0,40}\bprices?\b/i;
// "Update prices" has two choices (Andre 2026-11-13): add the dishes that aren't on the menu, or prices only.
const PRICES_AND_DISHES = "prices_and_dishes";
const isPriceMode = (mode) => mode === "prices" || mode === PRICES_AND_DISHES;

const EMPTY_FORM = {
  target_type: "restaurant",
  target_name: "",
  target_location: "",
  restaurant_id: "",
  chain_id: "",
  cluster_slug: "",
  menu_urls: "",
  admin_notes: "",
  // "prices" = update prices on the menu already on Menuply; "menu" = add the menu.
  update_mode: "menu",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  border: `1px solid ${OWNER_COLORS.line}`,
  borderRadius: 10,
  padding: "10px 12px",
  fontFamily: "inherit",
  fontSize: 14,
};

function primaryButtonStyle({ busy = false, disabled = false } = {}) {
  return {
    border: "none",
    background: OWNER_COLORS.accent,
    color: "#fff",
    borderRadius: 10,
    padding: "10px 18px",
    fontWeight: 700,
    cursor: disabled ? "not-allowed" : busy ? "wait" : "pointer",
    opacity: disabled ? 0.45 : busy ? 0.7 : 1,
  };
}

const secondaryButtonStyle = {
  border: `1px solid ${OWNER_COLORS.line}`,
  background: "#fff",
  borderRadius: 10,
  padding: "10px 16px",
  fontWeight: 700,
  cursor: "pointer",
};

const smallButtonStyle = { ...secondaryButtonStyle, padding: "4px 10px", fontSize: 12 };

function StepNav({ current, jobId, restaurantId }) {
  const currentIndex = STEPS.findIndex((s) => s.id === current);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20, alignItems: "center" }}>
      {STEPS.map((step, index) => {
        const active = step.id === current;
        const done = index < currentIndex;
        return (
          <div
            key={step.id}
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 700,
              background: active ? OWNER_COLORS.accentSoft : "#fff",
              color: active || done ? OWNER_COLORS.ink : OWNER_COLORS.muted,
              border: `1px solid ${active ? OWNER_COLORS.accent : OWNER_COLORS.line}`,
            }}
          >
            {done ? "✓" : index + 1}. {step.label}
          </div>
        );
      })}
      {jobId ? (
        <Link
          // 2026-12-28 (Andre): "expected to see the particular restaurant's menu history, not a history of menuply operations".
          to={restaurantId ? `/owner/menubot/history?restaurant=${restaurantId}` : `/owner/menubot/history?job=${jobId}`}
          style={{ marginLeft: "auto", fontSize: 12, color: OWNER_COLORS.accent, fontWeight: 700 }}
        >
          {restaurantId ? "This restaurant’s history →" : "View in History →"}
        </Link>
      ) : null}
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <label style={{ display: "block", marginBottom: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: OWNER_COLORS.muted, marginBottom: 6 }}>{label}</div>
      {children}
      {hint ? (
        <div style={{ marginTop: 6, fontSize: 12, color: OWNER_COLORS.muted, lineHeight: 1.45 }}>{hint}</div>
      ) : null}
    </label>
  );
}

const NOTICE_TONES = {
  info: { background: "#eef4ff", color: "#1e3a6e" },
  ok: { background: "#e8f5e9", color: "#1d4d22" },
  warn: { background: "#fff6e5", color: "#7a4b00" },
  error: { background: "#fdecea", color: "#8b2e1a" },
};

function Notice({ tone = "info", children }) {
  return (
    <div style={{ marginBottom: 14, padding: 12, borderRadius: 10, fontSize: 13, lineHeight: 1.5, ...NOTICE_TONES[tone] }}>
      {children}
    </div>
  );
}

function RestaurantSummary({ restaurant }) {
  if (!restaurant) return null;
  const address = [restaurant.address_line1, restaurant.city, restaurant.state].filter(Boolean).join(", ");
  return (
    <span>
      <strong>{restaurant.restaurant_name}</strong> (#{restaurant.id})
      {address ? ` — ${address}` : ""}
    </span>
  );
}

function CandidateList({ candidates, onChoose, buttonLabel, disabled }) {
  return (candidates || []).slice(0, 8).map((c) => (
    <div key={c.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "3px 0" }}>
      <span style={{ flex: 1, minWidth: 0 }}><RestaurantSummary restaurant={c} /></span>
      <button type="button" disabled={disabled} onClick={() => onChoose(c)} style={smallButtonStyle}>
        {buttonLabel}
      </button>
    </div>
  ));
}

function formatPrice(price) {
  if (price == null || price === "") return "";
  const n = Number(price);
  return Number.isFinite(n) ? `$${n.toFixed(2)}` : String(price);
}

function MenuPreview({ items }) {
  const [showAll, setShowAll] = useState(false);
  const limit = 60;
  const groups = useMemo(() => {
    const map = new Map();
    for (const item of showAll ? items : items.slice(0, limit)) {
      const section = item.section || "Menu";
      if (!map.has(section)) map.set(section, []);
      map.get(section).push(item);
    }
    return [...map.entries()];
  }, [items, showAll]);

  return (
    <div style={{ border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 12, padding: "12px 16px", maxHeight: 420, overflow: "auto" }}>
      {groups.map(([section, sectionItems]) => (
        <div key={section} style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: OWNER_COLORS.muted, marginBottom: 6 }}>
            {section}
          </div>
          {sectionItems.map((item, index) => (
            <div key={`${item.name}-${index}`} style={{ display: "flex", gap: 12, fontSize: 14, padding: "3px 0" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{item.name}</div>
                {item.description ? <div style={{ fontSize: 12, color: OWNER_COLORS.muted }}>{item.description}</div> : null}
              </div>
              <div style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{formatPrice(item.price)}</div>
            </div>
          ))}
        </div>
      ))}
      {items.length > limit ? (
        <button type="button" onClick={() => setShowAll((v) => !v)} style={smallButtonStyle}>
          {showAll ? "Show fewer" : `Show all ${items.length} items`}
        </button>
      ) : null}
    </div>
  );
}

// Review step → Edit: fix names, prices, descriptions and sections, remove junk rows, add missing dishes.
// Nothing is published until Publish; Save only replaces Menubot's parsed list.
export function MenuEditor({ items, saving, onSave, onCancel }) {
  const [rows, setRows] = useState(() => items.map((item, i) => ({ ...item, _key: `r${i}`, price: item.price == null ? "" : String(item.price) })));
  const [nextKey, setNextKey] = useState(items.length);
  const fieldStyle = { ...inputStyle, padding: "6px 8px", fontSize: 13 };

  function change(key, field, value) {
    setRows((list) => list.map((r) => (r._key === key ? { ...r, [field]: value } : r)));
  }
  function remove(key) {
    setRows((list) => list.filter((r) => r._key !== key));
  }
  function addItem() {
    const section = rows.length ? rows[rows.length - 1].section || "" : "";
    setRows((list) => [...list, { _key: `n${nextKey}`, name: "", description: "", section, price: "" }]);
    setNextKey((n) => n + 1);
  }
  function save() {
    onSave(
      rows.map((row) => {
        const item = { ...row };
        delete item._key;
        return item;
      })
    );
  }

  return (
    <div style={{ border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 12, padding: "12px 16px" }}>
      <div style={{ fontSize: 12, color: OWNER_COLORS.muted, marginBottom: 8 }}>
        {rows.length} item{rows.length === 1 ? "" : "s"}. Blank price = no price shown.
      </div>
      <div style={{ maxHeight: 520, overflow: "auto", display: "grid", gap: 8 }}>
        {rows.map((r) => (
          <div key={r._key} style={{ display: "grid", gap: 4, paddingBottom: 8, borderBottom: `1px solid ${OWNER_COLORS.line}` }}>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input aria-label="Section" placeholder="Section" value={r.section || ""} onChange={(e) => change(r._key, "section", e.target.value)} style={{ ...fieldStyle, width: 140, flex: "none" }} />
              <input aria-label="Menu item name" placeholder="Menu item name" value={r.name || ""} onChange={(e) => change(r._key, "name", e.target.value)} style={{ ...fieldStyle, flex: 1, fontWeight: 600 }} />
              <input aria-label="Price" placeholder="Price" inputMode="decimal" value={r.price} onChange={(e) => change(r._key, "price", e.target.value)} style={{ ...fieldStyle, width: 80, flex: "none", textAlign: "right" }} />
              <button type="button" aria-label={`Remove ${r.name || "item"}`} title="Remove" onClick={() => remove(r._key)} style={{ ...smallButtonStyle, flex: "none" }}>
                ×
              </button>
            </div>
            <input aria-label="Description" placeholder="Description (optional)" value={r.description || ""} onChange={(e) => change(r._key, "description", e.target.value)} style={{ ...fieldStyle, fontSize: 12 }} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <button type="button" onClick={addItem} disabled={saving} style={smallButtonStyle}>
          + Add item
        </button>
        <button type="button" onClick={save} disabled={saving} style={{ ...primaryButtonStyle({ busy: saving }), padding: "6px 14px", fontSize: 13 }}>
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} style={smallButtonStyle}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function PriceChanges({ plan }) {
  const [showAll, setShowAll] = useState(false);
  const changes = plan?.changes || [];
  const notOnMenu = plan?.not_on_menu || [];
  const limit = 60;
  const visible = showAll ? changes : changes.slice(0, limit);
  // All stores in an area: each dish is set to one price everywhere, so show the new price only.
  const market = plan?.target === "market_overrides";
  return (
    <div style={{ border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 12, padding: "12px 16px", maxHeight: 420, overflow: "auto" }}>
      {market ? (
        <details style={{ marginBottom: 10, fontSize: 13 }}>
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>
            {plan.store_count} store{plan.store_count === 1 ? "" : "s"} in the {plan.market_name}
          </summary>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18, color: OWNER_COLORS.muted }}>
            {(plan.stores || []).map((st) => (
              <li key={st.id}>
                #{st.id} {st.address || st.name}
                {st.city ? `, ${st.city}` : ""}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {changes.length ? (
        <>
          <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: OWNER_COLORS.muted, marginBottom: 6 }}>
            {market ? "Prices for every store" : "Price changes"}
          </div>
          {visible.map((c) => (
            <div key={c.id} style={{ display: "flex", gap: 12, fontSize: 14, padding: "3px 0" }}>
              <div style={{ flex: 1, minWidth: 0, fontWeight: 600 }}>
                {c.name}
                {c.section ? <span style={{ fontWeight: 400, fontSize: 12, color: OWNER_COLORS.muted }}> · {c.section}</span> : null}
              </div>
              <div style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                {market ? null : (
                  <>
                    <span style={{ color: OWNER_COLORS.muted, textDecoration: "line-through" }}>{formatPrice(c.before) || "no price"}</span>
                    {" → "}
                  </>
                )}
                <strong>{formatPrice(c.after)}</strong>
              </div>
            </div>
          ))}
          {changes.length > limit ? (
            <button type="button" onClick={() => setShowAll((v) => !v)} style={smallButtonStyle}>
              {showAll ? "Show fewer" : `Show all ${changes.length} changes`}
            </button>
          ) : null}
        </>
      ) : null}
      {plan?.unchanged_count ? (
        <div style={{ fontSize: 12, color: OWNER_COLORS.muted, marginTop: 8 }}>
          {plan.unchanged_count} dish{plan.unchanged_count === 1 ? " already has" : "es already have"} the right price.
        </div>
      ) : null}
      {notOnMenu.length ? (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: OWNER_COLORS.muted, marginBottom: 6 }}>
            {plan?.add_new_dishes ? "New menu items — will be added" : "Not on the menu — not added"}
          </div>
          {notOnMenu.map((item, i) => (
            <div key={`${item.name}-${i}`} style={{ display: "flex", gap: 12, fontSize: 13, padding: "2px 0", color: OWNER_COLORS.muted }}>
              <div style={{ flex: 1, minWidth: 0 }}>{item.name}</div>
              <div style={{ fontVariantNumeric: "tabular-nums" }}>{formatPrice(item.price)}</div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function urlsFromTextarea(value) {
  return String(value || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

function effectiveTargetType(jobRow) {
  if (jobRow?.scope?.target_kind === "mle") return "mle";
  return jobRow?.target_type || "restaurant";
}

function stepForJob(jobRow) {
  if (!jobRow) return "restaurant";
  if (jobRow.preview_plan && Object.keys(jobRow.preview_plan).length) return "review";
  return jobRow.target_name ? "sources" : "restaurant";
}

export default function OwnerKnowledgeBot() {
  const [searchParams, setSearchParams] = useSearchParams();
  const resumeJobId = searchParams.get("job");
  // Opened from Owner → Agent: a way back without the browser arrow.
  const fromAgent = searchParams.get("from") === "agent";

  const [step, setStep] = useState("restaurant");
  const [jobId, setJobId] = useState(resumeJobId || null);
  const [job, setJob] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [confirmLarge, setConfirmLarge] = useState(false);
  const [editingMenu, setEditingMenu] = useState(false);
  const [editingPrices, setEditingPrices] = useState(false);
  // R-025: set by the verification panel; the server refuses an unverified publish either way.
  const [verification, setVerification] = useState({ required: false, verified: false });
  const [verifySlot, setVerifySlot] = useState(null); // beside Send
  const [failedRead, setFailedRead] = useState(null); // why this read cannot be sent
  const [sendCheck, setSendCheck] = useState(null); // set once the sources are opened: Send records the check
  const [clusters, setClusters] = useState([]);
  const [lookup, setLookup] = useState(null);
  const [files, setFiles] = useState([]);
  // Copied from an ordering page Menubot can't fetch (Toast and other bot-checked sites).
  const [pastedMenuText, setPastedMenuText] = useState("");
  const [uploadProgress, setUploadProgress] = useState("");
  const [uploadCount, setUploadCount] = useState(null); // { done, total } while files are being read
  const [form, setForm] = useState(EMPTY_FORM);
  // Until the admin ticks/unticks "Update prices", notes like "update prices" decide it.
  const [updateModeTouched, setUpdateModeTouched] = useState(false);
  // 2026-12-07 (Vistango): where added dishes go (saved on the job's scope when Publish is pressed).
  const [addChoices, setAddChoices] = useState({ add_mode: "", tab_name: "", existing_tab_name: "", replace_confirmed: false });
  const [placementInfo, setPlacementInfo] = useState(null);
  const patchAddChoices = useCallback((patch) => setAddChoices((c) => ({ ...c, ...patch })), []);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setNotes = (e) => {
    const notes = e.target.value;
    setForm((f) => ({
      ...f,
      admin_notes: notes,
      update_mode: updateModeTouched ? f.update_mode : PRICE_NOTE_PATTERN.test(notes) ? PRICES_AND_DISHES : "menu",
    }));
  };

  useEffect(() => {
    listKnowledgeBotClusters()
      .then((data) => setClusters(data?.clusters || []))
      .catch(() => setClusters([]));
  }, []);

  const hydrate = useCallback((data) => {
    const row = data?.job;
    if (!row) return;
    setJob(data);
    setForm({
      target_type: effectiveTargetType(row),
      target_name: row.target_name || "",
      target_location: row.target_location || "",
      restaurant_id: row.restaurant_id != null ? String(row.restaurant_id) : "",
      chain_id: row.chain_id != null ? String(row.chain_id) : "",
      cluster_slug: row.scope?.cluster_slug || "",
      menu_urls: [...(row.reference_urls || []), ...(row.additional_urls || [])].join("\n"),
      admin_notes: row.admin_notes || "",
      update_mode:
        row.scope?.update_mode || (PRICE_NOTE_PATTERN.test(row.admin_notes || "") ? "prices" : "menu"),
    });
    setAddChoices({
      add_mode: row.scope?.add_mode || "",
      tab_name: row.scope?.tab_name || "",
      existing_tab_name: row.scope?.existing_tab_name || "",
      replace_confirmed: row.scope?.replace_confirmed === true,
    });
  }, []);

  useEffect(() => {
    if (!resumeJobId || job?.job?.id === resumeJobId) return;
    getKnowledgeBotJob(resumeJobId)
      .then((data) => {
        hydrate(data);
        setStep(stepForJob(data?.job));
      })
      .catch(() => setError("Could not load this Menubot job."));
    // Only on first load / when the URL points at a different job.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeJobId]);

  async function run(label, fn) {
    setBusy(label);
    setError("");
    try {
      await fn();
    } catch (err) {
      if (err?.payload?.code === "confirmation_required") {
        setError("This is a franchise-wide or large change. Tick the confirmation box, then send it again.");
      } else if (err instanceof TypeError || /failed to fetch|load failed|networkerror/i.test(String(err?.message || ""))) {
        // Plan 76 A2 (2026-11-27): a dropped connection isn't the answer. If publishing started,
        // the job keeps going on the server and this page follows it.
        setError("Lost the connection to Menuply. If publishing had started, it keeps going — this page updates by itself.");
      } else {
        setError(err?.payload?.error || err?.message || "Something went wrong.");
      }
    } finally {
      setBusy("");
    }
  }

  function buildPayload(overrides = {}) {
    const { target_kind, ...scopeRest } = job?.job?.scope || {};
    const values = { ...form, ...overrides };
    const franchiseLike = values.target_type === "franchise" || values.target_type === "location";
    return {
      target_type: values.target_type,
      target_name: String(values.target_name || "").trim(),
      target_location: String(values.target_location || "").trim(),
      restaurant_id: values.restaurant_id ? Number(values.restaurant_id) : null,
      chain_id: franchiseLike && values.chain_id ? Number(values.chain_id) : null,
      admin_notes: values.admin_notes,
      reference_urls: urlsFromTextarea(values.menu_urls),
      additional_urls: [],
      scope: { ...scopeRest, cluster_slug: values.cluster_slug || null, update_mode: values.update_mode || "menu", price_scope: "store" },
    };
  }

  async function saveJob(overrides = {}) {
    const payload = buildPayload(overrides);
    if (jobId) {
      const updated = await updateKnowledgeBotJob(jobId, payload);
      if (updated?.job) setJob((prev) => ({ ...(prev || {}), job: updated.job }));
      return jobId;
    }
    const created = await createKnowledgeBotJob(payload);
    setJobId(created.job.id);
    setJob({ job: created.job, evidence: [] });
    setSearchParams({ job: created.job.id }, { replace: true });
    return created.job.id;
  }

  async function refresh(id) {
    hydrate(await getKnowledgeBotJob(id));
  }

  function chooseRestaurant(candidate) {
    setForm((f) => ({
      ...f,
      restaurant_id: String(candidate.id),
      target_name: f.target_name || candidate.restaurant_name || "",
    }));
    setLookup({ match: candidate, candidates: [candidate] });
  }

  async function handleLookup() {
    await run("lookup", async () => {
      const data = form.restaurant_id
        ? await lookupKnowledgeBotRestaurant({ id: form.restaurant_id })
        : await lookupKnowledgeBotRestaurant({ name: form.target_name });
      setLookup(data);
      if (data?.match && !form.target_name.trim()) {
        setForm((f) => ({ ...f, target_name: data.match.restaurant_name || "" }));
      }
    });
  }

  async function handleRestaurantNext() {
    await run("save", async () => {
      const overrides = {};
      if (!form.target_name.trim()) {
        if (!form.restaurant_id) throw new Error("Enter the restaurant name (or an existing restaurant ID).");
        const data = await lookupKnowledgeBotRestaurant({ id: form.restaurant_id });
        if (!data?.match) throw new Error(`No restaurant with ID ${form.restaurant_id}.`);
        overrides.target_name = data.match.restaurant_name;
        setForm((f) => ({ ...f, target_name: data.match.restaurant_name }));
      }
      await saveJob(overrides);
      setStep("sources");
    });
  }

  async function handleFind() {
    await run("find", async () => {
      const tooBig = files.filter((f) => f.size > MAX_FILE_MB * 1024 * 1024);
      if (tooBig.length) {
        throw new Error(
          `Over ${MAX_FILE_MB} MB: ${tooBig.map((f) => f.name).join(", ")}. Use smaller photos or split the PDF.`
        );
      }
      const id = await saveJob();
      // One file per request, PARALLEL_UPLOADS at a time. Each saved file leaves the list, so a
      // retry only sends what's left (the server also skips a file it already read).
      const total = files.length;
      const saved = new Set();
      let failure = null;
      try {
        let next = 0;
        const worker = async () => {
          while (next < files.length && !failure) {
            const file = files[next++];
            const fd = new FormData();
            fd.append("files", file);
            try {
              await uploadKnowledgeBotEvidence(id, fd);
              saved.add(file);
              setUploadCount({ done: saved.size, total });
              setUploadProgress(`Reading files… ${saved.size} of ${total} done. Each photo takes about half a minute.`);
            } catch (err) {
              failure = failure || err;
            }
          }
        };
        if (total) {
          setUploadProgress(`Reading files… 0 of ${total} done. Each photo takes about half a minute.`);
          setUploadCount({ done: 0, total });
          await Promise.all(Array.from({ length: Math.min(PARALLEL_UPLOADS, total) }, worker));
          setFiles((prev) => prev.filter((f) => !saved.has(f)));
          if (failure) {
            const reason = failure?.payload?.error || failure?.message || "upload failed";
            throw new Error(
              `${saved.size} of ${total} files were read; ${total - saved.size} didn't upload (${reason}). Click Find menu again to send the rest.`
            );
          }
        }
        if (pastedMenuText.trim()) {
          setUploadCount(null);
          setUploadProgress("Reading the pasted menu text…");
          const fd = new FormData();
          fd.append("menu_text", pastedMenuText);
          await uploadKnowledgeBotEvidence(id, fd);
          setPastedMenuText("");
        }
      } finally {
        setUploadProgress("");
        setUploadCount(null);
      }
      await findKnowledgeBotMenu(id);
      await refresh(id);
      setConfirmLarge(false);
      setStep("review");
    });
  }

  // Prices-only job that found mostly new dishes: switch to "prices and new dishes" and read again
  // (the files are already on the job, so nothing is uploaded twice).
  async function handleAddNewDishes() {
    setUpdateModeTouched(true);
    setForm((f) => ({ ...f, update_mode: PRICES_AND_DISHES }));
    await run("find", async () => {
      const id = await saveJob({ update_mode: PRICES_AND_DISHES });
      await findKnowledgeBotMenu(id);
      await refresh(id);
      setConfirmLarge(false);
    });
  }

  async function handleChooseCandidate(candidate) {
    chooseRestaurant(candidate);
    await run("find", async () => {
      await saveJob({ restaurant_id: String(candidate.id) });
      await findKnowledgeBotMenu(jobId);
      await refresh(jobId);
    });
  }

  async function handlePublish() {
    await run("publish", async () => {
      try {
        if (sendCheck && !verification.verified) await sendCheck.confirm();
        // Save where the dishes go before Menubot starts (the server follows the job's scope).
        if (addChoicesActive) {
          const saved = await updateKnowledgeBotJob(jobId, {
            scope: {
              ...(job?.job?.scope || {}),
              add_mode: addChoices.add_mode || placementInfo?.default_mode || "add",
              tab_name: String(addChoices.tab_name || "").trim(),
              existing_tab_name: String(addChoices.existing_tab_name || "").trim(),
              replace_confirmed: addChoices.add_mode === "replace" && addChoices.replace_confirmed === true,
            },
          });
          if (saved?.job) setJob((prev) => ({ ...(prev || {}), job: saved.job }));
        }
        // The server refuses if this job is no longer for the restaurant shown here.
        await asRestaurant(row?.restaurant_id, () => applyKnowledgeBotJob(jobId, { confirm_large: confirmLarge }));
      } finally {
        // A failed publish also records its reason on the job — show it either way.
        await refresh(jobId).catch(() => {});
      }
    });
  }

  async function handleSaveMenu(nextItems) {
    await run("save-menu", async () => {
      await saveKnowledgeBotMenuItems(jobId, nextItems);
      await refresh(jobId);
      setEditingMenu(false);
    });
  }

  function startOver() {
    setEditingMenu(false);
    setEditingPrices(false);
    setJobId(null);
    setJob(null);
    setLookup(null);
    setFiles([]);
    setError("");
    setConfirmLarge(false);
    setVerification({ required: false, verified: false });
    setForm(EMPTY_FORM);
    setUpdateModeTouched(false);
    setSearchParams({}, { replace: true });
    setStep("restaurant");
  }

  const row = job?.job || null;
  const research = row?.research_report || {};
  const preview = row?.preview_plan || {};
  const applyResult = row?.apply_result && Object.keys(row.apply_result).length ? row.apply_result : null;
  const evidenceFiles = (job?.evidence || []).filter((e) => e.file_name);
  const items = research.menu_candidates || [];
  // "Update prices" job: the review shows price changes, not a menu to publish.
  const pricePlan = preview.price_update || null;
  const priceChangeCount = pricePlan?.changes?.length || 0;
  const newDishCount = pricePlan?.new_dish_count || 0;
  // Chain store (e.g. one IHOP): the menu is the chain menu, not something scraped for this store.
  const chainStore = research.chain_store || null;
  const isFranchise = form.target_type === "franchise" || form.target_type === "location";
  const restaurantConflict = (preview.conflicts || []).find((c) => c.entity === "restaurant_match");
  const needsRestaurantChoice = Boolean(restaurantConflict) && !row?.restaurant_id;
  const published = row?.status === "completed" && applyResult;
  // A price plan for a whole market (read before 2026-12-31) is always refused by the server (R-025).
  const marketPlan = pricePlan?.target === "market_overrides" && !published;
  // Plan 76 A2 (2026-11-27): chain-store and franchise publishes run in the background on the
  // server; the page polls the job until it finishes, then until the other stores are done.
  const applying = row?.status === "applying";
  const fanoutProgress = row?.progress?.chain_fanout || null;
  const fanoutRunning = fanoutProgress?.status === "running";
  // Chain stores use the chain's menu and price updates have their own list; everything else can be corrected.
  const canEditMenu = !published && !pricePlan && !chainStore && !isFranchise && row?.status !== "applying";
  // 2026-12-07 (Vistango): a restaurant that already shows a menu gets the "where should these dishes go?" choice.
  const addChoicesEligible = !published && !pricePlan && !chainStore && !isFranchise && items.length > 0 && Boolean(row?.restaurant_id);
  const addChoicesActive = addChoicesEligible && Boolean(placementInfo?.has_menu);
  const effectiveAddMode = addChoices.add_mode || placementInfo?.default_mode || "add";
  const addChoicesBlocked =
    addChoicesActive &&
    ((effectiveAddMode === "tab" && !String(addChoices.tab_name || "").trim()) ||
      (effectiveAddMode === "replace" && addChoices.replace_confirmed !== true));
  // Publishing a chain's existing menu to a store extracts nothing, so there is nothing to verify.
  const needsVerification = Boolean(row) && !published && !applying && row.status !== "cancelled" && !(chainStore && !pricePlan) && Boolean(research.quality);
  const awaitingVerification = needsVerification && verification.required && !verification.verified && !sendCheck;
  const publishBlocked =
    applying ||
    (pricePlan ? !priceChangeCount : !items.length && !isFranchise) ||
    needsRestaurantChoice ||
    addChoicesBlocked ||
    (preview.requires_confirmation && !confirmLarge);
  useEffect(() => {
    if (!jobId || !(applying || fanoutRunning)) return undefined;
    let stopped = false;
    const timer = setInterval(() => {
      getKnowledgeBotJob(jobId)
        .then((data) => {
          if (!stopped) hydrate(data);
        })
        .catch(() => {});
    }, applying ? 4000 : 10000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [jobId, applying, fanoutRunning, hydrate]);

  const clusterName = useMemo(() => {
    const slug = research.cluster_slug || form.cluster_slug;
    if (!slug) return null;
    return clusters.find((c) => c.slug === slug)?.name || slug;
  }, [clusters, research.cluster_slug, form.cluster_slug]);

  // R-026: a new job starts on the active restaurant. A saved job keeps its own.
  const active = useActiveRestaurant();
  const prefillRef = useRef(null);
  useEffect(() => {
    if (jobId || resumeJobId || (active && !active.full)) return;
    const previous = prefillRef.current;
    const target = active && !active.is_brand ? active : null; // a brand record is not a place to prefill
    const empty = !form.restaurant_id && !form.target_name;
    const stillPrefilled = previous && form.restaurant_id === String(previous);
    if (!empty && !stillPrefilled) return;
    prefillRef.current = target?.id || null;
    if ((previous || null) === (target?.id || null) && !empty) return;
    setForm((f) => ({ ...f, restaurant_id: target ? String(target.id) : "", target_name: target?.name || "" }));
    if (previous && previous !== target?.id) {
      setFiles([]); // picked for the previous restaurant
      setPastedMenuText("");
      setLookup(null);
    }
  }, [active?.id, active?.full, jobId]);
  // "Open in Menubot" on ScoutBot is a pick of that job's restaurant, so the header follows it
  // (2026-12-28: Far Bar's job opened under the Fixins header). A place with no restaurant yet clears it.
  const { owner } = useOwner();
  const followedJobRef = useRef(null);
  useEffect(() => {
    if (!fromAgent || !row?.id || row.id !== resumeJobId || followedJobRef.current === row.id) return;
    followedJobRef.current = row.id;
    if (row.restaurant_id) setActiveRestaurant({ id: row.restaurant_id }, owner?.id);
    else clearActiveRestaurant();
  }, [fromAgent, row?.id, row?.restaurant_id, resumeJobId, owner?.id]);
  const agentRunId = row?.scope?.agent?.objective_id;
  useEffect(() => {
    setRecordRestaurant(row?.restaurant_id);
    return () => setRecordRestaurant(null);
  }, [row?.restaurant_id]);
  useEffect(() => {
    const waiting = files.length || pastedMenuText.trim();
    setUnsavedChanges("menubot", form.restaurant_id, waiting ? "menu files not read yet" : "");
    return () => setUnsavedChanges("menubot", null, "");
  }, [files.length, pastedMenuText, form.restaurant_id]);

  return (
    <OwnerLayout
      title="Menubot"
    >
      <MenusTabs active="add" />
      <PageCard style={{ padding: "22px 24px" }}>
        {fromAgent ? (
          <Link to={agentRunId ? `/owner/bots/agent?run=${agentRunId}` : "/owner/bots/agent"} style={{ ...smallButtonStyle, display: "inline-block", textDecoration: "none", color: "inherit", marginBottom: 12 }}>
            ← Back to ScoutBot
          </Link>
        ) : null}
        <StepNav current={step} jobId={jobId} restaurantId={job?.job?.restaurant_id || null} />

        {error ? <Notice tone="error">{error}</Notice> : null}

        {step === "restaurant" ? (
          <div>
            <Field label="What are you adding?">
              <select value={form.target_type} onChange={setField("target_type")} style={inputStyle}>
                {TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Restaurant name">
              <input style={inputStyle} value={form.target_name} onChange={setField("target_name")} placeholder="e.g. Daikokuya" />
            </Field>
            <Field label="City or area" hint="Helps Menubot find the right business and the right branch's menu.">
              <input style={inputStyle} value={form.target_location} onChange={setField("target_location")} placeholder="e.g. Little Tokyo, Los Angeles, CA" />
            </Field>

            <div style={{ display: "flex", gap: 10, alignItems: "flex-start", flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 220px" }}>
                <Field
                  label="Already on Menuply? Restaurant ID (optional)"
                  hint="With an ID the menu goes onto that existing profile — no duplicate restaurant is created."
                >
                  <input style={inputStyle} value={form.restaurant_id} onChange={setField("restaurant_id")} inputMode="numeric" placeholder="e.g. 2136" />
                </Field>
              </div>
              <button
                type="button"
                onClick={handleLookup}
                disabled={Boolean(busy) || (!form.restaurant_id && !form.target_name.trim())}
                style={{ ...secondaryButtonStyle, marginTop: 22 }}
              >
                {busy === "lookup" ? "Checking…" : "Check existing"}
              </button>
            </div>

            {lookup ? (
              lookup.match ? (
                <Notice tone="ok">
                  Menu will go onto <RestaurantSummary restaurant={lookup.match} />
                  {Number(lookup.match.menu_item_count) > 0 ? ` — it already has ${lookup.match.menu_item_count} menu items.` : "."}
                  {lookup.match.claim_status === "claimed" ? " This restaurant is claimed; only its operator can change the menu." : ""}
                </Notice>
              ) : (lookup.candidates || []).length ? (
                <Notice tone="warn">
                  <div style={{ marginBottom: 8 }}>Several existing restaurants look similar — pick one, or continue to create a new restaurant:</div>
                  <CandidateList candidates={lookup.candidates} onChoose={chooseRestaurant} buttonLabel="Use this" disabled={Boolean(busy)} />
                </Notice>
              ) : (
                <Notice>No existing restaurant found — Menubot will create a new profile.</Notice>
              )
            ) : null}

            {/* A-MENUBOT: brand versus location. The server decides whether this activity needs a store (/api/subject-scope). */}
            {!isFranchise && /^\d+$/.test(String(form.restaurant_id || "")) ? (
              <BrandOrLocationChoice
                restaurantId={Number(form.restaurant_id)}
                activity={isPriceMode(form.update_mode) ? "store_prices" : "menu_content"}
                renderLocationPicker={(scope) => (
                  <OwnerBrandStorePicker
                    restaurant={{ id: scope.brand_restaurant_id || Number(form.restaurant_id), restaurant_name: scope.chain?.name, is_canonical_parent: true }}
                    onOpenStore={(store) => setForm((f) => ({ ...f, restaurant_id: String(store.id), target_name: store.restaurant_name || f.target_name }))}
                  />
                )}
              />
            ) : null}

            <details style={{ marginTop: 12 }}>
              <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 700, color: OWNER_COLORS.accent }}>More options</summary>
              <Field label="Add to a cluster (optional)">
                <select value={form.cluster_slug} onChange={setField("cluster_slug")} style={inputStyle}>
                  <option value="">No cluster</option>
                  {clusters.map((c) => (
                    <option key={c.id} value={c.slug}>{c.name}{c.city ? ` — ${c.city}` : ""}</option>
                  ))}
                </select>
              </Field>

              {isFranchise ? (
                <Field label="Existing chain ID (optional)">
                  <input style={inputStyle} value={form.chain_id} onChange={setField("chain_id")} inputMode="numeric" />
                </Field>
              ) : null}
            </details>

            <div style={{ marginTop: 20 }}>
              <button type="button" disabled={Boolean(busy)} onClick={handleRestaurantNext} style={primaryButtonStyle({ busy: Boolean(busy) })}>
                {busy === "save" ? "Saving…" : "Next: menu sources →"}
              </button>
            </div>
          </div>
        ) : null}

        {step === "sources" ? (
          <div>
            <Field
              label="Menu links (optional, one per line)"
              hint={
                isFranchise
                  ? "For a franchise, paste the brand's official menu page or PDF."
                  : "Leave empty and Menubot will look up the restaurant's website and find its menu."
              }
            >
              <textarea style={{ ...inputStyle, minHeight: 90 }} value={form.menu_urls} onChange={setField("menu_urls")} placeholder="https://restaurant.com/menu" />
            </Field>
            <Field
              label="Menu photos, screenshots, or PDFs (optional)"
              hint={`The most reliable source — photos and PDFs are read with OCR. Any number of files, ${MAX_FILE_MB} MB each.`}
            >
              <OwnerFilePicker files={files} onChange={setFiles} accept="image/*,.pdf,.txt,.md" disabled={Boolean(uploadProgress)} label="Menu files" />
            </Field>
            {evidenceFiles.length ? (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>Already uploaded</div>
                <MenubotSavedSources key={jobId} jobId={jobId} evidence={evidenceFiles} savedHashes={research.source_evidence} />
              </div>
            ) : null}
            <Field
              label="Paste menu text (optional)"
              hint="For sites Menubot can't open (Toast ordering sites, “verify you are human” checks): open the menu page in your browser, select all (⌘A), copy, and paste it here. Prices and sections are read from the text."
            >
              <textarea
                style={{ ...inputStyle, minHeight: 110, fontFamily: "inherit" }}
                value={pastedMenuText}
                onChange={(e) => setPastedMenuText(e.target.value)}
                placeholder={"Coffee\nLatte\n$6.00\nCortado\n$5.00"}
              />
            </Field>
            <Field label="Notes (optional)">
              <textarea style={{ ...inputStyle, minHeight: 60 }} value={form.admin_notes} onChange={setNotes} />
            </Field>
            {!isFranchise || form.target_type === "location" ? (
              <label style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 4, fontSize: 14, lineHeight: 1.4 }}>
                <input
                  type="checkbox"
                  checked={isPriceMode(form.update_mode)}
                  onChange={(e) => {
                    setUpdateModeTouched(true);
                    setForm((f) => ({ ...f, update_mode: e.target.checked ? PRICES_AND_DISHES : "menu" }));
                  }}
                  style={{ marginTop: 3 }}
                />
                <span>
                  <strong>Update prices on the current menu</strong>
                  <span style={{ display: "block", fontSize: 12, color: OWNER_COLORS.muted }}>
                    Prices read from your screenshots or pasted text replace the prices of the same menu items on Menuply. Nothing is removed.
                  </span>
                </span>
              </label>
            ) : null}
            {isPriceMode(form.update_mode) && (!isFranchise || form.target_type === "location") ? (
              <div style={{ display: "grid", gap: 6, margin: "8px 0 0 26px", fontSize: 14 }}>
                {[
                  [PRICES_AND_DISHES, "Update prices and add new menu items", "Prices go to CK. Menu items that aren't on the menu yet are listed; send them as a separate menu."],
                  ["prices", "Update prices only", "Menu items that aren't on the menu are listed, not added."],
                ].map(([value, label, hint]) => (
                  <label key={value} style={{ display: "flex", gap: 8, alignItems: "flex-start", lineHeight: 1.4 }}>
                    <input
                      type="radio"
                      name="price-update-choice"
                      checked={form.update_mode === value}
                      onChange={() => {
                        setUpdateModeTouched(true);
                        setForm((f) => ({ ...f, update_mode: value }));
                      }}
                      style={{ marginTop: 3 }}
                    />
                    <span>
                      {label}
                      <span style={{ display: "block", fontSize: 12, color: OWNER_COLORS.muted }}>{hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            ) : null}
            {busy === "find" ? (
              <Notice>
                {uploadProgress || "Finding and reading the menu… websites and photos can take up to a minute."}
                {/* Files read are counted; the search itself has no measurable steps, so its bar only shows activity. */}
                <progress
                  data-testid="menubot-progress"
                  aria-label="Menu reading progress"
                  style={{ display: "block", width: "100%", marginTop: 8, accentColor: OWNER_COLORS.accent }}
                  {...(uploadCount ? { value: uploadCount.done, max: uploadCount.total } : {})}
                />
              </Notice>
            ) : null}

            <div style={{ marginTop: 20, display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="button" disabled={Boolean(busy)} onClick={handleFind} style={primaryButtonStyle({ busy: Boolean(busy) })}>
                {busy === "find" ? "Finding menu…" : "Find menu →"}
              </button>
              <button type="button" disabled={Boolean(busy)} onClick={() => setStep("restaurant")} style={secondaryButtonStyle}>
                Back
              </button>
            </div>
          </div>
        ) : null}

        {step === "review" ? (
          <div>
            {failedRead && !published && !editingMenu ? (
              <div data-testid="menubot-cannot-send">
                <Notice tone="error">
                  <strong style={{ fontSize: 15 }}>This menu can’t be sent to CK: it was read too badly.</strong> ({failedRead})
                  <ol style={{ margin: "8px 0", paddingLeft: 20 }}>
                    <li>Take clear photos or screenshots of the menu, one page or one column in each.</li>
                    <li>Press the button below, delete the old link, and add the photos (or paste the menu text).</li>
                    <li>Press <strong>Find menu</strong>. When it reads cleanly, Send turns up here.</li>
                  </ol>
                  <button type="button" disabled={Boolean(busy)} onClick={() => setStep("sources")} style={primaryButtonStyle()}>
                    Add a clearer menu
                  </button>
                </Notice>
              </div>
            ) : null}
            {published ? (
              applyResult.price_ck ? (
                <PriceCkResult jobId={jobId} lines={applyResult.price_ck.lines || []} onChanged={() => refresh(jobId)} />
              ) : (applyResult.errors || []).length ? (
                <Notice tone="warn">
                  <strong>Published with problems:</strong>
                  <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                    {applyResult.errors.map((e, i) => <li key={i}>{e.error}</li>)}
                  </ul>
                </Notice>
              ) : applyResult.held_for_ck || applyResult.nothing_new || applyResult.ck_status ? (
                // What CK did with it, in the same words as the restaurant menu screen (2026-12-30).
                <MenuSendResult result={applyResult} />
              ) : (
                <Notice tone="ok">
                  {(() => {
                    const prices = (applyResult.updated || []).find((u) => u.entity === "menu_prices");
                    return prices ? (
                      <>
                        <strong>Prices updated.</strong> {prices.updated} price{prices.updated === 1 ? "" : "s"} changed
                        {prices.target === "market_overrides"
                          ? ` across ${prices.stores_updated} of ${prices.store_count} ${prices.market || "area"} stores`
                          : prices.target === "store_overrides"
                            ? " on this store only"
                            : ""}
                        .
                      </>
                    ) : (
                      <>
                        <strong>Published.</strong> The menu is live.
                        {(() => {
                          const place = (applyResult.updated || []).find((u) => u.entity === "menu_placement" && u.menu_name);
                          if (!place) return null;
                          return ` Added to “${place.menu_name}”${place.tab?.sections?.length ? `, with its own tab “${place.tab.label}”` : ""}${place.mode === "replace" ? `; ${place.hidden || 0} earlier menu items were hidden` : "; the menu items already there were not touched"}${place.restore_point_id ? `. Restore point #${place.restore_point_id} was saved first.` : "."}`;
                        })()}
                      </>
                    );
                  })()}
                  {(() => {
                    const fanout = (applyResult.updated || []).find((u) => u.entity === "chain_menu_fanout");
                    if (!fanout) return null;
                    const chainName = chainStore?.chain_name || "chain";
                    if (fanoutProgress?.status === "completed") {
                      return fanoutProgress.failed
                        ? ` ${fanoutProgress.published} of ${fanoutProgress.total} other ${chainName} stores updated; ${fanoutProgress.failed} failed (see History).`
                        : ` All ${fanoutProgress.total} other ${chainName} stores are updated too.`;
                    }
                    if (fanoutProgress?.status === "failed") {
                      return ` Updating the other ${chainName} stores stopped after ${fanoutProgress.published} of ${fanoutProgress.total}: ${fanoutProgress.error || "see History"}.`;
                    }
                    const done = fanoutProgress ? (fanoutProgress.published || 0) + (fanoutProgress.failed || 0) : 0;
                    return ` Now updating the other ${fanout.stores_queued} ${chainName} stores in the background${done ? ` (${done} of ${fanout.stores_queued} done)` : ""}.`;
                  })()}
                </Notice>
              )
            ) : row?.status === "applying" ? (
              <Notice>Sending… This page updates by itself when it's done. You can leave; History shows the result.</Notice>
            ) : row?.status === "failed" && row?.error_message ? (
              <Notice tone="error"><strong>Not published:</strong> {row.error_message}</Notice>
            ) : null}

            {published && applyResult.restaurant_id ? (
              <div style={{ marginBottom: 16, fontSize: 14, display: "flex", gap: 14, flexWrap: "wrap" }}>
                <a href={`/restaurants/${applyResult.restaurant_id}`} target="_blank" rel="noreferrer" style={{ color: OWNER_COLORS.accent, fontWeight: 700 }}>
                  Open public profile ↗
                </a>
                <Link to={`/owner/restaurant-manager?restaurant=${applyResult.restaurant_id}&section=menus`} style={{ color: OWNER_COLORS.accent, fontWeight: 700 }}>
                  Edit in menu console
                </Link>
              </div>
            ) : null}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 16 }}>
              {[
                ...(pricePlan
                  ? [["Price changes", priceChangeCount], ...(newDishCount ? [["New menu items", newDishCount]] : [])]
                  : [["Menu items", items.length]]),
                ["Hours", (research.hours || []).length ? `${research.hours.length} days` : "—"],
                ["Phone", research.identity?.phone || "—"],
                ["Cluster", clusterName || "—"],
              ].map(([label, value]) => (
                <div key={label} style={{ padding: 12, borderRadius: 12, background: "#faf8f6", border: `1px solid ${OWNER_COLORS.line}` }}>
                  <div style={{ fontSize: 12, color: OWNER_COLORS.muted }}>{label}</div>
                  <div style={{ fontSize: 18, fontWeight: 800, overflowWrap: "anywhere" }}>{value}</div>
                </div>
              ))}
            </div>

            <div style={{ fontSize: 14, marginBottom: 12, lineHeight: 1.5 }}>
              {pricePlan && research.restaurant ? (
                <>Updates prices on <RestaurantSummary restaurant={research.restaurant} />.</>
              ) : chainStore && research.restaurant ? (
                <>Store: <RestaurantSummary restaurant={research.restaurant} />.</>
              ) : research.restaurant ? (
                <>Menu goes onto existing restaurant <RestaurantSummary restaurant={research.restaurant} />.</>
              ) : isFranchise ? (
                <>Updates the <strong>{row?.target_name}</strong> chain menu and its locations.</>
              ) : (
                <>Creates a new restaurant: <strong>{row?.target_name}</strong>{row?.target_location ? ` (${row.target_location})` : ""}.</>
              )}
              {research.discovery?.chosen_url ? (
                <div style={{ fontSize: 12, color: OWNER_COLORS.muted }}>
                  Menu found at{" "}
                  <a href={research.discovery.chosen_url} target="_blank" rel="noreferrer" style={{ color: OWNER_COLORS.accent }}>
                    {research.discovery.chosen_url}
                  </a>
                </div>
              ) : null}
            </div>

            {marketPlan ? (
              <Notice tone="warn">
                Menubot can't set prices for a whole market, so this list can't be applied.
              </Notice>
            ) : chainStore?.message ? (
              <Notice tone={items.length ? "info" : "warn"}>
                <strong>{chainStore.chain_name} chain store.</strong> {chainStore.message}
              </Notice>
            ) : null}

            {needsRestaurantChoice ? (
              <Notice tone="warn">
                <div style={{ marginBottom: 8 }}>
                  <strong>Which restaurant is this?</strong> Several existing profiles match — choose one so the menu isn't added to the wrong place:
                </div>
                <CandidateList candidates={restaurantConflict.candidates} onChoose={handleChooseCandidate} buttonLabel="This one" disabled={Boolean(busy)} />
              </Notice>
            ) : null}

            {(research.gaps || []).length ? (
              <Notice tone="warn">
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {research.gaps.map((g, i) => <li key={i}>{g}</li>)}
                </ul>
              </Notice>
            ) : null}

            {pricePlan?.mostly_new && pricePlan.add_new_dishes && !published ? (
              <Notice tone="warn">
                Most of these menu items aren't on the menu yet, and "Update prices only" won't add them.{" "}
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={handleAddNewDishes}
                  style={{ background: "none", border: 0, padding: 0, color: OWNER_COLORS.accent, fontWeight: 700, cursor: "pointer", font: "inherit" }}
                >
                  {busy === "find" ? "Reading again…" : `Add the ${pricePlan.not_on_menu?.length || ""} new menu items too`}
                </button>
              </Notice>
            ) : null}

            {pricePlan && editingPrices && !published && !marketPlan ? (
              <>
                {needsVerification ? <MenubotVerification jobId={jobId} canEdit={false} sourceOnly /> : null}
                <PriceLineEditor
                  jobId={jobId}
                  plan={research.price_update || pricePlan}
                  onCancel={() => setEditingPrices(false)}
                  onSaved={async () => {
                    await refresh(jobId);
                    setEditingPrices(false);
                  }}
                />
              </>
            ) : pricePlan ? (
              published && applyResult.price_ck ? null : (
                <>
                  <PriceChanges plan={pricePlan} />
                  {!published && !marketPlan && !applying ? (
                    <button type="button" style={{ ...smallButtonStyle, marginTop: 10 }} onClick={() => setEditingPrices(true)}>
                      Correct lines
                    </button>
                  ) : null}
                </>
              )
            ) : editingMenu ? (
              <>
                {needsVerification ? <MenubotVerification jobId={jobId} canEdit={false} sourceOnly /> : null}
                <MenuEditor items={items} saving={busy === "save-menu"} onSave={handleSaveMenu} onCancel={() => setEditingMenu(false)} />
              </>
            ) : items.length ? (
              <MenuPreview items={items} />
            ) : chainStore ? null : (
              <Notice tone="error">
                No menu items found yet. Go back and paste the menu text, add menu photos or a PDF, or a direct link to the menu page.
              </Notice>
            )}

            {addChoicesEligible ? (
              <MenuAddChoices
                restaurantId={row.restaurant_id}
                dishCount={items.length}
                value={addChoices}
                onChange={patchAddChoices}
                onInfo={setPlacementInfo}
                jobId={row.id}
                revision={row.updated_at}
                disabled={Boolean(busy) || applying}
              />
            ) : null}

            {preview.requires_confirmation && !published && !marketPlan ? (
              <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14, fontSize: 13 }}>
                <input type="checkbox" checked={confirmLarge} onChange={(e) => setConfirmLarge(e.target.checked)} />
                I confirm this franchise-wide or large change should be published.
              </label>
            ) : null}

            {!research.quality && !published && evidenceFiles.length ? (
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 13 }}>
                  This menu was read before Menubot kept copies of its sources. Add the files again under "Back to sources" and
                  run Find menu to see them.
                </div>
                <MenubotSavedSources key={jobId} jobId={jobId} evidence={evidenceFiles} savedHashes={research.source_evidence} />
              </div>
            ) : null}

            {needsVerification && !editingMenu && !editingPrices ? (
              <MenubotVerification
                jobId={jobId}
                revision={row.updated_at}
                canEdit={canEditMenu}
                onStatus={setVerification}
                shortcutSlot={published ? null : verifySlot}
                onFailed={setFailedRead}
                onReady={setSendCheck}
                onEdit={() => setEditingMenu(true)}
                onAddSources={() => setStep("sources")}
                onReadAgain={() => run("find", async () => {
                  await findKnowledgeBotMenu(jobId);
                  await refresh(jobId);
                })}
                onRejected={() => run("reject", async () => refresh(jobId))}
              />
            ) : null}
            <div ref={setVerifySlot} />
            <div style={{ marginTop: 20, display: "flex", gap: 10, flexWrap: "wrap" }}>
              {published ? (
                <button type="button" onClick={startOver} style={primaryButtonStyle()}>
                  Add another menu
                </button>
              ) : failedRead || marketPlan ? null : (
                <button
                  type="button"
                  disabled={Boolean(busy) || publishBlocked || editingMenu || editingPrices || awaitingVerification}
                  title={editingMenu ? "Save or cancel your changes first" : awaitingVerification ? "Open the source first (step 1 above)" : undefined}
                  onClick={handlePublish}
                  style={primaryButtonStyle({ busy: Boolean(busy), disabled: publishBlocked || editingMenu || editingPrices || awaitingVerification })}
                >
                  {busy === "publish"
                    ? "Sending…"
                    : pricePlan
                      ? `Send ${priceChangeCount} price${priceChangeCount === 1 ? "" : "s"} to CK`
                      : chainStore?.ready
                        ? `Send ${chainStore.chain_name} menu for this store to CK (${items.length} items)`
                        : addChoicesActive && items.length
                          ? effectiveAddMode === "replace"
                            ? `Replace the menu with ${items.length} items`
                            : effectiveAddMode === "tab"
                              ? `Add ${items.length} items as a new tab`
                              : effectiveAddMode === "add"
                                ? `Add ${items.length} items to “${placementInfo.target_menu?.name || "the menu"}”`
                                : `Send ${items.length} items to CK`
                          : items.length
                            ? `Send ${items.length} items to CK`
                            : "Publish"}
                </button>
              )}
              {canEditMenu && !editingMenu ? (
                <button type="button" disabled={Boolean(busy)} onClick={() => setEditingMenu(true)} style={secondaryButtonStyle}>
                  {items.length ? "Edit menu" : "Type the menu in"}
                </button>
              ) : null}
              {!published ? (
                <button type="button" disabled={Boolean(busy)} onClick={() => setStep("sources")} style={secondaryButtonStyle}>
                  Back to sources
                </button>
              ) : null}
            </div>

            <MenuRestorePanel restaurantId={row?.restaurant_id || applyResult?.restaurant_id || null} refreshKey={published ? 1 : 0} />

            <details style={{ marginTop: 20 }}>
              <summary style={{ cursor: "pointer", fontSize: 12, color: OWNER_COLORS.muted }}>Technical details</summary>
              <pre style={{ marginTop: 8, padding: 12, borderRadius: 10, background: "#faf8f6", border: `1px solid ${OWNER_COLORS.line}`, fontSize: 11, overflow: "auto", maxHeight: 320 }}>
                {JSON.stringify({ status: row?.status, preview_plan: preview, apply_result: applyResult, discovery: research.discovery, chain_store: chainStore, url_errors: research.web_research?.errors }, null, 2)}
              </pre>
            </details>
          </div>
        ) : null}
      </PageCard>
    </OwnerLayout>
  );
}
