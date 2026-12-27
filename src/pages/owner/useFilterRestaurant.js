// R-026 phase 3: a list across restaurants starts on the active restaurant, with a visible "Show all".
import { useSearchParams } from "react-router-dom";
import { useActiveRestaurant } from "./OwnerRestaurantContextHeader.jsx";

/**
 * only: the restaurant the list is narrowed to, or null. `explicit` is true while the administrator has searched or
 * filtered: that always looks across every restaurant. showAll writes scope=all, so it stays all on refresh.
 */
export function useFilterRestaurant(explicit = false) {
  const active = useActiveRestaurant();
  const [search, setSearch] = useSearchParams();
  const only = !explicit && search.get("scope") !== "all" && active?.id ? active : null;
  const showAll = () => {
    const next = new URLSearchParams(search);
    next.set("scope", "all");
    setSearch(next, { replace: true });
  };
  return { only, showAll };
}
