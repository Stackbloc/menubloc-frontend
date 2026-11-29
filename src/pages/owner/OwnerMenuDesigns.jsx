/**
 * 2026-11-29 (plan 83): Owner → Menu designs. Install the designs, preview which restaurant of a Cluster
 * gets which, apply as one batch, undo a batch. Chain stores and owner or staff choices are left alone.
 */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import OwnerLayout, { PageCard } from "./OwnerLayout.jsx";
import * as api from "../../lib/ownerMenuDesignsApi.js";

const button = { border: "1px solid #111827", borderRadius: 8, padding: "10px 16px", fontSize: 16, fontWeight: 600, cursor: "pointer", background: "#111827", color: "#fff" };
const quiet = { ...button, background: "#fff", color: "#111827" };
const cell = { padding: "6px 10px", borderBottom: "1px solid #e5e7eb", textAlign: "left", fontSize: 15 };

export default function OwnerMenuDesigns() {
  const [clusters, setClusters] = useState([]);
  const [clusterId, setClusterId] = useState("");
  const [designs, setDesigns] = useState([]);
  const [batches, setBatches] = useState([]);
  const [plan, setPlan] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const reload = useCallback(async () => {
    const [d, b] = await Promise.all([api.listDesigns(), api.listBatches()]);
    setDesigns(d.compositions || []);
    setBatches(b.batches || []);
  }, []);

  useEffect(() => {
    api.listClusters().then((body) => {
      const list = body.clusters || [];
      setClusters(list);
      setClusterId(String(list.find((c) => c.slug === "usc")?.id || list[0]?.id || ""));
    }).catch((e) => setMessage(e.message));
    reload().catch((e) => setMessage(e.message));
  }, [reload]);

  const run = async (fn) => {
    setBusy(true);
    setMessage("");
    try { await fn(); } catch (e) { setMessage(e.message); } finally { setBusy(false); }
  };

  return (
    <OwnerLayout title="Menu designs">
      <PageCard>
        <p style={{ fontSize: 16 }}>{designs.length} designs installed{designs.length ? `: ${designs.map((d) => d.name).join(", ")}` : "."}</p>
        <button type="button" style={button} disabled={busy} onClick={() => run(async () => {
          const out = await api.installDesigns();
          setMessage(`Installed ${out.installed.length}, already there ${out.unchanged.length}${out.rejected.length ? `, refused ${out.rejected.length}` : ""}.`);
          await reload();
        })}>1. Install designs</button>
      </PageCard>

      <PageCard>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <select aria-label="Cluster" value={clusterId} onChange={(e) => { setClusterId(e.target.value); setPlan(null); }} style={{ fontSize: 16, padding: 9, borderRadius: 8 }}>
            {clusters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button type="button" style={quiet} disabled={busy || !clusterId} onClick={() => run(async () => { setConfirming(false); setPlan(await api.previewDesigns(clusterId)); })}>2. Preview</button>
          {plan?.changes && !confirming ? (
            <button type="button" style={button} disabled={busy} onClick={() => setConfirming(true)}>3. Apply to {plan.changes}</button>
          ) : null}
          {plan?.changes && confirming ? (
            <>
              <span style={{ fontSize: 16 }}>Give {plan.changes} restaurants a new design? You can undo it.</span>
              <button type="button" style={button} disabled={busy} onClick={() => run(async () => {
                // About a second per restaurant: say so, and say how it ended even if the connection drops.
                setConfirming(false);
                setMessage(`Applying to ${plan.changes} restaurants. About ${Math.ceil(plan.changes * 1.2)} seconds, keep this page open.`);
                try {
                  const out = await api.applyDesigns(clusterId);
                  setMessage(`Done. Applied to ${out.applied} restaurants${out.rejected.length ? `, ${out.rejected.length} refused` : ""}.`);
                  setPlan(null);
                } catch (e) {
                  setMessage(`The page lost the connection (${e.message}). Check the count below in a minute; it may still be finishing.`);
                }
                await reload();
              })}>Yes, apply</button>
              <button type="button" style={quiet} disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
            </>
          ) : null}
        </div>
        {message ? <p role="status" style={{ fontSize: 17, fontWeight: 600, border: "1px solid #111827", borderRadius: 8, padding: "10px 14px", marginTop: 12 }}>{message}</p> : null}
        {plan ? (
          <div style={{ overflowX: "auto", marginTop: 12 }}>
            <p style={{ fontSize: 16 }}>{plan.changes} of {plan.total} would change.</p>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead><tr>{["Restaurant", "Cuisine / type", "Design", "Why"].map((h) => <th key={h} style={cell}>{h}</th>)}</tr></thead>
              <tbody>
                {plan.rows.filter((r) => r.to).map((r) => (
                  <tr key={r.restaurant_id}>
                    <td style={cell}><Link to={`/restaurants/${r.restaurant_id}/menu`} target="_blank" style={{ color: "#1d4ed8" }}>{r.name}</Link></td>
                    <td style={cell}>{r.cuisine || r.category || "—"}</td>
                    <td style={cell}>{designs.find((d) => d.slug === r.to)?.name || r.to}</td>
                    <td style={cell}>{r.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </PageCard>

      {batches.length ? (
        <PageCard>
          {batches.map((b) => (
            <div key={b.batch_id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "6px 0", fontSize: 15 }}>
              <span>{new Date(b.created_at).toLocaleString()} · {b.still_live} of {b.restaurants} still live</span>
              {b.still_live ? (
                <button type="button" style={quiet} disabled={busy} onClick={() => run(async () => {
                  const out = await api.undoBatch(b.batch_id);
                  setMessage(`Undid ${out.undone}.`);
                  await reload();
                })}>Undo</button>
              ) : null}
            </div>
          ))}
        </PageCard>
      ) : null}
    </OwnerLayout>
  );
}
