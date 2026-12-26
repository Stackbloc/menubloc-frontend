/**
 * A Connect's "What I'm Eating" post inside What Your Connects Are Eating (Andre 2026-12-13). Nothing to join, so
 * these always follow the joinable plans; the server orders video posts last. Opens that Connect's What I'm Eating
 * on the post's own day. Older posts that fill a thin list (days_ago > 0) say which day they're from.
 */
import { Link } from "react-router-dom";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import { sharedStyles as styles } from "./connectsShared.js";

/** "Yesterday" / "Tuesday" for a filled-in older post; null for the day's own posts. */
function dayLabel({ days_ago: daysAgo, day }) {
  if (!daysAgo) return null;
  if (daysAgo === 1) return "Yesterday";
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
}

export default function EatingPostRow({ post: p }) {
  const where = p.place_name || (p.at_home ? "At home" : "");
  const detail = [dayLabel(p), p.food_name ? where : ""].filter(Boolean).join(" · ");
  const query = p.eaten_on ? `?date=${p.eaten_on}` : "";
  return (
    <Link to={`/account/connections/${p.user_id}/what-i-ate${query}`} style={{ ...styles.eatRow, textDecoration: "none", color: "inherit" }} data-testid={`eating-post-${p.id}`}>
      <DinerAvatar userId={p.user_id} avatarUrl={p.avatar_url} displayName={p.name} size={44} />
      <span style={styles.eatText}>
        <span style={styles.eatLine}>{[p.name, p.food_name || where || "What I'm eating"].join(" · ")}</span>
        {detail ? <span style={styles.muted}>{detail}</span> : null}
      </span>
      {p.video_url ? (
        <span style={styles.muted}>▶ Video</span>
      ) : p.photo_url ? (
        <img src={p.photo_url} alt="" width={44} height={44} style={{ borderRadius: 10, objectFit: "cover" }} />
      ) : null}
    </Link>
  );
}
