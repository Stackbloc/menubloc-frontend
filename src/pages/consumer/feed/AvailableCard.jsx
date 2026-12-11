import { Link } from "react-router-dom";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import { sharedStyles as styles, VIBE_EMOJI, vibeText } from "./connectsShared.js";

/** One Who's Available card (also used by Meet Someone New): photo, name, the actual vibe, Invite. */
export default function AvailableCard({ p }) {
  return (
    <div style={styles.card} data-testid={`whos-available-${p.user_id}`}>
      <Link to={`/account/connections/${encodeURIComponent(String(p.user_id))}`} style={styles.who} aria-label={`${p.name}, ${vibeText(p)}`}>
        <DinerAvatar avatarUrl={p.avatar_url} displayName={p.name} size={36} />
        <span style={styles.whoText}>
          <span style={styles.name}>{p.name}</span>
          <span style={styles.vibe} data-testid={`whos-available-vibe-${p.user_id}`}>
            <span aria-hidden>{VIBE_EMOJI[p.kind] || "💬"}</span> {vibeText(p)}
          </span>
        </span>
      </Link>
      {/* Invite opens their profile, which suggests places from both of your lists (same as Connect Summary). */}
      <Link to={`/account/connections/${encodeURIComponent(String(p.user_id))}`} style={styles.invite} aria-label={`Invite ${p.name}`} data-testid={`whos-available-invite-${p.user_id}`}>Invite</Link>
    </div>
  );
}

