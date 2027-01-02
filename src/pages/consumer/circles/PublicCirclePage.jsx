/**
 * One Public Circle (Andre 2026-12-20). Non-members: information + member count + Join. Members: member list + Leave.
 * Administrator: edit, transfer administration (explicit confirmation), remove member, delete.
 * Every rule is enforced by the server; this page only shows its answers.
 */
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import useConsumerFeatureFlags from "../../../hooks/useConsumerFeatureFlags.js";
import {
  archivePublicCircleEvent, deleteDiningCrew, getDiningCrew, joinPublicCircle, leavePublicCircle, listPublicCircleEvents,
  removePublicCircleEventMember, removePublicCircleMember, transferPublicCircleAdministration, updateDiningCrew, updatePublicCircleEvent,
} from "../../../lib/consumerApi.js";
import CircleImage from "./CircleImage.jsx";
import ClipSafetyMenu from "../../../components/safety/ClipSafetyMenu.jsx";
import { circleErrorMessage } from "./circlesShared.js";
import { CircleFormFields } from "./CirclesPages.jsx";
import { adminBadge, cs, publicBadge } from "./circleStyles.js";
import DinerLink from "../../../components/social/DinerLink.jsx";

export default function PublicCirclePage() {
  const { crewId } = useParams();
  const navigate = useNavigate();
  const { consumer, isAuthenticated, loading: authLoading } = useConsumer();
  const flags = useConsumerFeatureFlags();
  const [crew, setCrew] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [transferTo, setTransferTo] = useState(null); // member awaiting confirmation
  const [busy, setBusy] = useState(false);
  const [events, setEvents] = useState([]);
  const [editEvent, setEditEvent] = useState(null); // { id, name, description }

  const load = useCallback(async () => {
    try {
      const d = await getDiningCrew(crewId);
      setCrew(d.crew);
      setName(d.crew.name || "");
      setDescription(d.crew.description || "");
      if (d.crew.viewer_role) {
        listPublicCircleEvents(crewId).then((r) => setEvents(r.events || [])).catch(() => setEvents([]));
      } else {
        setEvents([]);
      }
    } catch (e) {
      setError(circleErrorMessage(e));
    }
  }, [crewId]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) navigate("/account/login", { replace: true });
    else if (!authLoading && flags.publicCircles) void load();
  }, [authLoading, isAuthenticated, flags.publicCircles, navigate, load]);

  async function run(fn, ok) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
      if (ok) setNotice(ok);
      return true;
    } catch (e) {
      setError(circleErrorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (!flags.publicCircles) {
    return <div style={cs.page} data-testid="public-circle-off"><p style={cs.muted}>Public Circles are not available yet.</p></div>;
  }
  if (!crew) {
    return <div style={cs.page}><Link to="/account/circles/public" style={cs.back}>‹ Public Circles</Link>{error ? <p style={cs.error}>{error}</p> : <p style={cs.muted}>Loading…</p>}</div>;
  }

  const myId = Number(consumer?.id);
  const isMember = Boolean(crew.viewer_role);
  const isAdmin = crew.is_admin === true;
  const others = (crew.members || []).filter((m) => Number(m.user_id) !== myId);
  const memberName = (m) => m.display_name || [m.first_name, m.last_name].filter(Boolean).join(" ") || "Member";

  return (
    <div style={cs.page} data-testid="public-circle-page">
      <Link to="/account/circles/public" style={cs.back}>‹ Public Circles</Link>
      <span style={{ display: "flex", gap: 12, alignItems: "center" }}><CircleImage size={56} /><h1 style={cs.title}>{crew.name}</h1></span>
      <span style={{ display: "flex", gap: 8 }}>
        <span style={publicBadge}>Public</span>
        {isAdmin ? <span style={adminBadge} data-testid="circle-admin-badge">Administrator</span> : null}
      </span>
      {crew.description ? <p style={{ margin: 0, fontSize: 15 }}><strong>Circle description: </strong>{crew.description}</p> : null}
      <p style={cs.muted} data-testid="circle-member-count">{crew.member_count} {crew.member_count === 1 ? "member" : "members"}</p>
      {!isAdmin ? (
        <ClipSafetyMenu kind="circle" noun="Circle" contentId={crew.id} dinerId={crew.created_by_user_id ?? null} label="Report this Circle"
          buttonStyle={{ alignSelf: "flex-start", background: "none", border: 0, padding: 0, color: "#5c665f", fontSize: 13, cursor: "pointer" }}>
          Report this Circle
        </ClipSafetyMenu>
      ) : null}
      {error ? <p style={cs.error} role="alert" data-testid="circle-error">{error}</p> : null}
      {notice ? <p style={cs.muted}>{notice}</p> : null}

      {!isMember ? (
        <button type="button" style={cs.primary} disabled={busy || crew.is_full} onClick={async () => { if (await run(() => joinPublicCircle(crew.id))) await load(); }} data-testid="circle-join">
          {crew.is_full ? "Full" : "Join Circle"}
        </button>
      ) : (
        <>
          <section style={cs.form} data-testid="circle-members">
            <strong>Members</strong>
            {(crew.members || []).map((m) => (
              <div key={m.user_id} style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "space-between" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 8 }} data-testid={`circle-member-${m.user_id}`}>
                  <DinerLink userId={m.user_id} name={memberName(m)}>{m.avatar_url ? <img src={m.avatar_url} alt="" width={28} height={28} style={{ borderRadius: 14, objectFit: "cover" }} /> : <span style={{ width: 28, height: 28, borderRadius: 14, background: "#eceef0", display: "inline-block" }} aria-hidden />}</DinerLink>
                  {Number(m.user_id) === myId ? <span>{memberName(m)}</span> : <Link to={`/account/diners/${m.user_id}`} style={{ color: "inherit", fontWeight: 600 }} data-testid={`circle-member-profile-${m.user_id}`}>{memberName(m)}</Link>}
                  {m.edu_verified && m.edu_institution_short ? <span style={{ ...cs.badge, background: "#eceef0", color: "#3f464d" }}>{m.edu_institution_short}</span> : null}
                  {m.role === "owner" ? <span style={adminBadge}>Administrator</span> : null}
                </span>
                {isAdmin && Number(m.user_id) !== myId ? (
                  <span style={cs.actions}>
                    <button type="button" style={cs.secondary} onClick={() => setTransferTo(m)} data-testid={`circle-transfer-${m.user_id}`}>Make Administrator</button>
                    <button type="button" style={cs.danger} disabled={busy} onClick={async () => { if (window.confirm(`Remove ${memberName(m)} from this Circle?`) && await run(() => removePublicCircleMember(crew.id, m.user_id))) await load(); }}>Remove</button>
                  </span>
                ) : null}
              </div>
            ))}
          </section>
          <section style={cs.form} data-testid="circle-events">
            <strong>Circle events</strong>
            {isAdmin ? <Link to={`/events?circle_id=${crew.id}`} style={{ ...cs.secondary, display: "inline-flex", alignItems: "center", textDecoration: "none", alignSelf: "flex-start" }} data-testid="circle-create-event">Create Circle event</Link> : null}
            {events.length === 0 ? <p style={cs.muted}>No Circle events yet.</p> : events.map((ev) => (
              <div key={ev.id} style={{ display: "flex", flexDirection: "column", gap: 4 }} data-testid={`circle-event-${ev.id}`}>
                <Link to={`/events/groups/${ev.slug}`} style={{ fontWeight: 600, color: "#0f7a24", textDecoration: "none" }}>{ev.name}</Link>
                <span style={cs.muted}>{ev.event_name}{ev.description ? ` · ${ev.description}` : ""}</span>
                {isAdmin ? (
                  <span style={cs.actions}>
                    <button type="button" style={cs.secondary} onClick={() => setEditEvent({ id: ev.id, name: ev.name, description: ev.description || "" })}>Edit event</button>
                    <button type="button" style={cs.danger} disabled={busy} onClick={async () => { if (window.confirm("Cancel this Circle event?") && await run(() => archivePublicCircleEvent(crew.id, ev.id))) await load(); }}>Cancel event</button>
                    {(ev.members || []).filter((m) => Number(m.user_id) !== myId).map((m) => (
                      <button key={m.user_id} type="button" style={cs.danger} disabled={busy} onClick={async () => { if (window.confirm(`Remove ${memberName(m)} from this event?`) && await run(() => removePublicCircleEventMember(crew.id, ev.id, m.user_id))) await load(); }}>Remove {memberName(m)}</button>
                    ))}
                  </span>
                ) : null}
              </div>
            ))}
            {isAdmin && editEvent ? (
              <form style={{ display: "flex", flexDirection: "column", gap: 8 }} data-testid="circle-event-edit-form" onSubmit={async (e) => {
                e.preventDefault();
                if (await run(() => updatePublicCircleEvent(crew.id, editEvent.id, { name: editEvent.name, description: editEvent.description }), "Saved.")) { setEditEvent(null); await load(); }
              }}>
                <input style={cs.input} value={editEvent.name} onChange={(e) => setEditEvent({ ...editEvent, name: e.target.value })} aria-label="Event name" required />
                <textarea style={{ ...cs.input, minHeight: 70 }} value={editEvent.description} onChange={(e) => setEditEvent({ ...editEvent, description: e.target.value })} aria-label="Event description" />
                <button type="submit" style={cs.primary} disabled={busy}>Save event</button>
              </form>
            ) : null}
          </section>
          <div style={cs.actions}>
            {isAdmin ? <button type="button" style={cs.secondary} onClick={() => setEditing((v) => !v)} data-testid="circle-edit">Edit Circle</button> : null}
            <button type="button" style={cs.secondary} disabled={busy} onClick={async () => { if (await run(() => leavePublicCircle(crew.id))) navigate("/account/circles/my"); }} data-testid="circle-leave">Leave Circle</button>
            {isAdmin ? (
              <button type="button" style={cs.danger} disabled={busy} data-testid="circle-delete" onClick={async () => {
                if (!window.confirm("Delete this Circle? This cannot be undone.")) return;
                if (await run(() => deleteDiningCrew(crew.id))) navigate("/account/circles/my");
              }}>Delete Circle</button>
            ) : null}
          </div>
          {isAdmin && editing ? (
            <form style={cs.form} data-testid="circle-edit-form" onSubmit={async (e) => {
              e.preventDefault();
              if (!name.trim() || !description.trim()) { setError("Add a Circle name and a Circle description."); return; }
              if (await run(() => updateDiningCrew(crew.id, { name: name.trim(), description: description.trim() }), "Saved.")) { setEditing(false); await load(); }
            }}>
              <CircleFormFields name={name} setName={setName} description={description} setDescription={setDescription} />
              <button type="submit" style={cs.primary} disabled={busy}>Save</button>
            </form>
          ) : null}
        </>
      )}

      {transferTo ? (
        <div style={cs.overlay} role="dialog" aria-modal="true" data-testid="transfer-dialog">
          <div style={cs.dialog}>
            <strong>Transfer administration?</strong>
            <p style={{ margin: 0 }}>{memberName(transferTo)} will become the Administrator of {crew.name}. You will become a regular member and lose the Administrator controls.</p>
            <div style={cs.actions}>
              <button type="button" style={cs.secondary} onClick={() => setTransferTo(null)}>Cancel</button>
              <button type="button" style={cs.primary} disabled={busy} data-testid="transfer-confirm" onClick={async () => {
                const target = transferTo;
                setTransferTo(null);
                if (await run(() => transferPublicCircleAdministration(crew.id, target.user_id), "Administration transferred.")) await load();
              }}>Yes, transfer</button>
            </div>
            {others.length === 0 ? <p style={cs.muted}>There is no other member to transfer to.</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
