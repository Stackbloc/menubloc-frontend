/**
 * Connects dashboard (R-027, Andre 2026-12-11, approved design; the same screen as the app's Connects tab).
 * Top to bottom: Connects + Quick Invite → four social tiles (My Plans · Invites · My Connects · My Vibe)
 * → week strip → meal tabs → Who's Available → What Your Connects Are Eating.
 * One read: GET /api/consumer/connects/home (flag nav_v2). Who's Available = Connects with an ACTIVE VIBE for
 * the picked day + meal (the server's one rule); the badge is the server's total. If that read isn't
 * available (flag off), the existing Connects page shows instead, unchanged (FeedConnectsPage).
 * Route: /feed/connects. Connect Summary + Pending: /feed/connects/all. My Connects: /feed/connects/my.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PeopleYouMayKnowList from "../../../components/social/PeopleYouMayKnow.jsx";
import { usePeopleYouMayKnow } from "../../../hooks/usePeopleYouMayKnow.js";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import { getConnectsHome, listConnections } from "../../../lib/consumerApi.js";
import { FEED_SHELL_LOGIN_PATH } from "../../../lib/feedShellLinks.js";
import { useFeedShellDesktop } from "../../../lib/useFeedShellDesktop.js";
import FeedConnectsPage from "./FeedConnectsPage.jsx";
import AvailableCard from "./AvailableCard.jsx";
import EatingPostRow from "./EatingPostRow.jsx";
import { C, COMPACT_CSS, upForLabel, EMPTY_AVAILABLE, MEALS, mealKeyOfTime, planLine, sharedStyles as styles } from "./connectsShared.js";
import SocialPlanActionButton from "../myMenuply/SocialPlanActionButton.jsx";

const GREEN = "#1f9d3a";
const GREEN_DARK = "#17852f";
const PANEL = "#ecf8ea";
const BUTTON = "#d9f0d4";
/** Cards on the dashboard (3 x 2); everyone else is behind More. */
const SHOWN = 6;
const mealOf = (key) => MEALS.find((m) => m.key === key) || MEALS[1];
const vibeOn = (status) => status && status !== "none" && status !== "paused";

function dayLabel(date, index) {
  const d = new Date(`${date}T12:00:00`);
  return { week: index === 0 ? "Today" : d.toLocaleDateString(undefined, { weekday: "short" }), num: d.getDate() };
}

/** The number beside the Connects icon on the Socialize tile: "25", "1k", "2.5k" (same as the app). */
export function connectsCountShort(n) {
  const c = Math.max(0, Math.floor(Number(n) || 0));
  const short = (v, unit) => `${String(Math.floor(v * 10) / 10).replace(/\.0$/, "")}${unit}`;
  return c >= 1e6 ? short(c / 1e6, "M") : c >= 1e3 ? short(c / 1e3, "k") : String(c);
}

/** "6 Connects", "1 Connect", "1k Connects", "2.5k Connects". */
export function connectsCountLabel(n) {
  const c = Math.max(0, Math.floor(Number(n) || 0));
  const short = (v, unit) => `${String(Math.floor(v * 10) / 10).replace(/\.0$/, "")}${unit}`;
  const text = c >= 1e6 ? short(c / 1e6, "M") : c >= 1e3 ? short(c / 1e3, "k") : String(c);
  return `${text} ${c === 1 ? "Connect" : "Connects"}`;
}

export default function FeedConnectsDashboardPage() {
  const { isAuthenticated, loading: authLoading } = useConsumer();
  const isDesktop = useFeedShellDesktop();
  const [meal, setMeal] = useState(null);
  const [day, setDay] = useState(null);
  const [data, setData] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  // My Connects count: the accepted Connects, the same list as Connect Summary.
  const [connectCount, setConnectCount] = useState(null);
  // People You May Know (plan 88 Phase 1, 2026-12-21): loads on its own, so it never holds up the dashboard.
  const known = usePeopleYouMayKnow("connects", 3, isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    listConnections()
      .then((l) => alive && setConnectCount((l?.accepted || []).length))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    getConnectsHome({ window: meal, date: day })
      .then((h) => {
        if (!alive) return;
        setData(h);
        setUnavailable(false);
        if (!meal && h?.window?.key) setMeal(h.window.key);
      })
      .catch(() => alive && setUnavailable(true));
    return () => {
      alive = false;
    };
  }, [isAuthenticated, meal, day]);

  const page = { ...styles.page, paddingTop: isDesktop ? 16 : "max(56px, calc(env(safe-area-inset-top, 0px) + 52px))" };
  if (authLoading) return <div style={page}><p style={styles.muted}>Loading…</p></div>;
  if (!isAuthenticated)
    return (
      <div style={page}>
        <h1 style={styles.title}>Connects</h1>
        <p style={styles.muted}>
          <Link to={FEED_SHELL_LOGIN_PATH} style={{ color: C.accent, fontWeight: 700 }}>Sign in</Link> to see who&apos;s free to eat and make plans together.
        </p>
      </div>
    );
  // The dashboard read isn't on for this diner: the existing Connects page, unchanged.
  if (unavailable && !data) return <FeedConnectsPage />;
  if (!data) return <div style={page}><p style={styles.muted}>Loading…</p></div>;

  const tint = mealOf(meal || data.window?.key);
  const t = data.tiles || {};
  const av = t.availability || { status: "none", line: "No vibe set" };
  const wa = data.whos_available || { count: 0, people: [] };
  const shownMeal = meal || data.window?.key;
  const eating = (data.open_plans || []).filter((p) => {
    const k = mealKeyOfTime(p.time);
    return !shownMeal || !k || k === shownMeal;
  });
  // What I'm Eating posts for this day and meal (the server picks and orders them); always below the plans.
  const posts = data.eating_posts || [];
  // The badge counts the rows this section shows for the picked day and meal (Andre 2026-12-13).
  const eatingCount = eating.length + posts.length;
  const tiles = [
    { id: "my-plans", title: "My Plans", line: t.my_plans?.upcoming ? `${t.my_plans.upcoming} upcoming` : "None yet", to: "/account/social-plans", icon: "📅" },
    { id: "invites", title: "Invites", line: t.invites?.pending ? `${t.invites.pending} pending` : "All caught up", to: "/feed/connects/all", icon: "➕", badge: t.invites?.pending },
    { id: "my-connects", title: "Socialize", line: connectCount === null ? "Connects" : connectCount === 0 ? "Find Connects" : connectsCountLabel(connectCount), to: "/feed/connects/my", icon: "👥", lineCount: connectCount > 0 ? connectsCountShort(connectCount) : null },
    // Neutral face with no vibe (or paused); a smiling face while a vibe is on.
    { id: "availability", title: "My Vibe", line: upForLabel(av.line) || "No vibe set", to: "/feed/profile", icon: vibeOn(av.status) ? "🙂" : "😐", alert: av.status === "none", live: vibeOn(av.status) },
  ];
  return (
    <div style={page} data-testid="connects-dashboard">
      <div style={styles.titleRow}>
        <h1 style={styles.title}>Connects</h1>
        <Link to="/account/invite-to-eat" style={{ ...styles.quick, background: tint.soft, color: tint.color }} data-testid="connects-quick-invite">⚡ Quick Invite</Link>
      </div>

      <div style={styles.tiles} data-testid="connects-tiles">
        {tiles.map((x) => (
          <Link key={x.id} to={x.to} style={styles.tile} aria-label={`${x.title}: ${x.line}`} data-testid={`tile-${x.id}`}>
            <span style={{ ...styles.tileIcon, color: x.live ? GREEN : tint.color }} aria-hidden data-testid={`tile-${x.id}-icon`}>
              {x.icon}
              {x.badge ? <span style={{ ...styles.tileBadge, background: tint.color }} data-testid={`tile-${x.id}-badge`}>{x.badge}</span> : null}
            </span>
            <span style={styles.tileTitle}>{x.title}</span>
            {x.lineCount ? (
              <span style={{ ...styles.tileLine, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4 }} data-testid={`tile-${x.id}-count`}>
                <span aria-hidden style={{ fontSize: 14, filter: "grayscale(1)", opacity: 0.7 }}>👥</span>
                {x.lineCount}
              </span>
            ) : (
              <span style={{ ...styles.tileLine, ...(x.alert ? { color: C.blue, fontWeight: 700 } : null), ...(x.live ? { color: GREEN, fontWeight: 700 } : null) }}>{x.line}</span>
            )}
          </Link>
        ))}
      </div>

      {data.days?.length ? (
        <div style={styles.days} data-testid="connects-days" role="group" aria-label="Day">
          {data.days.map((d, i) => {
            const on = (day || data.days[0].date) === d.date;
            const l = dayLabel(d.date, i);
            return (
              <button key={d.date} type="button" onClick={() => setDay(i === 0 ? null : d.date)} style={styles.day} aria-pressed={on} data-testid={`connects-days-${i}`}>
                <span style={styles.dayWeek}>{l.week}</span>
                <span style={{ ...styles.dayNum, ...(on ? { background: tint.color, color: "#fff" } : null) }}>{l.num}</span>
                <span style={{ ...styles.dot, background: d.has_plans ? tint.color : "transparent" }} />
              </button>
            );
          })}
        </div>
      ) : null}

      <div style={styles.meals} data-testid="connects-meals" role="group" aria-label="Meal">
        {MEALS.map((m) => {
          const on = m.key === shownMeal;
          return (
            <button key={m.key} type="button" onClick={() => setMeal(m.key)} aria-pressed={on} data-testid={`connects-meals-${m.key}`} style={{ ...styles.meal, background: on ? m.color : m.soft, color: on ? "#fff" : m.color }}>
              {m.label}
            </button>
          );
        })}
      </div>

      <section style={{ ...styles.panel, background: tint.soft }} data-testid="whos-available">
        <style>{COMPACT_CSS}</style>
        <div style={styles.panelHead}>
          <div style={styles.panelTitleRow}>
            <h2 style={styles.panelTitle}>Who&apos;s Available</h2>
            {/* Nobody with a vibe: no "0" box, the empty message says it (Andre 2026-12-11). */}
            {wa.count > 0 ? <span style={{ ...styles.count, background: tint.color }} data-testid="whos-available-count" aria-label={`${wa.count} with a vibe on`}>{wa.count}</span> : null}
          </div>
          {wa.count > SHOWN ? (
            <Link to={`/feed/connects/available?${new URLSearchParams({ meal: shownMeal || "", ...(day ? { day } : {}) }).toString()}`} style={{ ...styles.seeAll, color: tint.color }} data-testid="whos-available-all">More ›</Link>
          ) : null}
        </div>
        {wa.people.length ? (
          <div style={styles.grid} className="wa-grid">
            {wa.people.slice(0, SHOWN).map((p) => <AvailableCard key={p.user_id} p={p} tint={tint} />)}
          </div>
        ) : (
          <p style={styles.empty} data-testid="whos-available-empty">{EMPTY_AVAILABLE}</p>
        )}
      </section>

      <section style={styles.eating} data-testid="connects-open-plans">
        <div style={styles.panelHead}>
          <div style={styles.panelTitleRow}>
            {/* The count sits inline right after "Eating", so when the title wraps it stays with that word, not next to More. */}
            <h2 style={styles.eatTitle}>
              What Your Connects Are Eating
              {eatingCount > 0 ? <span style={{ marginLeft: 8, verticalAlign: "middle", display: "inline-block" }}><span style={{ ...styles.count, background: tint.color }} data-testid="connects-open-plans-count" aria-label={`${eatingCount} from your Connects`}>{eatingCount}</span></span> : null}
            </h2>
          </div>
          <Link to={`/feed/connects/eating?${new URLSearchParams({ meal: shownMeal || "", ...(day ? { day } : {}) }).toString()}`} style={{ ...styles.seeAll, color: tint.color }} data-testid="connects-open-plans-all">More ›</Link>
        </div>
        {eating.length || posts.length ? (
          <>
          {eating.map((p) => (
            <div key={`${p.source}:${p.ref}`} style={styles.eatRow} data-testid={`open-plan-${p.ref}`}>
              <DinerAvatar userId={p.organizer?.user_id} avatarUrl={p.organizer?.avatar_url} displayName={p.organizer?.name || "A Connect"} size={44} />
              <Link to={`/account/social-plans`} style={styles.eatText}>
                <span style={styles.eatLine}>{planLine(p)}</span>
                <span style={styles.muted}>{[mealOf(mealKeyOfTime(p.time) || shownMeal).label, p.date === data.days?.[0]?.date ? "Today" : p.date].filter(Boolean).join(" · ")}</span>
              </Link>
              {/* Join / Ask to Join: the existing plan button, so the existing participation rules apply. */}
              <span style={styles.eatAction} data-testid={`open-plan-${p.ref}-action`}>
                <SocialPlanActionButton plan={{ source: p.source, ref: p.ref, action: p.action, href: "/account/social-plans" }} testId={`open-plan-join-${p.ref}`} />
              </span>
            </div>
          ))}
          {posts.map((p) => <EatingPostRow key={p.id} post={p} />)}
          </>
        ) : (
          <p style={styles.muted} data-testid="connects-open-plans-empty">{`No ${mealOf(shownMeal).label.toLowerCase()} plans from your Connects ${day ? "that day" : "today"} yet.`}</p>
        )}
      </section>

      {/* Plan 88 Phase 1 (Andre 2026-12-21): under the dining sections; the whole section is gone when there's nobody. */}
      {known.people?.length || known.undo ? (
        <section style={styles.eating} data-testid="connects-pymk">
          <div style={styles.panelHead}>
            <h2 style={styles.eatTitle}>People You May Know</h2>
            {known.hasMore ? <Link to="/feed/connects/may-know" style={{ ...styles.seeAll, color: tint.color }} data-testid="connects-pymk-all">See All ›</Link> : null}
          </div>
          <PeopleYouMayKnowList state={known} color={tint.color} />
        </section>
      ) : null}

      {/* R-027 addendum: always shown, last; no non-Connect cards here. Carries this day + meal. */}
      <Link to={`/feed/connects/meet-new?${new URLSearchParams({ meal: shownMeal || "", ...(day ? { day } : {}) }).toString()}`} style={styles.meetRow} data-testid="connects-meet-new">
        <span style={{ fontSize: 24 }} aria-hidden>🧑‍🤝‍🧑</span>
        <span style={styles.eatText}>
          <span style={styles.eatLine}>Meet Someone New</span>
          <span style={styles.muted}>Discover new people to eat with.</span>
        </span>
        <span style={styles.muted} aria-hidden>›</span>
      </Link>
    </div>
  );
}

