/**
 * Meet Someone New (R-027 addendum): non-Connects open to sharing a meal. Opened from the Connects dashboard with
 * its picked meal and day (?meal=&day=), so Back returns there with those selections. Same card as Who's Available.
 * The server decides who qualifies (existing visibility settings incl. friend of a friend, blocks, an active vibe).
 * Route: /feed/connects/meet-new.
 */
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import { getMeetSomeoneNew } from "../../../lib/consumerApi.js";
import AvailableCard from "./AvailableCard.jsx";
import { COMPACT_CSS, EMPTY_MEET_NEW, MEALS, sharedStyles } from "./connectsShared.js";

export default function FeedMeetSomeoneNewPage() {
  const { isAuthenticated } = useConsumer();
  const [params] = useSearchParams();
  const meal = params.get("meal") || null;
  const day = params.get("day") || null;
  // The page follows the meal picked on the dashboard (same colors as the tabs).
  const tint = MEALS.find((m) => m.key === meal) || MEALS[1];
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    getMeetSomeoneNew({ window: meal, date: day })
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e?.message || "Couldn’t load this."));
    return () => {
      alive = false;
    };
  }, [isAuthenticated, meal, day]);
  const st = sharedStyles;
  return (
    <div style={{ ...st.page, background: "#fff" }} data-testid="meet-new-page">
      {/* Back to the dashboard (its meal and day live in the URL it was opened with). */}
      <Link to="/feed/connects" style={{ color: "#0f7a24", fontWeight: 700, textDecoration: "none" }} data-testid="meet-new-back">‹ Connects</Link>
      <h1 style={st.title}>Meet Someone New</h1>
      {error ? <p role="alert" style={{ color: "#b42318", margin: 0 }}>{error}</p> : null}
      {!data && !error ? <p style={st.muted}>Loading…</p> : null}
      {data && data.people?.length ? (
        // The same pale-green section as Who's Available, so the white cards read as cards.
        <div style={{ ...st.panel, background: tint.soft }} data-testid="meet-new-panel">
          <style>{COMPACT_CSS}</style>
          <div style={st.grid} className="wa-grid">
            {data.people.map((p) => <AvailableCard key={p.user_id} p={p} tint={tint} to={`/diners/${encodeURIComponent(String(p.user_id))}`} />)}
          </div>
        </div>
      ) : null}
      {data && !data.people?.length ? <p style={st.empty} data-testid="meet-new-empty">{EMPTY_MEET_NEW}</p> : null}
    </div>
  );
}
