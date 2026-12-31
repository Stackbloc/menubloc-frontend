/**
 * A Connect's profile, the same as the app's Connect screen (menuply-mobile src/app/connects/[id].tsx;
 * the app wins, Andre 2026-10-30): who they are first (photo, tagline, vibe, about, clips, Favs,
 * Wish List, what they ate), then the Social Calendar, last on purpose: people need a reason to care
 * before they look at a calendar. Empty sections hide; a diner with nothing to show gets "Still in the
 * kitchen" instead (Andre 2026-10-30). End connection / Block / Report sit at the
 * bottom, tucked away. Shown inside the Feed shell, so the header and tabs match the Profile.
 * Route: /account/connections/:peerId (?hub=1 keeps the older diner-hub page).
 * SelfConnectView is the same screen with your own data: Profile → Connect View (Andre 2026-10-30:
 * "use the app's profile screen only … simplicity rules").
 */

import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import FeedShellPage from "./feed/FeedShellPage.jsx";
import { useFeedShellDesktop } from "../../lib/useFeedShellDesktop.js";
import DinerAvatar from "../../components/social/DinerAvatar.jsx";
import { MY_MENUPLY_MONTH_IN_FOOD_PATH, MY_MENUPLY_PROFILE_PATH } from "../../lib/myMenuplyRoutes.js";
import { restaurantMenuPathFromRow } from "../../lib/canonicalUrl.js";
import {
  blockDiner,
  getDiscoverableDiner,
  getFollowedRestaurants,
  getMonthInFood,
  getPeerMonthInFood,
  getSocialCalendarSettings,
  listConnections,
  listConnectionsEating,
  listConsumerProfileMedia,
  listMyFoodActivity,
  listMySocialPlans,
  listPeerFollowedRestaurants,
  listPeerProfileMedia,
  listPeerWantToEat,
  listWantToEat,
  removeConnection,
  reportDinerAbuse,
  resolveConsumerMediaUrl,
} from "../../lib/consumerApi.js";
import { getCurrentVibeEntry } from "../../lib/currentVibeDisplay.js";
import AppIcon from "../../components/icons/AppIcon.jsx";
import { PeerPlansSection } from "./myMenuply/SocialPlanSharing.jsx";
import { wishOverlap } from "../../lib/wishOverlap.js";
import { ActionLabel, BothWant, StudentBadge } from "../../components/consumer/ProfileBits.jsx";
import ConsumerConnectionPeerPage from "./ConsumerConnectionPeerPage.jsx";
import WallProfileTile from "../../components/clusterWall/WallProfileTile.jsx";
import OnTheWayActions from "../../components/social/OnTheWayActions.jsx";
import { parseOnTheWay } from "../../lib/onTheWay.js";
import OtwText from "../../components/social/OtwText.jsx";
import { monthHasActivity } from "../../lib/monthInFoodNudge.js";

// App tokens (menuply-mobile src/theme/tokens.ts).
const C = {
  accent: "#0f7a24",
  accentSoft: "#e8f5e3",
  text: "#111613",
  muted: "#5c665f",
  border: "#e1e6e1",
  surface: "#f5f7f4",
  background: "#ffffff",
  danger: "#b42318",
};

// The default vibe says nothing about them (app connects.ts QUIET_VIBES).
const QUIET_VIBES = new Set(["not_sure_today", "open_for_suggestions", "im_good"]);

const REPORT_REASONS = [
  ["harassment", "Harassment"],
  ["spam", "Spam"],
  ["impersonation", "Impersonation"],
  ["inappropriate", "Inappropriate"],
  ["child_safety", "Child safety or sexual content involving a child"],
  ["other", "Other"],
];

function peerName(p) {
  const full = [p?.first_name, p?.last_name].filter(Boolean).join(" ").trim();
  return String(p?.display_name || "").trim() || full || "Menuply diner";
}

function liveVibe(p) {
  const value = String(p?.current_vibe || "").trim();
  // 🚶 On the Way (plan 85): its restaurant, and Ask to join when I may.
  const active = p?.current_vibe_meta?.availability?.active_vibe;
  if (active?.kind === "on_the_way" && active.label) return { label: active.label, expiresAt: active.until || null, run: parseOnTheWay(active.on_the_way) };
  const label = String(p?.current_vibe_meta?.label || getCurrentVibeEntry(value)?.label || "").trim();
  if (!value || !label || QUIET_VIBES.has(value)) return null;
  return { label, expiresAt: p?.current_vibe_meta?.expires_at || null };
}

/** "2 h 10 m" left, or null once it ran out. */
function timeLeft(expiresAt, now) {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - now;
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const mins = Math.ceil(ms / 60000);
  const h = Math.floor(mins / 60);
  return h ? `${h} h ${mins % 60} m` : `${mins} m`;
}

/** "5 m ago", "3 h ago", "2 d ago" (app connects.ts ago). */
function ago(iso, now) {
  if (!iso) return null;
  const ms = now - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return null;
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${Math.max(m, 1)} m ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`;
}

export default function ConnectProfilePage() {
  const [searchParams] = useSearchParams();
  if (searchParams.get("hub") === "1") return <ConsumerConnectionPeerPage />;
  return <ConnectProfile />;
}

function ConnectProfile() {
  const { peerId: rawPeerId } = useParams();
  const peerId = Number(rawPeerId);
  const navigate = useNavigate();
  const isDesktop = useFeedShellDesktop();
  const [connection, setConnection] = useState(null);
  const [eating, setEating] = useState(null);
  const [wishes, setWishes] = useState(null);
  const [clips, setClips] = useState(null);
  const [favs, setFavs] = useState(null);
  const [error, setError] = useState("");
  // Clock for the vibe's time left and "ago", read when the Connect loads (render stays pure).
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("harassment");
  const [reportDetails, setReportDetails] = useState("");

  useEffect(() => {
    if (!Number.isFinite(peerId) || peerId <= 0) {
      setError("This Connect could not be found.");
      return undefined;
    }
    let alive = true;
    listConnections()
      .then((l) => {
        if (!alive) return;
        const c = (l?.accepted || []).find((x) => Number(x?.peer?.id) === peerId);
        setNow(Date.now());
        if (c) setConnection(c);
        else setError("You’re not connected with this diner.");
      })
      .catch((err) => alive && setError(err?.message || "Couldn’t load this Connect."));
    listConnectionsEating(12, peerId)
      .then((r) => alive && setEating(Array.isArray(r?.items) ? r.items : []))
      .catch(() => alive && setEating([]));
    listPeerWantToEat(peerId)
      .then((r) => alive && setWishes(Array.isArray(r?.items) ? r.items : []))
      .catch(() => alive && setWishes([]));
    listPeerProfileMedia(peerId, { feed: true, wall: true })
      .then((r) => alive && setClips(Array.isArray(r?.items) ? r.items : []))
      .catch(() => alive && setClips([]));
    listPeerFollowedRestaurants(peerId)
      .then((r) => alive && setFavs(Array.isArray(r?.restaurants) ? r.restaurants : []))
      .catch(() => alive && setFavs([]));
    return () => {
      alive = false;
    };
  }, [peerId]);

  const peer = connection?.peer || null;
  const name = peer ? peerName(peer) : "Connect";

  async function endConnection() {
    if (!connection?.id || !window.confirm(`End your connection with ${name}?`)) return;
    setBusy(true);
    try {
      await removeConnection(connection.id);
      navigate(MY_MENUPLY_PROFILE_PATH, { replace: true });
    } catch (err) {
      setError(err?.message || "Couldn’t end the connection.");
      setBusy(false);
    }
  }

  async function block() {
    if (!window.confirm(`Block ${name}? You won’t see each other in Menuply and they can’t connect with you.`)) return;
    setBusy(true);
    try {
      await blockDiner(peerId);
      navigate(MY_MENUPLY_PROFILE_PATH, { replace: true });
    } catch (err) {
      setError(err?.message || "Couldn’t block this diner.");
      setBusy(false);
    }
  }

  async function report(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await reportDinerAbuse(peerId, { reason: reportReason, details: reportDetails.trim() || undefined });
      setReportOpen(false);
      setReportDetails("");
      setNotice("Thanks. Your report went to Menuply.");
    } catch (err) {
      setError(err?.message || "Couldn’t send the report.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FeedShellPage>
      <div
        style={{
          ...styles.page,
          // Clear the fixed Feed mobile header (logo + Edit View + menu), as the Profile does.
          paddingTop: isDesktop ? 16 : "max(56px, calc(env(safe-area-inset-top, 0px) + 52px))",
        }}
        data-testid="connect-profile"
      >
        <Link to={MY_MENUPLY_PROFILE_PATH} style={styles.back}>
          ‹ Profile
        </Link>
        {error ? (
          <p style={styles.error} role="alert">
            {error}
          </p>
        ) : !peer ? (
          <p style={styles.muted}>Loading…</p>
        ) : (
          <>
            <ConnectScreenBody peer={peer} name={name} eating={eating} wishes={wishes} clips={clips} favs={favs} now={now} peerId={peerId} />

            {notice ? <p style={styles.notice}>{notice}</p> : null}
            <div style={styles.safety} data-testid="connect-profile-safety">
              <button type="button" style={styles.quiet} disabled={busy} onClick={endConnection}>
                End connection
              </button>
              <span style={styles.dot}>·</span>
              <button type="button" style={styles.quiet} disabled={busy} onClick={block}>
                Block
              </button>
              <span style={styles.dot}>·</span>
              <button type="button" style={styles.quiet} disabled={busy} onClick={() => setReportOpen((v) => !v)}>
                Report
              </button>
            </div>
            {reportOpen ? (
              <form onSubmit={report} style={styles.report} data-testid="connect-profile-report">
                <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} style={styles.input}>
                  {REPORT_REASONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value.slice(0, 2000))}
                  rows={3}
                  placeholder="Anything else? (optional)"
                  style={styles.input}
                />
                <button type="submit" style={{ ...styles.pill, border: "none", cursor: "pointer" }} disabled={busy}>
                  Send report
                </button>
              </form>
            ) : null}
          </>
        )}
      </div>
    </FeedShellPage>
  );
}

const CLIPS_SHOWN = 3;
const LIST_SHOWN = 4;
const ATE_SHOWN = 3;

/**
 * A video tile is never blank (Andre 2026-11-04): the chosen or auto-made thumbnail (poster_url),
 * else the clip's own first frame (metadata-only load, muted, no playback), with ▶ on top.
 */
export function ClipVideoTile({ clip }) {
  const poster = clip?.poster_url ? resolveConsumerMediaUrl(clip.poster_url) : null;
  const [posterFailed, setPosterFailed] = useState(false);
  const src = resolveConsumerMediaUrl(clip?.media_url);
  return (
    <span style={styles.clipFrame}>
      {poster && !posterFailed ? (
        <img src={poster} alt="" style={styles.clipImg} onError={() => setPosterFailed(true)} data-testid="clip-poster" />
      ) : src ? (
        <video
          src={`${String(src).split("#")[0]}#t=0.5`}
          preload="metadata"
          muted
          playsInline
          tabIndex={-1}
          aria-hidden="true"
          style={{ ...styles.clipImg, pointerEvents: "none" }}
          data-testid="clip-first-frame"
        />
      ) : null}
      <span style={styles.playOver}>▶</span>
    </span>
  );
}

/** Three across; tap opens the clip or photo. */
function ClipGrid({ clips }) {
  const [open, setOpen] = useState(null);
  return (
    <>
      <div style={styles.clips}>
        {clips.map((c) =>
          c.source === "wall" ? (
            <span key={c.id} style={styles.clip}>
              <WallProfileTile item={c} />
            </span>
          ) : (
            <button key={c.id} type="button" style={styles.clip} aria-label={c.media_kind === "video" ? "Play clip" : "Open photo"} onClick={() => setOpen(c)} data-testid={`clip-${c.id}`}>
              {c.media_kind === "video" ? <ClipVideoTile clip={c} /> : <img src={resolveConsumerMediaUrl(c.media_url)} alt="" style={styles.clipImg} />}
            </button>
          )
        )}
      </div>
      {open ? (
        <div role="dialog" aria-modal="true" aria-label="Clip" style={styles.viewer} onClick={() => setOpen(null)}>
          {open.media_kind === "video" ? (
            <video src={resolveConsumerMediaUrl(open.media_url)} controls autoPlay style={styles.viewerMedia} onClick={(e) => e.stopPropagation()} />
          ) : (
            <img src={resolveConsumerMediaUrl(open.media_url)} alt="" style={styles.viewerMedia} />
          )}
          <button type="button" style={styles.viewerClose} onClick={() => setOpen(null)}>
            Close
          </button>
        </div>
      ) : null}
    </>
  );
}

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** " · Thu" for an invite on a later day; nothing for today (the server only sends today on). */
function pendingDayWord(date, now = new Date()) {
  const d = new Date(`${date}T12:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const days = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (days <= 0) return "";
  return days === 1 ? " · Tomorrow" : ` · ${SHORT_DAYS[d.getDay()]}`;
}

/** Shows `size` rows, with See all / Show less below them. */
function ExpandableList({ items, size, testId, render }) {
  const [all, setAll] = useState(false);
  return (
    <>
      {(all ? items : items.slice(0, size)).map(render)}
      {items.length > size ? (
        <button type="button" aria-expanded={all} style={styles.more} onClick={() => setAll((v) => !v)} data-testid={testId}>
          {all ? "Show less" : `See all ${items.length}`}
        </button>
      ) : null}
    </>
  );
}

/**
 * The app's Connect screen body. `self` = Connect View (your data, plans as a preview). Eating, wishes,
 * clips, favs and selfPlans are null while loading.
 */
export function ConnectScreenBody({ peer, name, eating, wishes, clips: clipsIn = null, favs: favsIn = null, now, peerId = null, self = false, selfPlans = null, plansNote = null }) {
  const first = name.split(" ")[0];
  const vibe = liveVibe(peer);
  const left = vibe ? timeLeft(vibe.expiresAt, now) : null;
  // Verified student badge with the date (Andre 2026-11-06), not in the tagline.
  const school = peer?.edu_verified === true ? peer.edu_institution_short || peer.edu_institution_name || null : null;
  const tagline = peer?.diner_occupation || "";
  // My Wish List, for "You both want".
  const [myWishes, setMyWishes] = useState([]);
  useEffect(() => {
    if (self) return undefined;
    let alive = true;
    listWantToEat()
      .then((r) => alive && setMyWishes(Array.isArray(r?.items) ? r.items : []))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [self]);
  const bothWant = self ? [] : wishOverlap(wishes || [], myWishes);
  const inviteTo = `/account/invite-to-eat?invitee_name=${encodeURIComponent(first)}`;
  const foods = Array.isArray(peer?.favorite_foods) ? peer.favorite_foods.map((f) => f?.label).filter(Boolean) : [];
  // "Lunch invite pending" (Andre 2026-11-16): my invites they haven't answered yet.
  const [pendingInvites, setPendingInvites] = useState([]);
  useEffect(() => {
    if (self || !peerId) return undefined;
    let alive = true;
    getDiscoverableDiner(peerId)
      .then((r) => alive && setPendingInvites(Array.isArray(r?.pending_invites) ? r.pending_invites.filter((x) => x?.date && x?.label) : []))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [self, peerId]);
  const [allClips, setAllClips] = useState(false);
  const [peerPlans, setPeerPlans] = useState(null);
  const [monthHas, setMonthHas] = useState(false);
  const clips = clipsIn || [];
  const favs = favsIn || [];
  const plans = self ? selfPlans : peerPlans;
  const loaded = eating != null && wishes != null && clipsIn != null && favsIn != null && plans != null;
  const empty =
    loaded &&
    !tagline &&
    !peer.diner_about &&
    !vibe &&
    !foods.length &&
    !favs.length &&
    !clips.length &&
    !wishes.length &&
    !eating.length &&
    !plans.length;
  const monthReportOn = peer.month_report_on_profile !== false;

  // The month-in-food link only when this month has something in it (Andre 2026-10-30).
  useEffect(() => {
    if (!monthReportOn || (!self && !peerId)) return undefined;
    let alive = true;
    (self ? getMonthInFood() : getPeerMonthInFood(peerId))
      .then((r) => alive && setMonthHas(monthHasActivity(r)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [monthReportOn, self, peerId]);
  return (
    <>
      <section style={styles.head}>
        <DinerAvatar avatarUrl={peer.avatar_url} avatarMotionUrl={peer.avatar_motion_url} displayName={name} size={88} />
        <h1 style={styles.title}>{name}</h1>
        {tagline ? (
          <p style={styles.muted} data-testid="connect-profile-tagline">
            {tagline}
          </p>
        ) : null}
        <StudentBadge school={school} verifiedAt={peer?.edu_verified_at} />
        {empty ? null : (
          <p style={vibe ? styles.vibe : styles.noVibe} data-testid="connect-profile-vibe">
            {vibe?.run ? <><OtwText run={vibe.run} />{left ? ` · ${left} left` : ""}</> : vibe ? `${vibe.label}${left ? ` · ${left} left` : ""}` : "No vibe set right now"}
          </p>
        )}
        {vibe?.run ? <OnTheWayActions run={vibe.run} menuIcon /> : null}
        {peer.diner_about ? <p style={styles.about}>{peer.diner_about}</p> : null}
        {/* Invite always (Andre 2026-11-06): icon + word, no green pill. */}
        {self ? null : <ActionLabel icon="invite" label="Invite" to={inviteTo} testId="connect-profile-invite" />}
        {pendingInvites.map((p) => (
          <p key={`${p.date}|${p.label}`} style={styles.muted} data-testid="connect-invite-pending">
            {p.label}
            {pendingDayWord(p.date)}
          </p>
        ))}
        <BothWant items={bothWant} inviteTo={inviteTo} />
      </section>

      {empty ? <EmptyProfileCard name={name} self={self} /> : null}

      {clips.length ? (
        <section style={styles.section} data-testid="connect-profile-clips">
          <h2 style={styles.heading}>Clips</h2>
          <ClipGrid clips={allClips ? clips : clips.slice(0, CLIPS_SHOWN)} />
          {clips.length > CLIPS_SHOWN ? (
            <button type="button" aria-expanded={allClips} style={styles.more} onClick={() => setAllClips((v) => !v)} data-testid="connect-clips-all">
              {allClips ? "Show less" : `See all ${clips.length}`}
            </button>
          ) : null}
        </section>
      ) : null}

      {foods.length || favs.length ? (
        <section style={styles.section} data-testid="connect-profile-favs">
          <h2 style={styles.heading}>Favs</h2>
          {foods.length ? (
            <div style={styles.chips}>
              {foods.map((f) => (
                <span key={f} style={styles.chip}>
                  {f}
                </span>
              ))}
            </div>
          ) : null}
          <ExpandableList
            items={favs}
            size={LIST_SHOWN}
            testId="connect-fav-toggle"
            render={(r) => (
              <DishRow
                key={r.restaurant_id}
                food={r.restaurant_name || "Restaurant"}
                line={[r.city, r.state].filter(Boolean).join(", ")}
                to={`/restaurants/${r.restaurant_id}`}
                linkLabel="›"
                testId={`connect-fav-${r.restaurant_id}`}
              />
            )}
          />
        </section>
      ) : null}

      {wishes == null ? <p style={styles.muted}>Loading…</p> : null}
      {wishes?.length ? (
        <section style={styles.section} data-testid="connect-profile-wishlist">
          <h2 style={styles.heading}>Wish List</h2>
          <ExpandableList
            items={wishes}
            size={LIST_SHOWN}
            testId="connect-wish-toggle"
            render={(w) => (
              <DishRow
                key={w.id}
                food={w.item_name || w.food_name || "Food"}
                line={w.restaurant_name || ""}
                to={w.restaurant_id ? restaurantMenuPathFromRow(w) : null}
                testId={`connect-wish-${w.id}`}
              />
            )}
          />
        </section>
      ) : null}

      {eating == null ? <p style={styles.muted}>Loading…</p> : null}
      {eating?.length ? (
        <section style={styles.section} data-testid="connect-profile-eating">
          <div>
            <h2 style={styles.heading}>{self ? "What you ate" : `What ${first} ate`}</h2>
            <p style={styles.muted}>Last 2 weeks</p>
          </div>
          {eating.slice(0, ATE_SHOWN).map((e) => (
            <DishRow
              key={e.id}
              food={e.food_name || "Food"}
              line={[e.restaurant_name, ago(e.created_at, now)].filter(Boolean).join(" · ")}
              comment={e.comment && e.comment !== e.food_name ? e.comment : null}
              to={e.restaurant_id ? restaurantMenuPathFromRow(e) : null}
              testId={`connect-eating-${e.id}`}
            />
          ))}
        </section>
      ) : null}

      {monthReportOn && monthHas && !empty ? (
        <Link
          to={self ? MY_MENUPLY_MONTH_IN_FOOD_PATH : `/account/connections/${encodeURIComponent(String(peerId))}/month-in-food`}
          style={{ ...styles.row, textDecoration: "none" }}
          data-testid="connect-month-report"
        >
          <span style={{ ...styles.rowText, ...styles.food }}>{self ? "My month in food" : `${first}'s month in food`}</span>
          <span style={styles.link}>›</span>
        </Link>
      ) : null}

      {/* Last on purpose (Andre 2026-10-30): the calendar matters most, but people need a reason to care first. */}
      {self ? (
        <PeerPlansSection title="Your Social Calendar" previewPlans={selfPlans || []} note={plansNote} />
      ) : (
        <PeerPlansSection peerId={peerId} name={name} onPlans={setPeerPlans} />
      )}
    </>
  );
}

/** "Still in the kitchen": a diner who hasn't set up a profile (app EmptyProfileCard). */
function EmptyProfileCard({ name, self }) {
  const first = name.split(" ")[0];
  const [notice, setNotice] = useState("");
  async function nudge() {
    const text = `Hey ${first}, I’d love to see what you like to eat. Add a few Favs to your Menuply profile: https://menuply.com/feed/profile`;
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setNotice("Note copied. Paste it in a text to " + first + ".");
    } catch {
      // Share sheet closed.
    }
  }
  return (
    <section style={styles.empty} data-testid="empty-profile">
      <div style={styles.emptyIcons}>
        <AppIcon name="bowl" size={26} color={C.accent} />
        <AppIcon name="fork" size={26} color={C.accent} />
        <AppIcon name="salad" size={26} color={C.accent} />
      </div>
      <h2 style={{ ...styles.heading, color: C.accent }}>Still in the kitchen</h2>
      <p style={styles.about}>
        {self
          ? "Your Connects see this until you add a Fav, a clip or a few words about you."
          : `${first} hasn’t plated a profile yet. Clips, Favs and plans will show up here.`}
      </p>
      <div style={styles.emptyPills}>
        {self ? (
          <Link to="/account" style={{ ...styles.pill, marginTop: 0 }} data-testid="empty-profile-edit">
            Edit profile
          </Link>
        ) : (
          <>
            <Link to="/account/invite-to-eat" style={{ ...styles.pill, marginTop: 0 }} data-testid="empty-profile-invite">
              Invite to eat
            </Link>
            <button type="button" style={styles.pillQuiet} onClick={() => void nudge()} data-testid="empty-profile-nudge">
              {`Nudge ${first}`}
            </button>
          </>
        )}
      </div>
      {notice ? <p style={styles.notice}>{notice}</p> : null}
    </section>
  );
}

/** My plans as a Connect sees them; same rules as the server's listPeerCalendar. */
function connectViewPlans(plans, visibility, today) {
  if (visibility === "only_me") return { plans: [], hidden: 0 };
  const shown = [];
  let hidden = 0;
  for (const p of plans) {
    if (p.is_organizer !== true || p.source === "venue_event" || p.visibility === "only_me") continue;
    if (p.date ? today && p.date < today : p.source !== "invite") continue;
    if (p.join_mode !== "ask" && p.join_mode !== "open") {
      hidden += 1;
      continue;
    }
    shown.push({ ...p, action: p.join_mode === "open" ? "join" : "ask" });
  }
  return { plans: shown, hidden };
}

function connectViewNote(visibility, hidden) {
  if (visibility === "only_me") return "Your calendar is set to Only me, so Connects don’t see your plans.";
  const note = hidden
    ? `${hidden} Invite only ${hidden === 1 ? "plan isn’t" : "plans aren’t"} shown. Set a plan to Ask to join or Open so Connects can join you.`
    : null;
  if (visibility === "selected") return ["Only the Connects you picked see these.", note].filter(Boolean).join(" ");
  return note;
}

/** Your own profile as your Connects see it (Profile → View profile; `header` = that switch). Signed-in only. */
export function SelfConnectView({ profile, displayName, avatarUrl, header = null }) {
  const [eating, setEating] = useState(null);
  const [wishes, setWishes] = useState(null);
  const [clips, setClips] = useState(null);
  const [favs, setFavs] = useState(null);
  const [plans, setPlans] = useState(null);
  const [plansNote, setPlansNote] = useState(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let alive = true;
    // What Connects see: posts shared with Connects or everyone from the last 14 days
    // (backend connectionsFoodLifeService LOOKBACK_DAYS).
    listMyFoodActivity(30)
      .then((r) => {
        if (!alive) return;
        const t = Date.now();
        setNow(t);
        const recent = (r?.activities || []).filter(
          (a) =>
            a.status !== "removed" &&
            a.visibility !== "private" &&
            t - new Date(a.created_at).getTime() <= 14 * 24 * 3600 * 1000
        );
        setEating(recent.slice(0, 12).map((a) => ({ ...a, food_name: a.item_name || a.comment || "Food" })));
      })
      .catch(() => alive && setEating([]));
    listWantToEat()
      .then((r) => alive && setWishes(Array.isArray(r?.items) ? r.items : []))
      .catch(() => alive && setWishes([]));
    listConsumerProfileMedia({ feed: true, wall: true, asConnect: true })
      .then((r) => alive && setClips(Array.isArray(r?.items) ? r.items : []))
      .catch(() => alive && setClips([]));
    getFollowedRestaurants()
      .then((r) => alive && setFavs(Array.isArray(r?.restaurants) ? r.restaurants : []))
      .catch(() => alive && setFavs([]));
    Promise.all([listMySocialPlans("upcoming"), getSocialCalendarSettings().catch(() => null)])
      .then(([cal, settings]) => {
        if (!alive) return;
        const visibility = settings?.calendar_visibility || "connections";
        const shown = connectViewPlans(cal?.plans || [], visibility, cal?.today || null);
        setPlans(shown.plans);
        setPlansNote(connectViewNote(visibility, shown.hidden));
      })
      .catch(() => alive && setPlans([]));
    return () => {
      alive = false;
    };
  }, []);

  const peer = { ...(profile || {}), display_name: displayName, avatar_url: avatarUrl || profile?.avatar_url || null };
  return (
    <div style={{ ...styles.page, minHeight: 0, padding: 0 }} data-testid="self-connect-view">
      {header ? <div style={{ ...styles.head, padding: 16 }}>{header}</div> : null}
      <p style={{ ...styles.muted, textAlign: "center" }}>This is how your Connects see you.</p>
      <ConnectScreenBody peer={peer} name={displayName || "You"} eating={eating} wishes={wishes} clips={clips} favs={favs} now={now} self selfPlans={plans} plansNote={plansNote} />
    </div>
  );
}

/** My clips, from My activity. */
export function MyClipsView() {
  const [clips, setClips] = useState(null);
  useEffect(() => {
    let alive = true;
    listConsumerProfileMedia({ feed: true, wall: true })
      .then((r) => alive && setClips(Array.isArray(r?.items) ? r.items : []))
      .catch(() => alive && setClips([]));
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div style={{ ...styles.page, minHeight: 0, padding: 0 }} data-testid="my-clips-view">
      <Link to={MY_MENUPLY_PROFILE_PATH} style={{ ...styles.back, marginBottom: 0 }}>
        ‹ Profile
      </Link>
      <h1 style={styles.heading}>My clips</h1>
      {clips == null ? <p style={styles.muted}>Loading…</p> : null}
      {clips?.length === 0 ? <p style={styles.muted}>No clips yet.</p> : null}
      {clips?.length ? <ClipGrid clips={clips} /> : null}
    </div>
  );
}

function DishRow({ food, line, comment = null, to, linkLabel = <AppIcon name="menu" size={20} color={C.accent} />, testId }) {
  const body = (
    <>
      <span style={styles.rowText}>
        <strong style={styles.food}>{food}</strong>
        {line ? <span style={styles.muted}>{line}</span> : null}
        {comment ? <span style={styles.comment}>“{comment}”</span> : null}
      </span>
      {to ? <span style={styles.link} title={linkLabel === "›" ? undefined : "Menu"}>{linkLabel}</span> : null}
    </>
  );
  return to ? (
    <Link to={to} style={{ ...styles.row, textDecoration: "none" }} data-testid={testId}>
      {body}
    </Link>
  ) : (
    <div style={styles.row} data-testid={testId}>
      {body}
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
    gap: 24,
    boxSizing: "border-box",
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
    color: C.text,
  },
  back: { alignSelf: "flex-start", marginBottom: -12, fontSize: 14, fontWeight: 700, color: C.accent, textDecoration: "none" },
  head: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    background: C.background,
    borderRadius: 16,
    padding: 24,
    textAlign: "center",
  },
  title: { margin: "8px 0 0", fontSize: 24, lineHeight: "30px", fontWeight: 700, color: C.text },
  vibe: { margin: 0, fontSize: 16, fontWeight: 700, color: C.accent },
  noVibe: { margin: 0, fontSize: 15, color: C.muted },
  about: { margin: 0, fontSize: 16, lineHeight: "22px", color: C.text },
  // White cards like the app (Andre 2026-11-06).
  section: { display: "flex", flexDirection: "column", gap: 8, background: C.background, borderRadius: 16, padding: 16 },
  clips: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4 },
  clip: { aspectRatio: "3 / 4", border: "none", borderRadius: 6, padding: 0, overflow: "hidden", background: "#2e3d1c", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" },
  clipImg: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  play: { fontSize: 22, color: "#fff" },
  clipFrame: { position: "relative", width: "100%", height: "100%", display: "block" },
  playOver: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, color: "#fff", textShadow: "0 1px 4px rgba(0,0,0,0.7)" },
  viewer: { position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.9)", display: "flex", alignItems: "center", justifyContent: "center" },
  viewerMedia: { maxWidth: "100%", maxHeight: "85vh" },
  viewerClose: { position: "absolute", top: 16, right: 16, border: "none", borderRadius: 999, background: "rgba(255,255,255,0.15)", color: "#fff", padding: "8px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" },
  chips: { display: "flex", flexWrap: "wrap", gap: 8 },
  chip: { fontSize: 13, fontWeight: 500, color: C.text, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 999, padding: "4px 12px" },
  more: { alignSelf: "flex-start", border: "none", background: "transparent", padding: "4px 0", fontSize: 13, fontWeight: 700, color: C.accent, cursor: "pointer", fontFamily: "inherit" },
  heading: { margin: 0, fontSize: 18, lineHeight: "24px", fontWeight: 700, color: C.text },
  row: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    background: C.background,
    borderRadius: 12,
    border: `1px solid ${C.border}`,
    padding: 12,
    color: C.text,
  },
  rowText: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 },
  food: { fontSize: 16, fontWeight: 700, color: C.text },
  comment: { fontSize: 13, color: C.text, fontStyle: "italic" },
  muted: { margin: 0, fontSize: 13, color: C.muted },
  link: { fontSize: 13, fontWeight: 700, color: C.accent, whiteSpace: "nowrap" },
  error: { margin: 0, fontSize: 16, color: C.danger },
  notice: { margin: 0, fontSize: 14, fontWeight: 600, color: C.accent },
  pill: {
    marginTop: 8,
    display: "inline-block",
    // No green pills (Andre 2026-11-06): green text.
    background: "transparent",
    color: C.accent,
    borderRadius: 999,
    padding: "8px 16px",
    fontSize: 14,
    fontWeight: 700,
    textDecoration: "none",
  },
  empty: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    background: C.accentSoft,
    border: `1px dashed ${C.accent}`,
    borderRadius: 16,
    padding: 24,
    textAlign: "center",
  },
  emptyIcons: { display: "flex", gap: 12 },
  emptyPills: { display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 4 },
  pillQuiet: {
    display: "inline-block",
    background: C.background,
    color: C.text,
    border: `1px solid ${C.border}`,
    borderRadius: 999,
    padding: "8px 16px",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  safety: { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap" },
  quiet: {
    border: "none",
    background: "transparent",
    padding: 0,
    fontSize: 13,
    color: C.muted,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  dot: { color: C.muted, fontSize: 13 },
  report: { display: "grid", gap: 8, justifyItems: "start" },
  input: { width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 8, border: `1px solid ${C.border}`, fontFamily: "inherit" },
};
