import React, { useEffect, useRef, useState } from "react";
import OwnerLayout, { OWNER_COLORS, PageCard, SectionTitle } from "../OwnerLayout.jsx";
import { SimpleTable } from "../intelligence/intelligenceShared.jsx";
import { getOwnerConnectsLive, getOwnerConnectsSessionSuccess, getOwnerDinerLive } from "../../../lib/ownerApi.js";
import { LIVE_REFRESH_MS, showNumber } from "./liveDisplay.js";

/**
 * Platform-wide Connects Live (R-049). Administrative and read-only: counts only, never diners, and nothing here can
 * create a Connect, an invitation or a plan. Presence, availability, Vibes and real participation are shown apart on
 * purpose: someone online is not necessarily available, and someone available has not necessarily planned a meal.
 */

const WINDOW_OPTIONS = [
  ["today", "Today"],
  ["tomorrow", "Tomorrow"],
  ["next7", "Next 7 days"],
  ["history", "History"],
];
const MEAL_OPTIONS = [
  ["", "All meals"],
  ["breakfast", "Breakfast"],
  ["lunch", "Lunch"],
  ["dinner", "Dinner"],
  ["late", "Late night"],
];
const MEAL_LABELS = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", late: "Late night", other: "No time set" };
const GRID = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 };

function Chip({ selected, onClick, children, testId }) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-pressed={selected}
      onClick={onClick}
      style={{
        border: `1px solid ${selected ? OWNER_COLORS.ink : OWNER_COLORS.line}`,
        background: selected ? OWNER_COLORS.ink : "#fff",
        color: selected ? "#fff" : OWNER_COLORS.ink,
        borderRadius: 999,
        padding: "6px 14px",
        fontSize: 13,
        fontWeight: 700,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

function Stat({ label, value, sub, testId }) {
  return (
    <div data-testid={testId} style={{ border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 12, padding: 14, background: "#fff" }}>
      <div style={{ fontSize: 12, color: OWNER_COLORS.muted, fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 800, color: OWNER_COLORS.ink }}>{value}</div>
      {sub ? <div style={{ fontSize: 12, color: OWNER_COLORS.muted }}>{sub}</div> : null}
    </div>
  );
}

function useVisibleInterval(fn, ms, deps) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    const id = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") saved.current();
    }, ms);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

function ConnectsLiveBody() {
  const [windowKind, setWindowKind] = useState("today");
  const [meal, setMeal] = useState("");
  const [clusterId, setClusterId] = useState(0);
  const [clusters, setClusters] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState(null);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getOwnerDinerLive({ range: "1d" })
      .then((p) => setClusters(Array.isArray(p?.clusters) ? p.clusters : []))
      .catch(() => setClusters([]));
  }, []);

  const load = () => {
    const params = { window: windowKind, meal: meal || undefined, cluster_id: clusterId || undefined };
    if (windowKind === "history") {
      if (from) params.from = from;
      if (to) params.to = to;
    }
    getOwnerConnectsLive(params)
      .then((p) => {
        setData(p);
        setError("");
        if (windowKind === "history" && p?.window) {
          getOwnerConnectsSessionSuccess({ from: p.window.from, to: p.window.to, cluster_id: clusterId || undefined })
            .then(setSuccess)
            .catch(() => setSuccess(null));
        } else {
          setSuccess(null);
        }
      })
      .catch((err) => setError(err?.status === 400 ? err.message : "Connects Live couldn't be loaded just now."));
  };
  useEffect(load, [windowKind, meal, clusterId, from, to]); // eslint-disable-line react-hooks/exhaustive-deps
  useVisibleInterval(load, LIVE_REFRESH_MS, [windowKind, meal, clusterId, from, to]);

  const notTracked = data && data.status !== "ok";
  const win = data?.window;
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <PageCard style={{ padding: 20 }}>
        <SectionTitle
          title="Connects Live"
          subtitle="Platform-wide view of social eating: who is up for a meal, which Vibes are on, the plans made and how invitations are answered. Counts only: no diner names, no actions."
        />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          {WINDOW_OPTIONS.map(([key, label]) => (
            <Chip key={key} testId={`connects-window-${key}`} selected={windowKind === key} onClick={() => setWindowKind(key)}>
              {label}
            </Chip>
          ))}
          <span style={{ width: 12 }} />
          {MEAL_OPTIONS.map(([key, label]) => (
            <Chip key={key || "all"} testId={`connects-meal-${key || "all"}`} selected={meal === key} onClick={() => setMeal(key)}>
              {label}
            </Chip>
          ))}
          <select
            data-testid="connects-cluster"
            value={clusterId}
            onChange={(e) => setClusterId(Number(e.target.value))}
            style={{ border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 999, padding: "6px 10px", fontSize: 13 }}
          >
            <option value={0}>All clusters</option>
            {clusters.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {windowKind === "history" ? (
            <>
              <input data-testid="connects-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              <input data-testid="connects-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </>
          ) : null}
        </div>
        {win ? (
          <div style={{ marginTop: 8, fontSize: 12, color: OWNER_COLORS.muted }}>
            Plans dated {win.from}{win.to !== win.from ? ` through ${win.to}` : ""} ({win.timezone}). Availability, Vibes and visits are as of now.
          </div>
        ) : null}
        {error ? <div style={{ marginTop: 8, color: "#9f1239", fontSize: 13 }}>{error}</div> : null}
        {notTracked ? <div style={{ marginTop: 8, fontSize: 13, color: OWNER_COLORS.muted }}>Not tracked yet on this server.</div> : null}
      </PageCard>

      {data && !notTracked ? (
        <>
          <PageCard style={{ padding: 20 }}>
            <SectionTitle title="Who is up for a meal" subtitle={data.availability.note} />
            <div style={GRID}>
              {data.availability.by_meal.map((m) => (
                <Stat key={m.meal} testId={`connects-available-${m.meal}`} label={`Available for ${m.label.toLowerCase()}`} value={showNumber(m.available)} />
              ))}
              <Stat testId="connects-online-available" label="Online now and available" value={showNumber(data.availability.online_now_and_available)} sub="open the app right now" />
              <Stat testId="connects-visits-now" label="In Connects now" value={showNumber(data.connects_sessions?.active_last_15_min)} sub="Connects visits in the last 15 minutes" />
            </div>
          </PageCard>

          <PageCard style={{ padding: 20 }}>
            <SectionTitle title="Vibes on right now" />
            <SimpleTable
              rows={data.vibes.active}
              columns={[["Vibe", "vibe", (r) => String(r.vibe).replace(/_/g, " ")], ["Diners", "diners", (r) => showNumber(r.diners)]]}
              emptyLabel="No Vibes are on."
            />
          </PageCard>

          <PageCard style={{ padding: 20 }}>
            <SectionTitle title="Plans" subtitle={data.plans.note} />
            <div style={GRID}>
              <Stat testId="connects-plans-total" label="Plans" value={showNumber(data.plans.total)} />
              <Stat testId="connects-plans-arranged" label="Successful social arrangements" value={showNumber(data.plans.arranged)} sub="another diner accepted or joined" />
              <Stat testId="connects-accepted" label="Accepted invitations" value={showNumber(data.participation.accepted_invitations)} />
              <Stat testId="connects-joined" label="Plans joined" value={showNumber(data.participation.joined_plans)} />
              <Stat testId="connects-avg-others" label="Others per arranged plan" value={data.participation.avg_others_per_arranged_plan == null ? "—" : data.participation.avg_others_per_arranged_plan} />
            </div>
            <div style={{ marginTop: 12 }}>
              <SimpleTable
                rows={data.plans.by_meal}
                columns={[
                  ["Meal", "meal", (r) => MEAL_LABELS[r.meal] || r.meal],
                  ["Plans", "plans", (r) => showNumber(r.plans)],
                  ["Arranged", "arranged", (r) => showNumber(r.arranged)],
                ]}
                emptyLabel="No plans in this window."
              />
            </div>
          </PageCard>

          <PageCard style={{ padding: 20 }}>
            <SectionTitle title="Invitation outcomes" subtitle={data.invitations.note} />
            <div style={GRID}>
              {[["Invite to Eat: pending", data.invitations.invite_to_eat.pending], ["accepted", data.invitations.invite_to_eat.accepted], ["maybe", data.invitations.invite_to_eat.maybe], ["declined", data.invitations.invite_to_eat.declined], ["expired", data.invitations.invite_to_eat.expired],
                ["Circles: pending", data.invitations.circles.pending], ["accepted", data.invitations.circles.accepted], ["declined", data.invitations.circles.declined], ["revoked", data.invitations.circles.revoked]].map(([label, value], i) => (
                <Stat key={i} testId={`connects-inv-${i}`} label={label} value={showNumber(value)} />
              ))}
            </div>
          </PageCard>

          {success && success.status === "ok" ? (
            <PageCard style={{ padding: 20 }}>
              <SectionTitle title="Connects Session Success Rate" subtitle={success.definition.success} />
              <div style={GRID}>
                <Stat testId="connects-rate" label="Success rate" value={success.rate_pct == null ? "—" : `${success.rate_pct}%`} sub={`${showNumber(success.successful_sessions)} of ${showNumber(success.eligible_sessions)} sessions`} />
                <Stat testId="connects-rate-mature" label="Rate, finished sessions" value={success.mature_rate_pct == null ? "—" : `${success.mature_rate_pct}%`} sub="7-day window closed" />
                <Stat testId="connects-supporting-inv" label="Accepted invitations" value={showNumber(success.supporting.accepted_invitations)} />
                <Stat testId="connects-supporting-plans" label="Plans joined" value={showNumber(success.supporting.joined_plans)} />
              </div>
              <div style={{ marginTop: 8, fontSize: 12, color: OWNER_COLORS.muted }}>{success.definition.eligibility.note}</div>
            </PageCard>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export default function OwnerConnectsLive() {
  return (
    <OwnerLayout title="Connects Live">
      <ConnectsLiveBody />
    </OwnerLayout>
  );
}
