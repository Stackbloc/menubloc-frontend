import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import OwnerLayout, { EmptyState, PageCard } from "./OwnerLayout.jsx";
import OnlyRestaurantNote from "./OnlyRestaurantNote.jsx";
import { useFilterRestaurant } from "./useFilterRestaurant.js";
import { getHeldMenu, getHeldMenus, resolveHeldMenu } from "../../lib/ownerHeldMenusApi.js";
import { formatApiErrorForDisplay } from "../../lib/apiErrorDisplay.js";

/**
 * Owner → Held menus (2026-12-12, Andre): the menus CK is holding, with what was read and the photos.
 * Publish or Reject goes to CK; this screen writes nothing itself. The email link opens ?hold=<id>.
 */
const pill = (bg, fg, border = "transparent") => ({
  borderRadius: 999, padding: "9px 18px", fontSize: 14, fontWeight: 600, cursor: "pointer",
  background: bg, color: fg, border: `1px solid ${border}`,
});
const cell = { textAlign: "left", padding: "6px 10px", borderTop: "1px solid #eadfd3", fontSize: 14 };

/** What CK said after a decision, in words. */
export function outcomeMessage(resolution, menu) {
  if (resolution === "withdrawn") return "Rejected. Nothing was published.";
  if (menu?.ck_status === "accepted") return `Published ${menu.applied?.inserted_items ?? ""} dishes.`.replace("  ", " ");
  const why = (menu?.reasons || []).map((r) => r.message).join(" ");
  return `Not published. ${why || "CK has not decided it yet."}`;
}

/** Asked before anything is sent or any button locks. */
export function confirmResolve(menu, resolution) {
  const name = menu.restaurant?.name || "this restaurant";
  const ask = resolution === "withdrawn"
    ? `Reject this menu for ${name}? Nothing will be published.`
    : `Publish this menu to the live ${name} page?`;
  return window.confirm(ask);
}

/** Sends the decision to CK. → what to tell the person. */
export async function sendResolve(menu, resolution, existingId = null, note = "") {
  const out = await resolveHeldMenu(menu.hold_id, resolution, existingId, ...(note ? [note] : []));
  return outcomeMessage(resolution, out.menu);
}

/** One held menu: its photos, the lines read, and Approve / Reject. Rejecting needs a reason for the log. */
export function HeldMenuDetail({ menu, busy, onResolve }) {
  const [note, setNote] = useState("");
  const [needNote, setNeedNote] = useState(false);
  const candidates = (menu.reasons || []).filter((r) => r.code === "possible_duplicate").flatMap((r) => r.ids || []);

  function reject() {
    if (!note.trim()) { setNeedNote(true); return; }
    onResolve("withdrawn", null, note.trim());
  }

  return (
    <PageCard style={{ padding: 18, marginTop: 16 }} data-testid="held-menu-detail">
      <h2 style={{ margin: 0, fontSize: 18 }}>{menu.restaurant?.name || "Unknown restaurant"}</h2>
      <p style={{ margin: "4px 0 12px", fontSize: 14 }}>
        {[menu.restaurant?.address, menu.restaurant?.city].filter(Boolean).join(", ")}
        {menu.restaurant?.id ? ` · Restaurant #${menu.restaurant.id}` : ""}
      </p>
      <p>{menu.reasons.map((r) => r.message).join(" ")}</p>

      {menu.photos?.length ? (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          {menu.photos.map((src, i) => (
            <a key={src} href={src} target="_blank" rel="noreferrer">
              <img src={src} alt={`Menu photo ${i + 1}`} style={{ height: 180, borderRadius: 8 }} />
            </a>
          ))}
        </div>
      ) : null}

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
          <thead>
            <tr><th style={cell}>Section</th><th style={cell}>Line read</th><th style={cell}>Price</th></tr>
          </thead>
          <tbody>
            {menu.items.map((item, i) => (
              <tr key={`${item.name}-${i}`}>
                <td style={cell}>{item.section || ""}</td>
                <td style={cell}>{item.name}</td>
                <td style={cell}>{item.price ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <label style={{ display: "block", fontSize: 14, marginBottom: 12 }}>
        Reason, if rejecting
        <input
          type="text"
          value={note}
          maxLength={500}
          onChange={(e) => { setNote(e.target.value); setNeedNote(false); }}
          style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 4, padding: "8px 10px", border: "1px solid #eadfd3", borderRadius: 8 }}
        />
      </label>
      {needNote ? <p role="alert" style={{ color: "#b42318", marginTop: 0 }}>Type a short reason first. It shows in the log.</p> : null}

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {candidates.length ? candidates.map((id) => (
          <button key={id} type="button" disabled={busy} style={pill("#1f7a3d", "#fff")} onClick={() => onResolve("existing", id)}>
            It is restaurant #{id}
          </button>
        )) : (
          <button type="button" disabled={busy} style={pill("#1f7a3d", "#fff")} onClick={() => onResolve("approve")}>
            {busy ? "Working…" : "Approve and publish"}
          </button>
        )}
        <button type="button" disabled={busy} style={pill("transparent", "#b42318", "#b42318")} onClick={reject}>
          Reject
        </button>
      </div>
    </PageCard>
  );
}

export default function OwnerHeldMenus() {
  const [params, setParams] = useSearchParams();
  const holdId = params.get("hold");
  const [menus, setMenus] = useState(null);
  const [menu, setMenu] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  // R-026 phase 3: the queue starts on the active restaurant, with Show all.
  const { only, showAll } = useFilterRestaurant();
  const shown = menus && only ? menus.filter((m) => Number(m.restaurant?.id) === Number(only.id)) : menus;
  const keptScope = params.get("scope") === "all" ? { scope: "all" } : {};

  const loadList = useCallback(() => {
    getHeldMenus()
      .then((d) => setMenus(d.menus || []))
      .catch((err) => setError(formatApiErrorForDisplay(err)));
  }, []);
  useEffect(loadList, [loadList]);

  useEffect(() => {
    setMenu(null);
    if (!holdId) return undefined;
    let live = true;
    setError("");
    getHeldMenu(holdId)
      .then((d) => live && setMenu(d.menu))
      .catch((err) => live && setError(formatApiErrorForDisplay(err)));
    return () => { live = false; };
  }, [holdId]);

  function open(m) {
    setMessage("");
    setError("");
    setParams({ ...keptScope, hold: String(m.hold_id), ...(m.restaurant?.id ? { restaurant: String(m.restaurant.id) } : {}) });
  }

  async function resolve(resolution, existingId = null, note = "") {
    if (!confirmResolve(menu, resolution)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setMessage(await sendResolve(menu, resolution, existingId, note));
      setMenu(null);
      setParams(keptScope);
      loadList();
    } catch (err) {
      setError(formatApiErrorForDisplay(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <OwnerLayout title="Held menus">
      {message ? <p role="status">{message}</p> : null}
      {error ? <p role="alert" style={{ color: "#b42318" }}>{error}</p> : null}

      <OnlyRestaurantNote only={only} onShowAll={showAll} />
      {shown && !shown.length ? (
        <PageCard style={{ padding: 22 }}>
          <EmptyState>
            {menus.length ? `No menus are waiting for this restaurant. ${menus.length} waiting elsewhere.` : "No menus are waiting for review."}
          </EmptyState>
        </PageCard>
      ) : null}
      {(shown || []).map((m) => (
        <PageCard key={m.hold_id} style={{ padding: 14, marginBottom: 8 }}>
          <button
            type="button"
            onClick={() => open(m)}
            aria-current={String(m.hold_id) === holdId}
            style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}
          >
            <strong>{m.restaurant?.name || "Unknown restaurant"}</strong>
            {m.restaurant?.address ? ` · ${m.restaurant.address}` : ""}
            <div style={{ fontSize: 13, opacity: 0.75 }}>{m.reasons.map((r) => r.message).join(" ")}</div>
          </button>
        </PageCard>
      ))}

      {menu ? <HeldMenuDetail key={menu.hold_id} menu={menu} busy={busy} onResolve={resolve} /> : null}
    </OwnerLayout>
  );
}
