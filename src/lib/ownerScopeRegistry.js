/**
 * R-026: every owner route declares what its work covers. A test fails when a route in App.jsx is missing here.
 *
 *   restaurant  inherits the active restaurant and sends it with writes
 *   record      the opened record (menu, upload, job) decides the restaurant; never retargeted
 *   page        the page chooses its own scope and says so (restaurant or all)
 *   filter      lists across restaurants
 *   chain       a franchise or its stores
 *   global      not about one restaurant
 *
 * `phase` is the R-026 phase that finishes connecting the screen.
 */

export const OWNER_ROUTE_SCOPES = [
  ["/owner/restaurant-manager", "restaurant", 1],
  ["/owner/restaurants/:restaurantId/menus/:menuId/edit", "record", 1],
  ["/owner/deals", "restaurant", 1],
  ["/owner/platform-deals", "global"],
  ["/owner/platform-menus", "global"],
  ["/owner/platform-menu-items", "global"],
  ["/owner/menu-cleanup", "page", 1],
  ["/owner/restaurant-menu", "restaurant", 1],
  ["/owner/menubot", "record", 2],
  ["/owner/menubot/history", "filter", 2],
  ["/owner/menubot/cluster", "global", 2],
  ["/owner/knowledge-bot", "record", 2],
  ["/owner/knowledge-bot/history", "filter", 2],
  ["/owner/photo-bot", "page", 2],
  ["/owner/hours-mini", "page", 2],
  ["/owner/bots/nutribot", "global", 2],
  ["/owner/bots/hours-bot", "global", 2],
  ["/owner/bots/address-bot", "global", 2],
  ["/owner/menu-manager/uploads/:uploadId", "record", 2],
  ["/owner/menu-manager/uploads/:uploadId/review-items", "record", 2],
  ["/owner/restaurant-management", "filter", 3],
  ["/owner/restaurants", "filter", 3],
  ["/owner/menu-items", "filter", 3],
  ["/owner/menu-pipeline", "filter", 3],
  ["/owner/search/meal-time", "filter", 3],
  ["/owner/intelligence/*", "filter", 3],
  ["/owner/qr-stickers", "filter", 3],
  ["/owner/ads", "filter", 3],
  ["/owner/reports", "filter", 3],
  ["/owner/public-circles", "global"],
  ["/owner/clusters", "global"],
  ["/owner/clusters/:clusterId", "global"],
  ["/owner/menus", "filter", 3],
  ["/owner/held-menus", "filter", 3],
  ["/owner/menu-verification", "filter", 3],
  ["/owner/videos", "filter", 4],
  ["/owner/bots/franchise-bot", "chain"],
  ["/owner/bots/location-bot", "chain"],
  ["/owner/bots/cluster-check", "global"],
  ["/owner/bots/seo-bot", "global"],
  ["/owner/bots/health-dept-bot", "global"],
  ["/owner/bots/agent", "global"],
  ["/owner/bots", "global"],
  ["/owner", "global"],
  ["/owner/agent-000", "global"],
  ["/owner/agent-000/:tab", "global"],
  ["/owner/agent-000/talk/:conversationId", "global"],
  ["/owner/teach", "global"],
  ["/owner/teach/:conversationId", "global"],
  ["/owner/knowledge", "global"],
  ["/owner/knowledge/:sourceId", "global"],
  ["/owner/training-lab", "global"],
  ["/owner/training-lab/:caseId", "global"],
  ["/owner/analytics", "global"],
  ["/owner/diners", "global"],
  ["/owner/connects-live", "global"],
  ["/owner/diners/usc", "global"],
  ["/owner/diners/list", "global"],
  ["/owner/diners/:dinerId", "global"],
  ["/owner/venues", "global"],
  ["/owner/venues/:id", "global"],
  ["/owner/health", "global"],
  ["/owner/errors", "global"],
  ["/owner/feedback", "global"],
  ["/owner/food-intelligence/*", "global"],
  ["/owner/menu-designs", "global"],
  ["/owner/support", "global"],
  ["/owner/support/:ticketId", "global"],
  ["/owner/help", "global"],
  ["/owner/qr-stickers", "filter", 3],
  ["/owner/feed-invite-qr", "global"],
  ["/owner/market-expansion", "global"],
  ["/owner/phms/*", "global"],
  ["/owner/homepage", "global"],
  ["/owner/deployments", "global"],
  ["/owner/login", "global"],
  ["/owner/recover", "global"],
  ["/owner/reset-password", "global"],
  // Redirects to the screens above.
  ["/owner/search-analytics", "global"],
  ["/owner/profile-manager", "global"],
  ["/owner/menu-manager", "global"],
  ["/owner/menu-uploads", "global"],
  ["/owner/menu-uploads/:uploadId", "global"],
  ["/owner/menu-uploads/:uploadId/review-items", "global"],
  ["/owner/bots/language-bot", "global"],
];

function pattern(route) {
  const body = route.replace(/\/\*$/, "(?:/.*)?").replace(/:[A-Za-z]+/g, "([^/]+)");
  return new RegExp(`^${body}/?$`);
}

/**
 * What the screen at this address covers.
 * restaurantId: the restaurant the address names. follows: whether the screen should show the active restaurant
 * (so a bare address picks it up again).
 */
export function ownerScreen(pathname, search = "") {
  const params = new URLSearchParams(search);
  const exact = OWNER_ROUTE_SCOPES.find(([route]) => !route.includes(":") && !route.includes("*") && pattern(route).test(pathname));
  const row = exact || OWNER_ROUTE_SCOPES.find(([route]) => pattern(route).test(pathname));
  let scope = row ? row[1] : "global";
  let restaurantId = null;
  let follows = false;

  if (row?.[0] === "/owner/restaurant-manager") {
    const activity = params.get("tab") === "activity" || params.get("status") || params.get("today") || params.get("last7days");
    if (activity) scope = "filter";
    else {
      restaurantId = Number(params.get("restaurant")) || null;
      follows = params.get("create") !== "1";
    }
  } else if (row?.[0] === "/owner/menubot/history" && Number(params.get("restaurant"))) {
    scope = "restaurant";
    restaurantId = Number(params.get("restaurant"));
  } else if (row?.[0] === "/owner/restaurant-menu") {
    restaurantId = Number(params.get("restaurant")) || null;
    if (!restaurantId) scope = "filter"; // the menu list
  } else if (row?.[0] === "/owner/deals") {
    restaurantId = Number(params.get("restaurant")) || null;
    follows = Boolean(restaurantId) || params.get("view") === "manage";
    if (!follows) scope = "global";
  } else if (row?.[0] === "/owner/restaurants/:restaurantId/menus/:menuId/edit") {
    restaurantId = Number(pathname.split("/")[3]) || null;
  }
  return { scope, restaurantId, follows };
}

// The sidebar's Platform group (2026-12-27, Andre): system-wide pages, which show no one restaurant.
const PLATFORM_PAGES = [
  "/owner/analytics", "/owner/platform-menu-items", "/owner/platform-deals", "/owner/diners",
  "/owner/connects-live", "/owner/videos", "/owner/phms", "/owner/health", "/owner/errors", "/owner/feedback",
  "/owner/clusters", "/owner/food-intelligence", "/owner/reports", "/owner/public-circles", "/owner/deployments", "/owner/intelligence", "/owner/venues", "/owner/ads",
];
// Also no one restaurant: these two bots only deal with restaurants Menuply does not have yet (2026-12-27, Andre).
PLATFORM_PAGES.push("/owner/bots/health-dept-bot", "/owner/bots/agent");
export function isPlatformPage(pathname) {
  return pathname === "/owner" || PLATFORM_PAGES.some((base) => pathname === base || pathname.startsWith(`${base}/`));
}
