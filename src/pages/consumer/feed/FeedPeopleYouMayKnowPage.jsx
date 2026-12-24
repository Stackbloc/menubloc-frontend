/**
 * People You May Know (R-027 page; plan 88 Phase 1, Andre 2026-12-21: suggestions now come from the server's
 * own engine, with invites as well as mutual Connects). Route: /feed/connects/may-know.
 */
import { Link } from "react-router-dom";
import PeopleYouMayKnowList from "../../../components/social/PeopleYouMayKnow.jsx";
import { usePeopleYouMayKnow } from "../../../hooks/usePeopleYouMayKnow.js";
import { useConsumer } from "../../../context/ConsumerContext.jsx";

export default function FeedPeopleYouMayKnowPage() {
  const { isAuthenticated } = useConsumer();
  const state = usePeopleYouMayKnow("all", 20, isAuthenticated);
  const { people, error } = state;
  return (
    <div style={styles.page} data-testid="may-know-page">
      <Link to="/feed/connects/my" style={styles.back}>‹ My Connects</Link>
      <h1 style={styles.title}>People You May Know</h1>
      {!people && !error ? <p style={styles.muted}>Loading…</p> : null}
      {people && !people.length && !state.undo ? <p style={styles.muted}>No suggestions right now.</p> : null}
      <PeopleYouMayKnowList state={state} />
      {state.hasMore ? <button type="button" onClick={state.loadMore} style={styles.more} data-testid="may-know-more">Show more</button> : null}
    </div>
  );
}

const styles = {
  page: { background: "#fff", minHeight: "100vh", maxWidth: 560, margin: "0 auto", padding: "56px 16px 96px", display: "flex", flexDirection: "column", gap: 12, boxSizing: "border-box", fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", color: "#111613" },
  back: { color: "#0f7a24", fontWeight: 700, fontSize: 15, textDecoration: "none" },
  title: { margin: 0, fontSize: 24, lineHeight: "30px", fontWeight: 700 },
  muted: { margin: 0, fontSize: 13, color: "#5c665f" },
  more: { alignSelf: "flex-start", border: "none", background: "none", padding: "8px 0", color: "#0f7a24", fontWeight: 700, fontSize: 15, cursor: "pointer" },
};
