/**
 * Connects, the app's Connects page (menuply-mobile src/app/connects/index.tsx; Andre 2026-10-30: its
 * own page, from the Connects box on Profile). Top to bottom (Andre 2026-11-01: the Connects you
 * have matter more than pending ones):
 *   1. What you can do now (ConnectsNowSection): asks to join, Who's Available, Social Plans.
 *   2. Connect Summary (was Your Connects): everyone, color-coded by vibe (same colors as Who's
 *      Available) with Invite; everyone with nothing on underneath in "No activities planned".
 *   3. Pending Connects: requests to you (Accept / Decline) and from you (Cancel) + Find Connects.
 * Route: /feed/connects (/account/connections redirects here).
 */
import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import InviteToEatIcon from "../../../components/icons/InviteToEatIcon.jsx";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import { getCurrentVibeEntry } from "../../../lib/currentVibeDisplay.js";
import { acceptConnection, declineConnection, listConnections, removeConnection } from "../../../lib/consumerApi.js";
import { FEED_SHELL_LOGIN_PATH } from "../../../lib/feedShellLinks.js";
import { useFeedShellDesktop } from "../../../lib/useFeedShellDesktop.js";
import ConnectsNowSection from "../myMenuply/ConnectsNowSection.jsx";
import OnTheWayActions from "../../../components/social/OnTheWayActions.jsx";
import { parseOnTheWay, PLUM } from "../../../lib/onTheWay.js";
import OtwText from "../../../components/social/OtwText.jsx";

// App tokens (menuply-mobile src/theme/tokens.ts).
const C = {
  accent: "#0f7a24",
  text: "#111613",
  muted: "#5c665f",
  border: "#e1e6e1",
  surface: "#f5f7f4",
  background: "#ffffff",
  danger: "#b42318",
};

// The default vibe says nothing about them (app connects.ts QUIET_VIBES).
const QUIET_VIBES = new Set(["not_sure_today", "open_for_suggestions", "im_good"]);

function peerName(p) {
  const full = [p?.first_name, p?.last_name].filter(Boolean).join(" ").trim();
  return String(p?.display_name || "").trim() || full || "Menuply diner";
}

// One color per vibe, same as Who's Available (app src/features/social/vibeColors.ts).
const VIBE_COLORS = {
  open_for_lunch: "#D97706",
  open_for_dinner: "#4F46E5",
  hungry: "#DC2626",
  coffee: "#92400E",
  join_me: "#16A34A",
  feeling_social: "#BE185D",
  custom: "#0E7490",
  treat_me: "#C2410C",
  my_treat: "#0F766E",
  up_for: "#16A34A",
  on_the_way: PLUM.fill,
};
const VIBE_EMOJI = {
  open_for_lunch: "🥪",
  open_for_dinner: "🍽️",
  hungry: "🤤",
  coffee: "☕",
  join_me: "👋",
  feeling_social: "✨",
  custom: "💬",
  treat_me: "😋",
  my_treat: "🙌",
  up_for: "🙋",
  on_the_way: "🚶",
};
// 2026-11-30 (Andre, app parity): every current vibe shows at the top; only "stepped away" ones sit
// with No activities planned, in gray.
const STEPPED_AWAY = new Set(["me_time", "eating_at_home", "paused"]);
/** Labels like "😋 Treat me" or "Wild Card 🃏" already carry their emoji. */
const hasEmoji = (label) => /[\u2190-\u2BFF]|\p{Extended_Pictographic}/u.test(label);

/** A vibe that says something, or null (app src/api/connects.ts parseVibeMeta). */
function parseVibe(p, now) {
  const value = String(p?.current_vibe || "").trim();
  const meta = p?.current_vibe_meta || {};
  const label = String(meta.label || "").trim();
  const social = meta.feeling_social === true;
  const active = meta.availability?.active_vibe || null;
  const activeLabel = String(active?.label || "").trim();
  const until = active?.until || null;
  // 🚶 On the Way (plan 85): its restaurant, and Ask to join when I may.
  if (activeLabel && active.kind === "on_the_way") return { value: "on_the_way", label: activeLabel, expiresAt: until, run: parseOnTheWay(active.on_the_way) };
  if (activeLabel && ["custom", "treat_me", "my_treat"].includes(active.kind)) return { value: active.kind, label: activeLabel, expiresAt: until };
  // Plain "Available" says nothing about them (never a consumer-facing label).
  const plain = meta.available === true && meta.availability?.hungry !== true;
  const upFor = String(meta.up_for_today?.label || "").trim();
  // 2026-12-14 (Andre): the meal's timer doesn't run before the meal starts.
  const running = Date.parse(meta.up_for_today?.starts_at) <= now;
  if (upFor && !social && plain) return { value: "up_for", label: upFor, expiresAt: running ? meta.up_for_today?.ends_at || null : null };
  if (social && plain) return { value: "feeling_social", label: "Feeling Social", expiresAt: active?.kind === "feeling_social" ? until : null };
  const shown = label || String(getCurrentVibeEntry(value)?.label || "").trim();
  if (!value || !shown || QUIET_VIBES.has(value) || plain) return null;
  const expiresAt = meta.expires_at || (active?.kind === "hungry" ? until : null);
  // 2026-11-30: a Hungry diner arrives with current_vibe = their first meal ("open_for_breakfast"),
  // so the key comes from the right-now vibe, for its color and emoji.
  return { value: active?.kind === "hungry" ? "hungry" : value, label: social ? `${shown} · Feeling Social` : shown, expiresAt };
}

/** The vibe with its time left, or null once it has run out. */
function liveVibe(p, now) {
  const v = parseVibe(p, now);
  if (!v) return null;
  const ms = v.expiresAt ? new Date(v.expiresAt).getTime() - now : null;
  if (ms != null && ms <= 0) return null;
  if (ms == null || !Number.isFinite(ms)) return { ...v, left: null };
  const mins = Math.ceil(ms / 60000);
  const h = Math.floor(mins / 60);
  return { ...v, left: h ? `${h} h ${mins % 60} m` : `${mins} m` };
}

function activeVibe(p, now) {
  const v = liveVibe(p, now);
  return v && !STEPPED_AWAY.has(v.value) ? v : null;
}

export default function FeedConnectsPage() {
  const { isAuthenticated, loading: authLoading } = useConsumer();
  const isDesktop = useFeedShellDesktop();
  const [lists, setLists] = useState(null);
  const [error, setError] = useState("");
  // Clock for vibes' time left, read when the list loads (render stays pure).
  const [now, setNow] = useState(0);
  const [cancelling, setCancelling] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    listConnections()
      .then((l) => {
        if (!alive) return;
        setNow(Date.now());
        setLists({ accepted: l?.accepted || [], incoming: l?.pending_incoming || [], outgoing: l?.pending_outgoing || [] });
      })
      .catch((err) => alive && setError(err?.message || "Couldn’t load your Connects."));
    return () => {
      alive = false;
    };
  }, [isAuthenticated]);

  // Whoever has something on first (Andre 2026-11-01), then by name.
  const accepted = [...(lists?.accepted || [])].sort(
    (a, b) => Number(Boolean(activeVibe(b.peer, now))) - Number(Boolean(activeVibe(a.peer, now))) || peerName(a.peer).localeCompare(peerName(b.peer))
  );
  // Who has something on, in their colors; then everyone else under "No activities planned".
  const active = accepted.filter((c) => activeVibe(c.peer, now));
  const idle = accepted.filter((c) => !activeVibe(c.peer, now));
  const vibingCount = active.length;
  const personRow = (c) => {
    const vibe = activeVibe(c.peer, now);
    const color = vibe ? VIBE_COLORS[vibe.value] || C.accent : null;
    const emoji = vibe && !hasEmoji(vibe.label) ? VIBE_EMOJI[vibe.value] || "✨" : null;
    const gray = vibe ? null : liveVibe(c.peer, now);
    const quiet = gray ? [gray.label, gray.left ? `${gray.left} left` : null].filter(Boolean).join(" · ") : null;
    const href = `/account/connections/${encodeURIComponent(String(c.peer?.id))}`;
    const foods = (c.peer?.favorite_foods || []).map((f) => f?.label).filter(Boolean).slice(0, 2);
    // Their vibe as a speech bubble (Andre 2026-11-30), not a pill. 2026-12-05: On the Way names its
    // restaurant as a link, so that bubble sits below the row's own link (links can't nest).
    const bubble = vibe ? (
      <span style={{ ...styles.bubble, background: `${color}14`, borderColor: `${color}40` }} data-testid={`connect-${c.peer?.id}-vibe`}>
        {emoji && !vibe.run ? (
          <span style={styles.bubbleEmoji} aria-hidden>
            {emoji}
          </span>
        ) : null}
        <span style={styles.bubbleText} data-testid={`connect-${c.peer?.id}-line`}>
          <span style={{ fontWeight: 700, color, fontStyle: vibe.value === "custom" ? "italic" : "normal" }}>
            {vibe.run ? <OtwText run={vibe.run} /> : vibe.value === "custom" ? `“${vibe.label}”` : vibe.label}
          </span>
          {vibe.left ? <span style={{ color: C.muted, whiteSpace: "nowrap" }}>{`  ·  ${vibe.left} left`}</span> : null}
        </span>
      </span>
    ) : null;
    return (
      <Fragment key={c.id}>
      <div
        style={{ ...styles.row, ...(color ? { borderLeftColor: color, background: `${color}0D` } : null) }}
        data-testid={`connect-${c.peer?.id}`}
      >
        <Link to={href} style={styles.rowLink}>
          <span style={{ ...styles.ring, borderColor: color || "transparent" }}>
            <DinerAvatar avatarUrl={c.peer?.avatar_url} avatarMotionUrl={c.peer?.avatar_motion_url} displayName={peerName(c.peer)} size={44} />
          </span>
          <span style={styles.rowText}>
            <span style={styles.name}>{peerName(c.peer)}</span>
            {vibe?.run ? null : vibe ? (
              bubble
            ) : quiet ? (
              <span style={styles.muted} data-testid={`connect-${c.peer?.id}-line`}>
                {quiet}
              </span>
            ) : null}
            {foods.length ? <span style={styles.muted}>{`Loves ${foods.join(" · ")}`}</span> : null}
          </span>
        </Link>
        {vibe && !vibe.run?.join ? (
          // Invite opens their profile, which suggests places from both of your lists.
          <Link to={href} style={styles.invite} aria-label={`Invite ${peerName(c.peer)}`} data-testid={`connect-${c.peer?.id}-invite`}>
            <InviteToEatIcon size={15} />
            Invite
          </Link>
        ) : (
          <span style={styles.muted}>›</span>
        )}
      </div>
      {vibe?.run ? (
        <div style={{ padding: "0 12px 4px 68px" }}>
          {bubble}
          <OnTheWayActions run={vibe.run} />
        </div>
      ) : null}
      </Fragment>
    );
  };
  const pendingCount = (lists?.incoming.length || 0) + (lists?.outgoing.length || 0);
  const settle = async (c, act, accept = false) => {
    setCancelling(c.id);
    try {
      await act(c.id);
      setLists((l) =>
        l
          ? {
              accepted: accept ? [...l.accepted, c] : l.accepted,
              incoming: l.incoming.filter((o) => o.id !== c.id),
              outgoing: l.outgoing.filter((o) => o.id !== c.id),
            }
          : l
      );
    } catch {
      /* stays in the list; they can try again */
    } finally {
      setCancelling(null);
    }
  };
  return (
    <div
      style={{
        ...styles.page,
        // Clear the fixed Feed mobile header, as the Profile does.
        paddingTop: isDesktop ? 16 : "max(56px, calc(env(safe-area-inset-top, 0px) + 52px))",
      }}
      data-testid="feed-connects-page"
    >
      <h1 style={styles.title}>Connects</h1>
      {authLoading ? (
        <p style={styles.muted}>Loading…</p>
      ) : !isAuthenticated ? (
        <p style={styles.muted}>
          <Link to={FEED_SHELL_LOGIN_PATH} style={styles.link}>
            Sign in
          </Link>{" "}
          to see your Connects.
        </p>
      ) : (
        <>
          <ConnectsNowSection onPage />
          {error ? (
            <p style={styles.error} role="alert">
              {error}
            </p>
          ) : !lists ? (
            <p style={styles.muted}>Loading…</p>
          ) : (
            <>
              <section style={styles.card} data-testid="connects-list">
                <div style={styles.head}>
                  <h2 style={styles.heading}>Connect Summary · {accepted.length}</h2>
                  {/* Never "available" (Andre 2026-11-19): that's the passive pool, not a vibe. */}
                  {vibingCount ? <span style={styles.availableNote}>{`${vibingCount} with a vibe on`}</span> : null}
                </div>
                {accepted.length ? (
                  <>
                    {active.map(personRow)}
                    {idle.length ? (
                      <div style={styles.idle} data-testid="connects-idle">
                        <span style={styles.groupTitle}>{`No activities planned · ${idle.length}`}</span>
                        {idle.map(personRow)}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p style={styles.muted} data-testid="connects-empty">
                    No Connects yet. Share My Profile on your Profile so friends can connect.
                  </p>
                )}
              </section>

              {/* Pending Connects (Andre 2026-11-01): to you, from you, and Find Connects in one box. */}
              <section style={styles.card} data-testid="connects-pending">
                <div style={styles.head}>
                  <h2 style={styles.heading}>{`Pending Connects${pendingCount ? ` · ${pendingCount}` : ""}`}</h2>
                  <Link to="/account/find-diners" style={styles.find} data-testid="profile-find-diners">
                    Find Connects
                  </Link>
                </div>
                {lists.incoming.length ? <span style={styles.groupTitle}>Want to connect with you</span> : null}
                {lists.incoming.map((c) => (
                  <div key={c.id} style={styles.row} data-testid={`connects-request-${c.id}`}>
                    <Link to={`/diners/${encodeURIComponent(String(c.peer?.id))}`} style={styles.rowLink}>
                      <DinerAvatar avatarUrl={c.peer?.avatar_url} avatarMotionUrl={c.peer?.avatar_motion_url} displayName={peerName(c.peer)} size={40} />
                      <span style={styles.rowText}>
                        <span style={styles.name}>{peerName(c.peer)}</span>
                        <span style={styles.muted}>Wants to connect</span>
                      </span>
                    </Link>
                    <button type="button" style={styles.pill} disabled={cancelling === c.id} onClick={() => settle(c, declineConnection)} data-testid={`connects-request-${c.id}-decline`}>
                      Decline
                    </button>
                    <button type="button" style={styles.pillSolid} disabled={cancelling === c.id} onClick={() => settle(c, acceptConnection, true)} data-testid={`connects-request-${c.id}-accept`}>
                      Accept
                    </button>
                  </div>
                ))}
                {lists.outgoing.length ? <span style={styles.groupTitle}>Requests you sent</span> : null}
                {lists.outgoing.map((c) => (
                  <div key={c.id} style={styles.row} data-testid={`connect-sent-${c.peer?.id}`}>
                    <Link to={`/diners/${encodeURIComponent(String(c.peer?.id))}`} style={styles.rowLink}>
                      <DinerAvatar avatarUrl={c.peer?.avatar_url} avatarMotionUrl={c.peer?.avatar_motion_url} displayName={peerName(c.peer)} size={40} />
                      <span style={styles.rowText}>
                        <span style={styles.name}>{peerName(c.peer)}</span>
                        <span style={styles.muted}>Waiting for them to accept</span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      style={styles.pill}
                      disabled={cancelling === c.id}
                      aria-label={`Cancel request to ${peerName(c.peer)}`}
                      onClick={() => settle(c, removeConnection)}
                    >
                      {cancelling === c.id ? "Cancelling…" : "Cancel"}
                    </button>
                  </div>
                ))}
                {pendingCount ? null : (
                  <p style={styles.muted} data-testid="connects-pending-none">
                    No pending connect requests. Find Connects to meet people who eat like you.
                  </p>
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}

const styles = {
  page: {
    background: C.surface,
    minHeight: "100vh",
    maxWidth: 560,
    margin: "0 auto",
    padding: "16px 16px calc(var(--feed-primary-nav-h, 56px) + env(safe-area-inset-bottom, 0px) + 24px)",
    display: "flex",
    flexDirection: "column",
    gap: 16,
    boxSizing: "border-box",
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
    color: C.text,
  },
  title: { margin: 0, fontSize: 24, lineHeight: "30px", fontWeight: 700, color: C.text },
  section: { display: "flex", flexDirection: "column", gap: 8 },
  card: { display: "flex", flexDirection: "column", gap: 8, background: C.background, borderRadius: 16, padding: 16 },
  head: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 },
  availableNote: { fontSize: 13, fontWeight: 700, color: C.accent },
  idle: { display: "flex", flexDirection: "column", gap: 8, paddingTop: 4 },
  groupTitle: { fontSize: 12, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 0.4, marginTop: 4 },
  ring: { display: "inline-flex", borderRadius: 999, border: "2px solid transparent", padding: 2, flexShrink: 0 },
  // Square top-left corner: reads as a speech bubble from the name above.
  bubble: { alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6, maxWidth: "100%", marginTop: 2, padding: "5px 9px", borderRadius: "3px 12px 12px 12px", borderWidth: 1, borderStyle: "solid", fontSize: 13 },
  bubbleEmoji: { fontSize: 15, lineHeight: "19px", flexShrink: 0 },
  bubbleText: { minWidth: 0, overflowWrap: "break-word" },
  invite: { flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 0", color: C.accent, fontSize: 13, fontWeight: 700, textDecoration: "none" },
  find: { flexShrink: 0, borderRadius: 999, padding: "6px 14px", background: "transparent", color: "#0f7a24", fontSize: 13, fontWeight: 700, textDecoration: "none" },
  pillSolid: { flexShrink: 0, borderRadius: 999, border: "none", background: "transparent", padding: "6px 14px", fontSize: 13, fontWeight: 700, color: "#0f7a24", cursor: "pointer" },
  heading: { margin: 0, fontSize: 18, lineHeight: "24px", fontWeight: 700, color: C.text },
  row: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    background: C.background,
    borderRadius: 12,
    border: `1px solid ${C.border}`,
    borderLeft: `4px solid ${C.border}`,
    padding: 12,
    color: C.text,
    textDecoration: "none",
  },
  rowLink: { flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, color: C.text, textDecoration: "none" },
  pill: { flexShrink: 0, borderRadius: 999, border: `1px solid ${C.border}`, background: "transparent", padding: "6px 14px", fontSize: 13, fontWeight: 700, color: C.text, cursor: "pointer" },
  rowText: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 },
  name: { fontSize: 16, fontWeight: 700, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  vibe: { fontSize: 13, color: C.accent },
  muted: { margin: 0, fontSize: 13, color: C.muted },
  link: { color: C.accent, fontWeight: 700 },
  error: { margin: 0, fontSize: 15, color: C.danger },
};
