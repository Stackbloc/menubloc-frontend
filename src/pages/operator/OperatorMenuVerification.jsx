import React from "react";
import OperatorLayout from "./OperatorLayout.jsx";
import { useOperator } from "../../context/OperatorContext.jsx";
import HeldMenuVerificationPanel from "../../components/HeldMenuVerificationPanel.jsx";
import { getHeldForRestaurant, listHeldForRestaurant, verifyHeldForRestaurant } from "../../lib/operatorMenuVerificationApi.js";

/**
 * Route: /operator/menu-verification. Menus that diners or your team submitted for this restaurant wait here until
 * you compare them with the original pages. Nothing is published without it.
 */
export default function OperatorMenuVerification() {
  const { selectedRestaurant } = useOperator();
  const restaurantId = selectedRestaurant?.id ?? selectedRestaurant?.restaurant_id ?? null;
  const api = React.useMemo(() => ({
    list: () => listHeldForRestaurant(restaurantId),
    detail: (src, id) => getHeldForRestaurant(src, id),
    verify: (src, id) => verifyHeldForRestaurant(src, id),
  }), [restaurantId]);
  return (
    <OperatorLayout>
      <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>Menus to verify</h1>
      {restaurantId
        ? <HeldMenuVerificationPanel key={restaurantId} api={api} />
        : <p style={{ color: "#8a9ab0" }}>Select a restaurant to see the menus waiting for it.</p>}
    </OperatorLayout>
  );
}
