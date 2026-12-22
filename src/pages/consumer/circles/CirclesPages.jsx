/**
 * Circles (Andre 2026-12-20): My Connects → Circles → My Circles / Public Circles / Private Circles.
 * Public Circles need the `public_circles` flag; My Circles and Private Circles never depend on it.
 */
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import useConsumerFeatureFlags from "../../../hooks/useConsumerFeatureFlags.js";
import CirclesIcon from "../../../components/icons/CirclesIcon.jsx";
import { createDiningCrew, discoverPublicDiningCrews, joinPublicCircle, listDiningCrews } from "../../../lib/consumerApi.js";
import CircleImage from "./CircleImage.jsx";
import { resolveCircleClusterId } from "../../../lib/publicCirclesCluster.js";
import { CIRCLES_ROWS, circleErrorMessage, circlePath, crewKindLabel } from "./circlesShared.js";
import { adminBadge, cs, privateBadge, publicBadge } from "./circleStyles.js";

function useSignedIn() {
  const navigate = useNavigate();
  const { isAuthenticated, loading } = useConsumer();
  useEffect(() => {
    if (!loading && !isAuthenticated) navigate("/account/login", { replace: true });
  }, [loading, isAuthenticated, navigate]);
  return !loading && isAuthenticated;
}

function Shell({ title, children, back = "/account/circles", backLabel = "‹ Circles", testId }) {
  return (
    <div style={cs.page} data-testid={testId}>
      <Link to={back} style={cs.back}>{backLabel}</Link>
      <h1 style={cs.title}>{title}</h1>
      {children}
    </div>
  );
}

export function CirclesHubPage() {
  const flags = useConsumerFeatureFlags();
  const rows = CIRCLES_ROWS.filter((r) => !r.needsFlag || flags.publicCircles);
  return (
    <Shell title="Circles" back="/feed/connects/my" backLabel="‹ My Connects" testId="circles-hub">
      <span style={{ display: "inline-flex" }}><CirclesIcon size={40} /></span>
      {rows.map((r) => (
        <Link key={r.key} to={r.to} style={cs.row} data-testid={`circles-option-${r.key}`}>
          <span style={{ flex: 1 }}>
            <span style={{ ...cs.rowTitle, display: "block" }}>{r.title}</span>
            <span style={cs.muted}>{r.line}</span>
          </span>
          <span style={cs.muted} aria-hidden>›</span>
        </Link>
      ))}
    </Shell>
  );
}

function CircleCard({ crew }) {
  const flags = useConsumerFeatureFlags();
  // With public_circles off the Public Circle pages are unavailable: keep the membership visible but do not link to them.
  const linked = crew.visibility !== "public" || flags.publicCircles;
  const Wrap = linked ? Link : "div";
  const wrapProps = linked ? { to: circlePath(crew) } : {};
  return (
    <Wrap {...wrapProps} style={cs.card} data-testid={`circle-card-${crew.id}`}>
      <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <CircleImage size={36} />
        <strong style={cs.rowTitle}>{crew.name}</strong>
        <span style={crew.visibility === "public" ? publicBadge : privateBadge}>{crewKindLabel(crew)}</span>
        {crew.is_admin ? <span style={adminBadge}>Administrator</span> : null}
      </span>
      <span style={cs.muted}>{crew.member_count} {crew.member_count === 1 ? "member" : "members"}</span>
      {crew.description ? <span style={cs.muted}><strong>Circle description: </strong>{crew.description}</span> : null}
    </Wrap>
  );
}

function useMyCrews(signedIn) {
  const [crews, setCrews] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!signedIn) return;
    listDiningCrews().then((d) => setCrews(d.crews || [])).catch((e) => setError(circleErrorMessage(e)));
  }, [signedIn]);
  return { crews, error };
}

export function MyCirclesPage() {
  const signedIn = useSignedIn();
  const { crews, error } = useMyCrews(signedIn);
  return (
    <Shell title="My Circles" testId="my-circles-page">
      {error ? <p style={cs.error}>{error}</p> : null}
      {crews && crews.length === 0 ? <p style={cs.muted}>You are not in any Circles yet.</p> : null}
      {(crews || []).map((c) => <CircleCard key={c.id} crew={c} />)}
    </Shell>
  );
}

export function PrivateCirclesPage() {
  const signedIn = useSignedIn();
  const { crews, error } = useMyCrews(signedIn);
  const priv = (crews || []).filter((c) => c.visibility !== "public");
  return (
    <Shell title="Private Circles" testId="private-circles-page">
      {error ? <p style={cs.error}>{error}</p> : null}
      {crews && priv.length === 0 ? <p style={cs.muted}>No Private Circles yet.</p> : null}
      {priv.map((c) => <CircleCard key={c.id} crew={c} />)}
      <Link to="/account/dining-crews" style={cs.secondary} data-testid="private-circles-manage">
        <span style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}>Create or manage Private Circles</span>
      </Link>
    </Shell>
  );
}

/** Create / edit fields shared by both forms. "Circle description" is required (Andre 2026-12-20). */
export function CircleFormFields({ name, setName, description, setDescription }) {
  return (
    <>
      <label style={cs.label} htmlFor="circle-name">Circle name</label>
      <input id="circle-name" style={cs.input} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required data-testid="circle-name" />
      <label style={cs.label} htmlFor="circle-description">Circle description</label>
      <textarea id="circle-description" style={{ ...cs.input, minHeight: 90 }} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} required data-testid="circle-description" />
    </>
  );
}

export function PublicCirclesPage() {
  const signedIn = useSignedIn();
  const flags = useConsumerFeatureFlags();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requestedCluster = params.get("cluster_id");
  const [clusterId, setClusterId] = useState(requestedCluster || null);
  const [q, setQ] = useState("");
  const [crews, setCrews] = useState(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (query = "") => {
    try {
      const active = await resolveCircleClusterId(requestedCluster);
      const d = await discoverPublicDiningCrews({ q: query, limit: 30, clusterId: active });
      setClusterId(d.cluster_id ?? active ?? null);
      setCrews(d.crews || []);
      setError("");
    } catch (e) {
      setCrews([]);
      setError(circleErrorMessage(e));
    }
  }, [requestedCluster]);

  useEffect(() => {
    if (signedIn && flags.publicCircles) void load("");
  }, [signedIn, flags.publicCircles, load]);

  if (!flags.publicCircles) {
    return <Shell title="Public Circles" testId="public-circles-off"><p style={cs.muted}>Public Circles are not available yet.</p></Shell>;
  }

  async function join(crew) {
    setBusy(true);
    setError("");
    try {
      await joinPublicCircle(crew.id);
      navigate(`/account/circles/${crew.id}`);
    } catch (e) {
      setError(circleErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function create(e) {
    e.preventDefault();
    if (!name.trim() || !description.trim()) {
      setError("Add a Circle name and a Circle description.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const d = await createDiningCrew({ name: name.trim(), description: description.trim(), visibility: "public", cluster_id: clusterId });
      navigate(`/account/circles/${d.crew.id}`);
    } catch (err) {
      setError(circleErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell title="Public Circles" testId="public-circles-page">
      <button type="button" style={cs.primary} onClick={() => setCreating((v) => !v)} data-testid="create-public-circle">Create Public Circle</button>
      {creating ? (
        <form style={cs.form} onSubmit={create} data-testid="create-circle-form">
          <CircleFormFields name={name} setName={setName} description={description} setDescription={setDescription} />
          <button type="submit" style={cs.primary} disabled={busy}>{busy ? "…" : "Create Circle"}</button>
        </form>
      ) : null}
      <form onSubmit={(e) => { e.preventDefault(); void load(q.trim()); }} style={cs.actions}>
        <input style={{ ...cs.input, flex: 1 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Public Circles" aria-label="Search Public Circles" data-testid="circles-search" />
        <button type="submit" style={cs.secondary}>Search</button>
      </form>
      {error ? <p style={cs.error} role="alert">{error}</p> : null}
      {crews && crews.length === 0 ? <p style={cs.muted}>No Public Circles found.</p> : null}
      {(crews || []).map((c) => (
        <div key={c.id} style={cs.card} data-testid={`public-circle-${c.id}`}>
          <Link to={`/account/circles/${c.id}`} style={{ color: "inherit", textDecoration: "none", display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ display: "flex", gap: 8, alignItems: "center" }}><CircleImage size={36} /><strong style={cs.rowTitle}>{c.name}</strong></span>
            <span style={cs.muted}>{c.member_count} {c.member_count === 1 ? "member" : "members"}</span>
            {c.description ? <span style={cs.muted}><strong>Circle description: </strong>{c.description}</span> : null}
          </Link>
          {c.joined ? <span style={publicBadge}>Joined</span> : <button type="button" style={cs.secondary} disabled={busy || c.is_full} onClick={() => join(c)}>{c.is_full ? "Full" : "Join"}</button>}
        </div>
      ))}
    </Shell>
  );
}
