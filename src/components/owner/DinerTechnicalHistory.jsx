import React, { useEffect, useState } from "react";
import { getUxUserHistory } from "../../lib/ownerUxHealthApi.js";
import { OWNER_COLORS } from "../../pages/owner/OwnerLayout.jsx";
import UxEventsTable from "./UxEventsTable.jsx";

/** R-024: a diner's failures and recoveries. Opening it is written to the access log. */
export default function DinerTechnicalHistory({ dinerId }) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });

  useEffect(() => {
    let live = true;
    setState({ loading: true, data: null, error: "" });
    getUxUserHistory("diner", dinerId)
      .then((data) => live && setState({ loading: false, data, error: "" }))
      .catch(() => live && setState({ loading: false, data: null, error: "Technical history could not load." }));
    return () => { live = false; };
  }, [dinerId]);

  const { loading, data, error } = state;
  const note = (text) => <div style={{ fontSize: 12, color: OWNER_COLORS.muted }}>{text}</div>;

  return (
    <section data-testid="diner-technical-history" style={{ marginTop: 18 }}>
      <div style={{ fontSize: 13, fontWeight: 800, color: OWNER_COLORS.ink, marginBottom: 8 }}>Technical History</div>
      {loading ? note("Loading…")
        : error ? note(error)
        : data.available === false ? note("Technical monitoring is not set up yet.")
        : !data.events?.length ? note(data.monitoring_on ? "No technical problems recorded." : "Monitoring is off, so nothing has been recorded.")
        : <UxEventsTable events={data.events} />}
    </section>
  );
}
