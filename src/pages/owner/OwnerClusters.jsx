import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import OwnerLayout, { EmptyState, OWNER_COLORS, PageCard, SectionTitle } from "./OwnerLayout.jsx";
import {
  addOwnerClusterRestaurant,
  getOwnerCluster,
  getOwnerClusters,
  listAgentObjectives,
  removeOwnerClusterRestaurant,
  searchOwnerClusterRestaurants,
  setOwnerClusterState,
} from "../../lib/ownerApi.js";
import { orderClusterTree } from "./ownerClusterTree.js";
import { setActiveRestaurant } from "../../lib/ownerRestaurantContext.js";
import { useOwner } from "../../context/OwnerContext.jsx";

/**
 * Owner → Clusters: every cluster, and for one cluster how ready its restaurants are.
 * Removing a restaurant ends that membership only; the restaurant and its other clusters stay.
 */

// [summary key, label, restaurant row flag]
const COUNTS = [
  ["total", "Restaurants", ""],
  ["missing_menu", "No published menu", "missing_menu"],
  ["missing_hours", "No hours", "missing_hours"],
  ["missing_address", "Incomplete address", "missing_address"],
  ["complete", "Complete", "complete"],
];

const WARN = "#9f3a22";
const bad = (text) => <span style={{ color: WARN }}>{text}</span>;

function stateWords(c) {
  const privacy = c.visibility === "PUBLIC" ? "" : ` · ${c.visibility.toLowerCase()} (set by its creator)`;
  return `${c.is_active ? "Active" : "Deactivated"} · ${c.consumer_visible ? "Visible to consumers" : "Not visible to consumers"}${privacy}`;
}

// Published, sent to CK, or where it is stuck. A server without menu_status keeps the old two words.
function menuCell(r, bad) {
  // 2026-12-28 (Andre): menu links here open the one Restaurant Menu screen.
  const job = r.menu_job_id ? `/owner/restaurant-menu?restaurant=${encodeURIComponent(r.restaurant_id)}` : null;
  const screen = `/owner/restaurant-menu?restaurant=${encodeURIComponent(r.restaurant_id)}`;
  if (r.menu_status === "sent_to_ck") return <Link to={screen} style={linkStyle}>Sent to CK</Link>;
  if (r.menu_status === "send_failed" && job) return <Link to={job} title={r.menu_note || undefined} style={{ color: "#b91c1c", fontWeight: 700 }}>Send failed</Link>;
  if (r.menu_status === "waiting_review" && job) return <Link to={job} style={linkStyle}>Waiting for your review</Link>;
  if (r.menu_status === "ck_rejected") return <Link to={screen} style={{ color: WARN }}>CK rejected</Link>;
  return r.missing_menu ? bad("Not published") : "Published";
}

export default function OwnerClusters() {
  const { owner } = useOwner();
  const { clusterId } = useParams();
  const [clusters, setClusters] = useState(null);
  const [view, setView] = useState(null);
  const [filter, setFilter] = useState("");
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [found, setFound] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [runs, setRuns] = useState([]);

  // Newest first; a failure only hides the "last run" link.
  useEffect(() => {
    if (!clusterId) return;
    listAgentObjectives().then((r) => setRuns(r.objectives || [])).catch(() => setRuns([]));
  }, [clusterId]);

  const loadList = useCallback(
    () => getOwnerClusters().then((r) => setClusters(r.clusters)).catch((e) => setError(e?.message || "Could not load clusters")),
    []
  );
  const loadView = useCallback(
    (id) => getOwnerCluster(id).then(setView).catch((e) => setError(e?.message || "Could not load this cluster")),
    []
  );

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    setView(null);
    setFilter("");
    setQuery("");
    setFound(null);
    setError("");
    if (clusterId) loadView(clusterId);
  }, [clusterId, loadView]);

  async function act(work) {
    setBusy(true);
    setError("");
    try {
      await work();
      await Promise.all([loadList(), clusterId ? loadView(clusterId) : null]);
    } catch (e) {
      setError(e?.message || "That did not save");
    } finally {
      setBusy(false);
    }
  }

  function setActive(c) {
    const next = !c.is_active;
    if (!next && !window.confirm(`Deactivate ${c.name}? It will be hidden from consumers.`)) return;
    act(() => setOwnerClusterState(c.id, { is_active: next }));
  }

  function setPublic(c) {
    const show = !c.consumer_visible;
    const question = show ? `Publish ${c.name} to consumers?` : `Hide ${c.name} from consumers?`;
    if (!window.confirm(question)) return;
    act(() => setOwnerClusterState(c.id, { is_public: show }));
  }

  function remove(r) {
    if (!window.confirm(`Remove ${r.name} from this cluster? The restaurant and its other clusters are not changed.`)) return;
    act(() => removeOwnerClusterRestaurant(clusterId, r.restaurant_id));
  }

  async function search(event) {
    event.preventDefault();
    setError("");
    try {
      setFound((await searchOwnerClusterRestaurants(clusterId, query.trim())).restaurants);
    } catch (e) {
      setError(e?.message || "Search failed");
    }
  }

  function add(row) {
    act(async () => {
      await addOwnerClusterRestaurant(clusterId, row.restaurant_id);
      setFound((list) => (list || []).map((x) => (x.restaurant_id === row.restaurant_id ? { ...x, already_assigned: true } : x)));
    });
  }

  const tree = useMemo(() => orderClusterTree(clusters || []), [clusters]);
  const needle = name.trim().toLowerCase();
  const listed = needle ? tree.filter((c) => `${c.name} ${c.city} ${c.state}`.toLowerCase().includes(needle)) : tree;
  const cluster = view?.cluster;
  const parent = cluster?.parent_cluster_id ? (clusters || []).find((c) => c.id === cluster.parent_cluster_id) : null;
  const branches = cluster ? (clusters || []).filter((c) => c.parent_cluster_id === cluster.id) : [];
  const rows = (view?.restaurants || []).filter((r) => !filter || r[filter]);
  const lastRun = cluster ? runs.find((r) => r.params?.cluster_id === cluster.id) : null;

  const buttons = (c) => (
    <>
      <button type="button" style={linkStyle} disabled={busy} onClick={() => setActive(c)}>
        {c.is_active ? "Deactivate" : "Activate"}
      </button>
      {c.visibility === "PUBLIC" ? (
        <button type="button" style={linkStyle} disabled={busy} onClick={() => setPublic(c)}>
          {c.consumer_visible ? "Hide" : "Publish"}
        </button>
      ) : null}
    </>
  );

  return (
    <OwnerLayout title="Clusters">
      {error ? <div role="alert" style={{ color: WARN, marginBottom: 12, fontSize: 13 }}>{error}</div> : null}

      {!clusterId ? (
        <PageCard style={{ padding: 18 }}>
          <SectionTitle title="All clusters" subtitle="Visible and hidden. Branch clusters are listed under their parent." />
          <input style={{ ...inputStyle, width: 240, marginBottom: 12 }} value={name} onChange={(e) => setName(e.target.value)} placeholder="Find a cluster" aria-label="Find a cluster" />
          {!clusters ? (
            <div style={mutedStyle}>Loading…</div>
          ) : !listed.length ? (
            <EmptyState>No clusters found.</EmptyState>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr>{["Cluster", "Where", "Restaurants", "State", "Actions"].map((l) => <th key={l} style={thStyle}>{l}</th>)}</tr>
                </thead>
                <tbody>
                  {listed.map((c) => (
                    <tr key={c.id}>
                      <td style={{ ...tdStyle, paddingLeft: needle ? 0 : c.depth * 20 }}>
                        {c.depth && !needle ? <span style={mutedStyle}>↳ </span> : null}
                        <Link to={`/owner/clusters/${c.id}`} style={linkStyle}>{c.name}</Link>
                      </td>
                      <td style={tdStyle}>{[c.city, c.state].filter(Boolean).join(", ")}</td>
                      <td style={tdStyle}>{c.restaurant_count}</td>
                      <td style={tdStyle}>{stateWords(c)}</td>
                      <td style={tdStyle}><div style={{ display: "flex", gap: 14 }}>{buttons(c)}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PageCard>
      ) : (
        <>
          <div style={{ marginBottom: 12 }}><Link to="/owner/clusters" style={linkStyle}>‹ All clusters</Link></div>
          {!view ? (
            !error && <div style={mutedStyle}>Loading…</div>
          ) : (
            <>
              <PageCard style={{ padding: 18, marginBottom: 16 }}>
                <SectionTitle title={cluster.name} subtitle={stateWords(cluster)} action={<div style={{ display: "flex", gap: 14 }}>{buttons(cluster)}</div>} />
                {parent ? <div style={mutedStyle}>Branch of <Link to={`/owner/clusters/${parent.id}`} style={linkStyle}>{parent.name}</Link></div> : null}
                {branches.length ? (
                  <div style={mutedStyle}>
                    Branches: {branches.map((b) => <Link key={b.id} to={`/owner/clusters/${b.id}`} style={{ ...linkStyle, marginRight: 10 }}>{b.name}</Link>)}
                  </div>
                ) : null}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 8 }}>
                  <Link to={`/owner/bots/agent?cluster=${cluster.id}`} style={linkStyle}>Find menus with ScoutBot</Link>
                  {lastRun ? <Link to={`/owner/bots/agent?run=${lastRun.id}`} style={linkStyle}>Review the last ScoutBot run</Link> : null}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 12 }}>
                  {COUNTS.map(([key, label, flag]) => (
                    <button key={key} type="button" aria-pressed={filter === flag} onClick={() => setFilter(filter === flag ? "" : flag)} style={{ ...tileStyle, borderColor: filter === flag ? OWNER_COLORS.accent : OWNER_COLORS.line }}>
                      <div style={{ fontSize: 22, fontWeight: 800, color: OWNER_COLORS.ink }}>{view.summary[key]}</div>
                      <div style={mutedStyle}>{label}</div>
                    </button>
                  ))}
                </div>
              </PageCard>

              <PageCard style={{ padding: 18, marginBottom: 16 }}>
                <SectionTitle title="Add a restaurant" />
                <form onSubmit={search} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <input style={{ ...inputStyle, width: 280 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, address or city" aria-label="Search restaurants to add" />
                  <button type="submit" style={linkStyle} disabled={query.trim().length < 2}>Search</button>
                  {found ? <button type="button" style={linkStyle} onClick={() => setFound(null)}>Close</button> : null}
                </form>
                {found && !found.length ? <div style={{ ...mutedStyle, marginTop: 10 }}>No restaurants found.</div> : null}
                {(found || []).map((r) => (
                  <div key={r.restaurant_id} style={{ display: "flex", justifyContent: "space-between", gap: 12, ...tdStyle }}>
                    <span>{r.restaurant_name} <span style={mutedStyle}>{[r.address_line1, r.city, r.state].filter(Boolean).join(", ")}</span></span>
                    {r.already_assigned ? <span style={mutedStyle}>In this cluster</span> : <button type="button" style={linkStyle} disabled={busy} onClick={() => add(r)}>Add</button>}
                  </div>
                ))}
              </PageCard>

              <PageCard style={{ padding: 18 }}>
                <SectionTitle title="Restaurants" subtitle={`${rows.length} of ${view.restaurants.length}`} />
                <label style={{ ...mutedStyle, display: "block", marginBottom: 12 }}>
                  Show{" "}
                  <select style={inputStyle} value={filter} onChange={(e) => setFilter(e.target.value)}>
                    {COUNTS.map(([key, label, flag]) => <option key={key} value={flag}>{flag ? label : "All restaurants"}</option>)}
                  </select>
                </label>
                {!rows.length ? (
                  <EmptyState>No restaurants to show.</EmptyState>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ ...tableStyle, minWidth: 680 }}>
                      <thead>
                        <tr>{["Restaurant", "Menu", "Hours", "Address", "Consumer visibility", "Actions"].map((l) => <th key={l} style={thStyle}>{l}</th>)}</tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.restaurant_id}>
                            <td style={tdStyle}>
                              <Link to={`/owner/restaurant-manager?restaurant=${encodeURIComponent(r.restaurant_id)}&section=menus`} style={linkStyle}>{r.name}</Link>{" "}
                              <span style={mutedStyle}>#{r.restaurant_id}</span>
                            </td>
                            <td style={tdStyle}>{menuCell(r, bad)}</td>
                            <td style={tdStyle}>{r.missing_hours ? bad("Missing") : "On file"}</td>
                            <td style={tdStyle}>{r.missing_address ? bad(`No ${r.address_gaps.join(", ")}`) : <span title={r.address}>On file</span>}</td>
                            <td style={tdStyle}>{r.consumer_visible ? "Visible" : <span style={mutedStyle}>{r.hidden_reason}</span>}</td>
                            <td style={tdStyle}>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                                <Link to={`/owner/restaurant-manager?restaurant=${encodeURIComponent(r.restaurant_id)}&section=details`} style={linkStyle}>Manage</Link>
                                {/* The menu screen starts on the chosen restaurant (R-026): picking it here is that choice. */}
                                <Link to={`/owner/restaurant-menu?restaurant=${encodeURIComponent(r.restaurant_id)}`} style={linkStyle} onClick={() => setActiveRestaurant({ id: r.restaurant_id }, owner?.id)}>Get menu</Link>
                                <button type="button" style={linkStyle} disabled={busy} onClick={() => remove(r)}>Remove</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </PageCard>
            </>
          )}
        </>
      )}
    </OwnerLayout>
  );
}

const inputStyle = { padding: "8px 10px", borderRadius: 10, border: `1px solid ${OWNER_COLORS.line}`, background: "#fff", fontSize: 13 };
const tableStyle = { width: "100%", borderCollapse: "collapse" };
const thStyle = { textAlign: "left", padding: "0 8px 10px 0", fontSize: 12, color: OWNER_COLORS.muted, verticalAlign: "bottom" };
const tdStyle = { padding: "10px 8px 10px 0", borderTop: `1px solid ${OWNER_COLORS.line}`, fontSize: 13, verticalAlign: "top" };
const tileStyle = { minWidth: 130, padding: "10px 14px", borderRadius: 14, border: "1px solid", background: "#fff", textAlign: "left", cursor: "pointer" };
const mutedStyle = { color: OWNER_COLORS.muted, fontSize: 13 };
const linkStyle = { padding: 0, border: "none", background: "none", color: OWNER_COLORS.accent, fontWeight: 700, cursor: "pointer", fontSize: 13, textDecoration: "none" };
