/**
 * One Who's Available / Meet Someone New card (R-027, approved presentation). The WHOLE card is one link to the
 * diner's existing profile (full name, actual vibe, Invite live there). Two single-line rows: photo + first name,
 * vibe icon + short vibe label. Short name / label are the server's presentation aliases (one mapping for website and
 * app); an empty short label (just down for the tab's meal) shows the profile alone. No Invite button, no chevron; text is sized to fit its line: no wrapping, no ellipsis.
 */
import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import { sharedStyles as styles, VIBE_EMOJI, vibeText } from "./connectsShared.js";

const MIN_FONT = 12;

/** One line that shrinks (down to MIN_FONT) until it fits: never wraps, never an ellipsis. */
function FitText({ children, base, style, testId }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = () => {
      let size = base;
      el.style.fontSize = `${size}px`;
      // Very narrow panels (compact mode) may go to 11.5px; everything else stops at 12px.
      const min = parseFloat(getComputedStyle(el).getPropertyValue("--wa-min")) || MIN_FONT;
      while (el.scrollWidth > el.clientWidth + 0.5 && size > min) {
        size -= 0.5;
        el.style.fontSize = `${size}px`;
      }
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [children, base]);
  return (
    <span ref={ref} className="wa-fit" style={{ ...styles.fit, ...style, fontSize: base }} data-testid={testId}>
      {children}
    </span>
  );
}

export default function AvailableCard({ p, to, tint }) {
  const shortName = p.short_name || p.name;
  const shortLabel = p.short_label ?? vibeText(p); // older server: no short_label, show the full vibe
  return (
    <Link
      to={to || `/account/connections/${encodeURIComponent(String(p.user_id))}`}
      style={styles.card}
      className="wa-card"
      aria-label={`${p.name}, ${vibeText(p)}`}
      data-testid={`whos-available-${p.user_id}`}
    >
      <span style={styles.line} className="wa-line">
        <DinerAvatar avatarUrl={p.avatar_url} displayName={p.name} size={26} />
        <FitText base={16} style={styles.name} testId={`whos-available-name-${p.user_id}`}>{shortName}</FitText>
      </span>
      {shortLabel ? (
        <span style={styles.line} className="wa-line">
          <span aria-hidden style={{ fontSize: 16, lineHeight: "19px" }}>{VIBE_EMOJI[p.kind] || "💬"}</span>
          <FitText base={15} style={tint ? { ...styles.vibe, color: tint.color } : styles.vibe} testId={`whos-available-vibe-${p.user_id}`}>{shortLabel}</FitText>
        </span>
      ) : null}
    </Link>
  );
}
