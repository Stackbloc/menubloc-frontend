/**
 * Circles, aligned with the approved app design (Andre 2026-12-20/21): My Connects → Circles, one hub with two tabs
 * (Private Circles by default, Public Circles). Public Circles need the `public_circles` flag; Private Circles never
 * depend on it. No "My Circles" page and no search on View Public Circles.
 */
import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import useConsumerFeatureFlags from "../../../hooks/useConsumerFeatureFlags.js";
import CirclesIcon from "../../../components/icons/CirclesIcon.jsx";
import { createDiningCrew, discoverPublicDiningCrews, joinPublicCircle, listDiningCrews } from "../../../lib/consumerApi.js";
import CircleImage from "./CircleImage.jsx";
import { CIRCLE_TABS, CIRCLE_TYPE_EXPLAINER, circleErrorMessage, circlePath, crewKindLabel } from "./circlesShared.js";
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

/* hub defined below (needs useMyCrews) */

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

/** Circles hub: two tabs, Private Circles (default) and Public Circles (flag). Same structure on both: description, one compact button, the diner's own Circles. */
export function CirclesHubPage() {
  const signedIn = useSignedIn();
  const flags = useConsumerFeatureFlags();
  const [params, setParams] = useSearchParams();
  const tabs = CIRCLE_TABS.filter((t) => !t.needsFlag || flags.publicCircles);
  const tab = tabs.find((t) => t.key === params.get("tab")) || tabs[0];
  const { crews, error } = useMyCrews(signedIn);
  const mine = (crews || []).filter((c) => (tab.key === "public" ? c.visibility === "public" : c.visibility !== "public"));
  return (
    <Shell title="Circles" back="/feed/connects/my" backLabel="‹ My Connects" testId="circles-hub">
      <span style={{ display: "inline-flex" }}><CirclesIcon size={40} /></span>
      <div role="tablist" style={cs.actions} aria-label="Circles">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={t.key === tab.key} style={t.key === tab.key ? cs.tabOn : cs.tab}
            onClick={() => setParams(t.key === tabs[0].key ? {} : { tab: t.key }, { replace: true })} data-testid={`circles-tab-${t.key}`}>{t.title}</button>
        ))}
      </div>
      <p style={cs.muted} data-testid="circles-tab-line">{tab.line}</p>
      {tab.key === "public" ? (
        <Link to="/account/circles/public" style={cs.secondary} data-testid="view-public-circles">View Public Circles</Link>
      ) : (
        <Link to="/account/dining-crews" style={cs.secondary} data-testid="create-private-circle">Create a Circle</Link>
      )}
      {error ? <p style={cs.error}>{error}</p> : null}
      {crews && mine.length === 0 ? <p style={cs.muted}>{tab.key === "public" ? "You are not in any Public Circles yet." : "No Private Circles yet."}</p> : null}
      {mine.map((c) => <CircleCard key={c.id} crew={c} />)}
    </Shell>
  );
}

/** Old My Circles and Private Circles addresses fall back to the hub. */
export const MyCirclesPage = () => <Navigate to="/account/circles" replace />;
export const PrivateCirclesPage = () => <Navigate to="/account/circles" replace />;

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
  const [crews, setCrews] = useState(null);
  const [nextOffset, setNextOffset] = useState(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await discoverPublicDiningCrews({ limit: 30 });
      setCrews(d.crews || []);
      setNextOffset(d.has_more ? d.next_offset : null);
      setError("");
    } catch (e) {
      setCrews([]);
      setError(circleErrorMessage(e));
    }
  }, []);

  async function showMore() {
    setBusy(true);
    try {
      const d = await discoverPublicDiningCrews({ limit: 30, offset: nextOffset });
      setCrews((prev) => [...(prev || []), ...(d.crews || []).filter((c) => !(prev || []).some((p) => p.id === c.id))]);
      setNextOffset(d.has_more ? d.next_offset : null);
    } catch (e) {
      setError(circleErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (signedIn && flags.publicCircles) void load();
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
      const d = await createDiningCrew({ name: name.trim(), description: description.trim(), visibility: "public" });
      navigate(`/account/circles/${d.crew.id}`);
    } catch (err) {
      setError(circleErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell title="View Public Circles" back="/account/circles?tab=public" testId="public-circles-page">
      <button type="button" style={cs.primary} onClick={() => setCreating((v) => !v)} data-testid="create-public-circle">Create Public Circle</button>
      {creating ? (
        <form style={cs.form} onSubmit={create} data-testid="create-circle-form">
          <p style={cs.muted} data-testid="circle-type-explainer">{CIRCLE_TYPE_EXPLAINER.public} {CIRCLE_TYPE_EXPLAINER.permanent}</p>
          <CircleFormFields name={name} setName={setName} description={description} setDescription={setDescription} />
          <button type="submit" style={cs.primary} disabled={busy}>{busy ? "…" : "Create Circle"}</button>
        </form>
      ) : null}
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
      {nextOffset != null ? <button type="button" style={cs.secondary} disabled={busy} onClick={showMore} data-testid="public-circles-more">Show more</button> : null}
    </Shell>
  );
}
