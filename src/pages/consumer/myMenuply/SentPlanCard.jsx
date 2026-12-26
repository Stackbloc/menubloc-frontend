/**
 * A plan someone sent me (2026-12-26): their notice opens /account/social-plans?plan=source:ref.
 * The server decides whether I may still see and join it.
 */
import { useEffect, useState } from "react";
import { getSocialPlanDetail } from "../../../lib/consumerApi.js";
import SocialPlanActionButton from "./SocialPlanActionButton.jsx";

export default function SentPlanCard({ planKey }) {
  const [plan, setPlan] = useState(null);
  const [gone, setGone] = useState(false);
  const m = /^(eating_plan|my_event|invite):([\w-]+)$/.exec(planKey || "");
  const source = m?.[1];
  const ref = m?.[2];
  useEffect(() => {
    if (!source) return undefined;
    let alive = true;
    getSocialPlanDetail(source, ref)
      .then((r) => alive && setPlan(r.plan))
      .catch(() => alive && setGone(true));
    return () => {
      alive = false;
    };
  }, [source, ref]);
  if (gone) return <p data-testid="sent-plan-gone" style={{ color: "#5c665f" }}>That plan is no longer available.</p>;
  if (!plan || plan.is_organizer) return null;
  const when = plan.date
    ? `${new Date(`${plan.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}${plan.time ? ` · ${new Date(`2000-01-01T${plan.time}`).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : ""}`
    : "";
  return (
    <div data-testid="sent-plan" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, border: "1px solid #0f7a24", borderRadius: 12, padding: 12, marginBottom: 12 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={{ fontSize: 13, color: "#5c665f" }}>{plan.organizer?.name || "A Connect"} invited you</span>
        <strong>{plan.title}</strong>
        {when ? <span style={{ fontSize: 14 }}>{when}</span> : null}
        {plan.place?.name ? <span style={{ fontSize: 14 }}>{plan.place.name}</span> : null}
      </div>
      <SocialPlanActionButton plan={{ source: plan.source, ref: plan.ref, action: plan.action, href: null }} testId="sent-plan-join" />
    </div>
  );
}
