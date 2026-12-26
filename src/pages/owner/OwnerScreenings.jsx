import React, { useCallback, useEffect, useState } from "react";
import { PageCard } from "./OwnerLayout.jsx";
import { decideOwnerScreening, getOwnerScreenings } from "../../lib/ownerContentReportsApi.js";
import { formatApiErrorForDisplay } from "../../lib/apiErrorDisplay.js";

/** Owner → Reports: uploads and text the automatic check held. Nothing here is public until approved. */
const button = (bg, fg) => ({ borderRadius: 999, padding: "7px 14px", fontSize: 14, fontWeight: 600, cursor: "pointer", background: bg, color: fg, border: "1px solid #e1e6e1" });

export default function OwnerScreenings() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [shown, setShown] = useState({});

  const load = useCallback(() => {
    getOwnerScreenings("review")
      .then(setData)
      .catch((err) => setError(formatApiErrorForDisplay(err)));
  }, []);
  useEffect(load, [load]);

  async function decide(item, action) {
    if (action === "child-safety" && !window.confirm("Child safety: this leaves the queue and is kept privately. Report it to NCMEC within 24 hours.")) return;
    setBusyId(item.id);
    setError("");
    try {
      await decideOwnerScreening(item.id, action);
      load();
    } catch (err) {
      setError(formatApiErrorForDisplay(err));
    } finally {
      setBusyId(null);
    }
  }

  const items = data?.items || [];
  if (!items.length && !error) return null;
  return (
    <PageCard style={{ padding: 18, marginBottom: 12 }} data-testid="owner-screenings">
      <strong>Held for review ({items.length})</strong>
      {error ? <p role="alert" style={{ color: "#b42318" }}>{error}</p> : null}
      {items.map((it) => (
        <div key={it.id} style={{ borderTop: "1px solid #e1e6e1", marginTop: 12, paddingTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ color: "#5c665f", fontSize: 14 }}>
            {it.media_kind} · {(it.categories || []).join(", ") || "not checked"} · {new Date(it.created_at).toLocaleString()}
          </span>
          {it.text_body ? <span style={{ whiteSpace: "pre-wrap" }}>“{it.text_body}”</span> : null}
          {/* Nothing is shown until you ask for it. */}
          {it.preview_url && !shown[it.id] ? (
            <button type="button" style={{ ...button("#fff", "#111613"), alignSelf: "flex-start" }} onClick={() => setShown((s) => ({ ...s, [it.id]: true }))}>Show file</button>
          ) : null}
          {it.preview_url && shown[it.id] ? (
            it.media_kind === "video"
              ? <video src={it.preview_url} controls playsInline style={{ width: 200, maxHeight: 340, background: "#000" }} />
              : <img src={it.preview_url} alt="Held upload" style={{ maxWidth: 240, maxHeight: 340 }} />
          ) : null}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" disabled={busyId === it.id} style={button("#0f7a24", "#fff")} onClick={() => decide(it, "approve")}>Approve</button>
            <button type="button" disabled={busyId === it.id} style={button("#b42318", "#fff")} onClick={() => decide(it, "reject")}>Reject</button>
            <button type="button" disabled={busyId === it.id} style={button("#fff", "#b42318")} onClick={() => decide(it, "child-safety")}>Child safety</button>
          </div>
        </div>
      ))}
    </PageCard>
  );
}
