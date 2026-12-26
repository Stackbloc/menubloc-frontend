/**
 * "On my way, N minutes away" for a planned event (Andre 2026-12-26). The diner picks the minutes;
 * no location is used. The server shows it only to the host and the people going, on the day.
 */
import { useEffect, useState } from "react";
import { clearPlanArrival, getSocialPlanDetail, setPlanArrival } from "../../../lib/consumerApi.js";

const MINUTES = [5, 10, 15, 20, 30];
const labelFor = (m) => (m >= 30 ? "30+" : String(m));

export default function ArrivalBox({ source, planRef }) {
  const [arrival, setArrival] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => getSocialPlanDetail(source, planRef))
      .then((r) => alive && setArrival(r?.plan?.arrival || null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [source, planRef]);
  if (!arrival || (!arrival.can_share && !arrival.people.length)) return null;

  async function choose(minutes) {
    setBusy(true);
    setError("");
    try {
      if (arrival.mine === minutes) {
        await clearPlanArrival(source, planRef);
        setArrival({ ...arrival, mine: null });
      } else {
        const r = await setPlanArrival(source, planRef, minutes);
        setArrival(r.arrival);
      }
    } catch (err) {
      setError(err.message || "Couldn’t send");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-testid={`arrival-${source}-${planRef}`} style={{ display: "flex", flexDirection: "column", gap: 8, padding: "8px 0" }}>
      {arrival.people.map((p) => (
        <span key={p.user_id} style={{ fontSize: 14, fontWeight: 700, color: "#0f7a24" }}>
          {p.name} is on the way, {p.label}
        </span>
      ))}
      {arrival.can_share ? (
        <>
          <span style={{ fontSize: 13, color: "#475569" }}>
            {arrival.mine ? `You’re on the way, ${labelFor(arrival.mine)} minutes away. Tap it again to stop.` : "On my way, … minutes away"}
          </span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                disabled={busy}
                aria-pressed={arrival.mine === m}
                aria-label={`${labelFor(m)} minutes away`}
                onClick={() => void choose(m)}
                style={{ minWidth: 48, minHeight: 44, borderRadius: 999, border: "1px solid #0f7a24", cursor: "pointer", fontWeight: 700, background: arrival.mine === m ? "#0f7a24" : "#fff", color: arrival.mine === m ? "#fff" : "#0f7a24" }}
              >
                {labelFor(m)}
              </button>
            ))}
          </div>
        </>
      ) : null}
      {error ? <span role="alert" style={{ color: "#b42318", fontSize: 13 }}>{error}</span> : null}
    </div>
  );
}
