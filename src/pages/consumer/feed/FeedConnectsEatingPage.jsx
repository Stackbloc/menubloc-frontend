/**
 * What Your Connects Are Eating (R-027): the same list the dashboard previews (today's plans from my Connects;
 * the server already applies their visibility and participation settings), on its own page.
 * Join / Ask to Join is the existing SocialPlanActionButton. Route: /feed/connects/eating?meal=lunch&day=YYYY-MM-DD (no day = today).
 * 2027-01-01 (Andre): More follows the day picked on the dashboard.
 * 2026-12-15 (Andre: "itemize the total and use color code and style"): the whole day grouped by meal in each
 * meal's colour with its own count under one total, the meal you came from first (?meal=), then "Any time".
 * Posts are read once per meal because the server owns which meal a post belongs to.
 */
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import { getConnectsHome } from "../../../lib/consumerApi.js";
import { useFeedShellDesktop } from "../../../lib/useFeedShellDesktop.js";
import SocialPlanActionButton from "../myMenuply/SocialPlanActionButton.jsx";
import EatingPostRow from "./EatingPostRow.jsx";
import { eatingHeadline, groupEating, MEALS, sharedStyles } from "./connectsShared.js";

export default function FeedConnectsEatingPage() {
  const { isAuthenticated } = useConsumer();
  const isDesktop = useFeedShellDesktop();
  const [params] = useSearchParams();
  const meal = params.get("meal");
  const first = MEALS.some((m) => m.key === meal) ? meal : null;
  const day = params.get("day") || null;
  const dayName = day ? new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" }) : null;
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    setGroups(null);
    setError("");
    Promise.all(MEALS.map((m) => getConnectsHome({ window: m.key, date: day })))
      .then((homes) => {
        if (!alive) return;
        const postsByMeal = {};
        MEALS.forEach((m, i) => {
          postsByMeal[m.key] = homes[i]?.eating_posts || [];
        });
        setGroups(groupEating(homes[0]?.open_plans || [], postsByMeal, first));
      })
      .catch((e) => alive && setError(e?.message || "Couldn’t load what your Connects are eating."));
    return () => {
      alive = false;
    };
  }, [isAuthenticated, first, day]);
  const total = (groups || []).reduce((n, g) => n + g.plans.length + g.posts.length, 0);
  return (
    <div style={{ ...styles.page, paddingTop: isDesktop ? 16 : "max(56px, calc(env(safe-area-inset-top, 0px) + 52px))" }} data-testid="connects-eating-page">
      <Link to="/feed/connects/my" style={styles.back}>‹ My Connects</Link>
      <h1 style={styles.title}>What Your Connects Are Eating</h1>
      {error ? <p role="alert" style={{ color: "#b42318", margin: 0 }}>{error}</p> : null}
      {!groups && !error ? <p style={styles.muted}>Loading…</p> : null}
      {groups && !total ? <p style={styles.muted}>{dayName ? `Nothing from your Connects for ${dayName} yet.` : "Nothing from your Connects yet today."}</p> : null}
      {groups && total ? (
        <div style={styles.summary} data-testid="connects-eating-summary">
          <span style={styles.summaryTotal}>{dayName ? `${total} on ${dayName}` : `${total} today`}</span>
          <span style={styles.chips}>
            {groups.map((g) => (
              <span key={g.key} style={{ ...styles.chip, background: g.soft, color: g.color }} data-testid={`connects-eating-chip-${g.key}`}>{`${g.label} ${g.plans.length + g.posts.length}`}</span>
            ))}
          </span>
        </div>
      ) : null}
      {(groups || []).map((g) => (
        <section key={g.key} style={styles.group} data-testid={`connects-eating-group-${g.key}`}>
          <div style={styles.groupHead}>
            <h2 style={{ ...styles.groupTitle, color: g.color }}>{g.label}</h2>
            {g.hours ? <span style={styles.muted}>{g.hours}</span> : null}
            <span style={{ ...sharedStyles.count, background: g.color }} data-testid={`connects-eating-group-${g.key}-count`}>{g.plans.length + g.posts.length}</span>
          </div>
          {g.plans.map((p) => (
            <div key={`${p.source}:${p.ref}`} style={{ ...styles.row, borderLeftColor: g.color, background: g.soft }} data-testid={`eating-${p.ref}`}>
              <DinerAvatar userId={p.organizer?.user_id} avatarUrl={p.organizer?.avatar_url} displayName={p.organizer?.name || "A Connect"} size={44} />
              <span style={styles.text}>
                <span style={styles.line}>{eatingHeadline(p)}</span>
                <span style={styles.muted}>{[p.time, p.date].filter(Boolean).join(" · ")}</span>
                {/* Every Connect on the page has a face, not only the one whose plan it is (Andre 2026-12-25). */}
                {p.going?.length ? (
                  <span style={styles.going}>
                    {p.going.map((c) => (
                      <span key={c.user_id} title={c.name} data-testid={`connect-face-${p.ref}-${c.user_id}`}>
                        <DinerAvatar userId={c.user_id} avatarUrl={c.avatar_url} displayName={c.name} size={24} />
                      </span>
                    ))}
                  </span>
                ) : null}
              </span>
              <span style={sharedStyles.eatAction}>
                <SocialPlanActionButton plan={{ source: p.source, ref: p.ref, action: p.action, href: "/account/social-plans" }} testId={`eating-${p.ref}-action`} />
              </span>
            </div>
          ))}
          {g.posts.map((p) => (
            <div key={p.id} style={{ ...styles.postWrap, borderLeftColor: g.color, background: g.soft }}>
              <EatingPostRow post={p} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

const styles = {
  page: { background: "#fff", minHeight: "100vh", maxWidth: 560, margin: "0 auto", padding: "16px 16px calc(var(--feed-primary-nav-h, 56px) + env(safe-area-inset-bottom, 0px) + 24px)", display: "flex", flexDirection: "column", gap: 12, boxSizing: "border-box", fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", color: "#111613" },
  back: { color: "#0f7a24", fontWeight: 700, fontSize: 15, textDecoration: "none" },
  title: { margin: 0, fontSize: 24, lineHeight: "30px", fontWeight: 700 },
  row: { display: "flex", alignItems: "center", gap: 12, border: "1px solid #e1e6e1", borderLeft: "5px solid #0f7a24", borderRadius: 10, padding: 12 },
  postWrap: { border: "1px solid #e1e6e1", borderLeft: "5px solid #0f7a24", borderRadius: 10, padding: 12 },
  summary: { display: "flex", flexDirection: "column", gap: 8 },
  summaryTotal: { fontSize: 24, lineHeight: "30px", fontWeight: 800 },
  chips: { display: "flex", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 16, padding: "6px 12px", fontSize: 13, fontWeight: 700 },
  group: { display: "flex", flexDirection: "column", gap: 8 },
  groupHead: { display: "flex", alignItems: "center", gap: 8, marginTop: 8 },
  groupTitle: { margin: 0, fontSize: 20, lineHeight: "26px", fontWeight: 800 },
  text: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 },
  line: { fontSize: 16, fontWeight: 700 },
  going: { display: "flex", flexWrap: "wrap", gap: 4, marginTop: 2 },
  muted: { margin: 0, fontSize: 13, color: "#5c665f" },
};
