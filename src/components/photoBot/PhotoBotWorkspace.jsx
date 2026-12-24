import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, OWNER_COLORS, PageCard, SectionTitle } from "../../pages/owner/OwnerLayout.jsx";
import { SelectedFileList } from "../files/OwnerFilePicker.jsx";
import { addFiles } from "../../lib/ownerFileSelection.js";
import { buildPhotoBotBookmarklet, HELPER_ITEMS_MESSAGE, HELPER_READY_MESSAGE } from "../../lib/photoBotHelper.js";

/**
 * Photo Bot workspace — ONE implementation shared by the Owner Control Center
 * (pages/owner/OwnerPhotoBot.jsx) and the restaurant operator panel
 * (pages/operator/OperatorPhotoImport.jsx). Callers inject only what differs:
 * the API endpoints, the page shell, how the restaurant is chosen/remembered,
 * and the bookmark/return links. Matching, preview, apply and file handling
 * are identical, as are the authorized-use notices.
 *
 * Photo Bot — copy dish photos from a restaurant's online ordering site
 * (Square Online, ChowNow, Clover, Chowbus POS) or from photo files the
 * restaurant sent into Menu Manager dish photos. Toast and Popmenu pages are
 * read in the operator's own browser by the Photo Bot bookmark.
 *   1. Pick the restaurant + paste the ordering page URL, use the bookmark,
 *      or upload photos named after their dishes
 *   2. Review suggested matches (change or skip any) — nothing is written yet
 *   3. Import the checked photos
 */

const FILTERS = [
  { id: "selected", label: "Will import" },
  { id: "unmatched", label: "No match yet" },
  { id: "all", label: "All photos" },
];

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

const labelStyle = { display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6, color: OWNER_COLORS.ink };
const mutedStyle = { color: OWNER_COLORS.muted, fontSize: 13 };

function thumbUrl(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.searchParams.has("width")) u.searchParams.set("width", "160");
    return u.toString();
  } catch {
    return url;
  }
}

const SOURCE_MODES = [
  { id: "link", label: "Paste a link" },
  { id: "browser", label: "Toast or Popmenu" },
  { id: "upload", label: "Upload photos" },
];

function pageHost(url) {
  try {
    return new URL(url).host;
  } catch {
    return "the page";
  }
}

// Uploaded photos are sent in small batches (server takes up to 20 per request).
const UPLOAD_BATCH_SIZE = 10;

function hasPhoto(row) {
  return Boolean(row.image_url || row.filename);
}

const ACTION_LABELS = {
  added_primary: "Added as main photo",
  added_secondary: "Added as extra photo",
  skipped_already_imported: "Already imported",
  skipped_duplicate: "Skipped (same photo picked twice)",
  error: "Failed",
};

/**
 * @param {object}   props
 * @param {object}   props.api            { preview, apply, uploadPreview, uploadApply, helperPreview, helperApply }
 * @param {Function} props.Shell          page shell component, receives { title }
 * @param {object}   props.restaurantContext
 *        useActive():   hook → { id, name, city, state } | null  (the restaurant the user is already working on)
 *        onPick(r):     remember a restaurant chosen on this screen (owner only)
 *        setScreen(id)  tell the shell which restaurant this screen shows
 *        setUnsaved(key, id, message)
 *        beginWork(id, label) → done()
 * @param {Function} [props.searchRestaurants]  ({ q, limit }) → { restaurants }. Omit when the restaurant is fixed (operator).
 * @param {string}   props.helperPath     page the Photo Bot bookmark reopens, e.g. "/owner/photo-bot"
 * @param {object}   props.menuManagerLink  { to, label }
 */
export default function PhotoBotWorkspace({
  api,
  Shell,
  restaurantContext,
  searchRestaurants = null,
  helperPath,
  menuManagerLink,
}) {
  const PageShell = Shell; // lint: JSX component taken from a prop
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState(null);
  const [restaurant, setRestaurant] = useState(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [mode, setMode] = useState(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("helper") ? "browser" : "link"
  );
  const [helperList, setHelperList] = useState(null); // { page_url, page_title, items } from the bookmark
  const bookmarkRef = useRef(null);
  const [files, setFiles] = useState([]); // File[] picked for upload
  const [fileNotice, setFileNotice] = useState("");

  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [choices, setChoices] = useState({}); // image_id -> { menu_item_id, checked }
  const [filter, setFilter] = useState("selected");
  const [result, setResult] = useState(null);

  // R-026: Photo Bot works on the active restaurant. Picked files and previews never move to another one.
  const active = restaurantContext.useActive();
  const restaurantIdRef = useRef(null);
  restaurantIdRef.current = restaurant?.id || null;
  useEffect(() => {
    if (!active?.id || active.id === restaurantIdRef.current) return;
    if (restaurantIdRef.current) setHelperList(null); // the list came from the previous restaurant's page
    chooseRestaurant({ id: active.id, name: active.name || `Restaurant #${active.id}`, city: active.city, state: active.state });
  }, [active?.id]);
  useEffect(() => {
    restaurantContext.setScreen(restaurant?.id);
    return () => restaurantContext.setScreen(null);
  }, [restaurant?.id]);
  useEffect(() => {
    restaurantContext.setUnsaved("photo-bot", restaurant?.id, files.length && !result ? "photos not imported" : "");
    return () => restaurantContext.setUnsaved("photo-bot", null, "");
  }, [restaurant?.id, files.length, result]);

  const fileUrls = useMemo(() => {
    const urls = {};
    for (const f of files) urls[f.name] = URL.createObjectURL(f);
    return urls;
  }, [files]);
  useEffect(() => () => Object.values(fileUrls).forEach((u) => URL.revokeObjectURL(u)), [fileUrls]);

  // React won't render javascript: links, so the bookmark's href is set directly.
  useEffect(() => {
    bookmarkRef.current?.setAttribute("href", buildPhotoBotBookmarklet(window.location.origin, helperPath));
  });

  // Opened by the bookmark: say "ready" until its list arrives.
  useEffect(() => {
    if (!window.opener) return undefined;
    let received = false;
    function onMessage(e) {
      const data = e.data;
      if (!data || data.type !== HELPER_ITEMS_MESSAGE || !Array.isArray(data.items)) return;
      received = true;
      setHelperList({
        page_url: String(data.page_url || ""),
        page_title: String(data.page_title || ""),
        items: data.items.slice(0, 500).map((it) => ({ name: String(it?.name || ""), image_url: String(it?.image_url || "") })),
      });
      setMode("browser");
      setPreview(null);
      setResult(null);
    }
    window.addEventListener("message", onMessage);
    const ping = () => {
      if (!received && window.opener) window.opener.postMessage({ type: HELPER_READY_MESSAGE }, "*");
    };
    ping();
    const timer = setInterval(ping, 1000);
    const stop = setTimeout(() => clearInterval(timer), 3 * 60 * 1000);
    return () => {
      window.removeEventListener("message", onMessage);
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, []);

  async function run(kind, fn) {
    setBusy(kind);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(err?.message || "Something went wrong");
    } finally {
      setBusy("");
    }
  }

  async function handleSearch(e) {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setError("");
    try {
      const data = await searchRestaurants({ q, limit: 8 });
      setSearchResults(data?.restaurants || []);
    } catch (err) {
      setError(err?.message || "Search failed");
    } finally {
      setSearching(false);
    }
  }

  function chooseRestaurant(r) {
    setRestaurant(r);
    setSearchResults(null);
    setFiles([]);
    setFileNotice("");
    setPreview(null);
    setResult(null);
  }

  function changeMode(next) {
    setMode(next);
    setPreview(null);
    setResult(null);
    setError("");
  }

  function showPreview(data) {
    const next = {};
    for (const row of data.rows || []) {
      if (!hasPhoto(row)) continue;
      next[row.image_id] = {
        menu_item_id: row.suggested_menu_item_id || "",
        checked: Boolean(row.suggested_menu_item_id) && !row.already_imported,
      };
    }
    setChoices(next);
    setPreview(data);
    setFilter("selected");
  }

  function previewFiles(next) {
    setFiles(next);
    setResult(null);
    setFileNotice("");
    if (!next.length) {
      setPreview(null);
      return;
    }
    run("preview", async () => {
      const data = await api.uploadPreview(restaurant.id, { filenames: next.map((f) => f.name) });
      const previous = choices;
      showPreview(data);
      // Keep the matches already chosen for photos that are still selected.
      setChoices((fresh) => Object.fromEntries(Object.entries(fresh).map(([id, c]) => [id, previous[id] || c])));
    });
  }

  function handleFiles(e) {
    const picked = [...(e.target.files || [])];
    e.target.value = "";
    if (!picked.length || !restaurant) return;
    // Photos are matched to dishes by file name, so a repeated name cannot be sent twice.
    const { files: next, duplicates } = addFiles(files, picked, { keyOf: (f) => f.name });
    if (next.length > files.length) previewFiles(next);
    setFileNotice(duplicates.length ? `Not added, a photo with this name is already selected: ${duplicates.join(", ")}. Rename it to include it.` : "");
  }

  function handleHelperPreview() {
    if (!restaurant || !helperList?.items?.length) return;
    run("preview", async () => {
      setResult(null);
      showPreview(await api.helperPreview(restaurant.id, { page_url: helperList.page_url, items: helperList.items }));
    });
  }

  function handlePreview(e) {
    e?.preventDefault();
    if (!restaurant || !sourceUrl.trim()) return;
    run("preview", async () => {
      setResult(null);
      const data = await api.preview(restaurant.id, { url: sourceUrl.trim() });
      const next = {};
      for (const row of data.rows || []) {
        if (!hasPhoto(row)) continue;
        next[row.image_id] = {
          menu_item_id: row.suggested_menu_item_id || "",
          checked: Boolean(row.suggested_menu_item_id) && !row.already_imported,
        };
      }
      setChoices(next);
      setPreview(data);
      setFilter("selected");
    });
  }

  function setChoice(imageId, patch) {
    setChoices((prev) => {
      const cur = prev[imageId] || { menu_item_id: "", checked: false };
      const merged = { ...cur, ...patch };
      if ("menu_item_id" in patch) merged.checked = Boolean(patch.menu_item_id);
      return { ...prev, [imageId]: merged };
    });
  }

  const photoRows = useMemo(() => (preview?.rows || []).filter(hasPhoto), [preview]);

  const menuGroups = useMemo(() => {
    const groups = new Map();
    for (const mi of preview?.menu_items || []) {
      const key = mi.menu_name || `Menu ${mi.menu_id}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(mi);
    }
    // Alphabetical within each menu so items are easy to find in the dropdown.
    const byName = (a, b) =>
      String(a.item_name || "").localeCompare(String(b.item_name || ""), undefined, { sensitivity: "base", numeric: true });
    return [...groups.entries()].map(([menuName, items]) => [menuName, [...items].sort(byName)]);
  }, [preview]);

  const selections = useMemo(
    () =>
      photoRows
        .filter((r) => !r.already_imported && choices[r.image_id]?.checked && choices[r.image_id]?.menu_item_id)
        .map((r) => ({ image_id: r.image_id, menu_item_id: Number(choices[r.image_id].menu_item_id) })),
    [photoRows, choices]
  );

  const duplicateItemIds = useMemo(() => {
    const seen = new Map();
    for (const s of selections) seen.set(s.menu_item_id, (seen.get(s.menu_item_id) || 0) + 1);
    return new Set([...seen.entries()].filter(([, n]) => n > 1).map(([id]) => id));
  }, [selections]);

  const visibleRows = useMemo(() => {
    if (filter === "selected") return photoRows.filter((r) => !r.already_imported && choices[r.image_id]?.checked);
    if (filter === "unmatched") return photoRows.filter((r) => !r.already_imported && !choices[r.image_id]?.menu_item_id);
    return photoRows;
  }, [filter, photoRows, choices]);

  function handleImport() {
    if (!selections.length) return;
    const startedFor = restaurant.id;
    const done = restaurantContext.beginWork(startedFor, "importing dish photos");
    run("apply", async () => {
      try {
      const data =
        mode === "upload"
          ? await importUploads()
          : mode === "browser"
            ? await api.helperApply(restaurant.id, { page_url: helperList.page_url, items: helperList.items, selections })
            : await api.apply(restaurant.id, { url: sourceUrl.trim(), selections });
      if (restaurantIdRef.current !== startedFor) return; // moved on: don't show these on another restaurant
      setResult(data);
      const imported = new Set(
        (data.results || [])
          .filter((r) => r.action === "added_primary" || r.action === "added_secondary" || r.action === "skipped_already_imported")
          .map((r) => r.image_id)
      );
      setPreview((p) =>
        p ? { ...p, rows: p.rows.map((r) => (imported.has(r.image_id) ? { ...r, already_imported: true } : r)) } : p
      );
      setChoices((prev) => {
        const next = { ...prev };
        for (const id of imported) if (next[id]) next[id] = { ...next[id], checked: false };
        return next;
      });
      } finally {
        done();
      }
    });
  }

  async function importUploads() {
    const fileByName = new Map(files.map((f) => [f.name, f]));
    const merged = { counts: {}, results: [] };
    for (let i = 0; i < selections.length; i += UPLOAD_BATCH_SIZE) {
      const batch = selections.slice(i, i + UPLOAD_BATCH_SIZE);
      const batchFiles = batch.map((s) => fileByName.get(s.image_id)).filter(Boolean);
      const data = await api.uploadApply(restaurant.id, batchFiles, batch);
      merged.restaurant = data.restaurant;
      merged.results.push(...(data.results || []));
      for (const [k, n] of Object.entries(data.counts || {})) merged.counts[k] = (merged.counts[k] || 0) + n;
    }
    return merged;
  }

  const alreadyImportedCount = photoRows.filter((r) => r.already_imported).length;

  return (
    <PageShell title="Photo Bot">
      <div style={{ display: "grid", gap: 20 }}>
        <PageCard style={{ padding: 20 }}>
          <SectionTitle
            title="Restaurant and photo source"
            subtitle="Copies dish photos from the restaurant's own ordering page into Menu Manager. Works with Square Online, ChowNow, Clover and Chowbus POS, or paste the restaurant's website and Photo Bot follows its Order link. For Toast and Popmenu, use the Photo Bot bookmark; for anything else, upload the photos the restaurant sends you. Marketplaces like DoorDash and Uber Eats are never used."
          />

          {restaurant ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginBottom: 16 }}>
              <div>
                <div style={{ fontWeight: 700 }}>{restaurant.name}</div>
                <div style={mutedStyle}>
                  #{restaurant.id}
                  {restaurant.city ? ` · ${restaurant.city}${restaurant.state ? `, ${restaurant.state}` : ""}` : ""}
                </div>
              </div>
              {searchRestaurants ? (
                <button
                  type="button"
                  style={secondaryButtonStyle}
                  onClick={() => {
                    setRestaurant(null);
                    setFiles([]);
                    setFileNotice("");
                    setPreview(null);
                    setResult(null);
                  }}
                >
                  Change
                </button>
              ) : null}
            </div>
          ) : !searchRestaurants ? (
            <div style={{ ...mutedStyle, marginBottom: 16 }}>Choose a restaurant first. Photo import works on the restaurant you are managing.</div>
          ) : (
            <form onSubmit={handleSearch} style={{ marginBottom: 16 }}>
              <label style={labelStyle} htmlFor="photo-bot-restaurant">Restaurant</label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input
                  id="photo-bot-restaurant"
                  style={{ ...inputStyle, flex: "1 1 220px", width: "auto" }}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Restaurant name or ID"
                />
                <button type="submit" style={primaryButtonStyle({ busy: searching, disabled: !query.trim() })} disabled={!query.trim() || searching}>
                  {searching ? "Searching…" : "Search"}
                </button>
              </div>
              {searchResults ? (
                <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
                  {searchResults.length === 0 ? (
                    <div style={mutedStyle}>No restaurants found.</div>
                  ) : (
                    searchResults.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => { chooseRestaurant(r); restaurantContext.onPick?.(r); }}
                        style={{ ...secondaryButtonStyle, textAlign: "left", fontWeight: 400 }}
                      >
                        <span style={{ fontWeight: 700 }}>{r.name}</span>{" "}
                        <span style={mutedStyle}>
                          #{r.id}
                          {r.city ? ` · ${r.city}${r.state ? `, ${r.state}` : ""}` : ""}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
            </form>
          )}

          <div role="tablist" aria-label="Photo source" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            {SOURCE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={mode === m.id}
                onClick={() => changeMode(m.id)}
                style={{
                  ...secondaryButtonStyle,
                  padding: "6px 14px",
                  fontSize: 13,
                  background: mode === m.id ? OWNER_COLORS.accentSoft : "#fff",
                  borderColor: mode === m.id ? OWNER_COLORS.accent : OWNER_COLORS.line,
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === "browser" ? (
            <div>
              {helperList ? (
                <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                  <div style={{ flex: "1 1 260px" }}>
                    <div style={{ fontWeight: 700 }}>
                      {helperList.items.length} dish photo{helperList.items.length === 1 ? "" : "s"} from {pageHost(helperList.page_url)}
                    </div>
                    <div style={mutedStyle}>{helperList.page_title || helperList.page_url}</div>
                  </div>
                  <button
                    type="button"
                    style={primaryButtonStyle({ busy: busy === "preview", disabled: !restaurant || !helperList.items.length })}
                    disabled={!restaurant || !helperList.items.length || Boolean(busy)}
                    onClick={handleHelperPreview}
                  >
                    {busy === "preview" ? "Finding matches…" : restaurant ? "Find matches" : "Pick the restaurant first"}
                  </button>
                </div>
              ) : (
                <div style={{ display: "grid", gap: 10 }}>
                  <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                    <a
                      ref={bookmarkRef}
                      onClick={(e) => e.preventDefault()}
                      title="Drag me to your bookmarks bar"
                      style={{ ...secondaryButtonStyle, display: "inline-block", textDecoration: "none", color: OWNER_COLORS.ink, cursor: "grab" }}
                    >
                      Menuply Photo Bot
                    </a>
                    <span style={mutedStyle}>Drag this button to your bookmarks bar (one time).</span>
                  </div>
                  <div style={mutedStyle}>
                    Then open the restaurant's Toast ordering page or Popmenu menu page and click the bookmark. Photo Bot opens with the
                    dish photos it found. Only use photos the restaurant owns or has permission to use.
                  </div>
                </div>
              )}
            </div>
          ) : mode === "upload" ? (
            <div>
              <label
                htmlFor="photo-bot-files"
                style={{
                  ...primaryButtonStyle({ busy: busy === "preview", disabled: !restaurant }),
                  display: "inline-block",
                  pointerEvents: !restaurant || busy ? "none" : "auto",
                }}
              >
                {busy === "preview" ? "Matching photos…" : files.length ? "Add more photos" : "Choose photos"}
              </label>
              <input
                id="photo-bot-files"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFiles}
                disabled={!restaurant || Boolean(busy)}
                style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
              />
              <SelectedFileList files={files} disabled={Boolean(busy)} onRemove={(i) => previewFiles(files.filter((_, j) => j !== i))} />
              {fileNotice ? <div role="status" style={{ ...mutedStyle, marginTop: 6, color: "#9a6700" }}>{fileNotice}</div> : null}
              <div style={{ ...mutedStyle, marginTop: 8 }}>
                Name each photo after its dish, like "Asada Taco.jpg". JPEG, PNG or WebP, up to 10 MB each. Only use photos the restaurant owns or has permission to use.
              </div>
            </div>
          ) : (
          <form onSubmit={handlePreview}>
            <label style={labelStyle} htmlFor="photo-bot-url">Ordering page URL</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                id="photo-bot-url"
                style={{ ...inputStyle, flex: "1 1 280px", width: "auto" }}
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://www.example.com/s/order"
                inputMode="url"
              />
              <button
                type="submit"
                style={primaryButtonStyle({ busy: busy === "preview", disabled: !restaurant || !sourceUrl.trim() })}
                disabled={!restaurant || !sourceUrl.trim() || Boolean(busy)}
              >
                {busy === "preview" ? "Finding photos…" : "Find photos"}
              </button>
            </div>
            <div style={{ ...mutedStyle, marginTop: 8 }}>
              Only use photos the restaurant owns or has permission to use. DoorDash, Uber Eats and Grubhub are not supported.
            </div>
          </form>
          )}

          {error ? (
            <div style={{ marginTop: 14, color: "#b42318", fontSize: 14, fontWeight: 600 }}>{error}</div>
          ) : null}
        </PageCard>

        {result ? (
          <PageCard style={{ padding: 20 }}>
            <SectionTitle
              title="Import finished"
              subtitle={Object.entries(result.counts || {})
                .map(([k, n]) => `${ACTION_LABELS[k] || k}: ${n}`)
                .join(" · ")}
              action={
                <Link to={menuManagerLink.to} style={{ fontSize: 13, fontWeight: 700, color: OWNER_COLORS.accent, textDecoration: "none" }}>
                  {menuManagerLink.label}
                </Link>
              }
            />
            {(result.results || []).filter((r) => r.action === "error").length ? (
              <div style={{ display: "grid", gap: 6 }}>
                {result.results
                  .filter((r) => r.action === "error")
                  .map((r, i) => (
                    <div key={`${r.image_id}-${i}`} style={{ fontSize: 13 }}>
                      <strong>{r.source_name || r.image_id}</strong> → {r.menu_item_name || `#${r.menu_item_id}`}:{" "}
                      <span style={{ color: "#b42318" }}>{r.error}</span>
                    </div>
                  ))}
              </div>
            ) : null}
          </PageCard>
        ) : null}

        {preview ? (
          <PageCard style={{ padding: 20 }}>
            <SectionTitle
              title="Review matches"
              subtitle={`${preview.restaurant?.restaurant_name}: ${photoRows.length} photos ${mode === "upload" ? "uploaded" : `from ${preview.source?.label || "the site"}`}, ${preview.counts?.menu_items ?? 0} items in Menu Manager${
                alreadyImportedCount ? `, ${alreadyImportedCount} already imported` : ""
              }. Nothing is saved until you import.`}
            />

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  style={{
                    ...secondaryButtonStyle,
                    padding: "6px 12px",
                    fontSize: 13,
                    background: filter === f.id ? OWNER_COLORS.accentSoft : "#fff",
                    borderColor: filter === f.id ? OWNER_COLORS.accent : OWNER_COLORS.line,
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {visibleRows.length === 0 ? (
              <EmptyState>No photos in this view.</EmptyState>
            ) : (
              <div style={{ display: "grid", gap: 8 }}>
                {visibleRows.map((row) => {
                  const choice = choices[row.image_id] || { menu_item_id: "", checked: false };
                  const dup = choice.checked && duplicateItemIds.has(Number(choice.menu_item_id));
                  return (
                    <div
                      key={row.image_id}
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        gap: 12,
                        padding: 10,
                        borderRadius: 12,
                        border: `1px solid ${OWNER_COLORS.line}`,
                        background: "#fff",
                        opacity: row.already_imported ? 0.6 : 1,
                      }}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Import photo for ${row.source_name}`}
                        checked={Boolean(choice.checked) && !row.already_imported}
                        disabled={row.already_imported || !choice.menu_item_id}
                        onChange={(e) => setChoice(row.image_id, { checked: e.target.checked })}
                        style={{ width: 18, height: 18 }}
                      />
                      <img
                        src={row.filename ? fileUrls[row.filename] : thumbUrl(row.image_url)}
                        alt={row.source_name}
                        loading="lazy"
                        style={{ width: 72, height: 54, objectFit: "cover", borderRadius: 8, flex: "0 0 auto", background: OWNER_COLORS.page }}
                      />
                      <div style={{ flex: "1 1 160px", minWidth: 0 }}>
                        <div style={{ fontWeight: 700, overflowWrap: "anywhere" }}>{row.source_name}</div>
                        <div style={mutedStyle}>
                          {row.already_imported
                            ? "Already imported"
                            : row.suggested_menu_item_id
                              ? `Suggested match · ${Math.round(row.score * 100)}%`
                              : row.candidates?.[0]
                                ? `Closest: ${row.candidates[0].item_name} · ${Math.round(row.candidates[0].score * 100)}%`
                                : "No close match"}
                        </div>
                      </div>
                      <select
                        aria-label={`Menu item for ${row.source_name}`}
                        value={choice.menu_item_id}
                        disabled={row.already_imported}
                        onChange={(e) => setChoice(row.image_id, { menu_item_id: e.target.value })}
                        style={{ ...inputStyle, flex: "1 1 220px", width: "auto", borderColor: dup ? "#b42318" : OWNER_COLORS.line }}
                      >
                        <option value="">Don't import</option>
                        {menuGroups.map(([menuName, items]) => (
                          <optgroup key={menuName} label={menuName}>
                            {items.map((mi) => (
                              <option key={mi.id} value={mi.id}>
                                {mi.item_name}
                                {mi.active_photo_count ? ` (has ${mi.active_photo_count} photo${mi.active_photo_count > 1 ? "s" : ""})` : ""}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      {dup ? (
                        <div style={{ flexBasis: "100%", color: "#b42318", fontSize: 12 }}>
                          Another photo is also going to this item. Both will be added.
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 16 }}>
              <button
                type="button"
                style={primaryButtonStyle({ busy: busy === "apply", disabled: !selections.length })}
                disabled={!selections.length || Boolean(busy)}
                onClick={handleImport}
              >
                {busy === "apply"
                  ? `Importing ${selections.length} photo${selections.length === 1 ? "" : "s"}…`
                  : `Import ${selections.length} photo${selections.length === 1 ? "" : "s"}`}
              </button>
              <div style={mutedStyle}>
                A photo becomes the main photo only when the item has none. You can fix anything later in Menu Manager.
              </div>
            </div>
          </PageCard>
        ) : null}
      </div>
    </PageShell>
  );
}
