import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import OwnerLayout, { EmptyState, PageCard } from "./OwnerLayout.jsx";
import { getHeldForVerification, getHeldSubmission, verifyHeldSubmission } from "../../lib/ownerMenuVerificationApi.js";
import { formatApiErrorForDisplay } from "../../lib/apiErrorDisplay.js";

/**
 * Owner → Menus to verify (R-025). Diner captures and owner/operator uploads that CK read and accepted wait here
 * until a person has compared the list with the original pages. Publishing is CK's decision; the server refuses
 * to publish without the statement made here. One menu at a time.
 */
const pill = (bg, fg, border = "transparent") => ({
  borderRadius: 999, padding: "9px 18px", fontSize: 14, fontWeight: 600, cursor: "pointer",
  background: bg, color: fg, border: `1px solid ${border}`,
});
const cell = { textAlign: "left", padding: "6px 10px", borderTop: "1px solid #eadfd3", fontSize: 14 };
const SOURCE_LABEL = { capture: "Diner capture", upload: "Owner / operator upload" };

export function awaitingVerification(overview) {
  return (overview?.recent || []).filter((m) => m.ck_status === "awaiting_ck" && String(m.awaiting_verification) === "true");
}

export function outcomeText(result) {
  const r = result?.results?.[0];
  if (r?.status === "accepted") return "Verified and published.";
  if (r?.reason === "awaiting_verification") return "Not published: it still needs verification.";
  return `Not published. ${r?.reason ? String(r.reason).replace(/_/g, " ") : "CK did not accept it."}`;
}

export default function OwnerMenuVerification() {
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    getHeldForVerification()
      .then((d) => setList(awaitingVerification(d)))
      .catch((err) => setError(formatApiErrorForDisplay(err)));
  }, []);
  useEffect(load, [load]);

  async function show(m) {
    setError(""); setMessage(""); setChecked(false); setOpen(null);
    try {
      setOpen(await getHeldSubmission(m.src, m.id));
    } catch (err) {
      setError(formatApiErrorForDisplay(err));
    }
  }

  async function verify() {
    setBusy(true); setError(""); setMessage("");
    try {
      const out = await verifyHeldSubmission(open.src, open.id);
      setMessage(outcomeText(out));
      setOpen(null);
      load();
    } catch (err) {
      setError(formatApiErrorForDisplay(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <OwnerLayout title="Menus to verify">
      <p style={{ fontSize: 14 }}>
        Compare the list with the original pages, then verify. CK still decides; a menu it holds or rejects stays unpublished.
        {" "}<Link to="/owner/held-menus">Held menus (CK review)</Link>
      </p>
      {message ? <p role="status">{message}</p> : null}
      {error ? <p role="alert" style={{ color: "#b42318" }}>{error}</p> : null}
      {list && !list.length ? <PageCard style={{ padding: 22 }}><EmptyState>No menus are waiting for verification.</EmptyState></PageCard> : null}
      {(list || []).map((m) => (
        <PageCard key={`${m.src}-${m.id}`} style={{ padding: 14, marginBottom: 8 }}>
          <button type="button" onClick={() => show(m)} style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}>
            <strong>{m.restaurant_name || "Unknown restaurant"}</strong>
            {` · ${SOURCE_LABEL[m.src] || m.src} · ${m.item_count} dishes`}
          </button>
        </PageCard>
      ))}

      {open ? (
        <PageCard style={{ padding: 18, marginTop: 16 }} data-testid="verify-detail">
          <h2 style={{ margin: 0, fontSize: 18 }}>{open.restaurant?.restaurant_name || "Unknown restaurant"}</h2>
          <p style={{ fontSize: 13, margin: "4px 0 12px" }}>
            {SOURCE_LABEL[open.src] || open.src}{open.public_restaurant_id ? ` · Restaurant #${open.public_restaurant_id}` : ""}
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
            {(open.source_pages || []).map((p, i) => (p.image_url ? (
              <a key={p.image_url} href={p.image_url} target="_blank" rel="noreferrer">
                <img src={p.image_url} alt={`Original page ${i + 1}`} style={{ height: 200, borderRadius: 8 }} />
              </a>
            ) : null))}
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
            <thead><tr><th style={cell}>Section</th><th style={cell}>Line read</th><th style={cell}>Price</th></tr></thead>
            <tbody>
              {(open.items || []).map((item, i) => (
                <tr key={`${item.name}-${i}`}><td style={cell}>{item.section || ""}</td><td style={cell}>{item.name}</td><td style={cell}>{item.price ?? ""}</td></tr>
              ))}
            </tbody>
          </table>
          <label style={{ display: "block", marginBottom: 12, fontSize: 14 }}>
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            {" "}I compared these dishes and prices with the original pages.
          </label>
          <button type="button" disabled={!checked || busy} style={pill("#1f7a3d", "#fff")} onClick={verify}>
            {busy ? "Working…" : "Verify and publish"}
          </button>
        </PageCard>
      ) : null}
    </OwnerLayout>
  );
}
