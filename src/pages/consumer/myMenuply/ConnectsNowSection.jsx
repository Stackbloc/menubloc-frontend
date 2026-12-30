/**
 * My Menuply → Connects, things to do (Andre approved 2026-10-28, menuply-mobile docs/15, Phase C).
 * Same section as the app's Profile: only rows with a button; empty groups hidden.
 *   Pending connect requests — Accept / Decline right here; always shown, with a line when there are
 *     none, so diners know where requests land (Andre 2026-10-30)
 *   Needs your answer — "Ask to Join" on my plans → Respond → Accept / Dismiss (Phase B)
 *   Who's Available (was Right now, Andre 2026-10-31) — Connects in colored groups Lunch · Dinner ·
 *     Hungry · Coffee · Join Me (same as the app); live Join Me → Join; live vibe → Invite (Invite to Eat)
 *   Social Plans (was Coming up, Andre 2026-11-01) — Connects' plans I can see, Wish List / Fav
 *     matches first → Join · Ask to Join · Requested ✓ · Going ✓ (SocialPlanActionButton). Click a
 *     plan → everyone going, organizer first (same as the app).
 * GET /api/consumer/social-plans/connects. Owner view only; quiet if it can't load.
 * Andre 2026-10-30: lives at the top of the Connects page (`onPage`: no heading or All Connects link,
 * the list is right below), reached from the Connects pill on Profile.
 */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { acceptConnection, answerSocialPlanJoinRequest, declineConnection, getConnectsNow } from "../../../lib/consumerApi.js";
import SocialPlanActionButton from "./SocialPlanActionButton.jsx";
import PlanTag from "./PlanTag.jsx";
import * as s from "./myMenuplyStyles.js";
import DinerLink from "../../../components/social/DinerLink.jsx";

const SHOWN = 4;

// Who's Available groups, in order (same keys and colors as the app). Two vibes = two groups.
const AVAILABLE_GROUPS = [
  { key: "open_for_lunch", label: "Lunch", color: "#D97706" },
  { key: "open_for_dinner", label: "Dinner", color: "#4F46E5" },
  { key: "hungry", label: "Hungry", color: "#DC2626" },
  { key: "coffee", label: "Coffee", color: "#92400E" },
  { key: "join_me", label: "Join Me", color: "#16A34A" },
];
const OTHER_GROUP = { key: "other", label: "Available", color: "#16A34A" };

export function groupAvailable(rows) {
  const by = new Map();
  const add = (k, r) => by.set(k, [...(by.get(k) || []), r]);
  for (const r of rows || []) {
    if (r.type === "join_me") add("join_me", r);
    else {
      const values = Array.isArray(r.vibe?.values) ? r.vibe.values : [r.vibe?.value];
      const known = values.filter((v) => AVAILABLE_GROUPS.some((g) => g.key === v));
      if (known.length) known.forEach((v) => add(v, r));
      else add("other", r);
    }
  }
  return [...AVAILABLE_GROUPS, OTHER_GROUP].filter((g) => by.has(g.key)).map((g) => ({ group: g, rows: by.get(g.key) }));
}

function timeLeft(expiresAt, now) {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - now;
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const mins = Math.ceil(ms / 60000);
  const h = Math.floor(mins / 60);
  return h ? `${h} h ${mins % 60} m` : `${mins} m`;
}

function planWhen(p) {
  if (!p?.date) return "Day not set";
  const day = new Date(`${p.date}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  if (!p.time) return day;
  const [h, m] = p.time.split(":").map(Number);
  return `${day} · ${new Date(2000, 0, 1, h, m).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

// 2026-11-30 (Andre): a join ask suggests neither answer: "Respond", then the choices.
// 2026-12-30 (Andre): Accept / Dismiss. Dismiss is private: the asker is told nothing.
function AskAnswer({ onAnswer }) {
  const [responding, setResponding] = useState(false);
  const plain = { background: "transparent", border: "none", cursor: "pointer", padding: "6px 8px", fontSize: 13, flexShrink: 0 };
  if (!responding) {
    return (
      <button type="button" style={{ ...plain, color: s.GREEN, fontWeight: 800 }} onClick={() => setResponding(true)}>
        Respond
      </button>
    );
  }
  return (
    <>
      <button type="button" style={{ ...plain, color: "#64748b" }} onClick={() => onAnswer(false)}>
        Dismiss
      </button>
      <button type="button" style={{ ...plain, color: s.GREEN, fontWeight: 800 }} onClick={() => onAnswer(true)}>
        Accept
      </button>
    </>
  );
}

export default function ConnectsNowSection({ onPage = false }) {
  const [data, setData] = useState(null);
  const [now, setNow] = useState(0);
  const [answered, setAnswered] = useState(() => new Set());
  // The plan whose people are showing (one at a time).
  const [openKey, setOpenKey] = useState(null);

  useEffect(() => {
    let alive = true;
    getConnectsNow()
      .then((d) => {
        if (!alive) return;
        setNow(Date.now());
        setData(d);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!data) return null;
  const open = (data.needs_answer || []).filter((a) => !answered.has(a.key));
  const connectRequests = open.filter((a) => a.type === "connect_request");
  const asks = open.filter((a) => a.type === "join_request");
  const answer = async (a, approve) => {
    try {
      if (a.type === "connect_request") {
        await (approve ? acceptConnection : declineConnection)(a.connection_id);
      } else {
        await answerSocialPlanJoinRequest(a.request_id, approve);
      }
      setAnswered((prev) => new Set(prev).add(a.key));
      if (a.type === "connect_request" && approve) {
        setData((d) => (d ? { ...d, connection_count: (d.connection_count || 0) + 1 } : d));
      }
    } catch {
      /* stays in the list; they can try again */
    }
  };
  // A vibe can run out between the server answering and the page showing.
  const rightNow = (data.right_now || []).filter(
    (r) => r.type !== "vibe" || !r.vibe?.expires_at || timeLeft(r.vibe.expires_at, now)
  );
  const comingUp = data.coming_up || [];
  const nothing = (onPage || !connectRequests.length) && !asks.length && !rightNow.length && !comingUp.length;

  return (
    <section style={s.section} data-testid="connects-now">
      <div style={styles.card}>
        {onPage ? null : <h2 style={styles.heading}>Connects</h2>}

        {/* On the Connects page, pending requests + Find Connects are their own box under Connect
            Summary (Andre 2026-11-01: the Connects you have matter more than pending ones). */}
        {onPage ? null : (
        <Group title="Pending connect requests" testId="connects-pending-requests">
          {connectRequests.length ? null : (
            <p style={s.muted} data-testid="connects-pending-none">
              No pending connect requests.
            </p>
          )}
          {connectRequests.map((a) => (
            <div key={a.key} style={styles.row} data-testid={`connects-request-${a.connection_id}`}>
              <DinerLink userId={a.peer?.id} name={a.peer?.name}><Avatar peer={a.peer} /></DinerLink>
              <div style={styles.text}>
                <strong style={styles.name}>{a.peer?.name || "A diner"}</strong>
                <span style={styles.line}>Wants to connect</span>
              </div>
              <button
                type="button"
                style={{ ...styles.buttonQuiet, border: "none", cursor: "pointer" }}
                onClick={() => answer(a, false)}
                data-testid={`connects-request-${a.connection_id}-decline`}
              >
                Decline
              </button>
              <button
                type="button"
                style={{ ...styles.button, border: "none", cursor: "pointer" }}
                onClick={() => answer(a, true)}
                data-testid={`connects-request-${a.connection_id}-accept`}
              >
                Accept
              </button>
            </div>
          ))}
        </Group>
        )}

        {asks.length ? (
          <Group title="Needs your answer" testId="connects-needs-answer">
            {asks.map((a) => (
              <div key={a.key} style={styles.row} data-testid={`connects-row-${a.key}`}>
                <DinerLink userId={a.peer?.id} name={a.peer?.name}><Avatar peer={a.peer} /></DinerLink>
                <div style={styles.text}>
                  <strong style={styles.name}>{a.peer?.name || "A diner"}</strong>
                  <span style={styles.line}>
                    {`Wants to join · ${a.plan_title}${a.message ? ` · “${a.message}”` : ""}`}
                  </span>
                </div>
                <AskAnswer onAnswer={(approve) => answer(a, approve)} />
              </div>
            ))}
          </Group>
        ) : null}

        {rightNow.length ? (
          <Group title="Who's Available" testId="connects-available">
            {groupAvailable(rightNow).map(({ group, rows }) => (
              <div key={group.key} style={styles.availableGroup} data-testid={`connects-available-${group.key}`}>
                <span style={{ ...styles.availableChip, color: group.color, background: `${group.color}1F` }}>
                  <span style={{ ...styles.availableDot, background: group.color }} aria-hidden />
                  {group.label}
                  <span style={styles.availableCount}>{rows.length}</span>
                </span>
                {rows.map((r) => {
                  const left = r.type === "vibe" ? timeLeft(r.vibe?.expires_at, now) : null;
                  return r.type === "join_me" ? (
                    <Row key={r.key} peer={r.peer} line={r.place?.name || r.title} to={r.href} button="Join" testId={`${group.key}-${r.key}`} />
                  ) : (
                    <Row
                      key={r.key}
                      peer={r.peer}
                      // Under its colored group the group names the vibe; the line is the time left.
                      line={group.key === "other" ? [r.vibe?.label, left ? `${left} left` : null].filter(Boolean).join(" · ") : left ? `${left} left` : "Today"}
                      to="/account/invite-to-eat"
                      button="Invite"
                      testId={`${group.key}-${r.key}`}
                    />
                  );
                })}
              </div>
            ))}
          </Group>
        ) : null}

        {comingUp.length ? (
          <Group title="Social Plans" testId="connects-coming-up">
            {comingUp.slice(0, SHOWN).map((p) => (
              <div key={p.key} style={styles.planWrap}>
              <div style={styles.row} data-testid={`connects-plan-${p.key}`}>
                <button
                  type="button"
                  style={styles.planOpen}
                  aria-expanded={openKey === p.key}
                  aria-label={`${p.title}, see who's going`}
                  onClick={() => setOpenKey((k) => (k === p.key ? null : p.key))}
                  data-testid={`connects-plan-${p.key}-open`}
                >
                <div style={styles.text}>
                  <span style={styles.when}>
                    <PlanTag plan={p} />
                    {planWhen(p)}
                  </span>
                  <strong style={styles.name}>
                    {p.peer?.name ? `${p.peer.name}: ` : ""}
                    {p.title}
                  </strong>
                  <span style={styles.muted}>
                    {[
                      p.place?.name && p.place.name !== p.title ? p.place.name : null,
                      p.going_count > 1 ? `${p.going_count} going` : null,
                      p.match === "wish_list" ? "On your Wish List" : p.match === "fav" ? "One of your Favs" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
                </button>
                <SocialPlanActionButton plan={p} testId={`connects-plan-${p.key}-action`} />
              </div>
              {openKey === p.key ? <PlanPeople plan={p} /> : null}
              </div>
            ))}
          </Group>
        ) : null}

        {nothing ? (
          <p style={s.muted} data-testid="connects-quiet">
            {data.connection_count ? "Nothing going on with your Connects right now." : "No Connects yet."}
          </p>
        ) : null}

        <div style={styles.footer}>
          {onPage ? null : (
            <Link to="/feed/connects" style={styles.all}>
              All Connects{data.connection_count ? ` · ${data.connection_count}` : ""} ›
            </Link>
          )}
          {/* Where diners meet new people (Andre 2026-10-30): visible, not behind All Connects. */}
          {onPage ? null : (
            <Link to="/account/find-diners" style={styles.find} data-testid="profile-find-diners">
              Find Connects
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

/** Who's going (Andre 2026-11-01): organizer first; a Connect opens their page, anyone else theirs. */
export function PlanPeople({ plan: p }) {
  const people = Array.isArray(p.attendees) ? p.attendees : null;
  const guests = Number(p.guest_count) || 0;
  const going = people ? people.length + guests : p.going_count;
  return (
    <div style={styles.people} data-testid={`connects-plan-${p.key}-people`}>
      <span style={styles.groupTitle}>{going != null ? `${going} going` : "Going"}</span>
      {(people || []).map((a, i) => {
        const href = a.is_you || a.id == null ? null : a.is_connect ? `/account/connections/${a.id}` : `/diners/${a.id}`;
        const body = (
          <>
            <Avatar peer={a} />
            <span style={styles.text}>
              <strong style={styles.name}>{a.name || "A diner"}</strong>
              <span style={s.muted}>{a.role === "organizer" ? "Organizer" : a.is_connect ? "Going · your Connect" : "Going"}</span>
            </span>
          </>
        );
        return href ? (
          <Link key={`${a.id}-${i}`} to={href} style={{ ...styles.row, color: "inherit", textDecoration: "none" }}>
            {body}
          </Link>
        ) : (
          <div key={`${a.id ?? "hidden"}-${i}`} style={styles.row}>
            {body}
          </div>
        );
      })}
      {guests ? <span style={s.muted}>{`+ ${guests} ${guests === 1 ? "guest" : "guests"}`}</span> : null}
    </div>
  );
}

function Group({ title, testId, children }) {
  return (
    <div style={styles.group} data-testid={testId}>
      <span style={styles.groupTitle}>{title}</span>
      {children}
    </div>
  );
}

function Avatar({ peer }) {
  return peer?.avatar_url ? (
    <img src={peer.avatar_url} alt="" style={styles.avatar} />
  ) : (
    <span style={{ ...styles.avatar, ...styles.initial }} aria-hidden>
      {String(peer?.name || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

function Row({ peer, line, to, button, testId }) {
  return (
    <div style={styles.row} data-testid={`connects-row-${testId}`}>
      <DinerLink userId={peer?.id} name={peer?.name}><Avatar peer={peer} /></DinerLink>
      <div style={styles.text}>
        <strong style={styles.name}>{peer?.name || "A diner"}</strong>
        <span style={styles.line}>{line}</span>
      </div>
      {to ? (
        <Link to={to} style={styles.button}>
          {button}
        </Link>
      ) : null}
    </div>
  );
}

const styles = {
  card: {
    background: "#fff",
    border: "1px solid #d1fae5",
    borderRadius: 16,
    padding: 14,
    display: "grid",
    gap: 12,
  },
  heading: { margin: 0, fontSize: 18, fontWeight: 800, color: "#0f172a" },
  group: { display: "grid", gap: 6 },
  groupTitle: { fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: 0.4 },
  availableGroup: { display: "grid", gap: 4 },
  availableChip: {
    justifySelf: "start",
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    padding: "3px 10px",
    marginTop: 4,
    fontSize: 13,
    fontWeight: 700,
  },
  availableDot: { width: 8, height: 8, borderRadius: 4 },
  availableCount: { fontSize: 12, opacity: 0.8 },
  row: { display: "flex", alignItems: "center", gap: 10 },
  planWrap: { display: "grid", gap: 6 },
  planOpen: { flex: 1, minWidth: 0, display: "flex", padding: 0, border: "none", background: "transparent", textAlign: "left", cursor: "pointer", font: "inherit" },
  people: { display: "grid", gap: 6, padding: "8px 10px", borderRadius: 12, background: "#f0fdf4" },
  avatar: { width: 36, height: 36, borderRadius: 18, objectFit: "cover", flexShrink: 0 },
  initial: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#dcfce7",
    color: s.GREEN,
    fontWeight: 800,
  },
  text: { flex: 1, minWidth: 0, display: "grid", gap: 1 },
  name: { fontSize: 15, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  line: { fontSize: 13, color: s.GREEN_BRIGHT },
  when: { fontSize: 12, fontWeight: 700, color: s.GREEN_BRIGHT },
  muted: { fontSize: 13, color: "#64748b" },
  button: {
    padding: "6px 14px",
    borderRadius: 999,
    background: s.GREEN_BRIGHT,
    color: "#fff",
    fontWeight: 700,
    fontSize: 13,
    textDecoration: "none",
    flexShrink: 0,
  },
  buttonQuiet: {
    padding: "6px 14px",
    borderRadius: 999,
    background: "#f5f7f4",
    color: s.GREEN,
    fontWeight: 700,
    fontSize: 13,
    textDecoration: "none",
    flexShrink: 0, border: "1px solid #e1e6e1" },
  footer: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 },
  find: { background: "transparent", color: "#0f7a24", borderRadius: 999, padding: "8px 14px", fontSize: 13, fontWeight: 700, textDecoration: "none" },
  all: { fontSize: 13, fontWeight: 700, color: s.GREEN_BRIGHT, textDecoration: "none" },
};
