import { useEffect } from "react";
import { useOperator } from "../context/OperatorContext.jsx";

/**
 * Pages opened by URL (/operator/restaurants/:restaurantId/...) call this so the rest of the
 * operator panel (nav, other tools, reloads) follows the restaurant that page is showing.
 * Only restaurants the operator has access to can be selected; the server re-checks every call.
 */
export function useRouteRestaurantSync(restaurantId) {
  const { restaurants, selectedRestaurant, setSelectedRestaurant } = useOperator();
  useEffect(() => {
    const id = Number(restaurantId);
    if (!id || Number(selectedRestaurant?.id) === id) return;
    const match = restaurants.find((r) => Number(r.id) === id);
    if (match) setSelectedRestaurant(match);
  }, [restaurantId, restaurants, selectedRestaurant?.id, setSelectedRestaurant]);
}
