/**
 * People You May Know on the Feed (plan 88 Phase 2, 2026-12-21), same as the app: a small card over one
 * clip, after the number of clips the server sets, at most once a day. It sits on top of the clip, so clip
 * order, sponsor counts and menu stepping don't change. Never over a sponsored clip, never empty.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import useConsumerFeatureFlags from "../../../hooks/useConsumerFeatureFlags.js";
import { usePeopleYouMayKnow } from "../../../hooks/usePeopleYouMayKnow.js";
import { getFeedPeopleStrip } from "../../../lib/consumerApi.js";
import PeopleYouMayKnowList from "../../social/PeopleYouMayKnow.jsx";

export default function FeedPeopleStrip(props) {
  return useConsumerFeatureFlags().peopleFeedStrip ? <Strip {...props} /> : null;
}

function Strip({ clipId, sponsored, hidden }) {
  const [rule, setRule] = useState(null);
  const [asked, setAsked] = useState(false);
  const [at, setAt] = useState(null);
  const [closed, setClosed] = useState(false);
  // Clips passed so far. The playlist wraps on the website, so its index can't be used.
  const [passed, setPassed] = useState({ clipId, n: 0 });
  const state = usePeopleYouMayKnow("feed", rule?.people ?? 2, asked);

  useEffect(() => {
    let alive = true;
    getFeedPeopleStrip()
      .then((r) => alive && r?.on === true && r.after > 0 && r.people > 0 && setRule(r))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (passed.clipId !== clipId) setPassed({ clipId, n: passed.n + 1 });
  // One request, only when it's time: asking is what counts as today's showing.
  if (!asked && rule && passed.n >= rule.after && !sponsored && !hidden) setAsked(true);

  // It belongs to the clip it opened on and leaves with it. If the diner moved on, the next free clip has it.
  const people = state.people || [];
  if (at === null && !sponsored && !hidden && people.length) setAt(clipId);

  if (closed || hidden || at !== clipId || (!people.length && !state.undo)) return null;
  return (
    <section style={styles.card} aria-label="People You May Know" data-testid="feed-pymk">
      <div style={styles.head}>
        <h2 style={styles.title}>People You May Know</h2>
        <Link to="/feed/connects/may-know" style={styles.link} data-testid="feed-pymk-all">See All</Link>
        <button type="button" onClick={() => setClosed(true)} aria-label="Close People You May Know" style={styles.close} data-testid="feed-pymk-close">Close</button>
      </div>
      <PeopleYouMayKnowList state={state} />
    </section>
  );
}

const styles = {
  card: {
    position: "absolute",
    zIndex: 6,
    top: "calc(max(12px, env(safe-area-inset-top)) + 64px)",
    left: "50%",
    transform: "translateX(-50%)",
    width: "min(420px, calc(100% - 32px))",
    boxSizing: "border-box",
    padding: "4px 12px 12px",
    borderRadius: 12,
    background: "#fff",
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  head: { display: "flex", alignItems: "center", gap: 8, minHeight: 44 },
  title: { flex: 1, margin: 0, fontSize: 16, fontWeight: 700, color: "#111613" },
  link: { padding: 8, fontSize: 14, fontWeight: 700, color: "#0f7a24", textDecoration: "none" },
  close: { padding: 8, border: "none", background: "none", fontSize: 14, fontWeight: 600, color: "#5c665f", cursor: "pointer" },
};
