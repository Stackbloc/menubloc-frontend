/**
 * Who's Available, the whole day, in the same design as What Your Connects Are Eating (Andre 2026-12-26; the app's /connects/available): Breakfast, Lunch, Dinner and Late Night
 * for the picked day, each in its meal color with everyone available for it, ranked by the server. A row lists all their
 * vibes and timing, with what they posted (cravings, note); On the Way adds the restaurant, its address and View menu /
 * Ask to join. Every row has Invite (these people have no plan yet; the eating page's Ask / Join are for plans). Route: /feed/connects/available?day=.
 */
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import InviteToEatModal from "../../../components/InviteToEatModal.jsx";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import OnTheWayActions from "../../../components/social/OnTheWayActions.jsx";
import OtwText from "../../../components/social/OtwText.jsx";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import { getWhosAvailableAll } from "../../../lib/consumerApi.js";
import { parseOnTheWay } from "../../../lib/onTheWay.js";
import { MEALS, sharedStyles, vibeText } from "./connectsShared.js";

/** Rows shown at a time in each meal; "Show more" adds the next batch. */
const BATCH = 30;

const timeText = (iso) => {
  const t = iso ? new Date(iso) : null;
  return t && !Number.isNaN(t.getTime()) ? t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : null;
};

function Row({ p, color, soft, onInvite }) {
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
      <button type="button" onClick={() => onInvite(p)} aria-label={`Invite ${p.name}`} style={{ ...sharedStyles.eatAction, ...rowStyle.invite }} data-testid={`who-available-invite-${p.user_id}`}>Invite</button>
    </div>
  );
}

export default function FeedWhosAvailablePage() {
  const { isAuthenticated } = useConsumer();
  const [params] = useSearchParams();
  const day = params.get("day") || null;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState({});
  const [inviting, setInviting] = useState(null);
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    Promise.all(MEALS.map((m) => getWhosAvailableAll({ window: m.key, date: day }).then((d) => ({ meal: m, wa: d?.whos_available || { count: 0, people: [] } }))))
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e?.message || "Couldn’t load this."));
    return () => {
      alive = false;
    };
  }, [isAuthenticated, day]);
  const st = sharedStyles;
  const when = day ? new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" }) : "today";
  const asked = params.get("meal");
  const groups = [...(data || [])].sort((a, b) => Number(b.meal.key === asked) - Number(a.meal.key === asked)).filter((g) => g.wa.count > 0);
  const total = groups.reduce((n, g) => n + g.wa.count, 0);
  return (
    <div style={rowStyle.page} data-testid="who-available-page">
      <Link to="/feed/connects" style={rowStyle.back}>‹ Connects</Link>
      <h1 style={rowStyle.title}>Who&apos;s Available</h1>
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
            {people.slice(0, limit).map((p) => <Row key={p.user_id} p={p} color={meal.color} soft={meal.soft} onInvite={setInviting} />)}
            {people.length > limit ? (
              <button type="button" onClick={() => setShown((n) => ({ ...n, [meal.key]: limit + BATCH }))} style={{ ...rowStyle.more, color: meal.color }} data-testid={`who-available-more-${meal.key}`}>Show more</button>
            ) : null}
          </section>
        );
      })}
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
