import React, { useEffect, useState } from "react";
import { getSubjectScope } from "../lib/subjectScopeApi.js";

/**
 * Shared by any form that is about a restaurant that may be a chain. It asks the server whether the activity needs a
 * specific location:
 *   independent restaurant        renders nothing (it is its own location)
 *   chain + brand-level activity  "applies to every <chain> location"; no store question
 *   chain + location activity     asks for the location by rendering `renderLocationPicker` (the form's existing
 *                                 store picker); `onScope` reports requires_location so the form can block submit
 * Unknown answers fail closed: the location is required.
 */
export default function BrandOrLocationChoice({ restaurantId, activity, renderLocationPicker, onScope, getScope = getSubjectScope }) {
  const [scope, setScope] = useState(null);
  useEffect(() => {
    let live = true;
    setScope(null);
    if (!restaurantId) { onScope?.({ requires_location: true, known: false }); return undefined; }
    getScope(restaurantId, activity)
      .then((s) => { if (live) { setScope(s); onScope?.(s); } })
      .catch(() => { if (live) { const s = { requires_location: true, known: false }; setScope(s); onScope?.(s); } });
    return () => { live = false; };
  }, [restaurantId, activity]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!scope || !scope.chain) return null;
  if (!scope.requires_location) {
    return <p data-testid="brand-level">This applies to every {scope.chain.name || "chain"} location. You do not need to choose a store.</p>;
  }
  if (scope.picked_is_brand_record === false) {
    // A chain store is already chosen: the location-specific information is for this store only.
    return <p data-testid="this-location-only">These prices are for this {scope.chain.name || "chain"} location only.</p>;
  }
  return (
    <div data-testid="location-required">
      <p>Choose the {scope.chain.name || "chain"} location this is about.</p>
      {renderLocationPicker ? renderLocationPicker(scope) : null}
    </div>
  );
}
