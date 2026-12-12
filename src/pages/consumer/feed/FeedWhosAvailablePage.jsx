/**
 * Who's Available, View all (R-027, Andre 2026-12-11; the app's /connects/available): everyone with a vibe for the picked
 * day + meal, ranked by the server, each row carrying more than the dashboard card: for On the Way the restaurant (a link),
 * its address (Maps) and View menu / Ask to join; what they're hungry for is in the label; until when. Someone who is just
 * down for this meal shows as the profile alone. Route: /feed/connects/available?meal=&day=.
 */
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import OnTheWayActions from "../../../components/social/OnTheWayActions.jsx";
import OtwText from "../../../components/social/OtwText.jsx";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import { getWhosAvailableAll } from "../../../lib/consumerApi.js";
import { parseOnTheWay } from "../../../lib/onTheWay.js";
import { EMPTY_AVAILABLE, MEALS, sharedStyles, vibeText } from "./connectsShared.js";

/** Rows shown at a time; "Show more" adds the next batch. */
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
  const label = p.short_label ?? vibeText(p);
  return (
    <div style={rowStyle.row} data-testid={`who-available-row-${p.user_id}`}>
      <Link to={to} aria-hidden tabIndex={-1}>
        <DinerAvatar avatarUrl={p.avatar_url} displayName={p.name} size={40} />
      </Link>
      <div style={rowStyle.text}>
        <Link to={to} style={rowStyle.name} data-testid={`who-available-profile-${p.user_id}`}>{p.name}</Link>
        {label && run ? (
          <>
            <span style={{ ...rowStyle.vibe, color }}><OtwText run={run} /></span>
            {/* A Menuply restaurant's address; a typed place's address is drawn by the actions below. */}
            {run.restaurantId && address ? (
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${run.restaurantName}, ${address}`)}`} target="_blank" rel="noreferrer" style={rowStyle.address} data-testid={`who-available-address-${p.user_id}`}>{address}</a>
            ) : null}
            <OnTheWayActions run={run} />
            {until ? <span style={sharedStyles.muted}>until {until}</span> : null}
          </>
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
  const meal = params.get("meal") || null;
  const day = params.get("day") || null;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(BATCH);
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    getWhosAvailableAll({ window: meal, date: day })
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e?.message || "Couldn’t load this."));
    return () => {
      alive = false;
    };
  }, [isAuthenticated, meal, day]);
  const st = sharedStyles;
  const mealKey = data?.window?.key || meal;
  const tint = MEALS.find((m) => m.key === mealKey) || MEALS[1];
  const people = data?.whos_available?.people || [];
  return (
    <div style={{ ...st.page, background: "#fff" }} data-testid="who-available-page">
      <Link to="/feed/connects" style={{ color: "#0f7a24", fontWeight: 700, textDecoration: "none" }}>‹ Connects</Link>
      <h1 style={st.title}>Who&apos;s Available</h1>
      {error ? <p role="alert" style={{ color: "#b42318", margin: 0 }}>{error}</p> : null}
      {!data && !error ? <p style={st.muted}>Loading…</p> : null}
      {data ? <p style={{ ...st.muted, fontSize: 16, fontWeight: 700 }} data-testid="who-available-heading">{tint.label} · {data.whos_available?.count || 0}</p> : null}
      {data && people.length ? (
        <div style={{ ...rowStyle.panel, background: tint.soft }}>
          {people.slice(0, shown).map((p) => <Row key={p.user_id} p={p} color={tint.color} />)}
          {people.length > shown ? (
            <button type="button" onClick={() => setShown((n) => n + BATCH)} style={{ ...rowStyle.more, color: tint.color }} data-testid="who-available-more">Show more</button>
          ) : null}
        </div>
      ) : null}
      {data && !people.length ? <p style={st.empty}>{EMPTY_AVAILABLE}</p> : null}
    </div>
  );
}

const rowStyle = {
  panel: { borderRadius: 16, padding: 8, display: "flex", flexDirection: "column", gap: 8 },
  row: { display: "flex", alignItems: "center", gap: 12, background: "#fff", borderRadius: 12, padding: 12, minHeight: 64, boxSizing: "border-box" },
  text: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2, overflowWrap: "anywhere" },
  name: { fontSize: 17, lineHeight: "22px", fontWeight: 700, color: "#111613", textDecoration: "none" },
  vibe: { fontSize: 15, lineHeight: "20px", fontWeight: 600 },
  address: { fontSize: 14, lineHeight: "19px", color: "#5c665f", textDecoration: "underline" },
  more: { minHeight: 48, background: "none", border: "none", fontSize: 16, fontWeight: 700, cursor: "pointer" },
};
