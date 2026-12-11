/**
 * People You May Know (R-027): people who share a Connect with me, most mutual first. No new server code:
 * it is Find Connects' own search (which already honors Who can find me and blocks), kept to people I'm not
 * connected or pending with. Only a name, photo and mutual count show. Route: /feed/connects/may-know.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DinerAvatar from "../../../components/social/DinerAvatar.jsx";
import { useConsumer } from "../../../context/ConsumerContext.jsx";
import { requestConnection, searchDiners } from "../../../lib/consumerApi.js";
import { peopleYouMayKnow } from "./connectsShared.js";

export default function FeedPeopleYouMayKnowPage() {
  const { isAuthenticated } = useConsumer();
  const [people, setPeople] = useState(null);
  const [asked, setAsked] = useState(new Set());
  const [error, setError] = useState("");
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let alive = true;
    searchDiners("")
      .then((d) => alive && setPeople(peopleYouMayKnow(d?.results)))
      .catch((e) => alive && setError(e?.message || "Couldn’t load suggestions."));
    return () => {
      alive = false;
    };
  }, [isAuthenticated]);
  const connect = async (d) => {
    try {
      await requestConnection({ recipient_user_id: d.id, source: "explicit" });
      setAsked((s) => new Set(s).add(d.id));
    } catch (e) {
      setError(e?.message || "Couldn’t send that.");
    }
  };
  return (
    <div style={styles.page} data-testid="may-know-page">
      <Link to="/feed/connects/my" style={styles.back}>‹ My Connects</Link>
      <h1 style={styles.title}>People You May Know</h1>
      {error ? <p role="alert" style={{ color: "#b42318", margin: 0 }}>{error}</p> : null}
      {!people && !error ? <p style={styles.muted}>Loading…</p> : null}
      {people && !people.length ? <p style={styles.muted}>No suggestions right now.</p> : null}
      {(people || []).map((d) => (
        <div key={d.id} style={styles.row} data-testid={`may-know-${d.id}`}>
          <DinerAvatar avatarUrl={d.avatar_url} displayName={d.display_name} size={44} />
          <span style={styles.text}>
            <span style={styles.name}>{d.display_name}</span>
            <span style={styles.muted}>{`${d.mutual_connection_count} mutual`}</span>
          </span>
          <button type="button" style={styles.btn} disabled={asked.has(d.id)} onClick={() => connect(d)} data-testid={`may-know-${d.id}-connect`}>
            {asked.has(d.id) ? "Requested" : "Connect"}
          </button>
        </div>
      ))}
    </div>
  );
}

const styles = {
  page: { background: "#fff", minHeight: "100vh", maxWidth: 560, margin: "0 auto", padding: "56px 16px 96px", display: "flex", flexDirection: "column", gap: 12, boxSizing: "border-box", fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", color: "#111613" },
  back: { color: "#0f7a24", fontWeight: 700, fontSize: 15, textDecoration: "none" },
  title: { margin: 0, fontSize: 24, lineHeight: "30px", fontWeight: 700 },
  row: { display: "flex", alignItems: "center", gap: 12 },
  text: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 },
  name: { fontSize: 16, fontWeight: 700 },
  muted: { margin: 0, fontSize: 13, color: "#5c665f" },
  btn: { borderRadius: 999, border: "1px solid #0f7a24", background: "#fff", color: "#0f7a24", fontWeight: 700, fontSize: 13, padding: "6px 14px", cursor: "pointer" },
};
