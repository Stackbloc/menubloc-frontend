/**
 * What Connects Are Eating (R-027): the same list the dashboard previews (today's plans from my Connects;
 * the server already applies their visibility and participation settings), on its own page.
 * Join / Ask to Join is the existing SocialPlanActionButton. Route: /feed/connects/eating.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import { getConnectsHome } from "../../../lib/consumerApi.js";
import { useFeedShellDesktop } from "../../../lib/useFeedShellDesktop.js";
import SocialPlanActionButton from "../myMenuply/SocialPlanActionButton.jsx";
import EatingPostRow from "./EatingPostRow.jsx";
import { eatingHeadline, sharedStyles } from "./connectsShared.js";

export default function FeedConnectsEatingPage() {
  const { isAuthenticated } = useConsumer();
  const isDesktop = useFeedShellDesktop();
  const [plans, setPlans] = useState(null);
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    getConnectsHome()
      .then((h) => {
        if (!alive) return;
        setPlans(h?.open_plans || []);
        setPosts(h?.eating_posts || []);
      })
      .catch((e) => alive && setError(e?.message || "Couldn’t load what your Connects are eating."));
    return () => {
      alive = false;
    };
  }, [isAuthenticated]);
  return (
    <div style={{ ...styles.page, paddingTop: isDesktop ? 16 : "max(56px, calc(env(safe-area-inset-top, 0px) + 52px))" }} data-testid="connects-eating-page">
      <Link to="/feed/connects/my" style={styles.back}>‹ My Connects</Link>
      <h1 style={styles.title}>What Connects Are Eating</h1>
      {error ? <p role="alert" style={{ color: "#b42318", margin: 0 }}>{error}</p> : null}
      {!plans && !error ? <p style={styles.muted}>Loading…</p> : null}
      {plans && !plans.length && !posts.length ? <p style={styles.muted}>Nothing from your Connects yet today.</p> : null}
      {(plans || []).map((p) => (
        <div key={`${p.source}:${p.ref}`} style={styles.row} data-testid={`eating-${p.ref}`}>
          <DinerAvatar avatarUrl={p.organizer?.avatar_url} displayName={p.organizer?.name || "A Connect"} size={44} />
          <span style={styles.text}>
            <span style={styles.line}>{eatingHeadline(p)}</span>
            <span style={styles.muted}>{[p.time, p.date].filter(Boolean).join(" · ")}</span>
          </span>
          <span style={sharedStyles.eatAction}>
            <SocialPlanActionButton plan={{ source: p.source, ref: p.ref, action: p.action, href: "/account/social-plans" }} testId={`eating-${p.ref}-action`} />
          </span>
        </div>
      ))}
      {posts.map((p) => <EatingPostRow key={p.id} post={p} />)}
    </div>
  );
}

const styles = {
  page: { background: "#fff", minHeight: "100vh", maxWidth: 560, margin: "0 auto", padding: "16px 16px calc(var(--feed-primary-nav-h, 56px) + env(safe-area-inset-bottom, 0px) + 24px)", display: "flex", flexDirection: "column", gap: 12, boxSizing: "border-box", fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", color: "#111613" },
  back: { color: "#0f7a24", fontWeight: 700, fontSize: 15, textDecoration: "none" },
  title: { margin: 0, fontSize: 24, lineHeight: "30px", fontWeight: 700 },
  row: { display: "flex", alignItems: "center", gap: 12 },
  text: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 },
  line: { fontSize: 16, fontWeight: 700 },
  muted: { margin: 0, fontSize: 13, color: "#5c665f" },
};
