/**
 * Who's Available, the whole day (Andre 2026-12-26; the app's /connects/available): Breakfast, Lunch, Dinner and Late Night
 * for the picked day, each in its meal color with everyone available for it, ranked by the server. A row lists all their
 * vibes and timing, with what they posted (cravings, note); On the Way adds the restaurant, its address and View menu /
 * Ask to join. Route: /feed/connects/available?day=.
 */
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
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

function Row({ p, color }) {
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
    <div style={rowStyle.row} data-testid={`who-available-row-${p.user_id}`}>
      <Link to={to} aria-hidden tabIndex={-1}>
        <DinerAvatar avatarUrl={p.avatar_url} displayName={p.name} size={40} />
      </Link>
      <div style={rowStyle.text}>
        <Link to={to} style={rowStyle.name} data-testid={`who-available-profile-${p.user_id}`}>{p.name}</Link>
        {run ? (
          <>
            <span style={{ ...rowStyle.vibe, color }}><OtwText run={run} /></span>
            {/* A Menuply restaurant's address; a typed place's address is drawn by the actions below. */}
            {run.restaurantId && address ? (
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${run.restaurantName}, ${address}`)}`} target="_blank" rel="noreferrer" style={rowStyle.address} data-testid={`who-available-address-${p.user_id}`}>{address}</a>
            ) : null}
            <OnTheWayActions run={run} />
            {summary ? <span style={{ ...rowStyle.vibe, color }} data-testid={`who-available-vibe-${p.user_id}`}>{summary}</span> : null}
            {until ? <span style={sharedStyles.muted}>{ends.length > 1 ? "on the way " : ""}until {until}</span> : null}
          </>
        ) : summary ? (
          <span style={{ ...rowStyle.vibe, color }} data-testid={`who-available-vibe-${p.user_id}`}>
            {summary}
            {ends.length === 1 ? <span style={sharedStyles.muted}> · until {ends[0]}</span> : null}
          </span>
        ) : label ? (
          <span style={{ ...rowStyle.vibe, color }} data-testid={`who-available-vibe-${p.user_id}`}>
            {vibeText(p)}
            {until ? <span style={sharedStyles.muted}> · until {until}</span> : null}
          </span>
        ) : null}
      </div>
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
  const dayTitle = day ? new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }) : "Today";
  return (
    <div style={{ ...st.page, background: "#fff" }} data-testid="who-available-page">
      <Link to="/feed/connects" style={{ color: "#0f7a24", fontWeight: 700, textDecoration: "none" }}>‹ Connects</Link>
      <h1 style={st.title}>Who&apos;s Available</h1>
      {error ? <p role="alert" style={{ color: "#b42318", margin: 0 }}>{error}</p> : null}
      {!data && !error ? <p style={st.muted}>Loading…</p> : null}
      {data ? <p style={{ ...st.muted, fontSize: 16, fontWeight: 700 }} data-testid="who-available-heading">{dayTitle}</p> : null}
      {(data || []).map(({ meal, wa }) => {
        const limit = shown[meal.key] || BATCH;
        const people = wa.people || [];
        return (
          <section key={meal.key} style={{ ...rowStyle.panel, background: meal.soft }} data-testid={`who-available-meal-${meal.key}`}>
            <h2 style={{ ...rowStyle.mealBar, background: meal.color }}><span>{meal.label}</span><span>{wa.count || 0}</span></h2>
            {people.slice(0, limit).map((p) => <Row key={p.user_id} p={p} color={meal.color} />)}
            {people.length > limit ? (
              <button type="button" onClick={() => setShown((n) => ({ ...n, [meal.key]: limit + BATCH }))} style={{ ...rowStyle.more, color: meal.color }} data-testid={`who-available-more-${meal.key}`}>Show more</button>
            ) : null}
            {!people.length ? <span style={st.muted}>No one yet</span> : null}
          </section>
        );
      })}
    </div>
  );
}

const rowStyle = {
  panel: { borderRadius: 16, padding: 8, display: "flex", flexDirection: "column", gap: 8 },
  row: { display: "flex", alignItems: "center", gap: 12, background: "#fff", borderRadius: 12, padding: 12, minHeight: 64, boxSizing: "border-box" },
  mealBar: { display: "flex", justifyContent: "space-between", margin: 0, borderRadius: 12, padding: "8px 12px", color: "#fff", fontSize: 18, lineHeight: "24px" },
  text: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2, overflowWrap: "anywhere" },
  name: { fontSize: 17, lineHeight: "22px", fontWeight: 700, color: "#111613", textDecoration: "none" },
  vibe: { fontSize: 15, lineHeight: "20px", fontWeight: 600 },
  address: { fontSize: 14, lineHeight: "19px", color: "#5c665f", textDecoration: "underline" },
  more: { minHeight: 48, background: "none", border: "none", fontSize: 16, fontWeight: 700, cursor: "pointer" },
};
