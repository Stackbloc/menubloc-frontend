/**
 * Operator restaurant selection (R-049): which restaurant the operator is working on survives
 * reloads. Stored per operator id, id only (no restaurant data). The server still checks the
 * operator's access to the restaurant on every call; a stored id that is no longer one of the
 * operator's restaurants is ignored.
 */

const PREFIX = "menuply.operator.selectedRestaurant.";

function storage() {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readStoredRestaurantId(operatorId, store = storage()) {
  if (!operatorId || !store) return null;
  try {
    const n = Number(store.getItem(PREFIX + operatorId));
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function storeRestaurantId(operatorId, restaurantId, store = storage()) {
  if (!operatorId || !store) return;
  try {
    if (restaurantId) store.setItem(PREFIX + operatorId, String(restaurantId));
    else store.removeItem(PREFIX + operatorId);
  } catch {
    /* storage unavailable: selection just won't survive a reload */
  }
}

/** Current selection if still valid, else the stored one, else the first restaurant. */
export function pickRestaurant(restaurants, { currentId = null, storedId = null } = {}) {
  if (!restaurants?.length) return null;
  const byId = (id) => (id ? restaurants.find((r) => Number(r.id) === Number(id)) : null);
  return byId(currentId) || byId(storedId) || restaurants[0];
}
