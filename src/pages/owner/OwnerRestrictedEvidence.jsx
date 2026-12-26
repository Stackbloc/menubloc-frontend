import React, { useState } from "react";
import { PageCard } from "./OwnerLayout.jsx";
import { actOnRestrictedRecord, getRestrictedRecords } from "../../lib/ownerContentReportsApi.js";
import { formatApiErrorForDisplay } from "../../lib/apiErrorDisplay.js";

/**
 * Owner → Reports: restricted child safety records. Report number, legal hold and, after the
 * preservation period, permanent disposal. The material itself is never shown here.
 * Loaded only when asked for, because every listing is written to the access log.
 */
const button = (fg = "#111613") => ({ borderRadius: 999, padding: "7px 14px", fontSize: 14, fontWeight: 600, cursor: "pointer", background: "#fff", color: fg, border: "1px solid #e1e6e1" });
const day = (v) => (v ? new Date(v).toLocaleDateString() : "");

export default function OwnerRestrictedEvidence() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  async function load() {
    setError("");
    try {
      setData(await getRestrictedRecords());
    } catch (err) {
      setError(formatApiErrorForDisplay(err));
    }
  }

  async function act(item, action, body) {
    setBusyId(item.id);
    setError("");
    try {
      await actOnRestrictedRecord(item.id, action, body);
      await load();
    } catch (err) {
      setError(formatApiErrorForDisplay(err));
    } finally {
      setBusyId(null);
    }
  }

  function report(item) {
    const number = window.prompt("CyberTipline report number")?.trim();
    if (number) act(item, "reported", { report_number: number });
  }
  function hold(item) {
    const reason = window.prompt("Reason for the legal hold")?.trim();
    if (reason) act(item, "hold", { reason });
  }
  function release(item) {
    if (window.confirm(`Release the legal hold on record #${item.id}?`)) act(item, "release-hold");
  }
  function dispose(item) {
    if (window.confirm(`Permanently destroy the evidence in record #${item.id}? This cannot be undone.`)) act(item, "dispose");
  }

  const items = data?.items || [];
  return (
    <PageCard style={{ padding: 18, marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <strong>Restricted child safety records</strong>
        <button type="button" style={button()} onClick={() => (data ? setData(null) : load())}>{data ? "Hide" : "Show"}</button>
      </div>
      {error ? <p role="alert" style={{ color: "#b42318" }}>{error}</p> : null}
      {data && !items.length ? <p style={{ color: "#5c665f" }}>No restricted records.</p> : null}
      {items.map((it) => {
        const ended = Boolean(it.reported_at && it.preserve_until && new Date(it.preserve_until) < new Date());
        return (
          <div key={it.id} data-testid={`restricted-${it.id}`} style={{ borderTop: "1px solid #e1e6e1", marginTop: 12, paddingTop: 12, display: "flex", flexDirection: "column", gap: 6 }}>
            <span>Record #{it.id} · {it.media_kind} · diner #{it.user_id} · {day(it.created_at)}</span>
            <span style={{ color: "#5c665f", fontSize: 14 }}>
              {it.reported_at ? `Reported ${day(it.reported_at)} (${it.report_number}) · keep until ${day(it.preserve_until)}` : "Not reported yet"}
              {it.legal_hold_at ? ` · Legal hold: ${it.legal_hold_reason}` : ""}
              {it.disposed_at ? ` · Destroyed ${day(it.disposed_at)}` : ""}
            </span>
            {it.disposed_at ? null : (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {it.reported_at ? null : <button type="button" disabled={busyId === it.id} style={button()} onClick={() => report(it)}>Record report number</button>}
                {it.legal_hold_at
                  ? <button type="button" disabled={busyId === it.id} style={button()} onClick={() => release(it)}>Release hold</button>
                  : <button type="button" disabled={busyId === it.id} style={button()} onClick={() => hold(it)}>Place legal hold</button>}
                {data.disposal_enabled && ended && !it.legal_hold_at
                  ? <button type="button" disabled={busyId === it.id} style={button("#b42318")} onClick={() => dispose(it)}>Destroy permanently</button>
                  : null}
              </div>
            )}
          </div>
        );
      })}
    </PageCard>
  );
}
