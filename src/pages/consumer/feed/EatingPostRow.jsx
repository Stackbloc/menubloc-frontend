/**
 * A Connect's "What I'm Eating" post inside What Your Connects Are Eating (Andre 2026-12-13). Nothing to join, so
 * these always follow the joinable plans; the server orders video posts last. Opens that Connect's What I'm Eating.
 */
import { Link } from "react-router-dom";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import { sharedStyles as styles } from "./connectsShared.js";

export default function EatingPostRow({ post: p }) {
  const where = p.place_name || (p.at_home ? "At home" : "");
  return (
    <Link to={`/account/connections/${p.user_id}/what-i-ate`} style={{ ...styles.eatRow, textDecoration: "none", color: "inherit" }} data-testid={`eating-post-${p.id}`}>
      <DinerAvatar avatarUrl={p.avatar_url} displayName={p.name} size={44} />
      <span style={styles.eatText}>
        <span style={styles.eatLine}>{[p.name, p.food_name || where || "What I'm eating"].join(" · ")}</span>
        {p.food_name && where ? <span style={styles.muted}>{where}</span> : null}
      </span>
      {p.video_url ? (
        <span style={styles.muted}>▶ Video</span>
      ) : p.photo_url ? (
        <img src={p.photo_url} alt="" width={44} height={44} style={{ borderRadius: 10, objectFit: "cover" }} />
      ) : null}
    </Link>
  );
}
