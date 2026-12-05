/**
 * 2026-12-05 (Andre): the On the Way sentence, with the named restaurant as a link — "🚶 OTW to Bossa
 * Nova", or "🚶 OTW to try Pasta at Bossa Nova". A Menuply restaurant opens its profile; a typed place
 * opens its address in Maps (with no address there is nowhere to go, so it's plain text). App: OtwText.tsx.
 */
import { Link } from "react-router-dom";
import { onTheWayLead } from "../../lib/onTheWay.js";

const link = { color: "inherit", fontWeight: 700, textDecoration: "underline" };

export default function OtwText({ run }) {
  const testId = `otw-place-${run.id}`;
  const stop = (e) => e.stopPropagation();
  return (
    <span data-testid={`otw-text-${run.id}`}>
      {onTheWayLead(run)}
      {run.restaurantId ? (
        <Link to={`/restaurants/${run.restaurantId}`} style={link} onClick={stop} data-testid={testId}>{run.restaurantName}</Link>
      ) : run.address ? (
        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${run.restaurantName}, ${run.address}`)}`} target="_blank" rel="noreferrer" style={link} onClick={stop} data-testid={testId}>{run.restaurantName}</a>
      ) : (
        <span data-testid={testId}>{run.restaurantName}</span>
      )}
    </span>
  );
}
