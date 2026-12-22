/**
 * Public Circles on a diner profile (Andre 2026-12-20).
 * - PublicCircleProfileLines: "Member of [Name] Circle", each selectable to its Circle page. The server decides who may
 *   see them (the diner's own setting, Hidden, blocked, school-only, minors); Private Circles never appear.
 * - PublicCirclesProfileToggle: the diner's own on/off setting (server default: off).
 * Both render nothing while the public_circles flag is off.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useConsumer } from "../../context/ConsumerContext.jsx";
import useConsumerFeatureFlags from "../../hooks/useConsumerFeatureFlags.js";
import { getConsumerProfile, listPublicCirclesForDiner, setPublicCirclesProfileVisibility } from "../../lib/consumerApi.js";
import { memberOfLabel } from "../../pages/consumer/circles/circlesShared.js";

export function PublicCircleProfileLines({ dinerId, style }) {
  const flags = useConsumerFeatureFlags();
  const [items, setItems] = useState([]);
  useEffect(() => {
    if (!flags.publicCircles || !dinerId) { setItems([]); return undefined; }
    let live = true;
    listPublicCirclesForDiner(dinerId).then((d) => { if (live) setItems(d.memberships || []); }).catch(() => { if (live) setItems([]); });
    return () => { live = false; };
  }, [flags.publicCircles, dinerId]);
  if (!flags.publicCircles || items.length === 0) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, ...style }} data-testid="public-circle-profile-lines">
      {items.map((m) => (
        <Link key={m.circle_id} to={`/account/circles/${m.circle_id}`} style={{ color: "#0f7a24", fontWeight: 600, fontSize: 14, textDecoration: "none" }} data-testid={`public-circle-line-${m.circle_id}`}>
          {memberOfLabel(m)}
        </Link>
      ))}
    </div>
  );
}

export function PublicCirclesProfileToggle() {
  const flags = useConsumerFeatureFlags();
  const { consumer } = useConsumer();
  const [on, setOn] = useState(true); // unset preference = ON (Andre 2026-12-20)
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!flags.publicCircles || !consumer?.id) return undefined;
    let live = true;
    // The saved preference comes from the existing profile read, never from memberships or profile lines.
    getConsumerProfile()
      .then((d) => { if (live) { setOn(d?.profile?.show_public_circles !== false); setLoaded(true); } })
      .catch(() => { if (live) setLoaded(false); });
    return () => { live = false; };
  }, [flags.publicCircles, consumer?.id]);
  if (!flags.publicCircles) return null;
  async function change(next) {
    setOn(next);
    setMsg("");
    try {
      await setPublicCirclesProfileVisibility(next);
      setMsg("Saved.");
    } catch {
      setOn(!next);
      setMsg("Could not save. Please try again.");
    }
  }
  return (
    <label style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: "12px 0" }} data-testid="public-circles-profile-toggle">
      <input type="checkbox" checked={on} disabled={!loaded} onChange={(e) => change(e.target.checked)} />
      <span>
        <span style={{ display: "block", fontWeight: 600 }}>Show my Public Circles on my profile</span>
        <span style={{ fontSize: 12, color: "#5c665f" }}>
          Others can see “Member of … Circle” on your profile unless you turn this off. Private Circles are never shown.
          {msg ? ` ${msg}` : ""}
        </span>
      </span>
    </label>
  );
}
