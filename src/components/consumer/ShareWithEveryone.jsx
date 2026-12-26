/**
 * The diner's sharing choice for a meal (Andre 2026-12-25). Off: only their Connects see it
 * (market_discoverable false). On: it may appear on restaurant pages and other public places.
 */
export default function ShareWithEveryone({ checked, onChange, disabled = false }) {
  return (
    <label style={{ display: "flex", alignItems: "flex-start", gap: 8, width: "100%", fontSize: 13, cursor: "pointer" }} data-testid="share-with-everyone">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        Share with everyone
        <span style={{ display: "block", opacity: 0.75 }}>Off: only your Connects can see it.</span>
      </span>
    </label>
  );
}
