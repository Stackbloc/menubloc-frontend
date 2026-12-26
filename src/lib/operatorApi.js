import { noteSplitHoursSupport } from "./weeklyHours.js";
/**
 * ============================================================
 * Path: menubloc-frontend/src/lib/operatorApi.js
 * File: operatorApi.js
 * Date: 2026-03-23
 * Purpose:
 *   Shared operator API client.
 *   Every request uses credentials:'include' so session-based
 *   operator authentication persists across login and /me checks.
 * ============================================================
 */

import { appendLanguageParam, readStoredLanguage, withLanguageHeaders } from "./languageApi.js";

const VITE_ENV = import.meta.env || {};
const DEFAULT_PROD_API_BASE = "https://menubloc-backend-production.up.railway.app";
const API = (
  VITE_ENV.VITE_API_BASE_URL ||
  (VITE_ENV.DEV ? "http://localhost:3001" : DEFAULT_PROD_API_BASE)
).replace(/\/$/, "");

// Exported for components that construct raw URLs (e.g. EventSource for SSE)
export const API_BASE = API;

async function req(path, opts = {}) {
  const language = opts.language || readStoredLanguage();
  const localizedPath = appendLanguageParam(path, language);
  const res = await fetch(`${API}${localizedPath}`, {
    credentials: "include",
    headers: withLanguageHeaders(
      { "Content-Type": "application/json", ...(opts.headers || {}) },
      language,
    ),
    ...opts,
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.error || `Request failed (${res.status})`);
    error.status = res.status;
    error.payload = json;
    throw error;
  }

  return json;
}

const get = (path) => req(path);
const post = (path, body) => req(path, { method: "POST", body: JSON.stringify(body) });
const patch = (path, body) => req(path, { method: "PATCH", body: JSON.stringify(body) });
const del = (path) => req(path, { method: "DELETE" });
const put = (path, body) => req(path, { method: "PUT", body: JSON.stringify(body) });

// ── Auth / Session ────────────────────────────────────────────────────────
export const getOperatorSession = () => get("/operator/auth/me");
export const loginOperator = (email, password) => post("/operator/auth/login", { email, password });
export const registerOperator = (email, password, full_name, consent = {}) =>
  post("/operator/auth/register", { email, password, full_name, ...consent });
export const logoutOperator = () => post("/operator/auth/logout", {});
export const sendOperatorEmailCode = (email) =>
  post("/restaurant-auth/send-email-code", { email });
export const resendOperatorEmailCode = (email) =>
  post("/restaurant-auth/resend-email-code", { email });
export const verifyOperatorEmailCode = (email, code) =>
  post("/restaurant-auth/verify-email-code", { email, code });
export const requestOperatorRecovery = (email, options = {}) =>
  post("/operator/auth/forgot", {
    email,
    ...(options.audience ? { audience: options.audience } : {}),
  });
export const validateOperatorResetToken = (token) =>
  get(`/operator/auth/reset-password?token=${encodeURIComponent(token)}`);
export const resetOperatorPassword = (token, password) =>
  post("/operator/auth/reset-password", { token, password });
export const changeOperatorPassword = (currentPassword, newPassword) =>
  post("/operator/auth/change-password", { current_password: currentPassword, new_password: newPassword });

// ── Subscription ──────────────────────────────────────────────────────────
export const getSubscription = () => get("/operator/subscription");
export const getPlans = () => get("/operator/subscription/plans");
export const upgradeSubscription = (body) => post("/operator/subscription/upgrade", body);
export const getBillingOverview = (rid) => get(`/operator/restaurants/${rid}/billing`);
export const openBillingPortal = async (rid, body = {}) => {
  const result = await post(`/operator/restaurants/${rid}/billing/portal`, body);
  if (result?.portal_url && typeof window !== "undefined") {
    window.location.assign(result.portal_url);
  }
  return result;
};

// ── Restaurant: Adobe Design / Export ─────────────────────────────────────
export const getAdobeDesignConfig = (rid) =>
  get(`/operator/restaurants/${rid}/design/adobe/config`);

export const getAdobeDesignManifest = (rid, params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ).toString();
  return get(`/operator/restaurants/${rid}/design/adobe/manifest${qs ? `?${qs}` : ""}`);
};

export async function downloadAdobePdfExport(rid, body) {
  const res = await fetch(`${API}/operator/restaurants/${rid}/design/adobe/export/pdf`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return {
    blob: await res.blob(),
    filename: res.headers.get("content-disposition") || null,
  };
}

export async function downloadAdobeDocumentExport(rid, body) {
  const res = await fetch(`${API}/operator/restaurants/${rid}/design/adobe/export/document`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return {
    blob: await res.blob(),
    filename: res.headers.get("content-disposition") || null,
  };
}

export const getAdobeSocialPrompt = (rid, body) =>
  post(`/operator/restaurants/${rid}/design/adobe/social/prompt`, body);

// ── Restaurant: Profile ───────────────────────────────────────────────────
export const getProfile = (rid) => get(`/operator/restaurants/${rid}/profile`);
export const updateProfile = (rid, body) => patch(`/operator/restaurants/${rid}/profile`, body);
export const publishProfile = (rid) => post(`/operator/restaurants/${rid}/profile/publish`, {});
export const updateStatusBanners = (rid, status_banners) =>
  put(`/operator/restaurants/${rid}/profile/status-banners`, { status_banners });
export const replaceStatusEvents = (rid, status_type, events) =>
  put(`/operator/restaurants/${rid}/profile/status-events`, { status_type, events });
export const setFeaturedDish = (rid, menu_item_id) =>
  patch(`/operator/restaurants/${rid}/profile/featured-dish`, { menu_item_id });
export const getFavoriteMenuItems = (rid) =>
  get(`/operator/restaurants/${rid}/profile/favorite-menu-items`);
export const updateFavoriteMenuItems = (rid, menuItemIds) =>
  patch(`/operator/restaurants/${rid}/profile/favorite-menu-items`, {
    menu_item_ids: menuItemIds,
  });
export const getProfileUpdates = (rid) =>
  get(`/operator/restaurants/${rid}/profile/profile-updates`);
export const createProfileUpdate = (rid, body) =>
  post(`/operator/restaurants/${rid}/profile/profile-updates`, body);
export const deleteProfileUpdate = (rid, updateId) =>
  del(`/operator/restaurants/${rid}/profile/profile-updates/${encodeURIComponent(updateId)}`);
export const uploadProfileLogo = (rid, file) => {
  const formData = new FormData();
  formData.append("logo", file);
  return reqForm(`/operator/restaurants/${rid}/profile/logo`, formData);
};
export const removeProfileLogo = (rid) =>
  del(`/operator/restaurants/${rid}/profile/logo`);
export const uploadProfileBanner = (rid, file) => {
  const formData = new FormData();
  formData.append("banner", file);
  return reqForm(`/operator/restaurants/${rid}/profile/banner`, formData);
};
export const removeProfileBanner = (rid) =>
  del(`/operator/restaurants/${rid}/profile/banner`);

// ── Restaurant: Onboarding Business Organization ──────────────────────────
export const getOwnedBusinessOrganization = (rid) =>
  get(`/operator/restaurants/${rid}/onboarding/organization`);
export const upsertOwnedBusinessOrganization = (rid, body) =>
  put(`/operator/restaurants/${rid}/onboarding/organization`, body);
export const completeOwnedBusinessOrganization = (rid, body = {}) =>
  post(`/operator/restaurants/${rid}/onboarding/organization/complete`, body);

// ── Restaurant: Onboarding Information (ownership-safe PATCH) ─────────────
export const getOwnedRestaurantInformation = (rid) =>
  get(`/operator/restaurants/${rid}/onboarding/information`);
export const updateOwnedRestaurantInformation = (rid, body) =>
  patch(`/operator/restaurants/${rid}/onboarding/information`, body);

// ── Foodservice distributors (optional usage; no outreach consent) ────────
export const listFoodserviceDistributors = () => get(`/operator/foodservice-distributors`);
export const getRestaurantDistributorUsage = (rid) =>
  get(`/operator/restaurants/${rid}/onboarding/distributors`);
export const putRestaurantDistributorUsage = (rid, distributorIds) =>
  put(`/operator/restaurants/${rid}/onboarding/distributors`, {
    distributor_ids: Array.isArray(distributorIds) ? distributorIds : [],
  });

// ── Distributor network relationships (Part 2) ────────────────────────────
export const getDistributorRelationships = (rid) =>
  get(`/operator/restaurants/${rid}/distributor-relationships`);
export const getPendingDistributorRelationships = (rid) =>
  get(`/operator/restaurants/${rid}/distributor-relationships/pending`);
export const acceptDistributorRelationship = (rid, relationshipId) =>
  post(`/operator/restaurants/${rid}/distributor-relationships/${relationshipId}/accept`, {});
export const declineDistributorRelationship = (rid, relationshipId) =>
  post(`/operator/restaurants/${rid}/distributor-relationships/${relationshipId}/decline`, {});
export const disconnectDistributorRelationship = (rid, relationshipId) =>
  post(`/operator/restaurants/${rid}/distributor-relationships/${relationshipId}/disconnect`, {});
export const getOperatorDistributorInbox = (rid) =>
  get(`/operator/restaurants/${rid}/distributor-relationships/messages/inbox`);
export const getOperatorDistributorMessages = (rid, relationshipId) =>
  get(`/operator/restaurants/${rid}/distributor-relationships/${relationshipId}/messages`);
export const postOperatorDistributorMessage = (rid, relationshipId, body) =>
  post(`/operator/restaurants/${rid}/distributor-relationships/${relationshipId}/messages`, {
    body,
  });

// ── Distributor public profile claims ─────────────────────────────────────
export const listDistributorProfileClaims = () =>
  get("/operator/distributor-profile-claims");
export const createDistributorProfileClaim = (body) =>
  post("/operator/distributor-profile-claims", body);
export const attachDistributorProfileClaim = (claimId) =>
  post("/operator/distributor-profile-claims/attach", { claim_id: claimId });

// ── Restaurant: Onboarding Locations ──────────────────────────────────────
export const getOwnedLocations = (rid) =>
  get(`/operator/restaurants/${rid}/onboarding/locations`);
export const createOwnedLocation = (rid, body) =>
  post(`/operator/restaurants/${rid}/onboarding/locations`, body);
export const updateOwnedLocation = (rid, locationId, body) =>
  patch(`/operator/restaurants/${rid}/onboarding/locations/${locationId}`, body);
export const deleteOwnedLocation = (rid, locationId) =>
  del(`/operator/restaurants/${rid}/onboarding/locations/${locationId}`);
export const setPrimaryOwnedLocation = (rid, primary_location_id) =>
  post(`/operator/restaurants/${rid}/onboarding/locations/primary`, {
    primary_location_id,
    // legacy alias accepted by backend during transition
    location_id: primary_location_id,
  });
export const reorderOwnedLocations = (rid, location_ids) =>
  post(`/operator/restaurants/${rid}/onboarding/locations/reorder`, { location_ids });
export async function downloadLocationImportTemplate(rid) {
  const language = readStoredLanguage();
  const localizedPath = appendLanguageParam(
    `/operator/restaurants/${rid}/onboarding/locations/import/template`,
    language
  );
  const res = await fetch(`${API}${localizedPath}`, {
    credentials: "include",
    headers: withLanguageHeaders({}, language),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return res.text();
}
export const validateLocationImport = (rid, body) =>
  post(`/operator/restaurants/${rid}/onboarding/locations/import/validate`, body);
export const confirmLocationImport = (rid, preview_id) =>
  post(`/operator/restaurants/${rid}/onboarding/locations/import/confirm`, { preview_id });
export const completeOwnedLocationsCheckpoint = (rid, body = {}) =>
  post(`/operator/restaurants/${rid}/onboarding/locations/complete`, body);
export const getOnboardingCheckpoint = (rid) =>
  get(`/operator/restaurants/${rid}/onboarding/checkpoint`);
export const markOnboardingStage = (rid, body) =>
  post(`/operator/restaurants/${rid}/onboarding/checkpoint/stage`, body);
export const getLaunchReadiness = (rid) =>
  get(`/operator/restaurants/${rid}/onboarding/launch-readiness`);

// ── Restaurant: Menus ─────────────────────────────────────────────────────
export const getMenus = (rid) => get(`/operator/restaurants/${rid}/menus`);
export const getRestaurantFoodIntelligence = (rid) => get(`/operator/restaurants/${rid}/food-intelligence`);
export const getRestaurantFoodIntelligenceValues = (rid, dimension) =>
  get(`/operator/restaurants/${rid}/food-intelligence/values/${encodeURIComponent(dimension)}`);
export const saveRestaurantFoodIntelligenceAssertion = (rid, body) =>
  post(`/operator/restaurants/${rid}/food-intelligence/assertions`, body);
export const saveRestaurantFoodIntelligenceBulk = (rid, body) =>
  post(`/operator/restaurants/${rid}/food-intelligence/bulk`, body);
export const createMenu = (rid, body) => post(`/operator/restaurants/${rid}/menus`, body);
export const getMenu = (rid, mid) => get(`/operator/restaurants/${rid}/menus/${mid}`);
export const updateMenu = (rid, mid, body) => patch(`/operator/restaurants/${rid}/menus/${mid}`, body);
export const publishMenu = (rid, mid) => post(`/operator/restaurants/${rid}/menus/${mid}/publish`, {});
export const archiveMenu = (rid, mid) => post(`/operator/restaurants/${rid}/menus/${mid}/archive`, {});
export const deleteMenu = (rid, mid) => del(`/operator/restaurants/${rid}/menus/${mid}`);

// ── Restaurant: Menu Items ────────────────────────────────────────────────
export const getMenuItems = (rid, mid) => get(`/operator/restaurants/${rid}/menus/${mid}/items`);
export const createMenuItem = (rid, mid, body) => post(`/operator/restaurants/${rid}/menus/${mid}/items`, body);
export const getMenuItem = (rid, iid) => get(`/operator/restaurants/${rid}/menu-items/${iid}`);
export const updateMenuItem = (rid, iid, body) => patch(`/operator/restaurants/${rid}/menu-items/${iid}`, body);
export const publishMenuItem = (rid, iid) => post(`/operator/restaurants/${rid}/menu-items/${iid}/publish`, {});

export const getMenuItemModifierGroups = (rid, mid, itemId, { source = "public" } = {}) =>
  get(
    `/operator/restaurants/${rid}/menus/${mid}/items/${itemId}/modifier-groups?source=${encodeURIComponent(source)}`
  );

export const putMenuItemModifierGroups = (rid, mid, itemId, modifier_groups, { source = "public" } = {}) =>
  put(
    `/operator/restaurants/${rid}/menus/${mid}/items/${itemId}/modifier-groups?source=${encodeURIComponent(source)}`,
    { modifier_groups, source }
  );
export const deleteMenuItem = (rid, iid) => del(`/operator/restaurants/${rid}/menu-items/${iid}`);
export const getPriceHistory = (rid, iid) => get(`/operator/restaurants/${rid}/menu-items/${iid}/price-history`);
export const submitMenuIntake = (rid, text) =>
  post(`/operator/restaurants/${rid}/menu-intake`, { text });

// ── Restaurant: CK structured menu editor (shared with owner Menu Manager) ─
function withUploadSession(path, uploadSessionId) {
  if (!uploadSessionId) return path;
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}upload_session_id=${encodeURIComponent(uploadSessionId)}`;
}

export const getCkMenus = (rid) => get(`/operator/restaurants/${rid}/ck-menus`);
export const getCkMenuFromUpload = (rid, uploadId) =>
  get(`/operator/restaurants/${rid}/ck-menus/from-upload/${encodeURIComponent(uploadId)}`);
export const getCkMenu = (rid, mid, uploadSessionId = null) =>
  get(withUploadSession(`/operator/restaurants/${rid}/ck-menus/${mid}`, uploadSessionId));
export const getCkMenuSourcePdf = (rid, mid, uploadSessionId = null) =>
  get(withUploadSession(`/operator/restaurants/${rid}/ck-menus/${mid}/source-pdf`, uploadSessionId));
export const updateCkMenu = (rid, mid, body, uploadSessionId = null) =>
  patch(withUploadSession(`/operator/restaurants/${rid}/ck-menus/${mid}`, uploadSessionId), {
    ...body,
    ...(uploadSessionId ? { upload_session_id: uploadSessionId } : {}),
  });
export const publishCkMenu = (rid, mid, uploadSessionId = null) =>
  post(withUploadSession(`/operator/restaurants/${rid}/ck-menus/${mid}/publish`, uploadSessionId), {
    ...(uploadSessionId ? { upload_session_id: uploadSessionId } : {}),
  });
export const unpublishCkMenu = (rid, mid, uploadSessionId = null) =>
  post(withUploadSession(`/operator/restaurants/${rid}/ck-menus/${mid}/unpublish`, uploadSessionId), {
    ...(uploadSessionId ? { upload_session_id: uploadSessionId } : {}),
  });
export const addCkMenuItem = (rid, mid, body, uploadSessionId = null) =>
  post(withUploadSession(`/operator/restaurants/${rid}/ck-menus/${mid}/items`, uploadSessionId), {
    ...body,
    ...(uploadSessionId ? { upload_session_id: uploadSessionId } : {}),
  });
export const updateCkMenuItem = (rid, mid, itemId, body, uploadSessionId = null) =>
  patch(
    withUploadSession(`/operator/restaurants/${rid}/ck-menus/${mid}/items/${itemId}`, uploadSessionId),
    { ...body, ...(uploadSessionId ? { upload_session_id: uploadSessionId } : {}) }
  );
export const deleteCkMenuItem = (rid, mid, itemId, uploadSessionId = null) =>
  del(withUploadSession(`/operator/restaurants/${rid}/ck-menus/${mid}/items/${itemId}`, uploadSessionId));

/** Adapter for SharedMenuEditor — binds optional upload_session_id for edit logging. */
export function createOperatorCkMenuApi(uploadSessionId = null) {
  return {
    updateItem: (rid, mid, itemId, body) => updateCkMenuItem(rid, mid, itemId, body, uploadSessionId),
    deleteItem: (rid, mid, itemId) => deleteCkMenuItem(rid, mid, itemId, uploadSessionId),
    addItem: (rid, mid, body) => addCkMenuItem(rid, mid, body, uploadSessionId),
    updateMenu: (rid, mid, body) => updateCkMenu(rid, mid, body, uploadSessionId),
    publishMenu: (rid, mid) => publishCkMenu(rid, mid, uploadSessionId),
    unpublishMenu: (rid, mid) => unpublishCkMenu(rid, mid, uploadSessionId),
  };
}

// ── Restaurant: Menu Worksheet (post-parse grid) ──────────────────────────
export const getMenuWorksheet = (rid, mid, uploadSessionId = null) =>
  get(withUploadSession(`/operator/restaurants/${rid}/menus/${mid}/worksheet`, uploadSessionId));

export const saveMenuWorksheet = (rid, mid, body) =>
  put(`/operator/restaurants/${rid}/menus/${mid}/worksheet`, body);

export const publishMenuWorksheet = (rid, mid, body = {}) =>
  post(`/operator/restaurants/${rid}/menus/${mid}/worksheet/publish`, body);

// ── Restaurant: Deals ─────────────────────────────────────────────────────
export const getDeals = (rid, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/operator/restaurants/${rid}/deals${qs ? `?${qs}` : ""}`);
};
export const createDeal = (rid, body) => post(`/operator/restaurants/${rid}/deals`, body);
export const getDeal = (rid, did) => get(`/operator/restaurants/${rid}/deals/${did}`);
export const updateDeal = (rid, did, body) => patch(`/operator/restaurants/${rid}/deals/${did}`, body);
export const publishDeal = (rid, did) => post(`/operator/restaurants/${rid}/deals/${did}/publish`, {});
export const pauseDeal = (rid, did) => post(`/operator/restaurants/${rid}/deals/${did}/pause`, {});
export const deleteDeal = (rid, did) => del(`/operator/restaurants/${rid}/deals/${did}`);

// Diner deal reports for this restaurant (plan 78; edit + remove 2026-11-28). Informational only, never a deal.
// CK decides every write. Remove = the report only; the diner's clip stays their post.
const dealReportsPath = (rid, id = "", action = "") =>
  `/operator/restaurants/${rid}/deal-reports${id ? `/${id}` : ""}${action ? `/${action}` : ""}`;
export const getDealReports = (rid) => get(dealReportsPath(rid));
export const extendDealReport = (rid, id, showUntil) => post(dealReportsPath(rid, id, "extend"), { show_until: showUntil });
export const respondDealReport = (rid, id, response, ownerDealId = null) =>
  post(dealReportsPath(rid, id, "response"), ownerDealId ? { response, owner_deal_id: ownerDealId } : { response });
export const editDealReport = (rid, id, body) => post(dealReportsPath(rid, id, "edit"), body);
export const removeDealReport = (rid, id) => post(dealReportsPath(rid, id, "remove"), {});
export const getDealBillboard    = (rid, did)       => get(`/operator/restaurants/${rid}/deals/${did}/billboard`);
export const upsertDealBillboard = (rid, did, body) => put(`/operator/restaurants/${rid}/deals/${did}/billboard`, body);
export const removeDealBillboard = (rid, did)       => del(`/operator/restaurants/${rid}/deals/${did}/billboard`);
export const uploadBillboardPhoto = (rid, did, file) => {
  const fd = new FormData();
  fd.append("photo", file);
  return fetch(`${API}/operator/restaurants/${rid}/deals/${did}/billboard/photo`, {
    method: "POST",
    credentials: "include",
    body: fd,
  }).then(r => r.json());
};
export const uploadDealMediaPhoto = (rid, did, file) => {
  const fd = new FormData();
  fd.append("photo", file);
  return fetch(`${API}/operator/restaurants/${rid}/deals/${did}/media/photo`, {
    method: "POST",
    credentials: "include",
    body: fd,
  }).then(r => r.json());
};
export const uploadDealMediaVideo = (rid, did, file) => {
  const fd = new FormData();
  fd.append("photo", file);
  return fetch(`${API}/operator/restaurants/${rid}/deals/${did}/media/video`, {
    method: "POST",
    credentials: "include",
    body: fd,
  }).then(async (r) => {
    const data = await r.json();
    if (!r.ok) {
      const err = new Error(data?.error || "Deal video upload failed");
      err.payload = data;
      throw err;
    }
    return data;
  });
};

// ── Restaurant: public Feed video (creator = restaurant profile) ───────────
export const uploadRestaurantFeedVideoMedia = (rid, file) => {
  const fd = new FormData();
  fd.append("photo", file);
  return reqForm(`/operator/restaurants/${rid}/feed-video/photo`, fd);
};
export const postRestaurantFeedVideo = (rid, body) =>
  post(`/operator/restaurants/${rid}/feed-video`, body);

export const listOperatorProfileVideos = (rid, params = {}) => {
  const qs = new URLSearchParams();
  if (params.limit != null) qs.set("limit", String(params.limit));
  const serialized = qs.toString();
  return get(
    `/operator/restaurants/${rid}/profile-videos${serialized ? `?${serialized}` : ""}`
  );
};

export const removeOperatorProfileVideo = (rid, kind, videoId) =>
  del(`/operator/restaurants/${rid}/profile-videos/${encodeURIComponent(kind)}/${encodeURIComponent(videoId)}`);

// ── Restaurant: QR Kit Orders ─────────────────────────────────────────────
export const getQrKitPreviewUrl = (rid, params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ).toString();
  return `${API}/operator/restaurants/${rid}/qr-kit-orders/preview${qs ? `?${qs}` : ""}`;
};
export const getQrMerchandiseCatalog = (rid) =>
  get(`/operator/restaurants/${rid}/qr-kit-orders/catalog`);
export const getQrMerchandiseQuote = (rid, params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ).toString();
  return get(`/operator/restaurants/${rid}/qr-kit-orders/quote${qs ? `?${qs}` : ""}`);
};
export const requestQrMerchandiseBulkQuote = (rid, body) =>
  post(`/operator/restaurants/${rid}/qr-kit-orders/bulk-quote-requests`, body);
export const getQrMerchandiseEntitlements = (rid) =>
  get(`/operator/restaurants/${rid}/qr-kit-orders/entitlements`);
export const fulfillQrMerchandiseEntitlement = (rid, body) =>
  post(`/operator/restaurants/${rid}/qr-kit-orders/entitlements/fulfill`, body);
export const createQrKitOrder = (rid, body) => post(`/operator/restaurants/${rid}/qr-kit-orders`, body);
export const getQrKitOrder = (rid, orderId) => get(`/operator/restaurants/${rid}/qr-kit-orders/${orderId}`);
export const getMarketplaceOrderHistory = (rid) =>
  get(`/operator/restaurants/${rid}/qr-kit-orders/history`);
export const getMarketplaceProduct = (rid, slug) =>
  get(`/operator/restaurants/${rid}/qr-kit-orders/products/${encodeURIComponent(slug)}`);

export const getMarketplaceServiceListings = (rid, params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ).toString();
  return get(`/operator/restaurants/${rid}/marketplace-services/listings${qs ? `?${qs}` : ""}`);
};
export const getMarketplaceServiceListing = (rid, ref) =>
  get(`/operator/restaurants/${rid}/marketplace-services/listings/${encodeURIComponent(ref)}`);
export const getMarketplaceServiceProjects = (rid) =>
  get(`/operator/restaurants/${rid}/marketplace-services/projects`);
export const checkoutMarketplaceService = (rid, body) =>
  post(`/operator/restaurants/${rid}/marketplace-services/checkout`, body);
export const confirmMarketplaceServiceProject = (rid, projectId, body) =>
  post(`/operator/restaurants/${rid}/marketplace-services/projects/${encodeURIComponent(projectId)}/confirm`, body);

export async function uploadQrDoorPhoto(rid, file) {
  const formData = new FormData();
  formData.append("photo", file);
  const res = await fetch(`${API}/operator/restaurants/${rid}/qr-kit-orders/door-photo`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Upload failed (${res.status})`);
  return json;
}

export async function uploadMarketplaceArtwork(rid, file) {
  const formData = new FormData();
  formData.append("artwork", file);
  const res = await fetch(`${API}/operator/restaurants/${rid}/qr-kit-orders/artwork`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Fall back to legacy door-photo endpoint if artwork route is unavailable.
    return uploadQrDoorPhoto(rid, file);
  }
  return json;
}

// ── Restaurant: Primary Digital QR ───────────────────────────────────────
export const getPrimaryQr = (rid) => get(`/operator/restaurants/${rid}/qr`);

// ── Restaurant: Sticker QR (/r/DOOR-...) ─────────────────────────────────
export const getOperatorQrStickers = (rid) => get(`/operator/restaurants/${rid}/qr-stickers`);
export const validateOperatorQrStickerActivation = (rid, body) =>
  post(`/operator/restaurants/${rid}/qr-stickers/activate/validate`, body);
export const activateOperatorQrSticker = (rid, body) =>
  post(`/operator/restaurants/${rid}/qr-stickers/activate`, body);
export const generateOperatorQrStickerBatch = (body) =>
  post(`/operator/qr-stickers/generate-batch`, body);
export const previewOperatorQrStickerUrl = (rid, qrCode) =>
  `${API}/operator/restaurants/${rid}/qr-stickers/${encodeURIComponent(qrCode)}/preview`;
export const downloadOperatorQrStickerUrl = (rid, qrCode) =>
  `${API}/operator/restaurants/${rid}/qr-stickers/${encodeURIComponent(qrCode)}/download`;
export const downloadOperatorQrStickerPngUrl = (rid, qrCode) =>
  `${API}/operator/restaurants/${rid}/qr-stickers/${encodeURIComponent(qrCode)}/download-png`;
export const deactivateOperatorQrSticker = (rid, qrCode) =>
  post(`/operator/restaurants/${rid}/qr-stickers/${encodeURIComponent(qrCode)}/deactivate`, {});
export const replaceOperatorQrSticker = (rid, qrCode) =>
  post(`/operator/restaurants/${rid}/qr-stickers/${encodeURIComponent(qrCode)}/replace`, {});

// ── PayPal Platform Billing (retained; disabled for new restaurant signups) ─
export const getPayPalCheckoutPlans = () =>
  get("/api/paypal/platform/plans");
export const createPayPalSubscriptionCheckout = (body) =>
  post("/api/paypal/platform/subscription-checkout", body);
export const cancelPayPalSubscription = (body) =>
  post("/api/paypal/platform/subscriptions/cancel", body);
export const getPayPalSubscriptionStatus = (restaurantId) =>
  get(`/api/paypal/platform/subscriptions/${restaurantId}`);
export const createPayPalMarketplaceReferral = (body) =>
  post("/api/paypal/platform/marketplace/referral-link", body);
export const getPayPalMarketplaceStatus = (restaurantId) =>
  get(`/api/paypal/platform/marketplace/status/${restaurantId}`);

// ── Stripe Platform Billing (primary for restaurant subscriptions + QR kits) ─
export const getCheckoutPlans = () =>
  get("/api/stripe/platform/plans");
export const createPlatformPaymentIntent = (body) =>
  post("/api/stripe/platform/payment-intents", body);
export const createPlatformCheckoutSession = (body) =>
  post("/api/stripe/platform/checkout-sessions", body);
export const createPlatformSubscription = (body) =>
  post("/api/stripe/platform/subscriptions", body);
export const cancelPlatformSubscription = (body) =>
  post("/api/stripe/platform/subscriptions/cancel", body);
export const getPlatformSubscriptionStatus = (restaurantId) =>
  get(`/api/stripe/platform/subscriptions/${restaurantId}`);

// ── Stripe Connect (marketplace restaurant payouts) ───────────────────────
export const getStripeConnectStatus = (restaurantId) =>
  get(`/api/stripe/connect/status/${restaurantId}`);
export const startStripeConnectOnboarding = (restaurantId) =>
  post("/api/stripe/connect/start", { restaurantId });
export const createStripeConnectDashboardLink = (restaurantId) =>
  post("/api/stripe/connect/dashboard-link", { restaurantId });

// ── Restaurant: Hours ─────────────────────────────────────────────────────
export const getHours = (rid) => get(`/operator/restaurants/${rid}/hours`).then(noteSplitHoursSupport);
export const updateHours = (rid, schedule) => put(`/operator/restaurants/${rid}/hours`, { schedule });
export const getExceptions = (rid) => get(`/operator/restaurants/${rid}/hours/exceptions`).then(noteSplitHoursSupport);
export const upsertException = (rid, body) => post(`/operator/restaurants/${rid}/hours/exceptions`, body);
export const deleteException = (rid, eid) => del(`/operator/restaurants/${rid}/hours/exceptions/${eid}`);

// ── Restaurant: Intent-Based Offers ─────────────────────────────────────────
export const getCartNegotiationSettings = (rid) =>
  get(`/operator/restaurants/${rid}/cart-negotiation`);
export const updateCartNegotiationSettings = (rid, body) =>
  patch(`/operator/restaurants/${rid}/cart-negotiation`, body);

// ── Restaurant: Meal Intel (Phase 8) ─────────────────────────────────────────
export const listRestaurantMealIntel = (rid) =>
  get(`/operator/restaurants/${rid}/meal-intel`);
export const createRestaurantMealIntel = (rid, body) =>
  post(`/operator/restaurants/${rid}/meal-intel`, body);
export const updateRestaurantMealIntel = (rid, mealIntelId, body) =>
  patch(`/operator/restaurants/${rid}/meal-intel/${mealIntelId}`, body);
export const publishRestaurantMealIntel = (rid, mealIntelId) =>
  post(`/operator/restaurants/${rid}/meal-intel/${mealIntelId}/publish`, {});
export const archiveRestaurantMealIntel = (rid, mealIntelId) =>
  post(`/operator/restaurants/${rid}/meal-intel/${mealIntelId}/archive`, {});

// ── Restaurant: Cravings (counts only) ───────────────────────────────────────
export const getCravingDemand = (rid) => get(`/operator/restaurants/${rid}/craving/demand`);
export const createCravingOffer = (rid, body) =>
  post(`/operator/restaurants/${rid}/craving/offers`, body);

export const getUnlockSavingsSettings = (rid) =>
  get(`/operator/restaurants/${rid}/unlock-savings`);
export const updateUnlockSavingsSettings = (rid, body) =>
  patch(`/operator/restaurants/${rid}/unlock-savings`, body);

// ── Restaurant: Display Settings (TV Menu Board) ──────────────────────────
export const getDisplaySettings = (rid) =>
  get(`/operator/restaurants/${rid}/display-settings`);
export const updateDisplaySettings = (rid, body) =>
  patch(`/operator/restaurants/${rid}/display-settings`, body);

// ── Restaurant: Menu Appearance (Default v1 chrome) ───────────────────────
export const getMenuAppearance = (rid) =>
  get(`/operator/restaurants/${rid}/menu-appearance`);
export const updateMenuAppearance = (rid, menuAppearanceKey) =>
  patch(`/operator/restaurants/${rid}/menu-appearance`, {
    menu_appearance_key: menuAppearanceKey,
  });

// ── Restaurant: Menu Wallpaper (Default v1 pattern) ───────────────────────
export const getMenuWallpaper = (rid) =>
  get(`/operator/restaurants/${rid}/menu-wallpaper`);
export const updateMenuWallpaper = (rid, menuWallpaperKey) =>
  patch(`/operator/restaurants/${rid}/menu-wallpaper`, {
    menu_wallpaper_key: menuWallpaperKey,
  });
export const randomizeMenuWallpaper = (rid, body = {}) =>
  req(`/operator/restaurants/${rid}/menu-wallpaper/randomize`, {
    method: "POST",
    body: JSON.stringify(body || {}),
  });
export const keepMenuWallpaper = (rid, body = {}) =>
  req(`/operator/restaurants/${rid}/menu-wallpaper/keep`, {
    method: "POST",
    body: JSON.stringify(body || {}),
  });

// ── Restaurant: Menu Themes (Design Lab) ──────────────────────────────────
export const getMenuThemes = (rid) =>
  get(`/operator/restaurants/${rid}/menu-themes`);
export const saveMenuTheme = (rid, slot, body) =>
  req(`/operator/restaurants/${rid}/menu-themes/${slot}`, { method: "PUT", body: JSON.stringify(body) });
export const activateMenuTheme = (rid, slot) =>
  req(`/operator/restaurants/${rid}/menu-themes/${slot}/activate`, { method: "PATCH", body: "{}" });

// ── Restaurant: Delivery Accounts ─────────────────────────────────────────
export const getDeliverySettings = (rid) =>
  get(`/operator/restaurants/${rid}/delivery`);
export const updateDeliverySettings = (rid, body) =>
  patch(`/operator/restaurants/${rid}/delivery/settings`, body);
export const saveDeliveryProviderAccount = (rid, provider, body) =>
  req(`/operator/restaurants/${rid}/delivery/providers/${provider}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
export const disconnectDeliveryProviderAccount = (rid, provider) =>
  del(`/operator/restaurants/${rid}/delivery/providers/${provider}`);

// ── Restaurant: Orders (existing endpoints — do not remove) ───────────────
export const getRestaurantOrders = (rid, params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ).toString();
  return get(`/api/orders/restaurant/${rid}${qs ? `?${qs}` : ""}`);
};
export const getRestaurantOrderDetail = (orderId) =>
  get(`/api/orders/${orderId}/detail`);
export const updateRestaurantOrderStatus = (orderId, orderStatus) =>
  patch(`/api/orders/${orderId}/status`, { orderStatus });

// ── Restaurant: Order Receiver (KDS operator endpoints) ───────────────────
export const getLiveOrders = (rid) =>
  get(`/operator/restaurants/${rid}/orders/live`);

export const getOrderAvailability = (rid) =>
  get(`/operator/restaurants/${rid}/orders/availability`);

export const updateOrderAvailability = (rid, body) =>
  patch(`/operator/restaurants/${rid}/orders/availability`, body);

export const getOperatorOrderDetail = (rid, orderId) =>
  get(`/operator/restaurants/${rid}/orders/${orderId}`);

export const acceptOrder = (rid, orderId) =>
  post(`/operator/restaurants/${rid}/orders/${orderId}/accept`, {});

export const confirmOrder = (rid, orderId) =>
  acceptOrder(rid, orderId);

export const cancelOrder = (rid, orderId, reason = "") =>
  post(`/operator/restaurants/${rid}/orders/${orderId}/cancel`, {
    cancellation_reason: reason,
  });

export const declineOrder = (rid, orderId, body = {}) =>
  post(`/operator/restaurants/${rid}/orders/${orderId}/decline`, body);

export const markOrderPreparing = (rid, orderId) =>
  post(`/operator/restaurants/${rid}/orders/${orderId}/prepare`, {});

export const markOrderReady = (rid, orderId) =>
  post(`/operator/restaurants/${rid}/orders/${orderId}/ready`, {});

export const markOrderCompleted = (rid, orderId) =>
  post(`/operator/restaurants/${rid}/orders/${orderId}/complete`, {});

export const confirmDeliveryPickup = (rid, orderId) =>
  post(`/operator/restaurants/${rid}/orders/${orderId}/picked-up`, {});

export const retryOrderDeliveryDispatch = (rid, orderId) =>
  post(`/operator/restaurants/${rid}/orders/${orderId}/delivery/dispatch`, {});

export const getOrderHistory = (rid, params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  ).toString();
  return get(`/operator/restaurants/${rid}/orders/history${qs ? `?${qs}` : ""}`);
};

export const getRestaurantOrderFeedback = (rid, params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  ).toString();
  return get(
    `/operator/restaurants/${rid}/order-feedback${qs ? `?${qs}` : ""}`
  );
};

export const getRestaurantFoodComments = (rid, params = {}) => {
  const qs = new URLSearchParams(
    Object.entries({ scope: "all", ...params }).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  ).toString();
  return get(`/operator/restaurants/${rid}/comments${qs ? `?${qs}` : ""}`);
};
export const replyRestaurantFoodComment = (rid, commentId, content) =>
  post(`/operator/restaurants/${rid}/comments/${commentId}/replies`, { content });
export const featureRestaurantFoodComment = (rid, commentId) =>
  post(`/operator/restaurants/${rid}/comments/${commentId}/feature`, {});
export const unfeatureRestaurantFoodComment = (rid, commentId) =>
  del(`/operator/restaurants/${rid}/comments/${commentId}/feature`);
// Plan 40 (backend mig 0426): remove a discussion comment from the restaurant's profile.
export const removeRestaurantFoodComment = (rid, commentId) =>
  del(`/operator/restaurants/${rid}/comments/${commentId}`);
// Feed comments about this restaurant or its dishes: inbox, reply as the restaurant, remove.
export const getRestaurantFeedComments = (rid, before = "") =>
  get(`/operator/restaurants/${rid}/feed-comments${before ? `?before=${encodeURIComponent(before)}` : ""}`);
export const getRestaurantCommentsNewCount = (rid) => get(`/operator/restaurants/${rid}/feed-comments/new-count`);
export const replyRestaurantFeedComment = (rid, commentId, body) =>
  post(`/operator/restaurants/${rid}/feed-comments/${commentId}/replies`, { body });
export const removeRestaurantFeedComment = (rid, commentId) =>
  del(`/operator/restaurants/${rid}/feed-comments/${commentId}`);

// ── Restaurant: Menu Studio — Schedules (Pro) ─────────────────────────────
export const duplicateMenu = (rid, mid) =>
  post(`/operator/restaurants/${rid}/menus/${mid}/duplicate`, {});
export const getMenuSchedules = (rid, mid) =>
  get(`/operator/restaurants/${rid}/menus/${mid}/schedules`);
export const createMenuSchedule = (rid, mid, body) =>
  post(`/operator/restaurants/${rid}/menus/${mid}/schedules`, body);
export const updateMenuSchedule = (rid, mid, sid, body) =>
  req(`/operator/restaurants/${rid}/menus/${mid}/schedules/${sid}`, { method: "PATCH", body: JSON.stringify(body) });
export const deleteMenuSchedule = (rid, mid, sid) =>
  del(`/operator/restaurants/${rid}/menus/${mid}/schedules/${sid}`);
export const activateMenuNow = (rid, mid) =>
  post(`/operator/restaurants/${rid}/menus/${mid}/activate-now`, {});
export const clearMenuOverride = (rid) =>
  del(`/operator/restaurants/${rid}/menus/override`);
export const getActiveMenu = (rid) =>
  get(`/operator/restaurants/${rid}/menus/active-menu`);

// ── Restaurant: Menu Studio — Outputs (Pro) ───────────────────────────────
export const getMenuOutputs = (rid) =>
  get(`/operator/restaurants/${rid}/outputs`);
export const createMenuOutput = (rid, body) =>
  post(`/operator/restaurants/${rid}/outputs`, body);
export const triggerMenuOutputExport = (rid, oid) =>
  post(`/operator/restaurants/${rid}/outputs/${oid}/export`, {});
export const deleteMenuOutput = (rid, oid) =>
  del(`/operator/restaurants/${rid}/outputs/${oid}`);

// ── Restaurant: Menu Studio — Brand (Pro) ─────────────────────────────────
export const getBrandProfile = (rid) =>
  get(`/operator/restaurants/${rid}/brand`);
export const updateBrandProfile = (rid, body) =>
  patch(`/operator/restaurants/${rid}/brand`, body);
export const getWindowsPhotoOrientation = (rid) =>
  get(`/operator/restaurants/${rid}/brand/windows-photo-orientation`);
export const updateWindowsPhotoOrientation = (rid, windows_photo_orientation) =>
  patch(`/operator/restaurants/${rid}/brand/windows-photo-orientation`, {
    windows_photo_orientation,
  });
export const uploadBrandLogo = (rid, body) =>
  post(`/operator/restaurants/${rid}/brand/logo`, body);
export const removeBrandLogo = (rid) =>
  del(`/operator/restaurants/${rid}/brand/logo`);
export const uploadBrandHero = (rid, file) => {
  const formData = new FormData();
  formData.append("hero", file);
  return reqForm(`/operator/restaurants/${rid}/brand/hero`, formData);
};
export const removeBrandHero = (rid) =>
  del(`/operator/restaurants/${rid}/brand/hero`);

// ── Menu item photos ──────────────────────────────────────────────────────
export const listMenuItemPhotos = (itemId) =>
  get(`/operator/menu-items/${itemId}/photos`);
export const uploadMenuItemPhoto = (itemId, file, { isPrimary = true } = {}) => {
  const formData = new FormData();
  formData.append("photo", file);
  if (isPrimary) formData.append("is_primary", "true");
  return reqForm(`/operator/menu-items/${itemId}/photo`, formData);
};
// ── Photo Import (same importer as the owner Photo Bot; restaurant-scoped) ──
const photoImportPath = (rid, action) => `/operator/restaurants/${encodeURIComponent(rid)}/photo-import/${action}`;
/** Read-only: fetch source photos and suggested matches. body = { url }. */
export const previewPhotoImport = (rid, body) => post(photoImportPath(rid, "preview"), body);
/** Import approved pairs: body = { url, selections: [{ image_id, menu_item_id }] }. */
export const applyPhotoImport = (rid, body) => post(photoImportPath(rid, "apply"), body);
/** Read-only: match uploaded photo file names. body = { filenames: [...] }. */
export const previewPhotoImportUpload = (rid, body) => post(photoImportPath(rid, "upload-preview"), body);
/** Read-only: match the Photo Bot bookmark's list. body = { page_url, items }. */
export const previewPhotoImportHelper = (rid, body) => post(photoImportPath(rid, "helper-preview"), body);
/** Import approved pairs from the bookmark's list: body = { page_url, items, selections }. */
export const applyPhotoImportHelper = (rid, body) => post(photoImportPath(rid, "helper-apply"), body);
/** Import uploaded files: files = File[], selections = [{ image_id: <file name>, menu_item_id }]. */
export function applyPhotoImportUpload(rid, files, selections) {
  const fd = new FormData();
  for (const file of files) fd.append("photos", file, file.name);
  fd.append("selections", JSON.stringify(selections));
  return reqForm(photoImportPath(rid, "upload-apply"), fd);
}
export const patchMenuItemPhoto = (photoId, body) =>
  patch(`/operator/menu-item-photos/${photoId}`, body);
export const deleteMenuItemPhoto = (photoId) =>
  del(`/operator/menu-item-photos/${photoId}`);
export const restoreMenuItemPhoto = (photoId) =>
  patch(`/operator/menu-item-photos/${photoId}`, { status: "active", is_primary: true });

// ── Restaurant: Adobe Usage (Pro) ─────────────────────────────────────────
export const getAdobeUsageSummary = (rid) =>
  get(`/operator/restaurants/${rid}/adobe-usage`);

// ── Support ───────────────────────────────────────────────────────────────
export const getHelpKnownIssues = () => get("/operator/help/known-issues");
export const getTickets = () => get("/operator/support/tickets");
export const createTicket = (body) => post("/operator/support/tickets", body);
export const replyTicket = (tid, message) => post(`/operator/support/tickets/${tid}/messages`, { message });

// ── Restaurant: Owner PIN / Security ─────────────────────────────────────
export const getSensitiveSession = (rid) =>
  get(`/operator/restaurants/${rid}/security/sensitive-session`);
export const setupOwnerPin = (rid, pin) =>
  post(`/operator/restaurants/${rid}/security/pin/setup`, { pin });
export const verifyOwnerPin = (rid, pin) =>
  post(`/operator/restaurants/${rid}/security/pin/verify`, { pin });
export const resetOwnerPin = (rid) =>
  post(`/operator/restaurants/${rid}/security/pin/reset`, {});

// ── Food Truck: Current Location ──────────────────────────────────────────
export const updateFoodTruckCurrentLocation = (id, data) =>
  patch(`/api/food-trucks/${id}/current-location`, data);

// ── Camera menu upload (page-by-page OCR + owner review) ───────────────────
async function reqForm(path, formData, { method = "POST" } = {}) {
  const language = readStoredLanguage();
  const localizedPath = appendLanguageParam(path, language);
  const res = await fetch(`${API}${localizedPath}`, {
    method,
    credentials: "include",
    headers: withLanguageHeaders({}, language),
    body: formData,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.error || json.message || `Request failed (${res.status})`);
    error.status = res.status;
    error.payload = json;
    throw error;
  }
  return json;
}

export const createMenuCameraSession = (restaurantId) =>
  post("/operator/menu-camera-upload/sessions", { restaurant_id: restaurantId });

export const getMenuCameraSession = (sessionId, restaurantId) =>
  get(
    `/operator/menu-camera-upload/sessions/${encodeURIComponent(sessionId)}?restaurant_id=${restaurantId}`
  );

export const uploadMenuCameraPage = (sessionId, restaurantId, pageNumber, formData) => {
  formData.set("restaurant_id", String(restaurantId));
  formData.set("page_number", String(pageNumber));
  return reqForm(`/operator/menu-camera-upload/sessions/${encodeURIComponent(sessionId)}/pages`, formData);
};

export const processMenuCameraPage = (sessionId, restaurantId, pageNumber) =>
  post(
    `/operator/menu-camera-upload/sessions/${encodeURIComponent(sessionId)}/pages/${pageNumber}/process`,
    { restaurant_id: restaurantId }
  );

export const updateMenuCameraPageItems = (sessionId, restaurantId, pageNumber, items) =>
  patch(
    `/operator/menu-camera-upload/sessions/${encodeURIComponent(sessionId)}/pages/${pageNumber}`,
    { restaurant_id: restaurantId, items }
  );

export const confirmMenuCameraPage = (sessionId, restaurantId, pageNumber) =>
  post(
    `/operator/menu-camera-upload/sessions/${encodeURIComponent(sessionId)}/pages/${pageNumber}/confirm`,
    { restaurant_id: restaurantId }
  );

export const finalizeMenuCameraSession = (sessionId, restaurantId) =>
  post(
    `/operator/menu-camera-upload/sessions/${encodeURIComponent(sessionId)}/finalize`,
    { restaurant_id: restaurantId }
  );

/** Phase 3 Venue capability + Events/Venue package shell */
export const getRestaurantCapabilities = (rid) =>
  get(`/operator/restaurants/${encodeURIComponent(String(rid))}/capabilities`);

export const setRestaurantCapability = (rid, key, body = {}) =>
  put(
    `/operator/restaurants/${encodeURIComponent(String(rid))}/capabilities/${encodeURIComponent(String(key))}`,
    body
  );

export const getRestaurantVenuePackage = (rid) =>
  get(`/operator/restaurants/${encodeURIComponent(String(rid))}/capabilities/venue-package`);

// Engagement analytics for one authorized restaurant (owner/manager). Params: from, to (YYYY-MM-DD).
export const getRestaurantEngagementAnalytics = (rid, params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v != null && v !== "")
  ).toString();
  return get(`/operator/restaurants/${encodeURIComponent(String(rid))}/analytics${qs ? `?${qs}` : ""}`);
};

export const listVenueEvents = (rid, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(
    `/operator/restaurants/${encodeURIComponent(String(rid))}/events${qs ? `?${qs}` : ""}`
  );
};
export const createVenueEvent = (rid, body) =>
  post(`/operator/restaurants/${encodeURIComponent(String(rid))}/events`, body);
export const getVenueEvent = (rid, eventId) =>
  get(
    `/operator/restaurants/${encodeURIComponent(String(rid))}/events/${encodeURIComponent(String(eventId))}`
  );
export const updateVenueEvent = (rid, eventId, body) =>
  patch(
    `/operator/restaurants/${encodeURIComponent(String(rid))}/events/${encodeURIComponent(String(eventId))}`,
    body
  );
export const publishVenueEvent = (rid, eventId) =>
  post(
    `/operator/restaurants/${encodeURIComponent(String(rid))}/events/${encodeURIComponent(String(eventId))}/publish`,
    {}
  );
export const pauseVenueEvent = (rid, eventId) =>
  post(
    `/operator/restaurants/${encodeURIComponent(String(rid))}/events/${encodeURIComponent(String(eventId))}/pause`,
    {}
  );
export const deleteVenueEvent = (rid, eventId) =>
  del(
    `/operator/restaurants/${encodeURIComponent(String(rid))}/events/${encodeURIComponent(String(eventId))}`
  );
export const createVenueEventTicketType = (rid, eventId, body) =>
  post(
    `/operator/restaurants/${encodeURIComponent(String(rid))}/events/${encodeURIComponent(String(eventId))}/ticket-types`,
    body
  );
export const updateVenueEventTicketType = (rid, eventId, ticketTypeId, body) =>
  patch(
    `/operator/restaurants/${encodeURIComponent(String(rid))}/events/${encodeURIComponent(String(eventId))}/ticket-types/${encodeURIComponent(String(ticketTypeId))}`,
    body
  );
export const deleteVenueEventTicketType = (rid, eventId, ticketTypeId) =>
  del(
    `/operator/restaurants/${encodeURIComponent(String(rid))}/events/${encodeURIComponent(String(eventId))}/ticket-types/${encodeURIComponent(String(ticketTypeId))}`
  );

// ── Restaurant: Reservations (Social Dining Phase 4, BE mig 0443) ──────────
/** → { available, enabled, today, requests, confirmed_today, confirmed_later, other_today } */
export const getReservations = (rid) => get(`/operator/restaurants/${rid}/reservations`);
export const setReservationsEnabled = (rid, enabled) =>
  put(`/operator/restaurants/${rid}/reservations/settings`, { enabled: enabled === true });
export const acceptReservation = (rid, id) => post(`/operator/restaurants/${rid}/reservations/${id}/accept`, {});
export const declineReservation = (rid, id) => post(`/operator/restaurants/${rid}/reservations/${id}/decline`, {});
export const markReservationEntered = (rid, id, entered) =>
  put(`/operator/restaurants/${rid}/reservations/${id}/entered`, { entered: entered === true });
