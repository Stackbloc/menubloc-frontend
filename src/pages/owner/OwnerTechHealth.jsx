/**
 * Owner → User Experience & Technical Health (R-024). Read-only: status changes, alerts and
 * issue linking come in a later phase.
 */
import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import OwnerLayout, { EmptyState, OWNER_COLORS, PageCard, SectionTitle } from "./OwnerLayout.jsx";
import UxEventsTable, { td, th, when, words } from "../../components/owner/UxEventsTable.jsx";
import { getUxIncident, getUxIncidents, getUxSummary } from "../../lib/ownerUxHealthApi.js";

const RANGES = [["1h", "Last hour"], ["24h", "24 hours"], ["7d", "7 days"], ["30d", "30 days"], ["custom", "Custom"]];
const STATUSES = ["unresolved", "new", "acknowledged", "investigating", "fix_pending", "fix_deployed", "verification_pending", "resolved", "dismissed"];
const SEVERITIES = ["critical", "high", "medium", "low"];
const PLATFORMS = ["web", "android", "ios"];

const control = { padding: "7px 9px", borderRadius: 8, border: `1px solid ${OWNER_COLORS.line}`, background: "#fff", fontSize: 13, color: OWNER_COLORS.ink };

function Select({ label, value, onChange, options, all }) {
  return (
    <label style={{ display: "grid", gap: 3, fontSize: 11, fontWeight: 700, color: OWNER_COLORS.muted }}>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} style={control}>
        {all ? <option value="">{all}</option> : null}
        {options.map((o) => {
          const [key, text] = Array.isArray(o) ? o : [o, words(o)];
          return <option key={key} value={key}>{text}</option>;
        })}
      </select>
    </label>
  );
}

function Tile({ label, value, hint }) {
  return (
    <PageCard style={{ padding: "14px 16px" }}>
      <div style={{ fontSize: 12, color: OWNER_COLORS.muted, fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 800, color: OWNER_COLORS.ink }}>{value}</div>
      {hint ? <div style={{ fontSize: 11, color: OWNER_COLORS.muted }}>{hint}</div> : null}
    </PageCard>
  );
}

/** Failed and successful actions per hour or day, as plain bars. */
function Trend({ points }) {
  const peak = Math.max(1, ...points.map((p) => p.failed));
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 90 }} aria-label="Failures over time">
      {points.map((p) => (
        <div
          key={p.at}
          title={`${when(p.at)}: ${p.failed} failed, ${p.success} succeeded`}
          style={{ flex: 1, maxWidth: 28, height: `${Math.max(2, (p.failed / peak) * 100)}%`, background: p.failed ? "#d92d20" : OWNER_COLORS.line, borderRadius: 3 }}
        />
      ))}
    </div>
  );
}

function IncidentDetail({ id, onClose }) {
  const [state, setState] = useState({ data: null, error: "" });
  useEffect(() => {
    let live = true;
    setState({ data: null, error: "" });
    getUxIncident(id)
      .then((data) => live && setState({ data, error: "" }))
      .catch(() => live && setState({ data: null, error: "This incident could not load." }));
    return () => { live = false; };
  }, [id]);

  const incident = state.data?.incident;
  return (
    <PageCard style={{ padding: 22 }}>
      <SectionTitle
        title={incident ? `${words(incident.action_key)}: ${incident.error_code || words(incident.incident_class)}` : "Incident"}
        subtitle={incident ? `${words(incident.incident_class)} · ${incident.severity} · ${words(incident.status)} · first ${when(incident.first_seen)} · last ${when(incident.last_seen)} · ${incident.event_count} times` : ""}
        action={<button type="button" onClick={onClose} style={{ ...control, cursor: "pointer" }}>Close</button>}
      />
      {state.error ? <EmptyState>{state.error}</EmptyState>
        : !state.data ? <EmptyState>Loading…</EmptyState>
        : <UxEventsTable events={state.data.events} showUser />}
    </PageCard>
  );
}

export default function OwnerTechHealth() {
  const [params, setParams] = useSearchParams();
  const [summary, setSummary] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [diner, setDiner] = useState("");

  const get = (key, fallback = "") => params.get(key) || fallback;
  const range = get("range", "24h");
  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const query = useMemo(() => {
    const q = { feature: get("feature"), platform: get("platform"), version: get("version"), severity: get("severity") };
    if (range === "custom") Object.assign(q, { from: get("from"), to: get("to") ? `${get("to")}T23:59:59` : "" });
    else q.range = range;
    return q;
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const status = get("status", "unresolved");
  const incomplete = range === "custom" && !get("from");

  useEffect(() => {
    if (incomplete) return undefined;
    let live = true;
    setLoading(true);
    setError("");
    Promise.all([getUxSummary(query), getUxIncidents({ ...query, status })])
      .then(([s, list]) => {
        if (!live) return;
        setSummary(s);
        setIncidents(list.incidents || []);
        setLoading(false);
      })
      .catch(() => {
        if (!live) return;
        setError("Technical health could not load.");
        setLoading(false);
      });
    return () => { live = false; };
  }, [query, status, reload, incomplete]);

  const totals = summary?.totals;
  const selected = get("incident");

  return (
    <OwnerLayout
      title="User Experience & Technical Health"
      actions={<button type="button" onClick={() => setReload((n) => n + 1)} style={{ ...control, cursor: "pointer" }}>Refresh</button>}
    >
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "minmax(0, 1fr)" }}>
        {summary && summary.monitoring_on === false ? (
          <PageCard style={{ padding: 14, background: "#fffaeb" }}>
            Monitoring is switched off. Nothing new is being recorded.
          </PageCard>
        ) : null}

        <PageCard style={{ padding: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
            <Select label="Range" value={range} onChange={(v) => set("range", v)} options={RANGES} />
            {range === "custom" ? (
              <>
                <label style={{ fontSize: 11, fontWeight: 700, color: OWNER_COLORS.muted, display: "grid", gap: 3 }}>
                  From<input type="date" value={get("from")} onChange={(e) => set("from", e.target.value)} style={control} />
                </label>
                <label style={{ fontSize: 11, fontWeight: 700, color: OWNER_COLORS.muted, display: "grid", gap: 3 }}>
                  To<input type="date" value={get("to")} onChange={(e) => set("to", e.target.value)} style={control} />
                </label>
              </>
            ) : null}
            <Select label="Feature" value={get("feature")} onChange={(v) => set("feature", v)} options={summary?.all_features || []} all="All features" />
            <Select label="Platform" value={get("platform")} onChange={(v) => set("platform", v)} options={PLATFORMS} all="All platforms" />
            <Select label="Version" value={get("version")} onChange={(v) => set("version", v)} options={(summary?.versions || []).map((v) => [v, v])} all="All versions" />
            <Select label="Severity" value={get("severity")} onChange={(v) => set("severity", v)} options={SEVERITIES} all="Any severity" />
            <Select label="Incident status" value={status} onChange={(v) => set("status", v === "unresolved" ? "" : v)} options={STATUSES} />
            <form
              onSubmit={(e) => { e.preventDefault(); if (/^\d+$/.test(diner)) window.location.assign(`/owner/diners/${diner}`); }}
              style={{ display: "flex", gap: 6, alignItems: "flex-end" }}
            >
              <label style={{ fontSize: 11, fontWeight: 700, color: OWNER_COLORS.muted, display: "grid", gap: 3 }}>
                One diner's history
                <input value={diner} onChange={(e) => setDiner(e.target.value.trim())} placeholder="Diner number" inputMode="numeric" style={{ ...control, width: 120 }} />
              </label>
              <button type="submit" style={{ ...control, cursor: "pointer" }}>Open</button>
            </form>
          </div>
        </PageCard>

        {error ? <EmptyState>{error}</EmptyState>
          : incomplete ? <EmptyState>Pick a start date.</EmptyState>
          : loading && !summary ? <EmptyState>Loading…</EmptyState>
          : summary?.available === false ? <EmptyState>Technical monitoring is not set up yet.</EmptyState>
          : totals ? (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
                <Tile label="Failed actions" value={totals.failed_actions} />
                <Tile label="Affected users" value={totals.affected_users} />
                <Tile label="Unresolved incidents" value={totals.unresolved_incidents} hint="All time" />
                <Tile label="Success rate" value={totals.success_rate === null ? "—" : `${totals.success_rate}%`} hint={`${totals.attempts} measured attempts`} />
                <Tile label="Recovered" value={totals.recovered} />
                <Tile label="Recurring problems" value={totals.recurring_incidents} hint="Unresolved, more than once" />
              </div>

              <PageCard style={{ padding: 18 }}>
                <SectionTitle title="Failures over time" subtitle="Hover a bar for the numbers." />
                {summary.trend?.length ? <Trend points={summary.trend} /> : <EmptyState>No measured actions in this range.</EmptyState>}
              </PageCard>

              <PageCard style={{ padding: 18 }}>
                <SectionTitle title="Most affected features" />
                {!summary.features?.length ? <EmptyState>No measured actions in this range.</EmptyState> : (
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead><tr>{["Feature", "Failed", "Attempts", "Success rate", "Refused"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                      <tbody>
                        {summary.features.map((f) => (
                          <tr key={f.feature}>
                            <td style={td}>{words(f.feature)}</td>
                            <td style={td}>{f.failed_actions}</td>
                            <td style={td}>{f.attempts}</td>
                            <td style={td}>{f.success_rate === null ? "—" : `${f.success_rate}%`}</td>
                            <td style={td}>{f.rejected || 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </PageCard>

              {selected ? <IncidentDetail id={selected} onClose={() => set("incident", "")} /> : null}

              <PageCard style={{ padding: 18 }}>
                <SectionTitle
                  title="Incidents"
                  subtitle="Newest first. Click one for the affected users and details."
                  action={<Link to="/owner/errors" style={{ color: OWNER_COLORS.accent, fontWeight: 700, fontSize: 13 }}>Server errors</Link>}
                />
                {!incidents.length ? <EmptyState>No incidents match.</EmptyState> : (
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead><tr>{["Last seen", "Problem", "Kind", "Severity", "Users", "Times", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                      <tbody>
                        {incidents.map((i) => (
                          <tr key={i.id} onClick={() => set("incident", String(i.id))} style={{ cursor: "pointer" }}>
                            <td style={{ ...td, whiteSpace: "nowrap" }}>{when(i.last_seen)}</td>
                            <td style={td}>
                              <button type="button" style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", color: OWNER_COLORS.accent, fontWeight: 700 }}>
                                {words(i.action_key)}: {i.error_code || words(i.incident_class)}
                              </button>
                            </td>
                            <td style={td}>{words(i.incident_class)}</td>
                            <td style={td}>{i.severity}</td>
                            <td style={td}>{i.affected_users}</td>
                            <td style={td}>{i.event_count}</td>
                            <td style={td}>{words(i.status)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </PageCard>
            </>
          ) : null}
      </div>
    </OwnerLayout>
  );
}
