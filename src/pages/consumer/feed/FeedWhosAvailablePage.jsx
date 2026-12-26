/**
 * Who's Available, the whole day, in the same design as What Your Connects Are Eating (Andre 2026-12-26; the app's /connects/available): Breakfast, Lunch, Dinner and Late Night
 * for the picked day, each in its meal color with everyone available for it, ranked by the server. A row lists all their
 * vibes and timing, with what they posted (cravings, note); On the Way adds the restaurant, its address and View menu /
 * Ask to join. Every row has Invite (these people have no plan yet; the eating page's Ask / Join are for plans). Route: /feed/connects/available?day=.
 * From a plan's Invite people (2026-12-26, ?plan=source:ref) it lists the plan's day, its meal first, and Invite sends that
 * plan. Invite by text message is always here, last on the page.
 */
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import InviteToEatModal from "../../../components/InviteToEatModal.jsx";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import OnTheWayActions from "../../../components/social/OnTheWayActions.jsx";
import OtwText from "../../../components/social/OtwText.jsx";
import TextInviteButton from "../../../components/social/TextInviteButton.jsx";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import { useFeedShellDesktop } from "../../../lib/useFeedShellDesktop.js";
import { getSocialPlanDetail, getWhosAvailableAll, sendSocialPlan } from "../../../lib/consumerApi.js";
import { parseOnTheWay } from "../../../lib/onTheWay.js";
import { openInviteMessage, planInviteMessage } from "../../../lib/textInvite.js";
import { MEALS, sharedStyles, vibeText } from "./connectsShared.js";

/** Rows shown at a time in each meal; "Show more" adds the next batch. */
const BATCH = 30;

const timeText = (iso) => {
  const t = iso ? new Date(iso) : null;
  return t && !Number.isNaN(t.getTime()) ? t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : null;
};

/** A plan's meal and day. 12–4 AM is the evening before's late night. */
export function planSlot(date, time) {
  const m = /^(\d{1,2}):(\d{2})/.exec(time || "");
  if (!m) return { meal: null, day: date || null };
  const mins = Number(m[1]) * 60 + Number(m[2]);
  const meal = mins < 4 * 60 || mins >= 21 * 60 ? "late" : mins < 11 * 60 ? "breakfast" : mins < 17 * 60 ? "lunch" : "dinner";
  if (date && mins < 4 * 60) {
    const d = new Date(`${date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    return { meal, day: d.toISOString().slice(0, 10) };
  }
  return { meal, day: date || null };
}

function Row({ p, color, soft, onInvite, sent = false, busy = false }) {
  const to = `/account/connections/${encodeURIComponent(String(p.user_id))}`;
  const run = p.kind === "on_the_way" ? parseOnTheWay(p.on_the_way) : null;
  const address = p.on_the_way?.address;
  const until = timeText(p.until);
  // Every vibe on the row. The On the Way line keeps its restaurant link, so it is not repeated. One "until" when they all
  // end together; otherwise each vibe says its own. An older server sends no list: the single label as before.
  const vibes = (p.vibes || []).filter((v) => !(run && v.kind === "on_the_way"));
  const ends = [...new Set([run ? until : null, ...vibes.map((v) => timeText(v.until))].filter(Boolean))];
  const summary = vibes.map((v) => {
    const end = ends.length > 1 ? timeText(v.until) : null;
    return end ? `${vibeText(v)} (until ${end})` : vibeText(v);
  }).join(" · ");
  const label = p.short_label ?? vibeText(p);
  return (
    <div style={{ ...rowStyle.row, borderLeftColor: color, background: soft }} data-testid={`who-available-row-${p.user_id}`}>
      <Link to={to} aria-hidden tabIndex={-1}>
        <DinerAvatar avatarUrl={p.avatar_url} displayName={p.name} size={44} />
      </Link>
      <div style={rowStyle.text}>
        <Link to={to} style={rowStyle.name} data-testid={`who-available-profile-${p.user_id}`}>{p.name}</Link>
        {run ? (
          <>
            <span style={sharedStyles.muted}><OtwText run={run} /></span>
            {/* A Menuply restaurant's address; a typed place's address is drawn by the actions below. */}
            {run.restaurantId && address ? (
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${run.restaurantName}, ${address}`)}`} target="_blank" rel="noreferrer" style={rowStyle.address} data-testid={`who-available-address-${p.user_id}`}>{address}</a>
            ) : null}
            <OnTheWayActions run={run} />
            {summary ? <span style={sharedStyles.muted} data-testid={`who-available-vibe-${p.user_id}`}>{summary}</span> : null}
            {until ? <span style={sharedStyles.muted}>{ends.length > 1 ? "on the way " : ""}until {until}</span> : null}
          </>
        ) : summary ? (
          <span style={sharedStyles.muted} data-testid={`who-available-vibe-${p.user_id}`}>
            {summary}
            {ends.length === 1 ? <span style={sharedStyles.muted}> · until {ends[0]}</span> : null}
          </span>
        ) : label ? (
          <span style={sharedStyles.muted} data-testid={`who-available-vibe-${p.user_id}`}>
            {vibeText(p)}
            {until ? <span style={sharedStyles.muted}> · until {until}</span> : null}
          </span>
        ) : null}
      </div>
      <button type="button" onClick={() => onInvite(p)} disabled={sent || busy} aria-label={sent ? `${p.name} invited` : `Invite ${p.name}`} style={{ ...sharedStyles.eatAction, ...rowStyle.invite, ...(sent ? { color: "#5c665f", cursor: "default" } : null) }} data-testid={`who-available-invite-${p.user_id}`}>{sent ? "Invited ✓" : "Invite"}</button>
    </div>
  );
}

export default function FeedWhosAvailablePage() {
  const isDesktop = useFeedShellDesktop();
  const { isAuthenticated } = useConsumer();
  const [params] = useSearchParams();
  const planMatch = /^(eating_plan|my_event|invite):([\w-]+)$/.exec(params.get("plan") || "");
  const planSource = planMatch?.[1] || null;
  const planRef = planMatch?.[2] || null;
  const [plan, setPlan] = useState(null);
  const [invited, setInvited] = useState([]);
  const [sending, setSending] = useState(null);
  const [inviteError, setInviteError] = useState("");
  const slot = plan ? planSlot(plan.date, plan.time) : null;
  const day = slot ? slot.day : params.get("day") || null;
  const waitingForPlan = Boolean(planSource) && !plan;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState({});
  const [inviting, setInviting] = useState(null);
  useEffect(() => {
    if (!isAuthenticated || !planSource) return undefined;
    let alive = true;
    getSocialPlanDetail(planSource, planRef)
      .then((r) => {
        if (!alive) return;
        setPlan(r.plan);
        setInvited(r.plan.invited_user_ids || []);
      })
      .catch((e) => alive && setError(e?.message || "Couldn’t load this plan."));
    return () => {
      alive = false;
    };
  }, [isAuthenticated, planSource, planRef]);
  async function sendPlanTo(p) {
    setSending(p.user_id);
    setInviteError("");
    try {
      const r = await sendSocialPlan(planSource, planRef, [p.user_id]);
      if ((r.sent_to || []).includes(p.user_id)) setInvited((ids) => [...ids, p.user_id]);
      else setInviteError(`${p.name} can’t be invited to this plan.`);
    } catch (e) {
      setInviteError(e?.message || "Couldn’t send it.");
    } finally {
      setSending(null);
    }
  }
  useEffect(() => {
    if (!isAuthenticated || waitingForPlan) return undefined;
    let alive = true;
    Promise.all(MEALS.map((m) => getWhosAvailableAll({ window: m.key, date: day }).then((d) => ({ meal: m, wa: d?.whos_available || { count: 0, people: [] } }))))
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e?.message || "Couldn’t load this."));
    return () => {
      alive = false;
    };
  }, [isAuthenticated, waitingForPlan, day]);
  const st = sharedStyles;
  const when = day ? new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" }) : "today";
  const asked = slot?.meal || params.get("meal");
  const groups = [...(data || [])].sort((a, b) => Number(b.meal.key === asked) - Number(a.meal.key === asked)).filter((g) => g.wa.count > 0);
  const total = groups.reduce((n, g) => n + g.wa.count, 0);
  return (
    <div style={{ ...rowStyle.page, paddingTop: isDesktop ? 16 : "max(56px, calc(env(safe-area-inset-top, 0px) + 52px))" }} data-testid="who-available-page">
      <Link to="/feed/connects" style={rowStyle.back}>‹ Connects</Link>
      <h1 style={rowStyle.title}>Who&apos;s Available</h1>
      {plan ? <p style={{ margin: 0, fontWeight: 700 }} data-testid="who-available-plan">Invite to {plan.title}</p> : null}
      {inviteError ? <p role="alert" style={{ color: "#b42318", margin: 0 }}>{inviteError}</p> : null}
      {error ? <p role="alert" style={{ color: "#b42318", margin: 0 }}>{error}</p> : null}
      {!data && !error ? <p style={st.muted}>Loading…</p> : null}
      {data && !total ? <p style={st.muted}>None of your Connects are available right now.</p> : null}
      {total ? (
        <div style={rowStyle.summary} data-testid="who-available-summary">
          <span style={rowStyle.summaryTotal} data-testid="who-available-heading">{total} {when}</span>
          <span style={rowStyle.chips}>
            {groups.map(({ meal, wa }) => (
              <span key={meal.key} style={{ ...rowStyle.chip, background: meal.soft, color: meal.color }} data-testid={`who-available-chip-${meal.key}`}>{`${meal.label} ${wa.count}`}</span>
            ))}
          </span>
        </div>
      ) : null}
      {groups.map(({ meal, wa }) => {
        const limit = shown[meal.key] || BATCH;
        const people = wa.people || [];
        return (
          <section key={meal.key} style={rowStyle.group} data-testid={`who-available-meal-${meal.key}`}>
            <div style={rowStyle.groupHead}>
              <h2 style={{ ...rowStyle.groupTitle, color: meal.color }}>{meal.label}</h2>
              <span style={st.muted}>{meal.hours}</span>
              <span style={{ ...st.count, background: meal.color }}>{wa.count}</span>
            </div>
            {people.slice(0, limit).map((p) => <Row key={p.user_id} p={p} color={meal.color} soft={meal.soft} onInvite={planSource ? sendPlanTo : setInviting} sent={invited.includes(p.user_id)} busy={sending === p.user_id} />)}
            {people.length > limit ? (
              <button type="button" onClick={() => setShown((n) => ({ ...n, [meal.key]: limit + BATCH }))} style={{ ...rowStyle.more, color: meal.color }} data-testid={`who-available-more-${meal.key}`}>Show more</button>
            ) : null}
          </section>
        );
      })}
      {!planSource ? <TextInviteButton message={openInviteMessage()} testId="who-available-text-invite" /> : plan?.share_path ? <TextInviteButton message={planInviteMessage(plan.title, plan.share_path)} testId="who-available-text-invite" /> : null}
      {/* The site's own invite window: their restaurant when they are on the way to one, else "You pick the place". */}
      {inviting ? (
        <InviteToEatModal
          open
          onClose={() => setInviting(null)}
          restaurantId={inviting.on_the_way?.restaurant_id || null}
          restaurantName={inviting.on_the_way?.restaurant_id ? parseOnTheWay(inviting.on_the_way)?.restaurantName || "" : "You pick the place"}
          placeOpen={!inviting.on_the_way?.restaurant_id}
          initialInviteKind="private"
          initialInviteeName={inviting.name}
          lockInviteKind
          sendInAppTo={{ userId: inviting.user_id, name: inviting.name }}
        />
      ) : null}
    </div>
  );
}

/* The same measures as FeedConnectsEatingPage. */
const rowStyle = {
  page: { background: "#fff", minHeight: "100vh", maxWidth: 560, margin: "0 auto", padding: "16px 16px calc(var(--feed-primary-nav-h, 56px) + env(safe-area-inset-bottom, 0px) + 24px)", display: "flex", flexDirection: "column", gap: 12, boxSizing: "border-box", fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", color: "#111613" },
  back: { color: "#0f7a24", fontWeight: 700, fontSize: 15, textDecoration: "none" },
  title: { margin: 0, fontSize: 24, lineHeight: "30px", fontWeight: 700 },
  summary: { display: "flex", flexDirection: "column", gap: 8 },
  summaryTotal: { fontSize: 24, lineHeight: "30px", fontWeight: 800 },
  chips: { display: "flex", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 16, padding: "6px 12px", fontSize: 13, fontWeight: 700 },
  group: { display: "flex", flexDirection: "column", gap: 8 },
  groupHead: { display: "flex", alignItems: "center", gap: 8, marginTop: 8 },
  groupTitle: { margin: 0, fontSize: 20, lineHeight: "26px", fontWeight: 800 },
  row: { display: "flex", alignItems: "center", gap: 12, border: "1px solid #e1e6e1", borderLeft: "5px solid #0f7a24", borderRadius: 10, padding: 12 },
  text: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2, overflowWrap: "anywhere" },
  name: { fontSize: 16, fontWeight: 700, color: "#111613", textDecoration: "none" },
  address: { fontSize: 13, color: "#5c665f", textDecoration: "underline" },
  invite: { background: "none", border: "none", cursor: "pointer", color: "#0f7a24", fontSize: 14, fontWeight: 700, fontFamily: "inherit", minHeight: 44, alignItems: "center", justifyContent: "center" },
  more: { minHeight: 48, background: "none", border: "none", fontSize: 16, fontWeight: 700, cursor: "pointer" },
};
