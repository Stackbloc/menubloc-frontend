import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import OwnerLayout, { OWNER_COLORS, PageCard, SectionTitle } from "./OwnerLayout.jsx";
import { MenuEditor, StatusChip, inputStyle } from "./ownerMenuEditorComponents.jsx";
import OwnerMenuRestaurantFinder, { saveRecentRestaurant } from "./OwnerMenuRestaurantFinder.jsx";
import OcrEditSplitLayout from "./OcrEditSplitLayout.jsx";
import OwnerBrandStorePicker, { isBrandRecord } from "./OwnerBrandStorePicker.jsx";
import OwnerMleLocations from "./OwnerMleLocations.jsx";
import OwnerRestaurantSources from "./OwnerRestaurantSources.jsx";
import OwnerProfileManager from "./OwnerProfileManager.jsx";
import OwnerRestaurantDealsPanel from "./OwnerRestaurantDealsPanel.jsx";
import OwnerRestaurantReservationsPanel from "./OwnerRestaurantReservationsPanel.jsx";
import OwnerRestaurantEventsPanel from "./OwnerRestaurantEventsPanel.jsx";
import { SelectedFileList } from "../../components/files/OwnerFilePicker.jsx";
import { moveFile } from "../../lib/ownerFileSelection.js";
import {
  BusinessTypeConvertPanel,
  BusinessTypeCreateField,
  EMPTY_BUSINESS_TYPE,
  businessTypeMissing,
  businessTypePayload,
} from "./OwnerBusinessType.jsx";
import {
  bulkReviewItems,
  createKnowledgeBotJob,
  listKnowledgeBotJobs,
  findKnowledgeBotMenu,
  createMenuConsoleMenu,
  createMenuConsoleRestaurant,
  getMenuConsoleMenu,
  getMenuConsoleProfileSchema,
  getMenuConsoleRestaurant,
  getMenuConsoleRestaurantMenus,
  getOwnerMenuUpload,
  getOwnerMenuUploads,
  getUploadReviewItems,
  publishUpload,
  submitOwnerMenuFilePdf,
  unpublishMenuConsoleMenu,
  updateMenuConsoleMenu,
  updateMenuConsoleRestaurant,
  deleteMenuConsoleMenu,
  clearMenuConsoleMenuItems,
  deleteMenuConsoleRestaurant,
  getMenuConsoleRestaurantDeleteImpact,
  getMenuConsoleClusterOrder,
  listMenuConsoleAvailableClusters,
  setMenuConsoleClusterPosition,
  setMenuConsoleRestaurantClusters,
} from "../../lib/ownerApi.js";

const fieldLabel = {
  display: "block",
  fontSize: 11,
  fontWeight: 700,
  color: OWNER_COLORS.muted,
  marginBottom: 4,
  textTransform: "uppercase",
  letterSpacing: "0.05em",
};

const STEPS = [
  { key: "profile", label: "1. Add Restaurant" },
  { key: "attach", label: "2. Upload Menu" },
  { key: "review", label: "3. Review & Edit" },
];

const MAX_MENU_UPLOAD_BYTES = 100 * 1024 * 1024;

/** Stable-ish key so re-picking the same phone photo does not duplicate the queue. */import {
  asRestaurant,
  beginRestaurantWork,
  clearActiveRestaurant,
  confirmLeaveUnsaved,
  saveRestaurantDraft,
  setUnsavedChanges,
  takeRestaurantDraft,
} from "../../lib/ownerRestaurantContext.js";

function ownerUploadFileKey(file) {
  return `${file.name}::${file.size}::${file.lastModified}`;
}

function formatOwnerUploadBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function ownerUploadTooLargeMessage(file) {
  return `${file.name} is too large (${formatOwnerUploadBytes(file.size)}). Maximum is 100 MB. Compress the PDF or upload page photos instead.`;
}

/** iOS Photos often offers HEIC; OCR stack expects JPEG/PNG/WebP. */
function isOwnerUploadHeic(file) {
  const name = String(file?.name || "").toLowerCase();
  const type = String(file?.type || "").toLowerCase();
  return (
    name.endsWith(".heic") ||
    name.endsWith(".heif") ||
    type === "image/heic" ||
    type === "image/heif"
  );
}

function ownerUploadHeicMessage(file) {
  return `${file.name}: HEIC/HEIF is not supported. In Photos, choose JPEG/PNG, or export as JPEG before uploading.`;
}

const FALLBACK_MENU_TYPE_OPTIONS = [
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "breakfast", label: "Breakfast" },
  { value: "brunch", label: "Brunch" },
  { value: "bar", label: "Bar" },
  { value: "happy_hour", label: "Happy Hour" },
  { value: "late_night", label: "Late Night" },
  { value: "drinks", label: "Drinks" },
  { value: "catering", label: "Catering" },
  { value: "other", label: "Other" },
];

function normalizeMenuNameKey(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function nextAdditionalMenuDraft(existingMenus, schemaTypes) {
  const options = (Array.isArray(schemaTypes) && schemaTypes.length)
    ? schemaTypes
    : FALLBACK_MENU_TYPE_OPTIONS;
  const usedTypes = new Set(
    (existingMenus || [])
      .map((m) => String(m.menu_type || "").trim().toLowerCase())
      .filter(Boolean)
  );
  const unused = options.find((opt) => opt?.value && !usedTypes.has(String(opt.value).toLowerCase()))
    || options.find((opt) => String(opt?.value || "").toLowerCase() !== "main")
    || options[0]
    || { value: "other", label: "Other" };
  const typeValue = String(unused.value || "other").toLowerCase();
  const typeLabel = unused.label || typeValue;
  const usedNames = new Set(
    (existingMenus || []).map((m) => normalizeMenuNameKey(m.display_name || m.name))
  );
  let name = `${typeLabel} Menu`;
  if (usedNames.has(normalizeMenuNameKey(name))) {
    let n = 2;
    while (usedNames.has(normalizeMenuNameKey(`${typeLabel} Menu ${n}`))) n += 1;
    name = `${typeLabel} Menu ${n}`;
  }
  return { display_name: name, menu_type: typeValue };
}

function sortMenusByDisplayPriority(menus) {
  return [...(menus || [])].sort((a, b) => {
    const aRaw = Number(a?.display_priority ?? a?.sort_order);
    const bRaw = Number(b?.display_priority ?? b?.sort_order);
    const aPri = Number.isFinite(aRaw) ? aRaw : Number.MAX_SAFE_INTEGER;
    const bPri = Number.isFinite(bRaw) ? bRaw : Number.MAX_SAFE_INTEGER;
    if (aPri !== bPri) return aPri - bPri;
    if (a.is_primary && !b.is_primary) return -1;
    if (!a.is_primary && b.is_primary) return 1;
    return Number(a.id || 0) - Number(b.id || 0);
  });
}

function mergeOwnerUploadFiles(existing, incoming) {
  const seen = new Set(existing.map(ownerUploadFileKey));
  const next = [...existing];
  for (const file of incoming) {
    const key = ownerUploadFileKey(file);
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(file);
  }
  return next;
}

/** Flatten per-upload page lists (each photo upload is page 1) into one 1..N source. */
function mergeBatchUploadPages(pageLists) {
  const merged = [];
  for (const pages of pageLists) {
    const ordered = [...(pages || [])].sort(
      (a, b) => Number(a.page_number || 0) - Number(b.page_number || 0)
    );
    for (const page of ordered) {
      merged.push({ ...page, source_page_number: page.page_number, page_number: merged.length + 1 });
    }
  }
  return merged;
}

/** One id per Upload & Parse click so multi-photo uploads stay grouped. */
function newOwnerUploadBatchId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `batch-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function clearOwnerUploadInputRefs(...refs) {
  for (const ref of refs) {
    if (ref?.current) ref.current.value = "";
  }
}

/** Append picked files under the 100 MB cap; reject HEIC; reset input for another pick. */
function applyOwnerUploadPick(event, { setFiles, setUploadMsg }) {
  const picked = Array.from(event.target.files || []);
  const heic = picked.filter(isOwnerUploadHeic);
  const nonHeic = picked.filter((file) => !isOwnerUploadHeic(file));
  const tooBig = nonHeic.filter((file) => Number(file.size) > MAX_MENU_UPLOAD_BYTES);
  const ok = nonHeic.filter((file) => Number(file.size) <= MAX_MENU_UPLOAD_BYTES);
  if (ok.length) {
    setFiles((prev) => mergeOwnerUploadFiles(prev, ok));
  }
  const errors = [
    ...heic.map(ownerUploadHeicMessage),
    ...tooBig.map(ownerUploadTooLargeMessage),
  ];
  if (errors.length) {
    setUploadMsg({
      ok: false,
      parseStatus: "upload_failed",
      message: errors.join(" "),
    });
  }
  // Reset so the same path can be chosen again and another phone pick can open.
  event.target.value = "";
}

// Create clears ?create/&fresh, which re-keys (remounts) this workspace; hand the
// post-create cluster result to the remounted instance by restaurant id.
const pendingClusterNotices = new Map();

const EMPTY_PROFILE = {
  restaurant_name: "",
  restaurant_type: "",
  address_line1: "",
  city: "",
  state: "",
  postal_code: "",
  country_code: "US",
  cuisine: "",
  price_tier: "",
  service_model: [],
  status: "draft",
  subscription_plan: "unverified",
  phone: "",
  website: "",
  lat: "",
  lng: "",
  cluster_ids: [],
};

const MAX_CLUSTERS_PER_RESTAURANT = 12;

function clusterLabel(cluster) {
  if (!cluster) return "";
  const where = cluster.city ? ` · ${cluster.city}${cluster.state ? `, ${cluster.state}` : ""}` : "";
  return `${cluster.name}${where}`;
}

/**
 * Owner console membership list; null when the backend predates owner_clusters, or for a
 * brand record that isn't in any cluster (its stores are clustered from Locations instead).
 */
function ownerClusterIds(r = {}) {
  if (!Array.isArray(r.owner_clusters)) return null;
  if (isBrandRecord(r) && !r.owner_clusters.length) return null;
  return r.owner_clusters.map((c) => Number(c.id)).filter((id) => id > 0);
}

function sameIdSet(a = [], b = []) {
  if (a.length !== b.length) return false;
  const set = new Set(a.map(Number));
  return b.every((id) => set.has(Number(id)));
}

function ClusterPicker({ selectedIds, options, knownClusters, onChange, disabled }) {
  const byId = new Map();
  // Memberships last: they carry is_public, which the available list does not.
  for (const c of [...(options || []), ...(knownClusters || [])]) byId.set(Number(c.id), c);
  const selected = (selectedIds || []).map(Number);
  const addable = (options || []).filter((c) => !selected.includes(Number(c.id)));
  const atLimit = selected.length >= MAX_CLUSTERS_PER_RESTAURANT;
  return (
    <div data-testid="owner-restaurant-cluster-picker">
      <label style={fieldLabel}>Clusters (optional)</label>
      {selected.length > 0 ? (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          {selected.map((id) => (
            <span
              key={id}
              data-testid="owner-restaurant-cluster-chip"
              style={{
                display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 6px 4px 10px",
                borderRadius: 20, fontSize: 12, fontWeight: 600,
                border: `1px solid ${OWNER_COLORS.accent}`, background: OWNER_COLORS.accentSoft, color: OWNER_COLORS.accent,
              }}
            >
              {byId.has(id) ? clusterLabel(byId.get(id)) : `Cluster #${id}`}
              {byId.get(id)?.is_public === false ? <span style={{ fontWeight: 500, opacity: 0.8 }}>(not public)</span> : null}
              <button
                type="button"
                aria-label={`Remove from ${byId.get(id)?.name || `cluster #${id}`}`}
                disabled={disabled}
                onClick={() => onChange(selected.filter((x) => x !== id))}
                style={{
                  border: "none", background: "transparent", color: OWNER_COLORS.accent,
                  cursor: disabled ? "not-allowed" : "pointer", fontSize: 14, lineHeight: 1, padding: "0 4px",
                }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <select
        data-testid="owner-add-restaurant-cluster"
        value=""
        onChange={(e) => {
          const id = Number(e.target.value);
          if (id > 0) onChange([...selected, id]);
        }}
        style={inputStyle}
        disabled={disabled || atLimit}
      >
        <option value="">{atLimit ? `Limit of ${MAX_CLUSTERS_PER_RESTAURANT} clusters reached` : selected.length ? "Add to another cluster…" : "Add to cluster…"}</option>
        {addable.map((cluster) => (
          <option key={cluster.id} value={String(cluster.id)}>{clusterLabel(cluster)}</option>
        ))}
      </select>
    </div>
  );
}

/**
 * Saved cluster memberships: where the restaurant shows on each cluster page and
 * a way to move it. New members are added last, so on big clusters they sit
 * behind "Load more restaurants" until placed.
 */
function ClusterPositions({ restaurantId, clusterIds, clusterById }) {
  if (!restaurantId || !clusterIds?.length) return null;
  return (
    <div data-testid="owner-restaurant-cluster-positions" style={{ marginTop: 12, display: "grid", gap: 10 }}>
      <div style={fieldLabel}>Position on cluster page</div>
      {clusterIds.map((cid) => (
        <ClusterPositionRow key={cid} restaurantId={restaurantId} clusterId={cid} cluster={clusterById.get(Number(cid))} />
      ))}
    </div>
  );
}

function ClusterPositionRow({ restaurantId, clusterId, cluster }) {
  const [data, setData] = useState(null);
  const [after, setAfter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError("");
    getMenuConsoleClusterOrder(restaurantId, clusterId)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((err) => { if (!cancelled) setError(err?.status === 404 ? "" : err?.message || "Could not load the order"); });
    return () => { cancelled = true; };
  }, [restaurantId, clusterId]);

  if (!data && !error) return null;
  const pos = data?.position;

  async function save() {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const d = await setMenuConsoleClusterPosition(restaurantId, clusterId, after === "first" ? null : Number(after));
      setData(d);
      setAfter("");
      setSaved(true);
    } catch (err) {
      setError(err?.message || "Could not move it");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ padding: 10, borderRadius: 10, border: `1px solid ${OWNER_COLORS.line}`, background: "#fff", fontSize: 13 }}>
      <div style={{ fontWeight: 700 }}>{cluster ? clusterLabel(cluster) : `Cluster #${clusterId}`}</div>
      {pos ? (
        <div style={{ color: pos.on_first_page ? OWNER_COLORS.muted : "#93370d", marginTop: 2 }}>
          #{pos.position} of {pos.total}
          {pos.after ? ` · after ${pos.after.restaurant_name}` : " · first"}
          {pos.on_first_page ? " · on the first page" : ` · hidden until "Load more" (first ${pos.page_size} show)`}
        </div>
      ) : null}
      {data ? (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
          <select
            aria-label={`Show after, in ${cluster?.name || `cluster #${clusterId}`}`}
            value={after}
            onChange={(e) => { setAfter(e.target.value); setSaved(false); }}
            style={{ ...inputStyle, flex: "1 1 220px", fontSize: 13 }}
          >
            <option value="">Show it after…</option>
            <option value="first">— First on the page —</option>
            {data.order
              .filter((m) => m.restaurant_id !== Number(restaurantId))
              .map((m) => (
                <option key={m.restaurant_id} value={String(m.restaurant_id)}>
                  #{m.position} {m.restaurant_name}{m.address_line1 ? ` · ${m.address_line1}` : ""}
                </option>
              ))}
          </select>
          <button
            type="button"
            disabled={!after || busy}
            onClick={save}
            style={{
              border: "none", borderRadius: 8, padding: "6px 12px", fontWeight: 700,
              background: OWNER_COLORS.accent, color: "#fff", opacity: !after || busy ? 0.5 : 1,
              cursor: !after || busy ? "not-allowed" : "pointer",
            }}
          >
            {busy ? "Moving…" : "Move"}
          </button>
          {saved ? <span style={{ alignSelf: "center", color: "#146c2e", fontWeight: 600 }}>Moved</span> : null}
        </div>
      ) : null}
      {error ? <div style={{ color: "#b91c1c", marginTop: 6 }}>{error}</div> : null}
    </div>
  );
}

function StepHeader({ current }) {
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
      {STEPS.map((step, idx) => {
        const active = step.key === current;
        const done = STEPS.findIndex((s) => s.key === current) > idx;
        return (
          <div
            key={step.key}
            style={{
              padding: "8px 14px",
              borderRadius: 999,
              fontSize: 12,
              fontWeight: active ? 700 : 600,
              background: active ? OWNER_COLORS.accentSoft : done ? "#f0fdf4" : "#fff",
              color: active ? OWNER_COLORS.accent : done ? "#15803d" : OWNER_COLORS.muted,
              border: `1px solid ${active ? OWNER_COLORS.accent : done ? "#bbf7d0" : OWNER_COLORS.line}`,
            }}
          >
            {step.label}
          </div>
        );
      })}
    </div>
  );
}

/** Restaurant Manager sections for a found restaurant (search → modify). */
const RESTAURANT_SECTIONS = [
  { key: "details", label: "Details" },
  { key: "profile", label: "Public profile" },
  { key: "menus", label: "Menus" },
  { key: "deals", label: "Deals" },
  // Social Dining Phase 4 (BE mig 0443): table requests from diners' plans.
  { key: "reservations", label: "Reservations" },
  // Events restore (Andre 2026-11-15): venues make Events too.
  { key: "events", label: "Events" },
];

function restaurantSectionFrom(searchParams) {
  const raw = String(searchParams.get("section") || "").toLowerCase();
  return RESTAURANT_SECTIONS.some((s) => s.key === raw) ? raw : "details";
}

function RestaurantSectionTabs({ current, onChange }) {
  return (
    <div data-testid="owner-restaurant-sections" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
      {RESTAURANT_SECTIONS.map((s) => {
        const active = s.key === current;
        return (
          <button
            key={s.key}
            type="button"
            data-testid={`owner-restaurant-section-${s.key}`}
            onClick={() => onChange(s.key)}
            style={{
              padding: "8px 14px",
              borderRadius: 999,
              fontSize: 13,
              fontWeight: active ? 700 : 600,
              background: active ? OWNER_COLORS.accentSoft : "#fff",
              color: active ? OWNER_COLORS.accent : OWNER_COLORS.ink,
              border: `1px solid ${active ? OWNER_COLORS.accent : OWNER_COLORS.line}`,
              cursor: "pointer",
            }}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

function SelectField({ label, value, onChange, options, required }) {
  return (
    <div>
      <label style={fieldLabel}>{label}{required ? " *" : ""}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} style={inputStyle} required={required}>
        <option value="">— Select —</option>
        {(options || []).map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  );
}

function DuplicateWarning({ matches, onConfirm, onCancel, onSelectExisting, submitting }) {
  return (
    <div
      data-testid="owner-duplicate-restaurant-warning"
      style={{ marginBottom: 14, padding: 14, borderRadius: 10, background: "#fffbeb", border: "1px solid #fde68a" }}
    >
      <div style={{ fontWeight: 700, fontSize: 13, color: "#92400e", marginBottom: 8 }}>Similar restaurants found</div>
      <div style={{ fontSize: 12, color: "#92400e", marginBottom: 10, lineHeight: 1.45 }}>
        Discard this new profile and open an existing one, or confirm only if this is a different location.
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
        {matches.map((m) => (
          <div
            key={m.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              padding: "10px 12px",
              borderRadius: 8,
              background: "#fff",
              border: `1px solid ${OWNER_COLORS.line}`,
            }}
          >
            <div style={{ minWidth: 0, flex: "1 1 180px" }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>{m.name}</div>
              <div style={{ fontSize: 12, color: OWNER_COLORS.muted }}>
                {[m.address_line1, m.city, m.state, m.postal_code].filter(Boolean).join(", ")}
                {m.id != null ? ` · #${m.id}` : ""}
              </div>
            </div>
            <button
              type="button"
              data-testid="owner-select-existing-profile"
              disabled={submitting}
              onClick={() => onSelectExisting?.(m)}
              style={{
                padding: "8px 14px",
                borderRadius: 8,
                border: "none",
                background: OWNER_COLORS.accent,
                color: "#fff",
                fontWeight: 700,
                fontSize: 12,
                cursor: submitting ? "not-allowed" : "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Select existing profile
            </button>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" disabled={submitting} onClick={onConfirm} style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#92400e", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
          Create anyway — different location
        </button>
        <button type="button" disabled={submitting} onClick={onCancel} style={{ padding: "8px 14px", borderRadius: 8, border: `1px solid ${OWNER_COLORS.line}`, background: "#fff", fontWeight: 600, fontSize: 12, cursor: "pointer" }}>
          Go back
        </button>
      </div>
    </div>
  );
}

function profileFromRestaurant(r = {}) {
  const serviceModel = r.service_model;
  return {
    ...EMPTY_PROFILE,
    restaurant_name: r.restaurant_name || r.name || "",
    restaurant_type: r.restaurant_type || "",
    address_line1: r.address_line1 || "",
    city: r.city || "",
    state: r.state || "",
    postal_code: r.postal_code || "",
    country_code: r.country_code || "US",
    cuisine: r.cuisine || "",
    price_tier: r.price_tier || "",
    service_model: Array.isArray(serviceModel)
      ? serviceModel
      : String(serviceModel || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
    status: r.status || "draft",
    subscription_plan: r.subscription_plan || "unverified",
    phone: r.phone || "",
    website: r.website || r.website_url || "",
    lat: r.lat != null ? String(r.lat) : "",
    lng: r.lng != null ? String(r.lng) : "",
    cluster_ids: ownerClusterIds(r) || [],
  };
}

function missingCreateFields(profile = {}) {
  const missing = [];
  if (!String(profile.restaurant_name || "").trim()) missing.push("Restaurant name");
  if (!String(profile.restaurant_type || "").trim()) missing.push("Restaurant type");
  if (!String(profile.address_line1 || "").trim()) missing.push("Street address");
  if (!String(profile.city || "").trim()) missing.push("City");
  if (!String(profile.state || "").trim()) missing.push("State");
  if (!String(profile.postal_code || "").trim()) missing.push("ZIP code");
  if (!String(profile.country_code || "").trim()) missing.push("Country");
  if (!String(profile.cuisine || "").trim()) missing.push("Primary cuisine");
  if (!String(profile.price_tier || "").trim()) missing.push("Price tier");
  if (!String(profile.subscription_plan || "").trim()) missing.push("Subscription plan");
  if (!String(profile.status || "").trim()) missing.push("Status");
  if (!Array.isArray(profile.service_model) || profile.service_model.length === 0) {
    missing.push("Service model (select at least one)");
  }
  const latEmpty = profile.lat === "" || profile.lat == null;
  const lngEmpty = profile.lng === "" || profile.lng == null;
  if (latEmpty !== lngEmpty) missing.push("Latitude and longitude (both or neither)");
  if (!latEmpty && !Number.isFinite(Number(profile.lat))) missing.push("Latitude (must be a number)");
  if (!lngEmpty && !Number.isFinite(Number(profile.lng))) missing.push("Longitude (must be a number)");
  return missing;
}

export default function OwnerMenuCreateWorkspace({ embedded = false } = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [schema, setSchema] = useState(null);
  const [schemaError, setSchemaError] = useState("");
  const [clusterOptions, setClusterOptions] = useState([]);
  const [clusterNotice, setClusterNotice] = useState(null);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [businessType, setBusinessType] = useState(EMPTY_BUSINESS_TYPE);
  const [profileErr, setProfileErr] = useState("");
  const [duplicateMatches, setDuplicateMatches] = useState(null);
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [deleteImpact, setDeleteImpact] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deletingRestaurant, setDeletingRestaurant] = useState(false);

  const [restaurant, setRestaurant] = useState(null);
  const [existingRestaurant, setExistingRestaurant] = useState(false);
  const [availableMenus, setAvailableMenus] = useState([]);
  const [loadingRestaurant, setLoadingRestaurant] = useState(false);
  const [loadRestaurantErr, setLoadRestaurantErr] = useState("");
  const [menu, setMenu] = useState(null);
  const [menuDetail, setMenuDetail] = useState(null);
  const [itemPhotoUrls, setItemPhotoUrls] = useState({});

  const [menuName, setMenuName] = useState("Main Menu");
  const [menuType, setMenuType] = useState("main");
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState(null);
  const [pendingUploadId, setPendingUploadId] = useState(null);
  const [importingParsed, setImportingParsed] = useState(false);
  const photoFileRef = useRef(null);
  const pdfFileRef = useRef(null);
  const addFormRef = useRef(null);
  const nameInputRef = useRef(null);

  const [reviewItems, setReviewItems] = useState([]);
  const [reviewSessions, setReviewSessions] = useState([]);
  const [sourcePages, setSourcePages] = useState([]);
  const [latestUploadId, setLatestUploadId] = useState(null);
  const [bulkActing, setBulkActing] = useState(false);
  const [actionMsg, setActionMsg] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [menuTabBusy, setMenuTabBusy] = useState(false);
  const [uploadOpenFor, setUploadOpenFor] = useState(null);
  const navigate = useNavigate();
  const [findingOnline, setFindingOnline] = useState(false);
  const [findOnlineProblem, setFindOnlineProblem] = useState(null);
  const uploadRef = useRef(null);
  // Restaurant Manager: one restaurant, five sections (?section=details|profile|menus|deals|events).
  const section = restaurantSectionFrom(searchParams);
  const showProfilePanel = section === "details";

  const loadGenerationRef = useRef(0);
  const suppressUrlLoadRef = useRef(false);
  const prefillAppliedRef = useRef(false);
  const menuEditorRef = useRef(null);

  const step = !restaurant ? "profile" : reviewItems.length > 0 || menuDetail?.item_count > 0 ? "review" : "attach";
  const rid = restaurant?.id;
  const mid = menu?.id;

  // Menubot menus read for this restaurant and not yet published: they are not on this screen until then.
  const [waiting, setWaiting] = useState({ rid: null, jobs: [] });
  useEffect(() => {
    if (!rid) return undefined;
    let current = true;
    Promise.resolve(listKnowledgeBotJobs({ restaurant_id: rid, status: "awaiting_approval", limit: 200 }))
      .then((res) => {
        // Filtered here too, so no other restaurant's job can ever be linked.
        const jobs = (res?.jobs || []).filter((j) => Number(j.restaurant_id) === Number(rid) && j.status === "awaiting_approval");
        if (current) setWaiting({ rid, jobs });
      })
      .catch(() => {});
    return () => { current = false; };
  }, [rid]);
  // 2026-12-28 (Gong Cha): a read that found no menu items is not a menu waiting for review.
  const readNothing = (j) => j.stats?.menu_item_count === 0 || j.research_report?.menu_candidates?.length === 0;
  const readJobs = waiting.rid === rid ? waiting.jobs : []; // newest first
  const waitingJobs = readJobs.filter((j) => !readNothing(j));
  const failedRead = readJobs.length && readNothing(readJobs[0]) ? readJobs[0] : null;

  // R-026: picked files and edited details belong to this restaurant. Leaving asks first and keeps them for it.
  const [profileEdited, setProfileEdited] = useState(false);
  const mountedRef = useRef(true);
  const draftRef = useRef(null);
  draftRef.current = rid
    ? {
        rid,
        profile: profileEdited ? profile : null,
        files: uploading ? [] : files, // a running upload owns its files
        menuName,
        menuType,
      }
    : null;
  useEffect(() => {
    setUnsavedChanges("workspace-files", rid, rid && files.length && !uploading ? "menu files not uploaded" : "");
    setUnsavedChanges("workspace-profile", rid, rid && profileEdited ? "restaurant details" : "");
  }, [rid, files.length, uploading, profileEdited]);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const draft = draftRef.current;
      if (draft && (draft.profile || draft.files.length)) saveRestaurantDraft(draft.rid, "workspace", draft);
      setUnsavedChanges("workspace-files", null, "");
      setUnsavedChanges("workspace-profile", null, "");
    };
  }, []);

  const liveItemsWithPhotos = useMemo(() => {
    const sections = menuDetail?.sections || [];
    if (!sections.length) return sections;
    return sections.map((sec) => ({
      ...sec,
      items: (sec.items || []).map((it) => ({
        ...it,
        photo_url: itemPhotoUrls[it.id] || it.photo_url || null,
      })),
    }));
  }, [menuDetail?.sections, itemPhotoUrls]);

  function scrollToMenuEditor() {
    requestAnimationFrame(() => {
      menuEditorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function patchWorkspaceParams(mutator) {
    setSearchParams((params) => {
      const next = new URLSearchParams(params);
      next.set("tab", "workspace");
      mutator(next);
      return next;
    }, { replace: true });
  }

  /** Re-read the row after a business-type or location change (location count, chain). */
  async function refreshRestaurantRow() {
    if (!restaurant?.id) return;
    try {
      const res = await getMenuConsoleRestaurant(restaurant.id);
      if (!res?.restaurant) return;
      setRestaurant((prev) => ({ ...(prev || {}), ...res.restaurant }));
      // Location cluster picks change the restaurant's clusters; keep the Clusters field in step
      // so Save Restaurant Profile doesn't put back the old set.
      const ids = ownerClusterIds(res.restaurant);
      if (ids) setProfile((prev) => ({ ...prev, cluster_ids: ids }));
    } catch {
      // the panel already shows the result
    }
  }

  function setSection(nextSection) {
    setSearchParams((params) => {
      const next = new URLSearchParams(params);
      next.set("tab", "workspace");
      next.set("section", nextSection);
      return next;
    });
  }

  useEffect(() => {
    let cancelled = false;
    listMenuConsoleAvailableClusters({ limit: 500 })
      .then((data) => {
        if (!cancelled) setClusterOptions(data?.clusters || []);
      })
      .catch(() => {
        if (!cancelled) setClusterOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    getMenuConsoleProfileSchema()
      .then((data) => setSchema(data))
      .catch(() => setSchemaError("Could not load profile options."));
  }, []);

  useEffect(() => {
    if (prefillAppliedRef.current || restaurant) return;
    const wantsCreate = searchParams.get("create") === "1";
    const name = String(searchParams.get("name") || "").trim();
    const city = String(searchParams.get("city") || "").trim();
    const state = String(searchParams.get("state") || "").trim();
    if (!wantsCreate && !name && !city && !state) return;
    prefillAppliedRef.current = true;
    setProfile((prev) => ({
      ...prev,
      restaurant_name: name || prev.restaurant_name,
      city: city || prev.city,
      state: state || prev.state,
    }));
  }, [searchParams, restaurant]);

  useEffect(() => {
    const wantsCreate = searchParams.get("create") === "1";
    if (!wantsCreate || restaurant) return;
    const t = window.setTimeout(() => {
      addFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      nameInputRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(t);
  }, [searchParams, restaurant]);

  async function loadExistingRestaurant(restaurantId, seed = null, opts = {}) {
    const ridNum = Number(restaurantId);
    if (!Number.isFinite(ridNum)) return;
    const generation = ++loadGenerationRef.current;
    setLoadingRestaurant(true);
    setLoadRestaurantErr("");
    setDuplicateMatches(null);
    setClusterNotice(null);
    setProfileErr("");
    setUploadMsg(null);
    setPendingUploadId(null);
    setActionMsg("");
    try {
      const data = await getMenuConsoleRestaurantMenus(ridNum);
      if (generation !== loadGenerationRef.current) return;
      const loadedRestaurant = data.restaurant || seed || { id: ridNum };
      let fullProfile = loadedRestaurant;
      try {
        const profileRes = await getMenuConsoleRestaurant(ridNum);
        if (generation !== loadGenerationRef.current) return;
        if (profileRes?.restaurant) fullProfile = { ...loadedRestaurant, ...profileRes.restaurant };
      } catch {
        // menus payload is enough for minimal load
      }
      const normalizedRestaurant = {
        ...fullProfile,
        id: fullProfile.id || ridNum,
        restaurant_name: fullProfile.restaurant_name || fullProfile.name,
      };
      const menus = Array.isArray(data.menus) ? data.menus : [];
      // Prefer a menu that already has items. Do not invent empty shells — upload creates the menu.
      const withItems = menus.filter((m) => Number(m.item_count) > 0);
      let activeMenu = withItems.find((m) => m.is_primary)
        || withItems.find((m) => m.menu_type === "main")
        || withItems[0]
        || null;
      setRestaurant(normalizedRestaurant);
      setExistingRestaurant(true);
      if (pendingClusterNotices.has(ridNum)) {
        setClusterNotice(pendingClusterNotices.get(ridNum));
        pendingClusterNotices.delete(ridNum);
      }
      setAvailableMenus(menus);
      setProfile(profileFromRestaurant(normalizedRestaurant));
      setProfileEdited(false);
      setMenu(activeMenu);
      if (!activeMenu) setMenuDetail(null);
      if (activeMenu?.display_name) setMenuName(activeMenu.display_name);
      if (activeMenu?.menu_type) setMenuType(activeMenu.menu_type);
      saveRecentRestaurant(normalizedRestaurant);
      const draft = takeRestaurantDraft(ridNum, "workspace");
      if (draft) {
        if (draft.profile) {
          setProfile(draft.profile);
          setProfileEdited(true);
        }
        if (draft.files?.length) setFiles(draft.files);
        if (draft.menuName) setMenuName(draft.menuName);
        if (draft.menuType) setMenuType(draft.menuType);
        setActionMsg("Your unsaved changes for this restaurant were kept.");
      }
      patchWorkspaceParams((next) => {
        next.set("restaurant", String(ridNum));
        if (opts.section) next.set("section", opts.section);
        next.delete("create");
        next.delete("name");
        next.delete("city");
        next.delete("state");
      });
    } catch (err) {
      if (generation !== loadGenerationRef.current) return;
      setLoadRestaurantErr(err?.payload?.error || err?.message || "Could not load restaurant.");
    } finally {
      if (generation === loadGenerationRef.current) {
        setLoadingRestaurant(false);
      }
    }
  }

  useEffect(() => {
    const restaurantParam = searchParams.get("restaurant");
    if (!restaurantParam) {
      suppressUrlLoadRef.current = false;
      return;
    }
    if (restaurant || suppressUrlLoadRef.current) return;
    loadExistingRestaurant(restaurantParam);
  }, [searchParams, restaurant]);

  function resetWorkspaceFormState() {
    suppressUrlLoadRef.current = true;
    loadGenerationRef.current += 1;
    setRestaurant(null);
    setExistingRestaurant(false);
    setAvailableMenus([]);
    setMenu(null);
    setMenuDetail(null);
    setReviewItems([]);
    setReviewSessions([]);
    setSourcePages([]);
    setLatestUploadId(null);
    setProfile(EMPTY_PROFILE);
    setBusinessType(EMPTY_BUSINESS_TYPE);
    setMenuName("Main Menu");
    setMenuType("main");
    setFiles([]);
    setUploadMsg(null);
    setPendingUploadId(null);
    setActionMsg("");
    setClusterNotice(null);
    setProfileErr("");
    setDuplicateMatches(null);
    setLoadRestaurantErr("");
    prefillAppliedRef.current = false;
  }

  function clearSelectedRestaurant(options) {
    if (options?.force !== true && !confirmLeaveUnsaved()) return;
    clearActiveRestaurant();
    resetWorkspaceFormState();
    setSearchParams((params) => {
      const next = new URLSearchParams(params);
      next.set("tab", "workspace");
      // Return to search-only panel (not Add form).
      next.delete("create");
      next.delete("fresh");
      next.delete("restaurant");
      next.delete("section");
      return next;
    }, { replace: true });
  }

  function openAddRestaurantForm(opts = {}) {
    const q = String(opts.query || "").trim();
    resetWorkspaceFormState();
    if (q && !/^\d+$/.test(q)) {
      setProfile((prev) => ({ ...prev, restaurant_name: q }));
    }
    setSearchParams((params) => {
      const next = new URLSearchParams(params);
      next.set("tab", "workspace");
      next.set("create", "1");
      next.set("fresh", String(Date.now()));
      next.delete("restaurant");
      next.delete("section");
      if (q && !/^\d+$/.test(q)) next.set("name", q);
      else next.delete("name");
      return next;
    }, { replace: true });
  }

  // Deep-link / left-nav Add Restaurant (?create=1 without restaurant) clears in-memory selection.
  useEffect(() => {
    const wantsCreate = searchParams.get("create") === "1";
    const restaurantParam = searchParams.get("restaurant");
    if (wantsCreate && !restaurantParam && restaurant) {
      resetWorkspaceFormState();
    }
  }, [searchParams, restaurant]);

  async function selectExistingRestaurant(row, opts = {}) {
    // R-026: switching goes through the address, so the new restaurant gets its own clean workspace.
    if (restaurant?.id && Number(restaurant.id) !== Number(row.id)) {
      if (!confirmLeaveUnsaved()) return;
      patchWorkspaceParams((next) => {
        next.set("restaurant", String(row.id));
        next.delete("create");
        next.delete("fresh");
        if (opts.section) next.set("section", opts.section);
      });
      return;
    }
    await loadExistingRestaurant(row.id, row, opts);
  }

  async function reloadMenus(preferredMenuId = null) {
    if (!rid) return;
    const data = await getMenuConsoleRestaurantMenus(rid);
    const menus = Array.isArray(data.menus) ? data.menus : [];
    setAvailableMenus(menus);
    const preferred = Number(preferredMenuId);
    const nextMenu = (Number.isFinite(preferred)
      ? menus.find((m) => Number(m.id) === preferred)
      : null)
      || menus.find((m) => Number(m.id) === Number(mid))
      || menus.find((m) => m.is_primary)
      || menus[0]
      || null;
    if (nextMenu) {
      await switchMenu(nextMenu);
    } else {
      setMenu(null);
      setMenuDetail(null);
    }
    return menus;
  }

  async function handleMenuDeleted(deletedMenuId) {
    setActionMsg("Menu deleted.");
    const menus = await reloadMenus();
    if (!menus.length) {
      setMenuName("Main Menu");
      setMenuType("main");
    }
  }

  async function handleAddMenu() {
    if (!rid) return;
    const draft = nextAdditionalMenuDraft(availableMenus, schema?.menu_types);
    setPublishing(true);
    setActionMsg("");
    setUploadMsg(null);
    try {
      const created = await createMenuConsoleMenu(rid, {
        display_name: draft.display_name,
        menu_type: draft.menu_type,
      });
      const newId = created.menu?.id;
      await reloadMenus(newId);
      setMenuName(draft.display_name);
      setMenuType(draft.menu_type);
      setFiles([]);
      clearOwnerUploadInputRefs(photoFileRef, pdfFileRef);
      setActionMsg(
        `Added “${draft.display_name}” as a new menu tab. Upload its PDF or photos above — your other tabs stay as they are.`
      );
    } catch (err) {
      setActionMsg(err?.payload?.error || err?.message || "Could not add another menu.");
    } finally {
      setPublishing(false);
    }
  }

  async function handleSetPrimaryMenu(menuId) {
    if (!rid || !menuId) return;
    setMenuTabBusy(true);
    setActionMsg("");
    try {
      await updateMenuConsoleMenu(rid, menuId, { is_primary: true });
      await reloadMenus(menuId);
      setActionMsg("Default public tab updated.");
    } catch (err) {
      setActionMsg(err?.payload?.error || err?.message || "Could not set default menu.");
    } finally {
      setMenuTabBusy(false);
    }
  }

  async function handleToggleMenuActive(menuId, currentlyActive) {
    if (!rid || !menuId) return;
    const nextActive = !currentlyActive;
    setMenuTabBusy(true);
    setActionMsg("");
    try {
      await updateMenuConsoleMenu(rid, menuId, {
        is_active: nextActive,
        is_public: nextActive,
      });
      await reloadMenus(menuId);
      setActionMsg(nextActive ? "Menu activated for public tabs." : "Menu hidden from public tabs.");
    } catch (err) {
      setActionMsg(err?.payload?.error || err?.message || "Could not update menu visibility.");
    } finally {
      setMenuTabBusy(false);
    }
  }

  async function handleReorderMenu(menuId, direction) {
    if (!rid || !menuId) return;
    const ordered = sortMenusByDisplayPriority(availableMenus);
    const index = ordered.findIndex((m) => Number(m.id) === Number(menuId));
    const swapWith = index + direction;
    if (index < 0 || swapWith < 0 || swapWith >= ordered.length) return;
    const a = ordered[index];
    const b = ordered[swapWith];
    let aPri = Number(a.display_priority);
    let bPri = Number(b.display_priority);
    if (!Number.isFinite(aPri)) aPri = index * 10;
    if (!Number.isFinite(bPri)) bPri = swapWith * 10;
    if (aPri === bPri) {
      aPri = index * 10;
      bPri = swapWith * 10;
    }
    setMenuTabBusy(true);
    setActionMsg("");
    try {
      await Promise.all([
        updateMenuConsoleMenu(rid, a.id, { display_priority: bPri }),
        updateMenuConsoleMenu(rid, b.id, { display_priority: aPri }),
      ]);
      await reloadMenus(mid);
      setActionMsg("Menu tab order updated.");
    } catch (err) {
      setActionMsg(err?.payload?.error || err?.message || "Could not reorder menus.");
    } finally {
      setMenuTabBusy(false);
    }
  }

  async function handleClearMenuDishes(targetMenu) {
    if (!rid || !targetMenu?.id) return;
    const label = targetMenu.display_name || targetMenu.name || `Menu #${targetMenu.id}`;
    if (
      !window.confirm(
        `Clear all menu items from "${label}"?\n\nThis hides every menu item so you can Update OCR from scratch. The menu shell stays — do not delete the menu for a re-upload.`
      )
    ) {
      return;
    }
    setPublishing(true);
    setActionMsg("");
    setUploadMsg(null);
    try {
      const res = await clearMenuConsoleMenuItems(rid, targetMenu.id);
      await reloadMenus(targetMenu.id);
      await loadMenuState();
      setActionMsg(
        res?.message ||
          `Cleared ${res?.cleared_count ?? 0} menu items. Use Update OCR above to upload a fresh menu.`
      );
    } catch (err) {
      setActionMsg(err?.payload?.error || err?.message || "Could not clear menu items.");
    } finally {
      setPublishing(false);
    }
  }

  async function handleDeleteMenuRow(targetMenu) {
    if (!rid || !targetMenu?.id) return;
    if (targetMenu.is_primary || availableMenus.length <= 1) {
      setActionMsg(
        "This is the only / primary menu. Use Clear menu items, then Update OCR — deleting the shell is blocked."
      );
      return;
    }
    const label = targetMenu.display_name || targetMenu.name || `Menu #${targetMenu.id}`;
    if (
      !window.confirm(
        `Delete menu shell "${label}"?\n\nFor a fresh OCR upload, prefer Clear menu items instead. Delete removes this extra menu.`
      )
    ) {
      return;
    }
    setPublishing(true);
    setActionMsg("");
    setUploadMsg(null);
    try {
      await deleteMenuConsoleMenu(rid, targetMenu.id);
      await handleMenuDeleted(targetMenu.id);
    } catch (err) {
      setActionMsg(err?.payload?.error || err?.message || "Could not delete menu.");
    } finally {
      setPublishing(false);
    }
  }

  async function switchMenu(nextMenu) {
    if (!nextMenu?.id || !rid) return;
    const alreadyActive = Number(nextMenu.id) === Number(mid);
    if (alreadyActive && menuDetail) {
      scrollToMenuEditor();
      return;
    }
    setMenu(nextMenu);
    if (nextMenu.display_name) setMenuName(nextMenu.display_name);
    if (nextMenu.menu_type) setMenuType(nextMenu.menu_type);
    if (!alreadyActive) setMenuDetail(null);
    try {
      const detail = await getMenuConsoleMenu(rid, nextMenu.id);
      setMenuDetail(detail);
      setMenu(detail.menu || nextMenu);
      scrollToMenuEditor();
    } catch (err) {
      setMenuDetail(null);
      setActionMsg(err?.payload?.error || err?.message || "Could not load menu items.");
    }
  }

  function updateProfile(key, value) {
    setProfile((prev) => ({ ...prev, [key]: value }));
    setProfileEdited(true);
    setProfileErr("");
    setDuplicateMatches(null);
  }

  function toggleServiceModel(value) {
    setProfileEdited(true);
    setProfile((prev) => {
      const set = new Set(prev.service_model || []);
      if (set.has(value)) set.delete(value);
      else set.add(value);
      return { ...prev, service_model: Array.from(set) };
    });
  }

  useEffect(() => {
    if (!existingRestaurant || !rid) {
      setDeleteImpact(null);
      return;
    }
    getMenuConsoleRestaurantDeleteImpact(rid)
      .then((res) => setDeleteImpact(res.impact || null))
      .catch(() => setDeleteImpact(null));
  }, [existingRestaurant, rid]);

  async function handleDeleteRestaurant() {
    if (!rid || !deleteImpact) return;
    const expected = `DELETE ${rid}`;
    if (deleteConfirm.trim() !== expected) {
      setProfileErr(`Type "${expected}" to confirm.`);
      return;
    }
    const mode = deleteImpact.recommended_mode || "quarantine";
    const label = mode === "hard" ? "permanently delete" : "quarantine (hide from discovery)";
    if (!window.confirm(`${label} restaurant #${rid} (${restaurant?.restaurant_name || restaurant?.name})?`)) return;

    setDeletingRestaurant(true);
    setProfileErr("");
    try {
      await deleteMenuConsoleRestaurant(rid, { mode, confirm: expected });
      clearSelectedRestaurant({ force: true });
      setActionMsg(mode === "hard" ? "Restaurant permanently deleted." : "Restaurant quarantined and hidden from discovery.");
    } catch (ex) {
      setProfileErr(ex?.payload?.error || ex?.message || "Could not delete restaurant.");
    } finally {
      setDeletingRestaurant(false);
    }
  }

  async function saveExistingProfile() {
    if (!rid) return;
    setSavingProfile(true);
    setProfileErr("");
    try {
      const { cluster_ids: selectedClusterIds, ...profileFields } = profile;
      const payload = {
        ...profileFields,
        restaurant_name: profile.restaurant_name.trim(),
        address_line1: profile.address_line1.trim(),
        city: profile.city.trim(),
        state: profile.state.trim().toUpperCase(),
        postal_code: profile.postal_code.trim(),
        primary_cuisine: profile.cuisine,
        service_models: profile.service_model,
        lat: profile.lat === "" ? null : Number(profile.lat),
        lng: profile.lng === "" ? null : Number(profile.lng),
        geo_source: profile.lat !== "" && profile.lng !== "" ? "manual" : undefined,
      };
      // Replace-set save: only when the backend gave the full membership list
      // (owner_clusters) and the operator actually changed it.
      const loadedClusterIds = ownerClusterIds(restaurant);
      if (loadedClusterIds && !sameIdSet(loadedClusterIds, selectedClusterIds)) {
        payload.cluster_ids = selectedClusterIds.map(Number);
      }
      const data = await updateMenuConsoleRestaurant(rid, payload);
      setRestaurant(data.restaurant);
      setProfile(profileFromRestaurant(data.restaurant));
      setProfileEdited(false);
      setActionMsg("Restaurant profile saved.");
    } catch (ex) {
      setProfileErr(ex?.payload?.error || ex?.message || "Could not save restaurant profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function createProfile(confirmDuplicate = false) {
    setCreatingProfile(true);
    setProfileErr("");
    try {
      const missing = missingCreateFields(profile);
      const missingType = businessTypeMissing(businessType);
      if (missingType) missing.push(missingType);
      if (missing.length) {
        setProfileErr(`Complete required fields before adding: ${missing.join("; ")}.`);
        return;
      }
      const payload = {
        restaurant_name: profile.restaurant_name.trim(),
        restaurant_type: profile.restaurant_type,
        address_line1: profile.address_line1.trim(),
        city: profile.city.trim(),
        state: profile.state.trim().toUpperCase(),
        postal_code: profile.postal_code.trim(),
        country_code: profile.country_code,
        cuisine: profile.cuisine,
        primary_cuisine: profile.cuisine,
        price_tier: profile.price_tier,
        service_models: profile.service_model,
        status: profile.status,
        subscription_plan: profile.subscription_plan,
        phone: profile.phone,
        website: profile.website,
        lat: profile.lat === "" ? null : Number(profile.lat),
        lng: profile.lng === "" ? null : Number(profile.lng),
        geo_source: profile.lat !== "" && profile.lng !== "" ? "manual" : undefined,
        menu_name: menuName.trim() || "Main Menu",
        menu_type: menuType,
        confirm_duplicate: confirmDuplicate || undefined,
        ...businessTypePayload(businessType),
      };
      const data = await createMenuConsoleRestaurant(payload);
      if (data?.business_type_error) {
        setProfileErr(`Restaurant added, but its business type was not set: ${data.business_type_error}`);
      }
      const clusterIds = (profile.cluster_ids || []).map(Number).filter((id) => id > 0);
      if (clusterIds.length && data?.restaurant?.id) {
        const clusterName = clusterIds
          .map((id) => clusterOptions.find((c) => Number(c.id) === id)?.name || `#${id}`)
          .join(", ");
        let notice;
        try {
          await setMenuConsoleRestaurantClusters(data.restaurant.id, clusterIds);
          notice = { ok: true, text: `Added to cluster${clusterIds.length > 1 ? "s" : ""} ${clusterName}.` };
        } catch (clusterErr) {
          notice = {
            ok: false,
            text: `Restaurant created, but cluster assignment to ${clusterName} failed: ${
              clusterErr?.payload?.error || clusterErr?.message || "unknown error"
            }`,
          };
        }
        setClusterNotice(notice);
        pendingClusterNotices.set(Number(data.restaurant.id), notice);
      }
      suppressUrlLoadRef.current = true;
      setRestaurant({ ...data.restaurant, business_type: data.business_type || null });
      setExistingRestaurant(false);
      setMenu(data.menu);
      setAvailableMenus(data.menu ? [data.menu] : []);
      setDuplicateMatches(null);
      if (data.menu?.display_name) setMenuName(data.menu.display_name);
      if (data.menu?.menu_type) setMenuType(data.menu.menu_type);
      setSearchParams((params) => {
        const next = new URLSearchParams(params);
        next.set("tab", "workspace");
        next.set("restaurant", String(data.restaurant.id));
        next.delete("create");
        next.delete("fresh");
        next.delete("name");
        next.delete("city");
        next.delete("state");
        return next;
      }, { replace: true });
    } catch (ex) {
      if (ex?.status === 409 && ex?.payload?.duplicate_warning) {
        setDuplicateMatches(ex.payload.matches || []);
      } else {
        const field = ex?.payload?.field ? `${ex.payload.field}: ` : "";
        setProfileErr(field + (ex?.payload?.error || ex?.message || "Could not add restaurant."));
      }
    } finally {
      setCreatingProfile(false);
    }
  }

  async function loadMenuState() {
    if (!rid || !mid) return;
    const detail = await getMenuConsoleMenu(rid, mid);
    setMenuDetail(detail);
    setMenu(detail.menu);
  }

  async function loadReviewItems() {
    if (!rid) return;
    const uploadsRes = await getOwnerMenuUploads({ restaurant_id: rid, limit: 20 });
    const uploads = uploadsRes.uploads || [];
    const pending = uploads.filter((u) => (u.human_review_items || 0) > 0);
    const groups = await Promise.all(
      pending.map(async (u) => {
        try {
          const res = await getUploadReviewItems(u.id);
          return (res.items || [])
            .filter((item) => item.status === "open" || item.status === "edited")
            .map((item) => ({ ...item, uploadId: u.id }));
        } catch {
          return [];
        }
      })
    );
    const flat = groups.flat();
    setReviewItems(flat);
    const sessions = await Promise.all(
      pending.map(async (u) => {
        try {
          const detail = await getOwnerMenuUpload(u.id);
          return {
            id: u.id,
            pages: detail.upload?.pages || detail.pages || [],
            human_review_items: u.human_review_items,
          };
        } catch {
          return { id: u.id, pages: [], human_review_items: u.human_review_items };
        }
      })
    );
    setReviewSessions(sessions);
    if (!pendingUploadId && pending[0]?.id) setPendingUploadId(pending[0].id);
    // Latest upload even when holds are empty (partial publish — View OCR → Review Queue).
    setLatestUploadId(uploads[0]?.id || null);

    // OCR companion rail: prefer pending upload pages, else most recent upload with pages
    let pagesForRail = [];
    let railUploadId = null;
    const preferredId = pending[0]?.id || latestUploadId;
    const preferredSession = sessions.find((s) => s.id === preferredId);
    if (preferredSession?.pages?.length) {
      pagesForRail = preferredSession.pages;
      railUploadId = preferredSession.id;
    } else {
      for (const u of uploads.slice(0, 8)) {
        const fromSession = sessions.find((s) => s.id === u.id);
        if (fromSession?.pages?.length) {
          pagesForRail = fromSession.pages;
          railUploadId = u.id;
          break;
        }
        try {
          const detail = await getOwnerMenuUpload(u.id);
          const pages = detail.upload?.pages || detail.pages || [];
          if (pages.length) {
            pagesForRail = pages;
            railUploadId = u.id;
            break;
          }
        } catch {
          /* skip */
        }
      }
    }
    // Multi-photo batch: each photo is its own 1-page upload — show every
    // photo of the batch as one multi-page source, in upload order.
    const batchId = uploads.find((u) => u.id === railUploadId)?.upload_batch_id;
    if (batchId) {
      const batchUploads = uploads
        .filter((u) => u.upload_batch_id === batchId)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      if (batchUploads.length > 1) {
        const batchPages = await Promise.all(
          batchUploads.map(async (u) => {
            const cached = sessions.find((s) => s.id === u.id);
            if (cached?.pages?.length) return cached.pages;
            try {
              const detail = await getOwnerMenuUpload(u.id);
              return detail.upload?.pages || detail.pages || [];
            } catch {
              return [];
            }
          })
        );
        pagesForRail = mergeBatchUploadPages(batchPages);
      }
    }
    setSourcePages(pagesForRail);
  }

  async function runBulkReview(action) {
    if (!reviewItems.length) return;
    setBulkActing(true);
    setActionMsg("");
    try {
      const byUpload = new Map();
      for (const item of reviewItems) {
        const list = byUpload.get(item.uploadId) || [];
        list.push(item.id);
        byUpload.set(item.uploadId, list);
      }
      for (const [uploadId, itemIds] of byUpload.entries()) {
        await asRestaurant(rid, () => bulkReviewItems(uploadId, { action, item_ids: itemIds }));
      }
      await loadReviewItems();
      await loadMenuState();
      setActionMsg(
        action === "approve"
          ? "Accepted all pending review items."
          : "Rejected all pending review items. Public menu items below remain editable."
      );
    } catch (err) {
      setActionMsg(err?.payload?.error || err?.message || `Bulk ${action} failed.`);
    } finally {
      setBulkActing(false);
    }
  }

  useEffect(() => {
    if (rid && mid) {
      loadMenuState().catch(() => {});
      loadReviewItems().catch(() => {});
    }
  }, [rid, mid]);

  async function importParsedToMenuDraft(uploadId, opts = {}) {
    if (!uploadId || !rid || !mid) return false;
    setImportingParsed(true);
    setActionMsg("");
    try {
      await asRestaurant(rid, () => publishUpload(uploadId));
      const uploadMenuId = Number(opts.publicMenuId);
      // Only unpublish the prior workspace shell when upload landed on a different menu.
      if (Number.isFinite(uploadMenuId) && uploadMenuId > 0 && uploadMenuId !== Number(mid)) {
        await unpublishMenuConsoleMenu(rid, mid);
      }
      await reloadMenus(Number.isFinite(uploadMenuId) && uploadMenuId > 0 ? uploadMenuId : mid);
      setPendingUploadId(null);
      setActionMsg("Parsed items saved to this menu. Edit below, then publish when ready.");
      return true;
    } catch (err) {
      setActionMsg(err?.payload?.error || err?.message || "Could not save parsed items to menu.");
      return false;
    } finally {
      setImportingParsed(false);
    }
  }

  async function handleUpload() {
    const done = beginRestaurantWork(rid, `uploading ${files.length} menu file${files.length === 1 ? "" : "s"}`);
    try {
      await runUpload();
    } finally {
      done();
    }
  }

  async function runUpload() {
    if (!files.length || !rid) {
      setUploadMsg({ ok: false, message: "Choose a PDF and/or photo files first." });
      return;
    }
    const oversized = files.find((file) => Number(file.size) > MAX_MENU_UPLOAD_BYTES);
    if (oversized) {
      setUploadMsg({
        ok: false,
        restaurantId: rid,
        menuId: mid,
        parseStatus: "upload_failed",
        message: ownerUploadTooLargeMessage(oversized),
      });
      return;
    }
    setUploading(true);
    setUploadMsg(null);
    setPendingUploadId(null);
    try {
      if (mid && (menuName.trim() || menuType)) {
        await updateMenuConsoleMenu(rid, mid, {
          display_name: menuName.trim() || menu?.display_name,
          menu_type: menuType,
        });
      }

      let activeMenuId = mid || null;
      let totalInserted = 0;
      let totalHeld = 0;
      let totalReview = 0;
      let totalSuperseded = 0;
      let lastUploadId = null;
      const fileSummaries = [];
      const succeededFiles = [];
      const failedFiles = [];
      const batchTotal = files.length;
      const batchId = newOwnerUploadBatchId();

      // Continue-on-error: one file failure must not abort the rest of the batch
      // (Rock & Reilly's 2026-09-20 — 3/22 sessions then stop).
      for (let i = 0; i < files.length; i += 1) {
        const nextFile = files[i];
        setUploadMsg({
          ok: true,
          restaurantId: rid,
          menuId: activeMenuId || mid,
          parseStatus: "uploading",
          message: `Uploading ${i + 1}/${batchTotal}: ${nextFile.name}…`,
        });
        try {
          const json = await submitOwnerMenuFilePdf(rid, nextFile, { menuId: activeMenuId, batchId });
          const inserted = (json.inserted_items || json.inserted || 0) + (json.updated_items || json.updated || 0);
          const reviewCount = Number(json.review_count || json.human_review_items || 0);
          const superseded = Number(json.superseded_count || 0);
          const uploadId = json.upload_id || null;
          const publicMenuId = Number(json.public_menu_id) || null;
          if (publicMenuId) activeMenuId = publicMenuId;
          if (uploadId) {
            lastUploadId = uploadId;
            setPendingUploadId(uploadId);
          }
          // 2026-11-22: uploads are held until approved (CK); nothing is added to the menu yet.
          const heldFound = json.held_for_ck === true ? Number(json.items_found) || 0 : 0;
          totalInserted += inserted;
          totalHeld += heldFound;
          totalReview += reviewCount;
          totalSuperseded += superseded;
          succeededFiles.push(nextFile);
          fileSummaries.push(
            json.held_for_ck === true
              ? `${nextFile.name}: ${heldFound} menu item${heldFound === 1 ? "" : "s"} found`
              : `${nextFile.name}: ${inserted} menu item${inserted === 1 ? "" : "s"}`
          );
          if (publicMenuId && succeededFiles.length === 1) {
            await reloadMenus(publicMenuId);
          }
        } catch (fileErr) {
          const reason = fileErr?.payload?.error || fileErr?.message || "Upload failed";
          failedFiles.push({ file: nextFile, reason });
          fileSummaries.push(`${nextFile.name}: failed`);
        }
      }

      // R-026: if the owner moved on while this ran, what failed is kept for this restaurant.
      if (!mountedRef.current && failedFiles.length) {
        saveRestaurantDraft(rid, "workspace", { files: failedFiles.map((f) => f.file) });
      }

      if (activeMenuId) {
        await reloadMenus(activeMenuId);
      }

      const failedNote =
        failedFiles.length > 0
          ? ` ${failedFiles.length} file${failedFiles.length === 1 ? "" : "s"} failed and remain queued (${failedFiles
              .map((f) => `${f.file.name}: ${f.reason}`)
              .join("; ")}). Retry when ready.`
          : "";
      const fromFilesLabel =
        failedFiles.length > 0
          ? `${succeededFiles.length} of ${batchTotal} file${batchTotal !== 1 ? "s" : ""}`
          : `${batchTotal} file${batchTotal !== 1 ? "s" : ""}`;

      if (succeededFiles.length === 0) {
        setUploadMsg({
          ok: false,
          restaurantId: rid,
          menuId: activeMenuId || mid,
          parseStatus: "upload_failed",
          message:
            failedFiles.length > 0
              ? `Upload failed for all ${batchTotal} file${batchTotal !== 1 ? "s" : ""}. Photos remain queued — ${failedFiles
                  .map((f) => `${f.file.name}: ${f.reason}`)
                  .join("; ")}`
              : "Upload failed. Restaurant was kept — retry the upload without recreating it.",
        });
        // Keep queue for retry.
      } else if (totalInserted === 0 && totalHeld > 0) {
        setUploadMsg({
          ok: true,
          restaurantId: rid,
          menuId: activeMenuId || mid,
          uploadId: lastUploadId,
          parseStatus: "held_for_ck",
          message:
            `Menu received from ${fromFilesLabel}: ${totalHeld} menu item${totalHeld === 1 ? "" : "s"} found. ` +
            "Menuply checks every menu before it goes live on your profile." +
            failedNote,
        });
        setFiles(failedFiles.map((f) => f.file));
        clearOwnerUploadInputRefs(photoFileRef, pdfFileRef);
      } else if (totalInserted === 0 && (totalReview > 0 || succeededFiles.length > 0)) {
        setUploadMsg({
          ok: false,
          restaurantId: rid,
          menuId: activeMenuId || mid,
          uploadId: lastUploadId,
          supersededCount: totalSuperseded,
          parseStatus: failedFiles.length ? "partial_upload" : "needs_clearer_photo",
          message:
            (totalReview > 0
              ? `Upload finished but no menu items were added to the menu. OCR could not read ${succeededFiles.length > 1 ? "these photos" : "this photo"} clearly (${totalReview} held for review). Try a sharper upright photo or PDF, or open the review queue.`
              : `Upload finished but no menu items were added. Try a sharper upright photo or PDF of the full menu.`) +
            failedNote,
        });
        setFiles(failedFiles.map((f) => f.file));
        clearOwnerUploadInputRefs(photoFileRef, pdfFileRef);
      } else if (totalReview === 0 && lastUploadId && totalInserted > 0) {
        const saved = await importParsedToMenuDraft(lastUploadId, { publicMenuId: activeMenuId });
        const supersedeNote =
          totalSuperseded > 0
            ? ` Replaced ${totalSuperseded} prior same-named menu item${totalSuperseded === 1 ? "" : "s"}.`
            : "";
        const prefix = (Number(menuDetail?.item_count) || 0) === 0 ? "Parsed" : "Update OCR: parsed";
        setUploadMsg({
          ok: saved && failedFiles.length === 0,
          restaurantId: rid,
          menuId: activeMenuId || mid,
          uploadId: lastUploadId,
          supersededCount: totalSuperseded,
          parseStatus: failedFiles.length
            ? "partial_upload"
            : saved
              ? "saved_to_menu"
              : "parse_ok_save_failed",
          message: saved
            ? `${prefix} ${totalInserted} menu item${totalInserted !== 1 ? "s" : ""} from ${fromFilesLabel} — saved to menu below.${supersedeNote}${failedNote}`
            : `${prefix} ${totalInserted} menu item${totalInserted !== 1 ? "s" : ""}, but saving to the menu editor failed.${failedNote}`,
        });
        setFiles(failedFiles.map((f) => f.file));
        clearOwnerUploadInputRefs(photoFileRef, pdfFileRef);
      } else {
        const supersedeNote =
          totalSuperseded > 0
            ? ` Replaced ${totalSuperseded} prior same-named menu item${totalSuperseded === 1 ? "" : "s"}.`
            : "";
        const prefix = (Number(menuDetail?.item_count) || 0) === 0 ? "Parsed" : "Update OCR: parsed";
        setUploadMsg({
          ok: failedFiles.length === 0,
          restaurantId: rid,
          menuId: activeMenuId || mid,
          uploadId: lastUploadId,
          supersededCount: totalSuperseded,
          parseStatus: failedFiles.length
            ? "partial_upload"
            : totalReview > 0
              ? "needs_review"
              : "parsed",
          message: totalReview > 0
            ? `${prefix} ${totalInserted} menu item${totalInserted !== 1 ? "s" : ""} from ${fromFilesLabel} — ${totalReview} need review.${supersedeNote}${failedNote}`
            : `${prefix} ${totalInserted} menu item${totalInserted !== 1 ? "s" : ""} (${fileSummaries.join("; ")}).${supersedeNote}${failedNote}`,
        });
        setFiles(failedFiles.map((f) => f.file));
        clearOwnerUploadInputRefs(photoFileRef, pdfFileRef);
      }
      await loadMenuState();
      await loadReviewItems();
    } catch (err) {
      setUploadMsg({
        ok: false,
        restaurantId: rid,
        menuId: mid,
        parseStatus: "upload_failed",
        message: err?.payload?.error || err?.message || "Upload failed. Restaurant was kept — retry the upload without recreating it.",
      });
    } finally {
      setUploading(false);
    }
  }

  const isAddingRestaurant = !restaurant && !loadingRestaurant;
  const wantsCreateForm = searchParams.get("create") === "1";
  // Search-first: Add form only when left-nav / finder CTA sets create=1, or when editing an existing profile / post-create success card.
  const showProfileFormCard = Boolean(
    (isAddingRestaurant && wantsCreateForm)
    || (existingRestaurant && showProfilePanel)
    || (restaurant && !existingRestaurant)
  );
  // Just-added restaurants keep the upload step below the success card; existing ones use the Menus tab.
  const showMenusSection = !existingRestaurant || section === "menus";
  const orderedMenus = sortMenusByDisplayPriority(availableMenus);
  const selectedMenuRow = orderedMenus.find((m) => Number(m.id) === Number(mid)) || null;
  const selectedMenuItemCount = Number(menuDetail?.item_count) || Number(selectedMenuRow?.item_count) || 0;
  const selectedMenuNeedsContent = Boolean(restaurant && selectedMenuItemCount === 0);

  const profileFormCard = showProfileFormCard ? (
      <PageCard style={{ padding: 20, marginBottom: 16, opacity: restaurant && !existingRestaurant ? 0.72 : 1 }}>
        <div ref={addFormRef} data-testid="owner-add-restaurant-form">
        <SectionTitle
          title={existingRestaurant ? "Restaurant Profile" : "Add Restaurant"}
          subtitle={existingRestaurant
            ? "Update platform-owned restaurant fields. Changes are audit-logged."
            : "Fill every required field (*), then click Add Restaurant. This is the only create path — not a separate Create vs Add feature."}
        />

        {duplicateMatches && (
          <DuplicateWarning
            matches={duplicateMatches}
            submitting={creatingProfile || loadingRestaurant}
            onConfirm={() => createProfile(true)}
            onCancel={() => setDuplicateMatches(null)}
            onSelectExisting={async (match) => {
              await loadExistingRestaurant(match.id, match, { section: "details" });
            }}
          />
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginTop: 12 }}>
          <div style={{ gridColumn: "1 / -1" }}>
            <label style={fieldLabel}>Restaurant name *</label>
            <input
              ref={nameInputRef}
              value={profile.restaurant_name}
              onChange={(e) => updateProfile("restaurant_name", e.target.value)}
              style={inputStyle}
              disabled={!!restaurant && !existingRestaurant}
            />
          </div>
          <SelectField label="Restaurant type" value={profile.restaurant_type} onChange={(v) => updateProfile("restaurant_type", v)} options={schema?.restaurant_types} required />
          <div style={{ gridColumn: "1 / -1" }}>
            <label style={fieldLabel}>Address *</label>
            <input value={profile.address_line1} onChange={(e) => updateProfile("address_line1", e.target.value)} style={inputStyle} disabled={!!restaurant && !existingRestaurant} />
          </div>
          <div>
            <label style={fieldLabel}>City *</label>
            <input value={profile.city} onChange={(e) => updateProfile("city", e.target.value)} style={inputStyle} disabled={!!restaurant && !existingRestaurant} />
          </div>
          <div>
            <label style={fieldLabel}>State *</label>
            <input value={profile.state} onChange={(e) => updateProfile("state", e.target.value.toUpperCase().slice(0, 2))} maxLength={2} style={inputStyle} disabled={!!restaurant && !existingRestaurant} />
          </div>
          <div>
            <label style={fieldLabel}>ZIP *</label>
            <input value={profile.postal_code} onChange={(e) => updateProfile("postal_code", e.target.value)} style={inputStyle} disabled={!!restaurant && !existingRestaurant} />
          </div>
          <SelectField label="Country" value={profile.country_code} onChange={(v) => updateProfile("country_code", v)} options={schema?.countries} required />
          <SelectField label="Primary cuisine" value={profile.cuisine} onChange={(v) => updateProfile("cuisine", v)} options={schema?.cuisines} required />
          <SelectField label="Price tier" value={profile.price_tier} onChange={(v) => updateProfile("price_tier", v)} options={schema?.price_tiers} required />
          <SelectField label="Subscription plan" value={profile.subscription_plan} onChange={(v) => updateProfile("subscription_plan", v)} options={schema?.subscription_plans} required />
          <SelectField label="Status" value={profile.status} onChange={(v) => updateProfile("status", v)} options={schema?.profile_statuses} required />
          <div>
            <label style={fieldLabel}>Phone</label>
            <input value={profile.phone} onChange={(e) => updateProfile("phone", e.target.value)} style={inputStyle} disabled={!!restaurant && !existingRestaurant} />
          </div>
          <div>
            <label style={fieldLabel}>Website</label>
            <input value={profile.website} onChange={(e) => updateProfile("website", e.target.value)} style={inputStyle} disabled={!!restaurant && !existingRestaurant} />
          </div>
          <div>
            <label style={fieldLabel}>Latitude</label>
            <input value={profile.lat} onChange={(e) => updateProfile("lat", e.target.value)} style={inputStyle} disabled={!!restaurant && !existingRestaurant} placeholder="31.2234" />
          </div>
          <div>
            <label style={fieldLabel}>Longitude</label>
            <input value={profile.lng} onChange={(e) => updateProfile("lng", e.target.value)} style={inputStyle} disabled={!!restaurant && !existingRestaurant} placeholder="-85.3902" />
          </div>
          {existingRestaurant && isBrandRecord(restaurant) && !restaurant.owner_clusters?.length ? (
            <div style={{ gridColumn: "1 / -1", fontSize: 13, color: OWNER_COLORS.muted }} data-testid="owner-brand-record-cluster-note">
              <div style={fieldLabel}>Clusters</div>
              This is the brand record, so it isn't in any cluster. Use the <strong>locations</strong> list above to add a specific store to a cluster.
            </div>
          ) : null}
          {(!existingRestaurant || ownerClusterIds(restaurant)) && (
            <div style={{ gridColumn: "1 / -1" }}>
              <ClusterPicker
                selectedIds={profile.cluster_ids}
                options={clusterOptions}
                knownClusters={restaurant?.owner_clusters}
                onChange={(ids) => updateProfile("cluster_ids", ids)}
                disabled={!!restaurant && !existingRestaurant}
              />
              {/* Only saved memberships have a position; unsaved picks show after Save. */}
              <ClusterPositions
                restaurantId={restaurant?.id}
                clusterIds={(ownerClusterIds(restaurant || {}) || []).filter((id) => (profile.cluster_ids || []).map(Number).includes(id))}
                clusterById={new Map([...(clusterOptions || []), ...(restaurant?.owner_clusters || [])].map((c) => [Number(c.id), c]))}
              />
            </div>
          )}
          <div style={{ gridColumn: "1 / -1" }}>
            {!restaurant ? (
              <BusinessTypeCreateField
                value={businessType}
                onChange={setBusinessType}
                disabled={creatingProfile}
                restaurantName={profile.restaurant_name}
              />
            ) : (
              <>
                <BusinessTypeConvertPanel restaurant={restaurant} onConverted={refreshRestaurantRow} />
                {existingRestaurant && restaurant.business_type?.business_type === "mle" ? (
                  <OwnerMleLocations restaurant={restaurant} onChanged={refreshRestaurantRow} />
                ) : null}
                {existingRestaurant ? <OwnerRestaurantSources restaurantId={restaurant.id} /> : null}
              </>
            )}
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <label style={fieldLabel}>Service model *</label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {(schema?.service_models || []).map((opt) => {
              const active = (profile.service_model || []).includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={!!restaurant && !existingRestaurant}
                  onClick={() => toggleServiceModel(opt.value)}
                  style={{
                    padding: "6px 12px", borderRadius: 20, fontSize: 12, fontWeight: active ? 700 : 500,
                    border: `1px solid ${active ? OWNER_COLORS.accent : OWNER_COLORS.line}`,
                    background: active ? OWNER_COLORS.accentSoft : "#fff",
                    color: active ? OWNER_COLORS.accent : OWNER_COLORS.ink,
                    cursor: restaurant && !existingRestaurant ? "not-allowed" : "pointer",
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {profileErr && <div data-testid="owner-add-restaurant-error" style={{ marginTop: 12, fontSize: 12, color: "#991b1b" }}>{profileErr}</div>}
        {!schema && !schemaError ? (
          <div style={{ marginTop: 12, fontSize: 12, color: OWNER_COLORS.muted }}>Loading profile options…</div>
        ) : null}

        {!restaurant && (
          <button
            type="button"
            data-testid="owner-add-restaurant-submit"
            disabled={creatingProfile || !schema}
            onClick={() => createProfile(false)}
            style={{
              marginTop: 16, padding: "10px 18px", borderRadius: 10, border: "none",
              background: creatingProfile || !schema ? OWNER_COLORS.muted : OWNER_COLORS.accent,
              color: "#fff", fontWeight: 700, fontSize: 13, cursor: creatingProfile || !schema ? "not-allowed" : "pointer",
            }}
          >
            {creatingProfile ? "Adding restaurant…" : !schema ? "Loading…" : "Add Restaurant"}
          </button>
        )}

        {existingRestaurant && restaurant && (
          <button
            type="button"
            disabled={savingProfile || !schema}
            onClick={saveExistingProfile}
            style={{
              marginTop: 16, padding: "10px 18px", borderRadius: 10, border: "none",
              background: savingProfile ? OWNER_COLORS.muted : OWNER_COLORS.accent,
              color: "#fff", fontWeight: 700, fontSize: 13, cursor: savingProfile ? "not-allowed" : "pointer",
            }}
          >
            {savingProfile ? "Saving profile…" : "Save Restaurant Profile"}
          </button>
        )}

        {existingRestaurant && restaurant && deleteImpact && (
          <div style={{ marginTop: 20, padding: 14, borderRadius: 10, border: "1px solid #fca5a5", background: "#fff1f2" }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: "#991b1b", marginBottom: 8 }}>Delete restaurant record</div>
            <div style={{ fontSize: 12, color: OWNER_COLORS.muted, marginBottom: 10 }}>
              {deleteImpact.recommended_mode === "hard"
                ? "No linked menus or CK items — permanent delete is allowed."
                : "Quarantine hides this profile from discovery (recommended for duplicates with data). Hard delete is blocked while linked data exists."}
            </div>
            <div style={{ fontSize: 12, color: OWNER_COLORS.muted, marginBottom: 10 }}>
              Linked: {deleteImpact.counts?.menus ?? 0} menu(s), {deleteImpact.counts?.public_items ?? 0} public item(s), {deleteImpact.counts?.ck_items ?? 0} CK item(s)
              {deleteImpact.blockers?.length ? ` · Blockers: ${deleteImpact.blockers.join("; ")}` : ""}
            </div>
            <input
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder={`Type DELETE ${rid} to confirm`}
              style={{ ...inputStyle, marginBottom: 10 }}
            />
            <button
              type="button"
              disabled={deletingRestaurant}
              onClick={handleDeleteRestaurant}
              style={{
                padding: "9px 14px", borderRadius: 9, border: "1px solid #fca5a5",
                background: "#fff", color: "#991b1b", fontWeight: 700, fontSize: 13, cursor: "pointer",
              }}
            >
              {deletingRestaurant
                ? "Processing…"
                : deleteImpact.recommended_mode === "hard"
                  ? "Permanently delete restaurant"
                  : "Quarantine restaurant (soft delete)"}
            </button>
          </div>
        )}

        {restaurant && !existingRestaurant && (
          <div
            data-testid="owner-restaurant-created-success"
            style={{ marginTop: 14, padding: "12px 14px", borderRadius: 10, background: "#f0fdf4", border: "1px solid #bbf7d0", fontSize: 13, color: "#15803d" }}
          >
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Restaurant added successfully</div>
            <div style={{ fontWeight: 600 }}>
              {restaurant.restaurant_name || restaurant.name}
            </div>
            <div style={{ marginTop: 6, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
              Restaurant ID: {restaurant.id}
            </div>
            {menu?.id ? (
              <div style={{ marginTop: 4, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                Menu ID: {menu.id}
              </div>
            ) : null}
            <div style={{ marginTop: 10, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button
                type="button"
                data-testid="owner-restaurant-created-continue"
                onClick={() => loadExistingRestaurant(restaurant.id, restaurant, { section: "profile" })}
                style={{ border: "none", background: "none", padding: 0, fontSize: 12, fontWeight: 700, color: OWNER_COLORS.accent, cursor: "pointer" }}
              >
                Continue to public profile →
              </button>
              <span style={{ fontSize: 12, color: "#15803d" }}>
                Upload a menu below, or skip and return later.
              </span>
            </div>
          </div>
        )}
        </div>
      </PageCard>
  ) : null;

  // R-026: once a restaurant is picked, the header above shows it and offers Change and Clear.
  const finderCard = restaurant ? null : (
      <OwnerMenuRestaurantFinder
        key={restaurant?.id || "finder"}
        selectedRestaurant={restaurant}
        loading={loadingRestaurant}
        onSelect={selectExistingRestaurant}
        onClear={clearSelectedRestaurant}
        onRequestAddRestaurant={restaurant ? undefined : openAddRestaurantForm}
        title="Search restaurants"
        subtitle="Search by name, address, city, state, or restaurant ID. Select a match to edit menus and profile. If nothing matches, add a new restaurant."
      />
  );

  const uploadCard = restaurant ? (
    <PageCard style={{ padding: 20, marginBottom: 16 }} data-testid="owner-upload-menu-panel">
      <SectionTitle
        title={selectedMenuNeedsContent ? "Upload menu" : "Update OCR"}
        subtitle={
          selectedMenuNeedsContent
            ? "Fastest path: select PDFs or multiple photos, then Upload & Parse. The system builds this tab’s menu for you."
            : "Update OCR: add PDF or photos to the selected menu tab. New menu items are added; same-named menu items replace prior versions. To wipe everything first, open More and use Clear menu items."
        }
      />
      {uploadOpenFor === rid && !selectedMenuNeedsContent && selectedMenuRow ? (
        <div data-testid="owner-menu-replace-steps" style={{ marginTop: 12, padding: "10px 12px", borderRadius: 9, background: "#fffbeb", border: "1px solid #fde68a", fontSize: 13, lineHeight: 1.5 }}>
          <strong>To replace this menu:</strong> first remove the old menu items, then upload the new file. Diners see no
          menu items on this menu until the upload finishes. If you upload without removing, the new menu items are added to the old ones.
          <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
            <button type="button" disabled={publishing} onClick={() => handleClearMenuDishes(selectedMenuRow)} style={{ padding: "7px 12px", borderRadius: 8, border: "1px solid #fca5a5", background: "#fff", color: "#991b1b", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
              Remove old menu items
            </button>
            <button type="button" onClick={() => setUploadOpenFor(null)} style={{ padding: "7px 12px", borderRadius: 8, border: `1px solid ${OWNER_COLORS.line}`, background: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginTop: 12 }}>
        <div>
          <label style={fieldLabel}>Menu name</label>
          <input value={menuName} onChange={(e) => setMenuName(e.target.value)} style={inputStyle} />
        </div>
        <SelectField label="Menu type" value={menuType} onChange={setMenuType} options={schema?.menu_types} required />
      </div>
      <div style={{ marginTop: 12 }}>
        <label style={fieldLabel}>Menu files</label>
        <div style={{ fontSize: 12, color: OWNER_COLORS.muted, marginBottom: 6, lineHeight: 1.45 }}>
          Photos open your phone library so you can select many pages at once (JPEG/PNG/WebP — not HEIC). PDF is a separate picker. Extra picks still append. Stay on this tab while each page is read — large pages can take a few minutes.
        </div>
        <div data-testid="owner-menu-upload-size-hint" style={{ fontSize: 12, color: OWNER_COLORS.muted, marginBottom: 8 }}>
          PDF, JPEG, PNG, or WebP — max 100 MB each.
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          <div>
            <label style={{ ...fieldLabel, marginBottom: 6 }} htmlFor="owner-menu-upload-photos">
              Photos (multi-select)
            </label>
            <input
              id="owner-menu-upload-photos"
              ref={photoFileRef}
              type="file"
              multiple
              accept="image/*"
              onChange={(e) => applyOwnerUploadPick(e, { setFiles, setUploadMsg })}
              style={{ ...inputStyle, padding: "10px 12px" }}
              data-testid="owner-menu-upload-photos-input"
            />
          </div>
          <div>
            <label style={{ ...fieldLabel, marginBottom: 6 }} htmlFor="owner-menu-upload-pdf">
              PDF
            </label>
            <input
              id="owner-menu-upload-pdf"
              ref={pdfFileRef}
              type="file"
              multiple
              accept=".pdf,application/pdf"
              onChange={(e) => applyOwnerUploadPick(e, { setFiles, setUploadMsg })}
              style={{ ...inputStyle, padding: "10px 12px" }}
              data-testid="owner-menu-upload-pdf-input"
            />
          </div>
        </div>
        {files.length > 0 ? (
          <div style={{ marginTop: 8 }} data-testid="owner-menu-upload-file-list">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                marginBottom: 6,
              }}
            >
              <div style={{ fontSize: 12, color: OWNER_COLORS.muted, fontWeight: 650 }}>
                {files.length} file{files.length === 1 ? "" : "s"} ready
              </div>
              <button
                type="button"
                onClick={() => {
                  setFiles([]);
                  clearOwnerUploadInputRefs(photoFileRef, pdfFileRef);
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  color: OWNER_COLORS.muted,
                  fontSize: 12,
                  fontWeight: 650,
                  cursor: "pointer",
                  padding: 0,
                  fontFamily: "inherit",
                }}
                data-testid="owner-menu-upload-clear-files"
              >
                Clear all
              </button>
            </div>
            <SelectedFileList
              files={files}
              onRemove={(idx) => setFiles((prev) => prev.filter((_, i) => i !== idx))}
              onMove={(from, to) => setFiles((prev) => moveFile(prev, from, to))}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: OWNER_COLORS.muted }}>
              Need more pages? Use Photos again to append, or add a PDF, then{" "}
              {selectedMenuNeedsContent ? "Upload & Parse" : "Update OCR"}.
            </div>
          </div>
        ) : null}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14, alignItems: "center" }}>
        <button
          type="button"
          disabled={uploading || files.length === 0}
          onClick={handleUpload}
          style={{
            padding: "9px 16px",
            borderRadius: 9,
            border: "none",
            background: uploading || files.length === 0 ? OWNER_COLORS.muted : OWNER_COLORS.accent,
            color: "#fff",
            fontWeight: 700,
            fontSize: 13,
            cursor: uploading || files.length === 0 ? "not-allowed" : "pointer",
          }}
        >
          {uploading
            ? selectedMenuNeedsContent
              ? "Uploading & parsing…"
              : "Updating OCR…"
            : selectedMenuNeedsContent
              ? "Upload & Parse"
              : "Update OCR"}
        </button>
        <Link
          to="/owner/restaurant-manager?tab=activity&status=needs_review"
          style={{ fontSize: 12, fontWeight: 600, color: OWNER_COLORS.muted, textDecoration: "none" }}
        >
          Held OCR items →
        </Link>
      </div>
      {(uploadMsg || actionMsg) && (
        <div
          data-testid="owner-menu-attached-success"
          style={{
            marginTop: 12,
            padding: "10px 12px",
            borderRadius: 9,
            background: uploadMsg?.ok === false ? "#fff1ef" : "#f0fdf4",
            color: uploadMsg?.ok === false ? "#991b1b" : "#15803d",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {uploadMsg?.ok !== false && uploadMsg?.restaurantId ? (
            <div style={{ marginBottom: 6 }}>
              <div>Menu attached successfully</div>
              <div style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontWeight: 600, marginTop: 4 }}>
                Restaurant ID: {uploadMsg.restaurantId}
              </div>
              {uploadMsg.menuId ? (
                <div style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontWeight: 600 }}>
                  Menu ID: {uploadMsg.menuId}
                </div>
              ) : null}
              {uploadMsg.uploadId ? (
                <div style={{ fontSize: 12, fontWeight: 600, marginTop: 4 }}>
                  Upload ID: {uploadMsg.uploadId} · Status: {uploadMsg.parseStatus || "uploaded"}
                </div>
              ) : null}
            </div>
          ) : null}
          {uploadMsg?.message || actionMsg}
        </div>
      )}
    </PageCard>
  ) : null;

  // Menus with dishes are tabs; empty ones wait under More (nothing is deleted).
  const isTabbed = (m) => Number(m.item_count) > 0 || Number(m.id) === Number(mid);
  const tabMenus = orderedMenus.filter(isTabbed);
  const emptyMenus = orderedMenus.filter((m) => !isTabbed(m));

  const menuTab = (m) => {
                const active = Number(m.id) === Number(mid);
                const label = m.display_name || m.name || `Menu #${m.id}`;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid="owner-menu-tab"
                    onClick={() => switchMenu(m)}
                    style={{
                      padding: "7px 14px",
                      borderRadius: 999,
                      border: active ? `2px solid ${OWNER_COLORS.accent}` : `1.5px solid ${OWNER_COLORS.line}`,
                      background: active ? OWNER_COLORS.accent : "#fff",
                      color: active ? "#fff" : OWNER_COLORS.ink,
                      fontWeight: active ? 700 : 500,
                      fontSize: 13,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {label}
                    {m.is_primary ? <span style={{ marginLeft: 6, opacity: 0.85, fontSize: 11 }}>default</span> : null}
                    {m.is_active === false ? <span style={{ marginLeft: 6, opacity: 0.7, fontSize: 11 }}>off</span> : null}
                    {Number(m.item_count) === 0 ? <span style={{ marginLeft: 6, opacity: 0.7, fontSize: 11 }}>empty</span> : null}
                  </button>
                );
  };

  const headerButtonStyle = { padding: "9px 16px", borderRadius: 10, border: `1px solid ${OWNER_COLORS.line}`, background: "#fff", color: OWNER_COLORS.ink, fontWeight: 700, fontSize: 13, cursor: "pointer" };

  const menuActions = restaurant ? (
    <div data-testid="owner-menu-actions" style={{ marginBottom: 12 }}>
      {existingRestaurant && !restaurant.is_canonical_parent && selectedMenuRow ? (
        <button
          type="button"
          data-testid="owner-menu-open-upload"
          aria-expanded={uploadOpenFor === rid}
          onClick={() => {
            setUploadOpenFor(rid);
            window.requestAnimationFrame(() => uploadRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
          }}
          style={{ ...headerButtonStyle, marginBottom: 8 }}
        >
          Upload into this menu tab only
        </button>
      ) : null}
      {selectedMenuRow ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
                  <button
                    type="button"
                    data-testid="owner-menu-set-default"
                    disabled={menuTabBusy || selectedMenuRow.is_primary === true}
                    onClick={() => handleSetPrimaryMenu(selectedMenuRow.id)}
                    title="Show this menu first on the public page when entitled"
                    style={{
                      padding: "8px 12px", borderRadius: 8,
                      border: `1px solid ${OWNER_COLORS.line}`,
                      background: "#fff", color: OWNER_COLORS.ink,
                      fontWeight: 700, fontSize: 12,
                      cursor: menuTabBusy || selectedMenuRow.is_primary ? "not-allowed" : "pointer",
                    }}
                  >
                    {selectedMenuRow.is_primary ? "Default" : "Set default"}
                  </button>
                  <button
                    type="button"
                    data-testid="owner-menu-toggle-active"
                    disabled={menuTabBusy}
                    onClick={() => handleToggleMenuActive(selectedMenuRow.id, selectedMenuRow.is_active !== false)}
                    style={{
                      padding: "8px 12px", borderRadius: 8,
                      border: `1px solid ${OWNER_COLORS.line}`,
                      background: "#fff", color: OWNER_COLORS.ink,
                      fontWeight: 700, fontSize: 12, cursor: menuTabBusy ? "not-allowed" : "pointer",
                    }}
                  >
                    {selectedMenuRow.is_active === false ? "Activate" : "Deactivate"}
                  </button>
                  <button
                    type="button"
                    data-testid="owner-menu-order-earlier"
                    disabled={menuTabBusy || orderedMenus.findIndex((m) => Number(m.id) === Number(selectedMenuRow.id)) <= 0}
                    onClick={() => handleReorderMenu(selectedMenuRow.id, -1)}
                    title="Move tab earlier"
                    style={{
                      padding: "8px 12px", borderRadius: 8,
                      border: `1px solid ${OWNER_COLORS.line}`,
                      background: "#fff", color: OWNER_COLORS.ink,
                      fontWeight: 700, fontSize: 12, cursor: "pointer",
                    }}
                  >
                    ← Order
                  </button>
                  <button
                    type="button"
                    data-testid="owner-menu-order-later"
                    disabled={
                      menuTabBusy
                      || orderedMenus.findIndex((m) => Number(m.id) === Number(selectedMenuRow.id)) >= orderedMenus.length - 1
                    }
                    onClick={() => handleReorderMenu(selectedMenuRow.id, 1)}
                    title="Move tab later"
                    style={{
                      padding: "8px 12px", borderRadius: 8,
                      border: `1px solid ${OWNER_COLORS.line}`,
                      background: "#fff", color: OWNER_COLORS.ink,
                      fontWeight: 700, fontSize: 12, cursor: "pointer",
                    }}
                  >
                    Order →
                  </button>
                  <button
                    type="button"
                    data-testid="owner-menu-clear-dishes"
                    disabled={publishing}
                    onClick={() => handleClearMenuDishes(selectedMenuRow)}
                    title="Hide all menu items so you can Update OCR from scratch"
                    style={{
                      padding: "8px 12px", borderRadius: 8,
                      border: `1px solid ${OWNER_COLORS.line}`,
                      background: "#fff", color: OWNER_COLORS.ink,
                      fontWeight: 700, fontSize: 12, cursor: publishing ? "not-allowed" : "pointer",
                    }}
                  >
                    Clear menu items
                  </button>
                  {!selectedMenuRow.is_primary && availableMenus.length > 1 ? (
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => handleDeleteMenuRow(selectedMenuRow)}
                      style={{
                        padding: "8px 12px", borderRadius: 8, border: "1px solid #fca5a5",
                        background: "#fff", color: "#991b1b", fontWeight: 700, fontSize: 12, cursor: "pointer",
                      }}
                    >
                      Delete menu
                    </button>
                  ) : null}
        </div>
      ) : null}
      {emptyMenus.length ? (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 8, fontSize: 12, color: OWNER_COLORS.muted }}>
          Empty menus: {emptyMenus.map(menuTab)}
        </div>
      ) : null}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {menuDetail ? null : (
              <button type="button" disabled={publishing} onClick={handleAddMenu} style={headerButtonStyle}>+ Add Another Menu</button>
            )}
            {existingRestaurant ? (
              <button
                type="button"
                onClick={() => setSection("profile")}
                style={{ border: "none", background: "none", fontSize: 12, fontWeight: 700, color: OWNER_COLORS.accent, padding: "9px 4px", cursor: "pointer" }}
              >
                Profile & style editors →
              </button>
            ) : null}
      </div>
    </div>
  ) : null;


  const menuViewAction = restaurant ? (
    <a href={`/public/restaurants/${rid}/menu`} target="_blank" rel="noopener noreferrer" style={{ ...headerButtonStyle, textDecoration: "none" }}>
      View live menu ↗
    </a>
  ) : null;

  // 2026-12-27 (Andre): one add-menu flow. An existing restaurant adds or replaces through Menubot, which
  // starts on it. A restaurant just created, and a brand record (never prefilled), keep the upload card here.
  const addThroughMenubot = Boolean(restaurant && existingRestaurant && !restaurant.is_canonical_parent);

  // 2026-12-28 (Andre): look for this restaurant's menu online from here. The same Menubot job and search as
  // Menubot with no link given; nothing is published until it is checked there.
  async function handleFindMenuOnline() {
    setFindingOnline(true);
    setFindOnlineProblem(null);
    let jobId = null;
    try {
      const created = await createKnowledgeBotJob({
        target_type: "restaurant",
        target_name: String(restaurant.restaurant_name || restaurant.name || "").trim(),
        target_location: [restaurant.city, restaurant.state].filter(Boolean).join(", "),
        restaurant_id: Number(rid),
        chain_id: null,
        admin_notes: "",
        reference_urls: [],
        additional_urls: [],
        scope: { cluster_slug: null, update_mode: "menu", price_scope: "store" },
      });
      jobId = created.job.id;
      await findKnowledgeBotMenu(jobId);
      if (mountedRef.current) navigate(`/owner/menubot?job=${encodeURIComponent(jobId)}`);
    } catch (err) {
      if (mountedRef.current) setFindOnlineProblem({ jobId, message: err?.payload?.error || err?.message || "Could not search for the menu." });
    } finally {
      if (mountedRef.current) setFindingOnline(false);
    }
  }
  const menuHeaderActions = restaurant ? (
    <>
      {addThroughMenubot ? (
        <button type="button" data-testid="owner-menu-find-online" disabled={findingOnline} onClick={handleFindMenuOnline} style={headerButtonStyle}>
          {findingOnline ? "Searching online… up to a minute" : "Find menu online"}
        </button>
      ) : null}
      {addThroughMenubot ? (
        <Link to="/owner/menubot" data-testid="owner-menu-add" style={{ ...headerButtonStyle, textDecoration: "none" }}>
          Add or replace menu
        </Link>
      ) : null}
      {addThroughMenubot ? null : <button
        type="button"
        data-testid="owner-menu-open-upload"
        aria-expanded={uploadOpenFor === rid}
        onClick={() => {
          setUploadOpenFor(rid);
          window.requestAnimationFrame(() => uploadRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
        }}
        style={headerButtonStyle}
      >
        Replace menu
      </button>}
      <Link to="/owner/menus" style={{ ...headerButtonStyle, textDecoration: "none" }}>
        Waiting and past menus
      </Link>
      {waitingJobs.length ? (
        <div data-testid="owner-menu-waiting" style={{ flexBasis: "100%", fontSize: 13, color: "#92400e" }}>
          {waitingJobs.length === 1 ? "A menu is" : `${waitingJobs.length} menu reads are`} waiting for your review, not published yet
          {waitingJobs[0].stats?.menu_item_count ? ` (${waitingJobs[0].stats.menu_item_count} items)` : ""}.{" "}
          <Link to={`/owner/menubot?job=${encodeURIComponent(waitingJobs[0].id)}`} style={{ color: OWNER_COLORS.accent, fontWeight: 700 }}>
            {waitingJobs.length === 1 ? "Review it in Menubot" : "Review the newest in Menubot"}
          </Link>
        </div>
      ) : null}
      {failedRead ? (
        <div data-testid="owner-menu-read-nothing" style={{ flexBasis: "100%", fontSize: 13, color: "#991b1b" }}>
          The last menu read found no menu items.{" "}
          <Link to={`/owner/menubot?job=${encodeURIComponent(failedRead.id)}`} style={{ color: OWNER_COLORS.accent, fontWeight: 700 }}>
            Add a menu link or photos in Menubot
          </Link>
        </div>
      ) : null}
      {findOnlineProblem ? (
        <div role="alert" style={{ flexBasis: "100%", fontSize: 13, color: "#991b1b" }}>
          {findOnlineProblem.message}{" "}
          {findOnlineProblem.jobId ? (
            <Link to={`/owner/menubot?job=${encodeURIComponent(findOnlineProblem.jobId)}`} style={{ color: OWNER_COLORS.accent, fontWeight: 700 }}>
              Open it in Menubot to add a link or photos
            </Link>
          ) : null}
        </div>
      ) : null}
    </>
  ) : null;

  // With a menu loaded its actions sit in the editor's More; otherwise they show here.
  const menusCard = restaurant && (!menuDetail || tabMenus.length > 1) ? (
        <PageCard style={{ padding: 20, marginBottom: 16 }} data-testid="owner-menu-tabs-panel">
          <SectionTitle
            title="Menus"
            subtitle="All menus share this screen as tabs."
          />
            <div
              data-testid="owner-menu-tab-list"
              style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 12, marginBottom: menuDetail ? 0 : 12 }}
            >
              {orderedMenus.length === 0 ? (
                <span style={{ fontSize: 13, color: OWNER_COLORS.muted }}>No menus yet</span>
              ) : tabMenus.map(menuTab)}
            </div>
            {menuDetail ? null : menuActions}
        </PageCard>
  ) : null;

  // Upload stays out of the way until asked for, except when there is nothing to show
  // yet, or an upload has files or a message the person needs to see.
  const showUploadCard =
    uploadOpenFor === rid || (!addThroughMenubot && (selectedMenuNeedsContent || !menuDetail)) || uploading || files.length > 0 || Boolean(uploadMsg || actionMsg);

  const content = (
    <>
      {embedded && !restaurant ? (
        <div style={{ marginBottom: 14, padding: "12px 14px", borderRadius: 10, background: "#f8fafc", border: `1px solid ${OWNER_COLORS.line}`, fontSize: 13, color: OWNER_COLORS.ink, lineHeight: 1.5 }}>
          <strong>Search first.</strong> Pick the restaurant to edit its details, public profile and menus — or, if search doesn&apos;t find it, add it. Held menu lines are under Menus → Check new menus.
        </div>
      ) : null}

      {clusterNotice && restaurant ? (
        <div
          data-testid="owner-add-restaurant-cluster-notice"
          style={{
            padding: "10px 12px",
            marginBottom: 16,
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 600,
            color: clusterNotice.ok ? "#166534" : "#991b1b",
            background: clusterNotice.ok ? "#f0fdf4" : "#fef2f2",
            border: `1px solid ${clusterNotice.ok ? "#bbf7d0" : "#fecaca"}`,
          }}
        >
          {clusterNotice.text}
        </div>
      ) : null}
      {loadRestaurantErr ? (
        <PageCard style={{ padding: 16, marginBottom: 16, color: "#991b1b" }}>{loadRestaurantErr}</PageCard>
      ) : null}

      {schemaError && (
        <PageCard style={{ padding: 16, marginBottom: 16, color: "#991b1b" }}>{schemaError}</PageCard>
      )}

      {isAddingRestaurant ? (
        <>
          {wantsCreateForm ? <StepHeader current={step} /> : null}
          {finderCard}
          {profileFormCard}
        </>
      ) : (
        <>
          {finderCard}
          {existingRestaurant
            ? <RestaurantSectionTabs current={section} onChange={setSection} />
            : <StepHeader current={step} />}
          {/* 2026-11-20: the same restaurant's dishes in Owner → Menu Items. */}
          {existingRestaurant && rid ? (
            <div style={{ margin: "-6px 0 14px", fontSize: 13 }}>
              <Link to={`/owner/menu-items?metro_id=all&restaurant_id=${encodeURIComponent(rid)}`} style={{ color: OWNER_COLORS.accent, fontWeight: 600 }}>
                Search these in Menu Items ›
              </Link>
            </div>
          ) : null}
          {profileFormCard}
        </>
      )}

      {restaurant && existingRestaurant && section === "details" && isBrandRecord(restaurant) ? (
        <OwnerBrandStorePicker
          restaurant={restaurant}
          onOpenStore={(store) => {
            selectExistingRestaurant({ id: store.id, name: store.name });
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      ) : null}

      {restaurant && existingRestaurant && section === "profile" ? (
        <OwnerProfileManager key={rid} embedded restaurantId={rid} />
      ) : null}

      {restaurant && existingRestaurant && section === "events" ? (
        <OwnerRestaurantEventsPanel key={rid} restaurantId={rid} restaurantName={restaurant.restaurant_name || restaurant.name || ""} />
      ) : null}
      {restaurant && existingRestaurant && section === "reservations" ? (
        <OwnerRestaurantReservationsPanel key={`res-${rid}`} restaurantId={rid} restaurantName={restaurant.restaurant_name || restaurant.name || ""} />
      ) : null}
      {restaurant && existingRestaurant && section === "deals" ? (
        <OwnerRestaurantDealsPanel key={rid} restaurantId={rid} restaurantName={restaurant.restaurant_name || restaurant.name || ""} />
      ) : null}

      {showMenusSection ? (
      <>
      <div ref={uploadRef}>
        {addThroughMenubot && !menuDetail ? (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>{menuHeaderActions}</div>
          ) : null}
        {showUploadCard ? <>{uploadCard}</> : null}
      </div>
      {menusCard}

      {/* Always show the editor once a menu exists so dishes can be added by hand
          (an empty menu used to hide it until an upload succeeded). */}
      {restaurant && menuDetail ? (
        <div ref={menuEditorRef}>
          <OcrEditSplitLayout
            pages={sourcePages}
            liveItems={liveItemsWithPhotos}
            ocrHref={
              latestUploadId
                ? `/owner/menu-manager/uploads/${latestUploadId}/review-items`
                : null
            }
            railTitle="Source menu"
            defaultRailMode="ocr"
            defaultOpen={sourcePages.length > 0}
            preferOcrRail
          >
            <PageCard style={{ padding: 20, marginBottom: 16 }}>
              <SectionTitle title="Edit menu items" />
              <MenuEditor
                restaurantId={rid}
                menuDetail={menuDetail}
                onMenuUpdated={(updated) => setMenuDetail((prev) => (prev ? { ...prev, menu: { ...prev.menu, ...updated } } : prev))}
                onMenuDeleted={handleMenuDeleted}
                onReload={loadMenuState}
                onItemPhotosChange={setItemPhotoUrls}
                showTopAddItem
                compact
                allowDeleteMenu={false}
                headerStart={menuViewAction}
                newTabAction={(
                  <button type="button" data-testid="owner-add-another-menu" disabled={publishing} onClick={handleAddMenu} style={headerButtonStyle}>
                    New menu items from a file
                  </button>
                )}
                headerActions={menuHeaderActions}
                moreActions={menuActions}
              />
            </PageCard>
          </OcrEditSplitLayout>
        </div>
      ) : null}

      {restaurant && pendingUploadId && reviewItems.length === 0 && (menuDetail?.item_count ?? 0) === 0 && (
        <PageCard style={{ padding: 20, marginBottom: 16 }}>
          <SectionTitle
            title="Save Parsed Items"
            subtitle="Parsed items are ready. Save them into the menu editor below before publishing."
          />
          <button
            type="button"
            disabled={importingParsed}
            onClick={() => importParsedToMenuDraft(pendingUploadId, { publicMenuId: uploadMsg?.menuId })}
            style={{ padding: "9px 16px", borderRadius: 9, border: "none", background: OWNER_COLORS.accent, color: "#fff", fontWeight: 700, fontSize: 13, cursor: importingParsed ? "not-allowed" : "pointer" }}
          >
            {importingParsed ? "Saving…" : "Save to Menu"}
          </button>
        </PageCard>
      )}

      {restaurant && reviewItems.length > 0 && (
        <PageCard style={{ padding: 16, marginBottom: 16, background: "#fffbeb", border: "1px solid #fde68a" }}>
          <div style={{ fontWeight: 800, fontSize: 14, color: "#92400e", marginBottom: 6 }}>
            {reviewItems.length} OCR item{reviewItems.length === 1 ? "" : "s"} still need review
          </div>
          <div style={{ fontSize: 13, color: OWNER_COLORS.ink, lineHeight: 1.5, marginBottom: 12 }}>
            Use the Source menu panel beside the menu items, or open the Review Queue to approve/reject holds.
          </div>
          {actionMsg ? (
            <div style={{ marginBottom: 12, padding: "10px 12px", borderRadius: 9, background: "#fff", color: OWNER_COLORS.ink, fontSize: 13, fontWeight: 600 }}>
              {actionMsg}
            </div>
          ) : null}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            {(reviewSessions || []).map((session) => (
              <Link
                key={session.id}
                to={`/owner/menu-manager/uploads/${session.id}/review-items`}
                style={{
                  padding: "9px 14px",
                  borderRadius: 9,
                  border: "none",
                  background: "#92400e",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 13,
                  textDecoration: "none",
                }}
              >
                Open Review Queue →
              </Link>
            ))}
            <button
              type="button"
              disabled={bulkActing}
              onClick={() => runBulkReview("approve")}
              style={{ padding: "9px 14px", borderRadius: 9, border: "none", background: "#15803d", color: "#fff", fontWeight: 700, fontSize: 13, cursor: bulkActing ? "not-allowed" : "pointer" }}
            >
              {bulkActing ? "Working…" : "Accept all holds"}
            </button>
            <button
              type="button"
              disabled={bulkActing}
              onClick={() => runBulkReview("reject")}
              style={{ padding: "9px 14px", borderRadius: 9, border: "1px solid #fca5a5", background: "#fff", color: "#991b1b", fontWeight: 700, fontSize: 13, cursor: bulkActing ? "not-allowed" : "pointer" }}
            >
              Reject all holds
            </button>
          </div>
        </PageCard>
      )}
      </>
      ) : null}
    </>
  );

  if (embedded) return content;

  return (
    <OwnerLayout
      title={existingRestaurant ? "Menu Manager" : "Add Restaurant"}
      subtitle={
        existingRestaurant
          ? "Edit the live menu, save item changes, then publish."
          : "Add a restaurant to Common Knowledge, optionally upload a menu, edit items, then publish."
      }
    >
      {content}
    </OwnerLayout>
  );
}
