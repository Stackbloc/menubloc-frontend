import React, { useCallback, useEffect, useState } from "react";
import OwnerLayout, { EmptyState, PageCard } from "./OwnerLayout.jsx";
import { formatApiErrorForDisplay } from "../../lib/apiErrorDisplay.js";
import {
  assignOwnerCircleAdministrator, editOwnerCircle, getOwnerCircle, listOwnerCircles,
  archiveOwnerCircleEvent, ownerCircleMemberAction, seedOwnerCircle, setOwnerCircleStatus,
} from "../../lib/ownerPublicCirclesApi.js";

/**
 * Owner → Public Circles (Andre 2026-12-20): seed a Circle, edit it, assign an Administrator, suspend / restore /
 * remove, remove or reinstate a member. Minimum tools only. Rules and audit are enforced on the server.
 */
const btn = { borderRadius: 8, padding: "6px 12px", fontSize: 14, fontWeight: 600, cursor: "pointer", border: "1px solid #bbb", background: "#fff" };
const input = { padding: "8px 10px", borderRadius: 8, border: "1px solid #bbb", fontSize: 14 };

export default function OwnerPublicCircles() {
  const [circles, setCircles] = useState([]);
  const [q, setQ] = useState("");
  const [needsAdmin, setNeedsAdmin] = useState(false);
  const [error, setError] = useState("");
  const [seed, setSeed] = useState({ name: "", description: "", cluster_id: "" });
  const [open, setOpen] = useState(null); // { circle, members }
  const [adminId, setAdminId] = useState("");

  const load = useCallback(() => {
    setError("");
    listOwnerCircles({ q, needsAdministrator: needsAdmin }).then((d) => setCircles(d.circles || [])).catch((e) => setError(formatApiErrorForDisplay(e)));
  }, [q, needsAdmin]);
  useEffect(load, [load]);

  async function act(fn) {
    setError("");
    try {
      await fn();
      load();
      if (open) setOpen(await getOwnerCircle(open.circle.id));
    } catch (e) {
      setError(formatApiErrorForDisplay(e));
    }
  }

  return (
    <OwnerLayout title="Public Circles">
      {error ? <p role="alert" style={{ color: "#b42318" }}>{error}</p> : null}
      <PageCard title="Seed a Circle">
        <form style={{ display: "grid", gap: 8, maxWidth: 480 }} onSubmit={(e) => { e.preventDefault(); act(async () => { await seedOwnerCircle({ name: seed.name, description: seed.description, cluster_id: seed.cluster_id ? Number(seed.cluster_id) : null }); setSeed({ name: "", description: "", cluster_id: "" }); }); }}>
          <input style={input} placeholder="Circle name" value={seed.name} onChange={(e) => setSeed({ ...seed, name: e.target.value })} required />
          <textarea style={input} placeholder="Circle description" value={seed.description} onChange={(e) => setSeed({ ...seed, description: e.target.value })} required />
          <input style={input} placeholder="Cluster id (optional)" inputMode="numeric" value={seed.cluster_id} onChange={(e) => setSeed({ ...seed, cluster_id: e.target.value })} />
          <button type="submit" style={btn}>Seed Circle</button>
        </form>
      </PageCard>
      <PageCard title="Circles">
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <input style={input} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search Circles" />
          <label><input type="checkbox" checked={needsAdmin} onChange={(e) => setNeedsAdmin(e.target.checked)} /> Needs an Administrator</label>
        </div>
        {circles.length === 0 ? <EmptyState>No Circles.</EmptyState> : circles.map((c) => (
          <div key={c.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 0", borderBottom: "1px solid #eee", flexWrap: "wrap" }}>
            <strong>{c.name}</strong>
            <span>{c.status} · {c.member_count} members{c.needs_administrator ? " · no Administrator" : ""}</span>
            <button type="button" style={btn} onClick={async () => setOpen(await getOwnerCircle(c.id))}>Open</button>
            {c.status === "active" ? <button type="button" style={btn} onClick={() => act(() => setOwnerCircleStatus(c.id, "suspended"))}>Suspend</button> : null}
            {c.status === "suspended" ? <button type="button" style={btn} onClick={() => act(() => setOwnerCircleStatus(c.id, "active"))}>Restore</button> : null}
            {c.status !== "archived" ? <button type="button" style={btn} onClick={() => { if (window.confirm(`Remove ${c.name}?`)) act(() => setOwnerCircleStatus(c.id, "archived")); }}>Remove</button> : null}
          </div>
        ))}
      </PageCard>
      {open ? (
        <PageCard title={open.circle.name}>
          <form style={{ display: "grid", gap: 8, maxWidth: 480 }} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.target); act(() => editOwnerCircle(open.circle.id, { name: f.get("name"), description: f.get("description") })); }}>
            <input style={input} name="name" defaultValue={open.circle.name} aria-label="Circle name" />
            <textarea style={input} name="description" defaultValue={open.circle.description || ""} aria-label="Circle description" />
            <button type="submit" style={btn}>Save changes</button>
          </form>
          <div style={{ display: "flex", gap: 8, margin: "10px 0" }}>
            <input style={input} placeholder="Diner user id" inputMode="numeric" value={adminId} onChange={(e) => setAdminId(e.target.value)} aria-label="Administrator user id" />
            <button type="button" style={btn} onClick={() => act(() => assignOwnerCircleAdministrator(open.circle.id, Number(adminId)))}>Assign Administrator</button>
          </div>
          <div style={{ display: "flex", gap: 8, margin: "10px 0" }}>
            <input style={input} placeholder="Circle event id" inputMode="numeric" id="circle-event-id" aria-label="Circle event id" />
            <button type="button" style={btn} onClick={() => { const v = document.getElementById("circle-event-id")?.value; if (v && window.confirm("Archive this Circle event?")) act(() => archiveOwnerCircleEvent(open.circle.id, v)); }}>Archive Circle event</button>
          </div>
          {(open.members || []).map((m) => (
            <div key={m.consumer_user_id || m.user_id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "4px 0" }}>
              <span>{m.display_name || `Diner #${m.consumer_user_id || m.user_id}`} · {m.role}{m.status === "removed" ? " (removed)" : ""}</span>
              {m.status === "removed"
                ? <button type="button" style={btn} onClick={() => act(() => ownerCircleMemberAction(open.circle.id, m.consumer_user_id || m.user_id, "reinstate"))}>Reinstate</button>
                : <button type="button" style={btn} onClick={() => act(() => ownerCircleMemberAction(open.circle.id, m.consumer_user_id || m.user_id, "remove"))}>Remove</button>}
            </div>
          ))}
        </PageCard>
      ) : null}
    </OwnerLayout>
  );
}
