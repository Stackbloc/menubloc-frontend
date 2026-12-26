import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMarketClusters } from "../../hooks/useMarketClusters.js";
import { clusterNavDescriptor, clusterNavHref, groupClustersByArea } from "../../lib/clusterNavigation.js";

/**
 * Cluster picker for the Cluster page: the search screen's location pill and panel,
 * limited to clusters. The list is whatever the server publishes for this city.
 */
export default function ClusterSelector({ cluster, exitTo = "" }) {
  const location = useLocation();
  // Open only on the page it was opened on, so picking a cluster closes it.
  const [openOn, setOpenOn] = useState("");
  const open = openOn === location.pathname;
  const { clusters } = useMarketClusters(
    cluster?.city && cluster?.state ? `${cluster.city}, ${cluster.state}` : ""
  );

  if (clusters.length === 0) return null;

  function renderLink(option) {
    const href = clusterNavHref(option, exitTo);
    if (!href) return null;
    const current = option.slug === cluster.slug;
    const descriptor = clusterNavDescriptor(option);
    return (
      <Link
        to={href}
        onClick={() => setOpenOn("")}
        aria-current={current ? "page" : undefined}
        style={{
          display: "block",
          padding: "8px 12px",
          borderRadius: 10,
          border: "1px solid #E5E7EB",
          background: current ? "rgba(34,197,94,0.08)" : "#F9FAFB",
          color: "#111827",
          textDecoration: "none",
          textAlign: "left",
        }}
      >
        <span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>{option.name}</span>
        {descriptor ? <span style={{ display: "block", fontSize: 12, color: "#6B7280" }}>{descriptor}</span> : null}
      </Link>
    );
  }

  return (
    <div style={{ position: "relative", minWidth: 0 }}>
      <button
        type="button"
        onClick={() => setOpenOn(open ? "" : location.pathname)}
        aria-expanded={open}
        aria-controls="cluster-selector-panel"
        title="Change cluster"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          maxWidth: "100%",
          minWidth: 0,
          minHeight: 34,
          padding: "4px 12px",
          borderRadius: 999,
          border: "1px solid rgba(34,197,94,0.25)",
          background: open ? "rgba(34,197,94,0.12)" : "rgba(34,197,94,0.06)",
          color: "#15803d",
          cursor: "pointer",
        }}
      >
        <span aria-hidden="true">📍</span>
        <span style={{ minWidth: 0, fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {cluster.name}
        </span>
        <span aria-hidden="true" style={{ opacity: 0.65, fontSize: 11 }}>▾</span>
      </button>

      {/* The page header is its own layer; lift it while the panel is open so the Wall doesn't cover it. */}
      {open && <style>{"header:has(#cluster-selector-panel) { position: relative; z-index: 30 !important; }"}</style>}
      {open && (
        <div
          id="cluster-selector-panel"
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            right: 0,
            zIndex: 1000,
            width: "min(280px, 82vw)",
            background: "#ffffff",
            borderRadius: 16,
            border: "1px solid #E5E7EB",
            padding: 16,
            boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
            boxSizing: "border-box",
          }}
        >
          {/* A div, not a paragraph: the dark cluster themes recolor paragraphs. */}
          <div style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 700, color: "#374151" }}>Choose a cluster</div>
          <ul aria-label="Clusters" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
            {groupClustersByArea(clusters).map((group) => (
              <li key={group.cluster.slug}>
                {renderLink(group.cluster)}
                {group.branches.length > 0 && (
                  <ul style={{ listStyle: "none", margin: "4px 0 0", padding: "0 0 0 16px", display: "grid", gap: 4 }}>
                    {group.branches.map((branch) => (
                      <li key={branch.slug}>{renderLink(branch)}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
