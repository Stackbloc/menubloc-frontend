import { noteSplitHoursSupport } from "./weeklyHours.js";
import {
  clipManagerUploadTimeoutMs,
  putBlobWithProgress,
} from "./multipartUpload.js";

const VITE_ENV = import.meta.env || {};
const DEFAULT_PROD_API_BASE = "https://menubloc-backend-production.up.railway.app";
const API = (
  VITE_ENV.VITE_API_BASE_URL ||
  (VITE_ENV.DEV ? "http://localhost:3001" : DEFAULT_PROD_API_BASE)
).replace(/\/$/, "");

export const OWNER_API_BASE = API;

async function req(path, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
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
const put = (path, body) => req(path, { method: "PUT", body: JSON.stringify(body) });
const patch = (path, body) => req(path, { method: "PATCH", body: JSON.stringify(body) });
const del = (path) => req(path, { method: "DELETE" });

/** Owner video uploads can be large; Railway + H.264 normalize often needs minutes. */
const OWNER_VIDEO_UPLOAD_TIMEOUT_MS = 5 * 60 * 1000;
/** Menu PDF/photo OCR can take several minutes per page on Railway. */
const OWNER_MENU_UPLOAD_TIMEOUT_MS = 15 * 60 * 1000;

function mapOwnerUploadNetworkError(err, kind = "upload") {
  const name = String(err?.name || "");
  const msg = String(err?.message || "");
  const code = String(err?.code || "");
  const isMenu = kind === "menu";
  if (
    name === "AbortError" ||
    code === "UPLOAD_CLIENT_TIMEOUT" ||
    /aborted|timeout/i.test(msg)
  ) {
    return new Error(
      isMenu
        ? "Menu upload timed out while reading the page. Stay on this tab and retry one file at a time (clear photos parse faster than huge multi-page PDFs)."
        : "Video upload timed out. Stay on this tab, keep a strong connection, and retry. If it keeps failing, try a smaller file (under ~100 MB). This is not a length limit."
    );
  }
  if (code === "UPLOAD_OFFLINE" || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    return new Error(
      isMenu
        ? "You appear offline. Reconnect and retry the menu upload."
        : "You appear offline. Reconnect and stay on this tab while the video uploads. This is not a length limit."
    );
  }
  if (
    code === "UPLOAD_NETWORK" ||
    /failed to fetch|networkerror|load failed|network request failed|err_network/i.test(msg)
  ) {
    return new Error(
      isMenu
        ? "Menu upload lost its connection while OCR was still running. Stay on this tab and retry one file at a time — this is not a 100 MB size limit."
        : "Connection interrupted during upload (common on weak cellular). Stay on this tab and retry — Wi‑Fi is more reliable. This is not a length limit."
    );
  }
  return err instanceof Error ? err : new Error(msg || "Upload failed");
}

/** Parse legacy JSON or NDJSON heartbeat streams from POST /menu-upload/pdf. */
function parseOwnerUploadResponseBody(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return {};
  if (!trimmed.includes("\n")) {
    return JSON.parse(trimmed);
  }
  const lines = trimmed
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  let last = null;
  for (const line of lines) {
    last = JSON.parse(line);
  }
  if (!last || typeof last !== "object") return {};
  if (last.type === "result") {
    const { type: _type, ...payload } = last;
    return payload;
  }
  if (last.type === "error") {
    const status = Number(last.http_status) || 500;
    const error = new Error(last.error || `Request failed (${status})`);
    error.status = status;
    error.payload = last;
    throw error;
  }
  // Last line was a ping only (unexpected) — fall back to last object.
  return last;
}

async function postFormData(path, formData, opts = {}) {
  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 0;
  const controller = timeoutMs ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;
  try {
    const res = await fetch(`${API}${path}`, {
      credentials: "include",
      method: "POST",
      body: formData,
      signal: controller?.signal,
      // No Content-Type header — browser sets multipart/form-data with boundary automatically
    });
    const rawText = await res.text();
    let json = {};
    try {
      json = parseOwnerUploadResponseBody(rawText);
    } catch (parseErr) {
      if (parseErr?.status) throw parseErr;
      if (!res.ok) {
        const error = new Error(`Request failed (${res.status})`);
        error.status = res.status;
        throw error;
      }
      throw parseErr;
    }
    if (!res.ok) {
      const error = new Error(json.error || `Request failed (${res.status})`);
      error.status = res.status;
      error.payload = json;
      throw error;
    }
    return json;
  } catch (err) {
    if (opts.mapNetworkError) {
      const kind = opts.networkErrorKind || "upload";
      throw mapOwnerUploadNetworkError(err, kind);
    }
    throw err;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export const getOwnerSession = () => get("/api/owner/auth/me");
export const loginOwner = (email, password) => post("/api/owner/auth/login", { email, password });
export const verifyOwner2FA = (code) => post("/api/owner/auth/verify-2fa", { code });
export const logoutOwner = () => post("/api/owner/auth/logout", {});

export const getOwnerDashboardSummary = () => get("/api/owner/dashboard/summary");
export const getOwnerGrowthDetails = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.metric) qs.set("metric", params.metric);
  if (params.interval) qs.set("interval", params.interval);
  if (params.plan_code) qs.set("plan_code", params.plan_code);
  if (params.limit != null) qs.set("limit", String(params.limit));
  qs.set("timezone", params.timezone || "America/Los_Angeles");
  const serialized = qs.toString();
  return get(`/api/owner/dashboard/growth/details${serialized ? `?${serialized}` : ""}`);
};
export const getOwnerDinerAccounts = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.limit != null) qs.set("limit", String(params.limit));
  // Diner Intelligence Stage 1: server-side search + paging (page, page_size 25|50|100, q, sort).
  for (const key of ["page", "page_size", "q", "sort"]) {
    if (params[key] != null && params[key] !== "") qs.set(key, String(params[key]));
  }
  const serialized = qs.toString();
  return get(`/api/owner/dashboard/diners${serialized ? `?${serialized}` : ""}`);
};
export const getOwnerDinerCapabilityStats = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.interval) qs.set("interval", params.interval);
  const serialized = qs.toString();
  return get(`/api/owner/dashboard/diners/stats${serialized ? `?${serialized}` : ""}`);
};
// Diner Intelligence Stage 3: Live Activity (range 1d|7d|30d|90d, cluster_id) + online diner directory.
export const getOwnerDinerLive = (params = {}) => {
  const qs = new URLSearchParams();
  for (const key of ["range", "cluster_id"]) if (params[key]) qs.set(key, String(params[key]));
  const serialized = qs.toString();
  return get(`/api/owner/dashboard/diners/live${serialized ? `?${serialized}` : ""}`);
};
/** R-049: platform-wide Connects Live (aggregate counts only). params: window, from, to, cluster_id, meal. */
export const getOwnerConnectsLive = (params = {}) => {
  const qs = new URLSearchParams();
  for (const key of ["window", "from", "to", "cluster_id", "meal"]) {
    if (params[key] != null && params[key] !== "") qs.set(key, String(params[key]));
  }
  const serialized = qs.toString();
  return get(`/api/owner/dashboard/diners/connects-live${serialized ? `?${serialized}` : ""}`);
};

/** R-049: Connects Session Success Rate (aggregate). params: from, to, cluster_id. */
export const getOwnerConnectsSessionSuccess = (params = {}) => {
  const qs = new URLSearchParams();
  for (const key of ["from", "to", "cluster_id"]) {
    if (params[key] != null && params[key] !== "") qs.set(key, String(params[key]));
  }
  const serialized = qs.toString();
  return get(`/api/owner/dashboard/diners/connects-sessions${serialized ? `?${serialized}` : ""}`);
};

export const getOwnerOnlineDiners = (params = {}) => {
  const qs = new URLSearchParams();
  for (const key of ["page", "page_size", "q", "sort", "platform", "cluster_id", "state"]) {
    if (params[key] != null && params[key] !== "") qs.set(key, String(params[key]));
  }
  const serialized = qs.toString();
  return get(`/api/owner/dashboard/diners/online${serialized ? `?${serialized}` : ""}`);
};
// Diner Intelligence Stage 4: one diner's lifetime + period numbers (range today…365d | custom from/to | lifetime).
export const getOwnerDinerIntelligence = (id, params = {}) => {
  const qs = new URLSearchParams();
  for (const key of ["range", "from", "to"]) if (params[key]) qs.set(key, String(params[key]));
  const serialized = qs.toString();
  return get(`/api/owner/dashboard/diners/${encodeURIComponent(String(id))}/intelligence${serialized ? `?${serialized}` : ""}`);
};
// Diner Intelligence Stage 5: Acquisition / Engagement / Retention / Dining / Discovery (+ CSV).
function dinerSectionsQuery(params = {}) {
  const qs = new URLSearchParams();
  for (const key of ["range", "from", "to", "cluster_id"]) if (params[key]) qs.set(key, String(params[key]));
  const serialized = qs.toString();
  return serialized ? `?${serialized}` : "";
}
export const getOwnerDinerSections = (params = {}) => get(`/api/owner/dashboard/diners/sections${dinerSectionsQuery(params)}`);
export const downloadOwnerDinerSectionsCsv = async (params = {}) => {
  const res = await fetch(`${API}/api/owner/dashboard/diners/sections.csv${dinerSectionsQuery(params)}`, { credentials: "include" });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    const error = new Error(json.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return res.blob();
};
// Diner Intelligence Stage 6: Social Network Health, USC launch view, drill-down lists (+ CSV).
const NETWORK_KEYS = ["range", "from", "to", "cluster_id", "set", "cohort_from", "cohort_to", "tier", "source", "page", "page_size"];
export function dinerNetworkQuery(params = {}) {
  const qs = new URLSearchParams();
  for (const key of NETWORK_KEYS) if (params[key] != null && params[key] !== "" && params[key] !== 0) qs.set(key, String(params[key]));
  const serialized = qs.toString();
  return serialized ? `?${serialized}` : "";
}
export const getOwnerDinerNetwork = (params = {}) => get(`/api/owner/dashboard/diners/network${dinerNetworkQuery(params)}`);
export const getOwnerDinerUsc = (params = {}) => get(`/api/owner/dashboard/diners/usc${dinerNetworkQuery(params)}`);
export const getOwnerDinerList = (params = {}) => get(`/api/owner/dashboard/diners/list${dinerNetworkQuery(params)}`);
export const downloadOwnerDinerListCsv = async (params = {}) => {
  const res = await fetch(`${API}/api/owner/dashboard/diners/list.csv${dinerNetworkQuery(params)}`, { credentials: "include" });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    const error = new Error(json.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return res.blob();
};
// Diner Intelligence Stage 7: Network Builder (Network Value leaderboard + period social columns) + CSV.
const BUILDER_KEYS = ["range", "from", "to", "sort", "dir", "classification", "repeat", "plans", "page", "page_size"];
export function dinerBuildersQuery(params = {}) {
  const qs = new URLSearchParams();
  for (const key of BUILDER_KEYS) if (params[key] != null && params[key] !== "") qs.set(key, String(params[key]));
  const serialized = qs.toString();
  return serialized ? `?${serialized}` : "";
}
export const getOwnerDinerBuilders = (params = {}) => get(`/api/owner/dashboard/diners/builders${dinerBuildersQuery(params)}`);
export const downloadOwnerDinerBuildersCsv = async (params = {}) => {
  const res = await fetch(`${API}/api/owner/dashboard/diners/builders.csv${dinerBuildersQuery(params)}`, { credentials: "include" });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    const error = new Error(json.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return res.blob();
};
export const getOwnerDinerDetail = (id, params = {}) => {
  const qs = new URLSearchParams();
  if (params.interval) qs.set("interval", params.interval);
  const serialized = qs.toString();
  return get(
    `/api/owner/dashboard/diners/${encodeURIComponent(String(id))}${serialized ? `?${serialized}` : ""}`
  );
};
export const getOwnerTrafficAnalytics = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/analytics/traffic${qs ? `?${qs}` : ""}`);
};
export const getOwnerSearchAnalytics = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/analytics/searches${qs ? `?${qs}` : ""}`);
};
// Engagement analytics (engagement_events). Params: from, to, restaurant_id, cluster_id, event_name, placement_class.
function engagementQuery(params = {}) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value != null && value !== "") qs.set(key, String(value));
  }
  const serialized = qs.toString();
  return serialized ? `?${serialized}` : "";
}
export const getOwnerEngagementOverview = (params = {}) =>
  get(`/api/owner/analytics/engagement/overview${engagementQuery(params)}`);
export const getOwnerEngagementCluster = (clusterId, params = {}) =>
  get(`/api/owner/analytics/engagement/clusters/${encodeURIComponent(String(clusterId))}${engagementQuery(params)}`);
/** Restaurant report PDF to share with the restaurant. Params: from, to. Resolves to a Blob. */
export async function downloadOwnerRestaurantReportPdf(restaurantId, params = {}) {
  const res = await fetch(
    `${API}/api/owner/analytics/engagement/restaurants/${encodeURIComponent(String(restaurantId))}/report.pdf${engagementQuery(params)}`,
    { credentials: "include" }
  );
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    const error = new Error(json.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return res.blob();
}

// Owner Analytics hub (mig 0409). Ranges are America/Los_Angeles days; cluster_id 0 = Menuply-wide.
function hubQuery(params = {}) {
  const qs = new URLSearchParams();
  for (const key of ["from", "to", "cluster_id", "grain"]) {
    if (params[key] != null && params[key] !== "") qs.set(key, String(params[key]));
  }
  const serialized = qs.toString();
  return serialized ? `?${serialized}` : "";
}

export const getOwnerAnalyticsHub = (params = {}) => get(`/api/owner/analytics/hub${hubQuery(params)}`);
export const getOwnerAnalyticsCampaigns = (params = {}) => get(`/api/owner/analytics/hub/campaigns${hubQuery(params)}`);

// Atomic networks (mig 0410): Owner-managed rosters + network links. Analytics groupings only.
const NETS = "/api/owner/analytics/networks";
export const getOwnerNetworks = ({ cluster_id, archived } = {}) =>
  get(`${NETS}?${new URLSearchParams({ cluster_id: String(cluster_id || 0), ...(archived ? { archived: "1" } : {}) })}`);
export const createOwnerNetwork = (body) => post(NETS, body);
export const updateOwnerNetwork = (id, body) => patch(`${NETS}/${encodeURIComponent(String(id))}`, body);
export const getOwnerNetworkMembers = (id) => get(`${NETS}/${encodeURIComponent(String(id))}/members`);
export const addOwnerNetworkMember = (id, identifier) => post(`${NETS}/${encodeURIComponent(String(id))}/members`, { identifier });
export const removeOwnerNetworkMember = (id, userId) =>
  del(`${NETS}/${encodeURIComponent(String(id))}/members/${encodeURIComponent(String(userId))}`);
// Network Value & Rewards (mig 0415). Owner-only.
const NV = "/api/owner/analytics/network-value";
const nvQuery = (params = {}, keys = []) => {
  const qs = new URLSearchParams();
  for (const key of keys) if (params[key] != null && params[key] !== "" && params[key] !== false) qs.set(key, String(params[key]));
  const s = qs.toString();
  return s ? `?${s}` : "";
};
export const getOwnerNetworkValueOverview = (p) => get(`${NV}/overview${nvQuery(p, ["cluster_id", "as_of"])}`);
export const getOwnerNetworkValueLeaderboard = (p) =>
  get(`${NV}/leaderboard${nvQuery(p, ["cluster_id", "as_of", "classification", "min_nvs", "max_nvs", "active", "sort", "dir", "limit", "offset"])}`);
export const getOwnerNetworkValueClusters = (p) => get(`${NV}/clusters${nvQuery(p, ["as_of"])}`);
export const getOwnerNetworkValueUser = (id) => get(`${NV}/users/${encodeURIComponent(String(id))}`);
export const getOwnerNetworkValueSettings = () => get(`${NV}/settings`);
export const saveOwnerNetworkValueSettings = (settings) => put(`${NV}/settings`, { settings });
export const getOwnerRewardTypes = () => get(`${NV}/reward-types`);
export const createOwnerRewardType = (body) => post(`${NV}/reward-types`, body);
export const updateOwnerRewardType = (id, body) => patch(`${NV}/reward-types/${encodeURIComponent(String(id))}`, body);
export const getOwnerRewardEligible = (id, p) => get(`${NV}/reward-types/${encodeURIComponent(String(id))}/eligible${nvQuery(p, ["cluster_id"])}`);
export const getOwnerRewards = (p) => get(`${NV}/rewards${nvQuery(p, ["status"])}`);
export const proposeOwnerReward = (body) => post(`${NV}/rewards`, body);
export const actOnOwnerReward = (id, action, body = {}) =>
  post(`${NV}/rewards/${encodeURIComponent(String(id))}/${encodeURIComponent(action)}`, body);

export const getOwnerNetworkReport = (params = {}) => {
  const qs = new URLSearchParams();
  for (const key of ["from", "to", "cluster_id", "network_id"]) {
    if (params[key] != null && params[key] !== "" && params[key] !== 0) qs.set(key, String(params[key]));
  }
  return get(`${NETS}/report?${qs}`);
};

async function ownerAnalyticsDownload(path) {
  const res = await fetch(`${API}${path}`, { credentials: "include" });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    const error = new Error(json.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return res.blob();
}

export const downloadOwnerAnalyticsDailyCsv = (params = {}) =>
  ownerAnalyticsDownload(`/api/owner/analytics/hub/daily.csv${hubQuery(params)}`);
export const downloadOwnerAnalyticsCampaignsCsv = (params = {}) =>
  ownerAnalyticsDownload(`/api/owner/analytics/hub/campaigns.csv${hubQuery(params)}`);
export const downloadOwnerAnalyticsCampaignPdf = (kind, id, params = {}) =>
  ownerAnalyticsDownload(
    `/api/owner/analytics/hub/campaigns/${encodeURIComponent(kind)}/${encodeURIComponent(String(id))}/report.pdf${hubQuery(params)}`
  );

function intelligenceQueryString(params = {}) {
  const qs = new URLSearchParams();
  if (params.start_date) qs.set("start_date", params.start_date);
  if (params.end_date) qs.set("end_date", params.end_date);
  if (params.timezone) qs.set("timezone", params.timezone);
  const serialized = qs.toString();
  return serialized ? `?${serialized}` : "";
}

export const getOwnerIntelligenceOverview = (params = {}) =>
  get(`/api/owner/intelligence/overview${intelligenceQueryString(params)}`);
export const getOwnerIntelligenceSearchDemand = (params = {}) =>
  get(`/api/owner/intelligence/search-demand${intelligenceQueryString(params)}`);
export const getOwnerIntelligenceSiteActivity = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.start_date) qs.set("start_date", params.start_date);
  if (params.end_date) qs.set("end_date", params.end_date);
  if (params.timezone) qs.set("timezone", params.timezone);
  if (params.location_label) qs.set("location_label", params.location_label);
  const serialized = qs.toString();
  return get(`/api/owner/intelligence/site-activity${serialized ? `?${serialized}` : ""}`);
};
export const getOwnerIntelligenceSiteActivityCity = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.start_date) qs.set("start_date", params.start_date);
  if (params.end_date) qs.set("end_date", params.end_date);
  if (params.timezone) qs.set("timezone", params.timezone);
  if (params.location_label) qs.set("location_label", params.location_label);
  const serialized = qs.toString();
  return get(`/api/owner/intelligence/site-activity/city${serialized ? `?${serialized}` : ""}`);
};
export const getOwnerIntelligenceGeo = (params = {}) =>
  get(`/api/owner/intelligence/geo${intelligenceQueryString(params)}`);
export const getOwnerIntelligenceGeoState = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.start_date) qs.set("start_date", params.start_date);
  if (params.end_date) qs.set("end_date", params.end_date);
  if (params.timezone) qs.set("timezone", params.timezone);
  if (params.state) qs.set("state", params.state);
  const serialized = qs.toString();
  return get(`/api/owner/intelligence/geo/state${serialized ? `?${serialized}` : ""}`);
};
export const getOwnerIntelligenceMenu = (params = {}) =>
  get(`/api/owner/intelligence/menu${intelligenceQueryString(params)}`);
export const getOwnerIntelligenceRestaurant = (params = {}) =>
  get(`/api/owner/intelligence/restaurant${intelligenceQueryString(params)}`);
export const getOwnerIntelligenceMarket = (params = {}) =>
  get(`/api/owner/intelligence/market${intelligenceQueryString(params)}`);
export const getOwnerIntelligenceRevenue = (params = {}) =>
  get(`/api/owner/intelligence/revenue${intelligenceQueryString(params)}`);
export const getOwnerRestaurantSignups = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/restaurants/signups${qs ? `?${qs}` : ""}`);
};
export const searchOwnerRestaurants = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/restaurants/search${qs ? `?${qs}` : ""}`);
};
export const getOwnerRestaurantsSummary = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/restaurants/summary${qs ? `?${qs}` : ""}`);
};
export const getOwnerRestaurantMarkets = () => get("/api/owner/restaurants/markets");
// Restaurant Management grid (plan 42): read-only, system-wide, server-side paging.
export const getOwnerRestaurantOperations = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/restaurants/operations${qs ? `?${qs}` : ""}`);
};
export const getOwnerRestaurantOperationClusters = () => get("/api/owner/restaurants/operations/clusters");
// 2026-11-20 (plan 68 step 3): restaurant panel, read only.
export const getOwnerRestaurantPanel = (restaurantId) =>
  get(`/api/owner/restaurants/operations/${encodeURIComponent(restaurantId)}/panel`);
// 2026-11-20 (plan 68 step 4, mig 0470): Undo one single edit from the change log.
export const undoOwnerRestaurantChange = (restaurantId, changeId, body = {}) =>
  post(`/api/owner/restaurants/operations/${encodeURIComponent(restaurantId)}/changes/${encodeURIComponent(changeId)}/undo`, body);
// Restaurant Management single edit (plan 42 step 3): existing writers, one transaction, audited.
export const getOwnerRestaurantEdit = (restaurantId) =>
  get(`/api/owner/restaurants/operations/${encodeURIComponent(restaurantId)}/edit`);
export const saveOwnerRestaurantEdit = (restaurantId, body) =>
  patch(`/api/owner/restaurants/operations/${encodeURIComponent(restaurantId)}`, body);
// Restaurant Management bulk edits (plan 42 step 4): preview → apply (one transaction) → undo.
export const getOwnerRestaurantBulkOps = () => get("/api/owner/restaurants/operations/bulk");
export const previewOwnerRestaurantBulk = (body) => post("/api/owner/restaurants/operations/bulk/preview", body);
// 2026-11-20 (plan 68 step 2): Coverage counts for the grid's filters, and hand a gap to a bot.
export const getOwnerRestaurantCoverage = (params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));
  return get(`/api/owner/restaurants/operations/coverage?${qs.toString()}`);
};
export const sendOwnerRestaurantCoverage = (body) => post("/api/owner/restaurants/operations/coverage/send", body);
export const applyOwnerRestaurantBulk = (opId) =>
  post(`/api/owner/restaurants/operations/bulk/${encodeURIComponent(opId)}/apply`, {});
export const undoOwnerRestaurantBulk = (opId) =>
  post(`/api/owner/restaurants/operations/bulk/${encodeURIComponent(opId)}/undo`, {});
// Today check (plan 42 step 2): would Today suggest it to a diner at a point? Read-only.
export const getOwnerRestaurantTodayCheck = (restaurantId, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/restaurants/operations/${encodeURIComponent(restaurantId)}/today-check${qs ? `?${qs}` : ""}`);
};
export const getOwnerRestaurantCuisines = () => get("/api/owner/restaurants/cuisines");
// Right now meal searches (plan 43): rules with versions/undo, pins & hides, Check meal search.
const MEAL_TIME = "/api/owner/search/meal-time";
export const getOwnerMealTimeRules = () => get(`${MEAL_TIME}/rules`);
export const saveOwnerMealTimeRules = (body) => put(`${MEAL_TIME}/rules`, body);
export const getOwnerMealTimeHistory = () => get(`${MEAL_TIME}/history`);
export const restoreOwnerMealTimeRules = (version, basedOn) =>
  post(`${MEAL_TIME}/rules/restore/${encodeURIComponent(version)}`, { based_on: basedOn });
export const getOwnerMealTimeOverrides = () => get(`${MEAL_TIME}/overrides`);
export const addOwnerMealTimeOverride = (body) => post(`${MEAL_TIME}/overrides`, body);
export const removeOwnerMealTimeOverride = (id) => del(`${MEAL_TIME}/overrides/${encodeURIComponent(id)}`);
export const putBackOwnerMealTimeOverride = (id) => post(`${MEAL_TIME}/overrides/${encodeURIComponent(id)}/put-back`, {});
export const getOwnerMealTimeDishes = (restaurantId, q = "") =>
  get(`${MEAL_TIME}/restaurants/${encodeURIComponent(restaurantId)}/dishes${q ? `?q=${encodeURIComponent(q)}` : ""}`);
export const checkOwnerMealTimeSearch = (params = {}) => get(`${MEAL_TIME}/check?${new URLSearchParams(params).toString()}`);
// Cluster Check (plan 42 step 6): Owner → Bots.
const CLUSTERS = "/api/owner/clusters";
export const getOwnerClusters = () => get(CLUSTERS);
export const getOwnerCluster = (id) => get(`${CLUSTERS}/${encodeURIComponent(id)}`);
export const setOwnerClusterState = (id, body) => patch(`${CLUSTERS}/${encodeURIComponent(id)}`, body);
export const searchOwnerClusterRestaurants = (id, q) =>
  get(`${CLUSTERS}/${encodeURIComponent(id)}/restaurants/search?q=${encodeURIComponent(q)}`);
export const addOwnerClusterRestaurant = (id, restaurantId) =>
  post(`${CLUSTERS}/${encodeURIComponent(id)}/restaurants`, { restaurant_id: restaurantId });
export const removeOwnerClusterRestaurant = (id, restaurantId) =>
  del(`${CLUSTERS}/${encodeURIComponent(id)}/restaurants/${encodeURIComponent(restaurantId)}`);

export const getOwnerClusterCheck = () => get("/api/owner/cluster-check");
export const startOwnerClusterCheck = (body) => post("/api/owner/cluster-check/run", body);
export const getOwnerClusterCheckRun = (runId) => get(`/api/owner/cluster-check/runs/${encodeURIComponent(runId)}`);
export const undoOwnerClusterCheck = (runId) => post(`/api/owner/cluster-check/runs/${encodeURIComponent(runId)}/undo`, {});
// Owner → Menu Pipeline explorer (read-only GETs).
// MIMS v1 (plan 65, 2026-11-19): menu item catalog, read-only.
export const getOwnerMimsFacets = () => get("/api/owner/mims/facets");
export const searchOwnerMimsItems = (params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));
  return get(`/api/owner/mims/items?${qs.toString()}`);
};
// 2026-11-20: Restaurants view (same filters as items; one row per restaurant).
export const searchOwnerMimsRestaurants = (params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));
  return get(`/api/owner/mims/restaurants?${qs.toString()}`);
};
export const getOwnerMimsItem = (id) => get(`/api/owner/mims/items/${encodeURIComponent(id)}`);
// MIMS-2 (2026-11-19): edits go through the backend write adapter only.
export const updateOwnerMimsItem = (id, body) => patch(`/api/owner/mims/items/${encodeURIComponent(id)}`, body);
export const getOwnerMimsItemChanges = (id) => get(`/api/owner/mims/items/${encodeURIComponent(id)}/changes`);
// 2026-11-20: a dish's meal times (food-type fit + pins/hides). Changes use the meal-time override calls above.
export const getOwnerMimsItemMealTimes = (id) => get(`/api/owner/mims/items/${encodeURIComponent(id)}/meal-times`);
export const undoOwnerMimsItemChange = (id, changeId) =>
  post(`/api/owner/mims/items/${encodeURIComponent(id)}/changes/${encodeURIComponent(changeId)}/undo`, {});
export const getOwnerMenuPipelineRegistry = () => get("/api/owner/menu-pipeline/registry");
export const getOwnerMenuPipelineMetrics = (days = 7) => get(`/api/owner/menu-pipeline/metrics?days=${encodeURIComponent(days)}`);
export const searchOwnerMenuPipelineRestaurants = (q) => get(`/api/owner/menu-pipeline/restaurants?q=${encodeURIComponent(q)}`);
export const getOwnerMenuPipelineTrace = (restaurantId) =>
  get(`/api/owner/menu-pipeline/trace?restaurant_id=${encodeURIComponent(restaurantId)}`);
// Plan 67 (2026-11-20): Menu Pipeline reports — one table for the whole pipeline (by run) or one step.
export const getOwnerMenuPipelineReport = (params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "" && v != null)).toString();
  return get(`/api/owner/menu-pipeline/report${qs ? `?${qs}` : ""}`);
};
export const getOwnerMenuPipelineRun = (kind, id) =>
  get(`/api/owner/menu-pipeline/report/run?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`);
export const getOwnerRestaurantDetail = (restaurantId) =>
  get(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}`);
export const getOwnerRestaurantProfileStyle = (restaurantId) =>
  get(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/profile-style`);
export const updateOwnerRestaurantProfileStyle = (restaurantId, profileStyleKey) =>
  patch(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/profile-style`, {
    profile_style_key: profileStyleKey,
  });

export const getOwnerRestaurantMenuAppearance = (restaurantId) =>
  get(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/menu-appearance`);
export const updateOwnerRestaurantMenuAppearance = (restaurantId, menuAppearanceKey) =>
  patch(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/menu-appearance`, {
    menu_appearance_key: menuAppearanceKey,
  });

export const getOwnerRestaurantMenuWallpaper = (restaurantId) =>
  get(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/menu-wallpaper`);
export const updateOwnerRestaurantMenuWallpaper = (restaurantId, menuWallpaperKey) =>
  patch(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/menu-wallpaper`, {
    menu_wallpaper_key: menuWallpaperKey,
  });
export const randomizeOwnerRestaurantMenuWallpaper = (restaurantId, body = {}) =>
  post(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/menu-wallpaper/randomize`, body);
export const keepOwnerRestaurantMenuWallpaper = (restaurantId, body = {}) =>
  post(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/menu-wallpaper/keep`, body);

export const getOwnerRestaurantFeaturedDish = (restaurantId) =>
  get(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/featured-dish`);
export const getOwnerRestaurantFeaturedDishCandidates = (restaurantId, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(
    `/api/owner/restaurants/${encodeURIComponent(restaurantId)}/featured-dish/candidates${qs ? `?${qs}` : ""}`
  );
};
export const updateOwnerRestaurantFeaturedDish = (restaurantId, menuItemId) =>
  patch(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/featured-dish`, {
    menu_item_id: menuItemId,
  });
export const getOwnerRestaurantFavoriteMenuItems = (restaurantId) =>
  get(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/favorite-menu-items`);
export const updateOwnerRestaurantFavoriteMenuItems = (restaurantId, menuItemIds) =>
  patch(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/favorite-menu-items`, {
    menu_item_ids: menuItemIds,
  });
export const getOwnerRestaurantProfileUpdates = (restaurantId) =>
  get(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/profile-updates`);
export const createOwnerRestaurantProfileUpdate = (restaurantId, body) =>
  post(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/profile-updates`, body);
export const updateOwnerRestaurantProfileUpdate = (restaurantId, updateId, body) =>
  patch(
    `/api/owner/restaurants/${encodeURIComponent(restaurantId)}/profile-updates/${encodeURIComponent(updateId)}`,
    body
  );
export const deleteOwnerRestaurantProfileUpdate = (restaurantId, updateId) =>
  del(
    `/api/owner/restaurants/${encodeURIComponent(restaurantId)}/profile-updates/${encodeURIComponent(updateId)}`
  );
export const getOwnerRestaurantComments = (restaurantId, params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  ).toString();
  return get(
    `/api/owner/restaurants/${encodeURIComponent(restaurantId)}/comments${qs ? `?${qs}` : ""}`
  );
};
export const replyOwnerRestaurantComment = (restaurantId, commentId, content) =>
  post(
    `/api/owner/restaurants/${encodeURIComponent(restaurantId)}/comments/${encodeURIComponent(commentId)}/replies`,
    { content }
  );
export const featureOwnerRestaurantComment = (restaurantId, commentId) =>
  post(
    `/api/owner/restaurants/${encodeURIComponent(restaurantId)}/comments/${encodeURIComponent(commentId)}/feature`,
    {}
  );
export const unfeatureOwnerRestaurantComment = (restaurantId, commentId) =>
  del(
    `/api/owner/restaurants/${encodeURIComponent(restaurantId)}/comments/${encodeURIComponent(commentId)}/feature`
  );
export const getOwnerRestaurantStatusBanners = (restaurantId) =>
  get(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/status-banners`);
export const updateOwnerRestaurantStatusBanners = (restaurantId, statusBanners) =>
  put(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/status-banners`, {
    status_banners: statusBanners,
  });
export const getOwnerRestaurantHours = (restaurantId) =>
  get(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/hours`).then(noteSplitHoursSupport);
export const updateOwnerRestaurantHours = (restaurantId, schedule) =>
  put(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/hours`, { schedule });
// Hours for each location (2026-11-16): franchise stores ("r:<id>") and MLE kitchens ("l:<uuid>").
export const getOwnerHoursLocations = (restaurantId) =>
  get(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/hours/locations`);
export const getOwnerLocationHours = (restaurantId, key) =>
  get(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/hours/locations/${encodeURIComponent(key)}`);
export const saveOwnerLocationHours = (restaurantId, { schedule, keys, onlyMissing = false }) =>
  put(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/hours/locations`, { schedule, keys, only_missing: onlyMissing });
export const addOwnerRestaurantToCrm = (restaurantId) =>
  post(`/api/owner/restaurants/${encodeURIComponent(restaurantId)}/add-to-crm`, {});
export const getOwnerRevenueSummary = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/revenue/summary${qs ? `?${qs}` : ""}`);
};
export const getOwnerRevenueBySource = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/revenue/by-source${qs ? `?${qs}` : ""}`);
};
export const getOwnerAdmins = () => get("/api/owner/admins");
export const getOwnerSupportTickets = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/support/tickets${qs ? `?${qs}` : ""}`);
};
export const getOwnerSupportTicket = (ticketId) => get(`/api/owner/support/tickets/${ticketId}`);
export const replyOwnerSupportTicket = (ticketId, message) =>
  post(`/api/owner/support/tickets/${ticketId}/reply`, { message });
export const addOwnerSupportInternalNote = (ticketId, message) =>
  post(`/api/owner/support/tickets/${ticketId}/internal-note`, { message });
export const updateOwnerSupportTicketStatus = (ticketId, status) =>
  put(`/api/owner/support/tickets/${ticketId}/status`, { status });
export const updateOwnerSupportTicketAssignment = (ticketId, assigned_to_user_id) =>
  put(`/api/owner/support/tickets/${ticketId}/assign`, { assigned_to_user_id });
export const updateOwnerSupportTicketPriority = (ticketId, priority) =>
  put(`/api/owner/support/tickets/${ticketId}/priority`, { priority });

export const getOwnerMenuUploads = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/menu-uploads${qs ? `?${qs}` : ""}`);
};
export const getOwnerMenuUpload = (uploadId) => get(`/api/owner/menu-uploads/${uploadId}`);
export const searchOwnerRestaurantsForUpload = (q) =>
  get(`/api/owner/menu-uploads/restaurant-search?q=${encodeURIComponent(q)}`);
export const submitOwnerMenuTextIngest = (restaurantId, menuText) =>
  post(`/api/owner/menu-uploads/text-ingest`, { restaurant_id: restaurantId, menu_text: menuText });
export const submitOwnerMenuFilePdf = (restaurantId, file, opts = {}) => {
  const form = new FormData();
  form.append("file", file);
  form.append("restaurant_id", String(restaurantId));
  const menuId = Number(opts.menuId);
  if (Number.isFinite(menuId) && menuId > 0) {
    form.append("menu_id", String(menuId));
  }
  if (opts.batchId) {
    form.append("upload_batch_id", String(opts.batchId));
  }
  return postFormData("/menu-upload/pdf", form, {
    timeoutMs: OWNER_MENU_UPLOAD_TIMEOUT_MS,
    mapNetworkError: true,
    networkErrorKind: "menu",
  });
};
export const markOwnerMenuUploadReview = (uploadId) =>
  post(`/api/owner/menu-uploads/${uploadId}/mark-review`, {});
export const markOwnerMenuUploadReviewed = (uploadId) =>
  post(`/api/owner/menu-uploads/${uploadId}/mark-reviewed`, {});
export const retryOwnerMenuUpload = (uploadId, identity = {}) =>
  post(`/api/owner/menu-uploads/${uploadId}/retry`, identity);
export const archiveOwnerMenuUpload = (uploadId) =>
  post(`/api/owner/menu-uploads/${uploadId}/archive`, {});

export const getUploadReviewItems = (uploadId) =>
  get(`/api/owner/menu-uploads/${uploadId}/review-items`);
export const approveReviewItem = (uploadId, itemId, edits = {}) =>
  post(`/api/owner/menu-uploads/${uploadId}/review-items/${itemId}/approve`, edits);
export const rejectReviewItem = (uploadId, itemId) =>
  post(`/api/owner/menu-uploads/${uploadId}/review-items/${itemId}/reject`, {});
export const bulkReviewItems = (uploadId, data) =>
  post(`/api/owner/menu-uploads/${uploadId}/review-items/bulk`, data);
export const getUploadItems = (uploadId) =>
  get(`/api/owner/menu-uploads/${uploadId}/items`);
export const updateUploadItem = (uploadId, itemId, body) =>
  req(`/api/owner/menu-uploads/${uploadId}/items/${itemId}`, { method: "PATCH", body: JSON.stringify(body) });
export const publishUpload = (uploadId) =>
  post(`/api/owner/menu-uploads/${uploadId}/publish`, {});

// ─── Menu Console ─────────────────────────────────────────────────────────────

export const searchMenuConsoleRestaurants = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/menu-console/restaurant-search${qs ? `?${qs}` : ""}`);
};
export const createMenuConsoleRestaurant = (body) =>
  post("/api/owner/menu-console/restaurants", body);
export const getMenuConsoleRestaurant = (restaurantId) =>
  get(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}`);
export const updateMenuConsoleRestaurant = (restaurantId, body) =>
  req(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
/** Franchise brands (chains) for the business-type picker. */
export const listMenuConsoleFranchiseBrands = (q = "") =>
  get(`/api/owner/menu-console/franchise-brands${q ? `?q=${encodeURIComponent(q)}` : ""}`);
/** Stand-alone | MLE | franchise (joins or creates a chain; its menu becomes the chain menu). */
export const setMenuConsoleBusinessType = (restaurantId, body) =>
  put(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/business-type`, body);
/** Dish photos on the menu rows (one switch per restaurant). */
export const getMenuConsoleMenuPhotos = (restaurantId) =>
  get(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/menu-photos`);
export const setMenuConsoleMenuPhotos = (restaurantId, body) =>
  put(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/menu-photos`, body);
/** MLE locations: one restaurant, several kitchens. */
const mleLocationsPath = (restaurantId) =>
  `/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/locations`;
export const listMenuConsoleMleLocations = (restaurantId) => get(mleLocationsPath(restaurantId));
export const addMenuConsoleMleLocation = (restaurantId, body) => post(mleLocationsPath(restaurantId), body);
export const updateMenuConsoleMleLocation = (restaurantId, locationId, body) =>
  patch(`${mleLocationsPath(restaurantId)}/${encodeURIComponent(locationId)}`, body);
export const removeMenuConsoleMleLocation = (restaurantId, locationId) =>
  del(`${mleLocationsPath(restaurantId)}/${encodeURIComponent(locationId)}`);
export const setMenuConsoleMleLocationClusters = (restaurantId, locationId, clusterIds) =>
  put(`${mleLocationsPath(restaurantId)}/${encodeURIComponent(locationId)}/clusters`, { cluster_ids: clusterIds });
export const setMenuConsoleMleMainLocation = (restaurantId, locationId) =>
  put(`${mleLocationsPath(restaurantId)}/${encodeURIComponent(locationId)}/primary`, {});
export const listMenuConsoleAvailableClusters = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/menu-console/clusters/available${qs ? `?${qs}` : ""}`);
};
/** Where a restaurant sits on a cluster page (20 shown before "Load more") + the full order. */
export const getMenuConsoleClusterOrder = (restaurantId, clusterId) =>
  get(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/clusters/${encodeURIComponent(clusterId)}/order`);
/** Place a restaurant right after another one in a cluster (null = first). */
export const setMenuConsoleClusterPosition = (restaurantId, clusterId, afterRestaurantId) =>
  put(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/clusters/${encodeURIComponent(clusterId)}/position`, {
    after_restaurant_id: afterRestaurantId ?? null,
  });
/** Stores of a restaurant's chain (from its brand record); with cluster_id, nearest first + in_cluster. */
export const listMenuConsoleChainStores = (restaurantId, params = {}) => {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== ""));
  const qs = new URLSearchParams(clean).toString();
  return get(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/chain-stores${qs ? `?${qs}` : ""}`);
};
/** Add one cluster membership, keeping the restaurant's other clusters. */
export const addMenuConsoleRestaurantToCluster = (restaurantId, clusterId) =>
  req(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/clusters/${encodeURIComponent(clusterId)}`, {
    method: "POST",
  });
export const setMenuConsoleRestaurantClusters = (restaurantId, clusterIds = []) =>
  req(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/clusters`, {
    method: "PUT",
    body: JSON.stringify({ cluster_ids: clusterIds }),
  });
export const getMenuConsoleRestaurantActivity = (restaurantId, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/activity${qs ? `?${qs}` : ""}`);
};
export const getMenuConsoleRestaurantDeleteImpact = (restaurantId) =>
  get(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/delete-impact`);
export const deleteMenuConsoleRestaurant = (restaurantId, body) =>
  req(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}`, {
    method: "DELETE",
    body: JSON.stringify(body),
  });
export const getMenuConsoleProfileSchema = () =>
  get("/api/owner/menu-console/profile-schema");
export const getMenuConsoleRestaurantMenus = (restaurantId) =>
  get(`/api/owner/menu-console/restaurants/${restaurantId}/menus`);
export const getMenuConsoleMenu = (restaurantId, menuId) =>
  get(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}`);
export const createMenuConsoleMenu = (restaurantId, body) =>
  post(`/api/owner/menu-console/restaurants/${restaurantId}/menus`, body);
export const updateMenuConsoleMenu = (restaurantId, menuId, body) =>
  req(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
export const publishMenuConsoleMenu = (restaurantId, menuId) =>
  post(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/publish`, {});
export const unpublishMenuConsoleMenu = (restaurantId, menuId) =>
  post(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/unpublish`, {});
export const deleteMenuConsoleMenu = (restaurantId, menuId) =>
  req(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}`, { method: "DELETE" });
/** Hide all visible CK dishes; keep public.menus shell for Update OCR from scratch. */
export const clearMenuConsoleMenuItems = (restaurantId, menuId) =>
  post(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/clear-items`, {});
export const addMenuConsoleItem = (restaurantId, menuId, body) =>
  post(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/items`, body);
export const updateMenuConsoleItem = (restaurantId, menuId, itemId, body) =>
  req(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/items/${itemId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
export const putMenuConsoleItemModifierGroups = (restaurantId, menuId, itemId, modifier_groups) =>
  req(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/items/${itemId}/modifier-groups`, {
    method: "PUT",
    body: JSON.stringify({ modifier_groups }),
  });
export const getMenuConsoleItemModifierGroups = (restaurantId, menuId, itemId) =>
  get(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/items/${itemId}/modifier-groups`);
/** Every modifier group on a menu with its scope (this item / section / picked items) and items. */
export const listMenuConsoleModifierGroups = (restaurantId, menuId) =>
  get(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/modifier-groups`);
/** body: { group, applies_to: { type: "item" | "section" | "items", section? }, item_ids? } */
export const putMenuConsoleModifierGroupScope = (restaurantId, menuId, groupId, body) =>
  req(
    `/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/modifier-groups/${encodeURIComponent(groupId)}`,
    { method: "PUT", body: JSON.stringify(body) }
  );
export const deleteMenuConsoleModifierGroup = (restaurantId, menuId, groupId) =>
  del(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/modifier-groups/${encodeURIComponent(groupId)}`);
export const deleteMenuConsoleItem = (restaurantId, menuId, itemId) =>
  req(`/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/items/${itemId}`, {
    method: "DELETE",
  });

/** List dish photos for a CK menu item (Menu Manager). */
export const listMenuConsoleItemPhotos = (restaurantId, menuId, itemId) =>
  get(
    `/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/items/${itemId}/photos`
  );

/** Upload dish photo (multipart field `photo`); processed to 4:3 cover WebP. */
export const uploadMenuConsoleItemPhoto = (
  restaurantId,
  menuId,
  itemId,
  file,
  { isPrimary = true } = {}
) => {
  const formData = new FormData();
  formData.append("photo", file);
  if (isPrimary) formData.append("is_primary", "true");
  return postFormData(
    `/api/owner/menu-console/restaurants/${restaurantId}/menus/${menuId}/items/${itemId}/photo`,
    formData
  );
};

/** Soft-delete a dish photo by photo row id. */
export const deleteMenuConsoleItemPhoto = (photoId) =>
  del(`/api/owner/menu-console/menu-item-photos/${photoId}`);

export const searchMenuConsoleItems = (restaurantId, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/menu-console/restaurants/${restaurantId}/items/search${qs ? `?${qs}` : ""}`);
};
export const bulkMenuConsoleItems = (restaurantId, body) =>
  post(`/api/owner/menu-console/restaurants/${restaurantId}/items/bulk`, body);

// ─── Photo Bot (import dish photos from a restaurant's ordering site) ─────────

/** Read-only: fetch source photos and suggested matches to CK menu items. */
export const previewPhotoBotImport = (restaurantId, body) =>
  post(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/photo-import/preview`, body);

/** Import approved pairs: body = { url, selections: [{ image_id, menu_item_id }] }. */
export const applyPhotoBotImport = (restaurantId, body) =>
  post(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/photo-import/apply`, body);

/** Read-only: match uploaded photo file names to CK menu items. body = { filenames: [...] }. */
export const previewPhotoBotUpload = (restaurantId, body) =>
  post(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/photo-import/upload-preview`, body);

/** Read-only: match the Photo Bot bookmark's list. body = { page_url, items: [{ name, image_url }] }. */
export const previewPhotoBotHelper = (restaurantId, body) =>
  post(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/photo-import/helper-preview`, body);

/** Import approved pairs from the bookmark's list: body = { page_url, items, selections }. */
export const applyPhotoBotHelper = (restaurantId, body) =>
  post(`/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/photo-import/helper-apply`, body);

/** Import uploaded files: files = File[], selections = [{ image_id: <file name>, menu_item_id }]. */
export function applyPhotoBotUpload(restaurantId, files, selections) {
  const fd = new FormData();
  for (const file of files) fd.append("photos", file, file.name);
  fd.append("selections", JSON.stringify(selections));
  return postFormData(
    `/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}/photo-import/upload-apply`,
    fd,
    { timeoutMs: OWNER_MENU_UPLOAD_TIMEOUT_MS }
  );
}

// ─── Bots (Nutribot + Language Bot schedules, runs, history) ──────────────────

/** Status of every automatic bot: schedule, next run, active run, last run. */
export const listOwnerBots = () => get("/api/owner/bots");

/** One bot: status + recent runs (+ restaurant_runs for nutribot). */
export const getOwnerBot = (botKey) => get(`/api/owner/bots/${encodeURIComponent(botKey)}`);

/** body: { enabled?, frequency?: 'daily'|'weekly', day_of_week?: 0-6, time_of_day?: 'HH:MM' } */
export const updateOwnerBotSchedule = (botKey, body) =>
  put(`/api/owner/bots/${encodeURIComponent(botKey)}/schedule`, body);

/** Hours Bot: { market, limit } or { scope, mode, use_google, limit }; Address Bot { market: key, limit }. */
export const runOwnerBotNow = (botKey, body = {}) => post(`/api/owner/bots/${encodeURIComponent(botKey)}/run`, body);

/** Nutribot: recompute nutrition for every menu item of one restaurant. */
export const runNutribotForRestaurant = (restaurantId) =>
  post(`/api/owner/bots/nutribot/restaurants/${encodeURIComponent(restaurantId)}/run`, {});

export const getNutribotRun = (logId) => get(`/api/owner/bots/nutribot/runs/${encodeURIComponent(logId)}`);

function nutribotQuery(params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v != null && v !== "") qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

/** Nutribot: items it could not process (no dish template). params: { restaurantId, q, limit, offset } */
export const listNutribotUnprocessed = (params) =>
  get(`/api/owner/bots/nutribot/unprocessed${nutribotQuery(params)}`);

/** Nutribot: active dish templates. params: { q, limit, offset } */
export const listNutribotTemplates = (params) =>
  get(`/api/owner/bots/nutribot/templates${nutribotQuery(params)}`);

/** Nutribot: ingredient picker for new templates. */
export const searchNutribotIngredients = (q) =>
  get(`/api/owner/bots/nutribot/ingredients${nutribotQuery({ q })}`);

/**
 * Nutribot: create a dish template. body = template fields + { dry_run?, acknowledge_warnings? }.
 * A 409 with code "critical_warnings" carries the preview in error.payload.
 */
export const createNutribotTemplate = (body) => post("/api/owner/bots/nutribot/templates", body);

/** Nutribot: assign templates by hand and recompute those items. body = { assignments: [{ menu_item_id, template_id }] } */
export const assignNutribotTemplates = (assignments) => post("/api/owner/bots/nutribot/assign", { assignments });

/** Hours Bot: find (mode "fill") or re-check (mode "check") one restaurant's hours now. */
export const runHoursBotForRestaurant = (restaurantId, { mode = "fill", use_google = false } = {}) =>
  post(`/api/owner/bots/hours_bot/restaurants/${encodeURIComponent(restaurantId)}/run`, { mode, use_google });

/** Hours Bot: the Check existing schedule. body: { enabled?, frequency?, day_of_week?, time_of_day? } */
export const updateHoursBotCheckSchedule = (body) => put("/api/owner/bots/hours_bot/check-schedule", body);

/** Hours Bot review: action "apply" (Use this), "keep" (Keep current) or "undo". */
export const hoursBotReviewAction = (restaurantId, action) =>
  post(`/api/owner/bots/hours_bot/restaurants/${encodeURIComponent(restaurantId)}/${encodeURIComponent(action)}`, {});

/** Saved sources (plan 34): links bots start from for one restaurant (+ its chain's). */
export const getRestaurantSources = (restaurantId) =>
  get(`/api/owner/bots/sources/restaurants/${encodeURIComponent(restaurantId)}`);
export const addRestaurantSource = (restaurantId, { kind, url }) =>
  post(`/api/owner/bots/sources/restaurants/${encodeURIComponent(restaurantId)}`, { kind, url });
export const removeRestaurantSource = (restaurantId, sourceId) =>
  del(`/api/owner/bots/sources/restaurants/${encodeURIComponent(restaurantId)}/${encodeURIComponent(sourceId)}`);

/** Hours Bot: one run with per-restaurant results. */
export const getHoursBotRun = (runId) => get(`/api/owner/bots/hours_bot/runs/${encodeURIComponent(runId)}`);
/** Hours Bot: retry selected unresolved restaurants from an existing report. */
export const retryHoursBotRun = (runId, restaurant_ids) =>
  post(`/api/owner/bots/hours_bot/runs/${encodeURIComponent(runId)}/retry`, { restaurant_ids });
/** Hours Bot: recurring failure reasons and approval-only remediation proposals. */
export const getHoursBotFailureAnalysis = (params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, value]) => value != null && value !== "").map(([key, value]) => [key, String(value)]));
  return get(`/api/owner/bots/hours_bot/failure-analysis${qs.size ? `?${qs}` : ""}`);
};

/** Address Bot: find one restaurant's street address now. */
export const runAddressBotForRestaurant = (restaurantId) =>
  post(`/api/owner/bots/address_bot/restaurants/${encodeURIComponent(restaurantId)}/run`, {});

/** Address Bot: one run with per-restaurant results. */
/** SEO Bot: one run's report (grouped findings, pages checked, Search Console summary). */
export const getSeoBotRun = (runId) => get(`/api/owner/bots/seo_bot/runs/${encodeURIComponent(runId)}`);

export const getAddressBotRun = (runId) => get(`/api/owner/bots/address_bot/runs/${encodeURIComponent(runId)}`);

/** Address Bot: publish one candidate from the review list. */
export const keepAddressBotCurrent = (restaurantId) =>
  post(`/api/owner/bots/address_bot/restaurants/${encodeURIComponent(restaurantId)}/keep`, {});
export const acceptAddressBotCandidate = (restaurantId, index) =>
  post(`/api/owner/bots/address_bot/restaurants/${encodeURIComponent(restaurantId)}/accept`, { index });

// ─── Franchise Bot (paste a chain's stores → preview → install) ───────────────

const franchiseBotQuery = (q) => (q ? `?q=${encodeURIComponent(q)}` : "");
export const listFranchiseBotChains = (q = "") => get(`/api/owner/franchise-bot/chains${franchiseBotQuery(q)}`);
export const listFranchiseBotClusters = (q = "") => get(`/api/owner/franchise-bot/clusters${franchiseBotQuery(q)}`);
export const createFranchiseBotBrand = (body) => post("/api/owner/franchise-bot/chains", body);
export const parseFranchiseBotPaste = (text, defaultState) =>
  post("/api/owner/franchise-bot/parse", { text, default_state: defaultState || null });
/** Starts a background preview job: { chain_id, locations, locator_base_url, default_state } */
export const startFranchiseBotPreview = (body) => post("/api/owner/franchise-bot/preview", body);
/** Starts a background install job: { chain_id, rows, hide_legacy } */
export const startFranchiseBotInstall = (body) => post("/api/owner/franchise-bot/install", body);
export const getFranchiseBotJob = (jobId) => get(`/api/owner/franchise-bot/jobs/${encodeURIComponent(jobId)}`);

// ─── HealthDeptBot (health department inspection data → facilities matched to Menuply) ─────
export const previewHealthDeptSource = (url) => post("/api/owner/health-dept-bot/preview", { url });
/** { url, state?, county?, city?, found_on_url?, field_map, run } */
export const addHealthDeptSource = (body) => post("/api/owner/health-dept-bot/sources", body);
export const listHealthDeptSources = () => get("/api/owner/health-dept-bot/sources");
/** { state?, county?, city?, label? }: where a saved health department sits */
export const updateHealthDeptSource = (id, body) => patch(`/api/owner/health-dept-bot/sources/${encodeURIComponent(id)}`, body);
/** action: run | pause */
export const healthDeptSourceAction = (id, action) => post(`/api/owner/health-dept-bot/sources/${encodeURIComponent(id)}/${action}`, {});
export const listHealthDeptFacilities = (id, filter = "not_on_menuply") => get(`/api/owner/health-dept-bot/sources/${encodeURIComponent(id)}/facilities?filter=${encodeURIComponent(filter)}`);

// ─── Location Bot (paste a chain's locations → per-store changes → apply) ─────
// Chains + paste parsing reuse the Franchise Bot endpoints; jobs share its job store.

/** Starts a background check job: { chain_id, locations, locator_base_url, default_state } */
export const startLocationBotPreview = (body) => post("/api/owner/location-bot/preview", body);
/** Starts a background apply job: { chain_id, rows } */
export const startLocationBotApply = (body) => post("/api/owner/location-bot/apply", body);

// ─── Agent (place + radius → find restaurants → draft menus → publish via Menubot) ───

/** { place, radius_m, name? } → { status: 'proposed', proposal } or { status: 'needs_info', question } */
export const listAgentClusters = () => get("/api/owner/agent/clusters");
export const proposeAgentCluster = (body) => post("/api/owner/agent/propose", body);
/** Starts a run from a proposal: { name, center_lat, center_lng, radius_m, city, state, objective_text } */
export const startAgentObjective = (proposal) => post("/api/owner/agent/objectives", proposal);
export const listAgentObjectives = () => get("/api/owner/agent/objectives");
export const getAgentObjective = (id) => get(`/api/owner/agent/objectives/${encodeURIComponent(id)}`);
/** How complete each place of a run is (restaurant and menu), keyed by place id. */
export const getAgentRunReview = (id) => get(`/api/owner/agent/objectives/${encodeURIComponent(id)}/review`);
/** action: pause | resume | cancel */
export const objectiveAgentAction = (id, action) => post(`/api/owner/agent/objectives/${encodeURIComponent(id)}/${action}`, {});
export const prepareAgentPlace = (id) => post(`/api/owner/agent/places/${encodeURIComponent(id)}/prepare`, {});
export const publishAgentPlace = (id, note = null) => post(`/api/owner/agent/places/${encodeURIComponent(id)}/publish`, { note });
export const rejectAgentPlace = (id, note = null) => post(`/api/owner/agent/places/${encodeURIComponent(id)}/reject`, { note });
// Add info + Recheck: { url } or { text }; runs in the background on the server.
export const recheckAgentPlace = (id, { url = null, text = null } = {}) => post(`/api/owner/agent/places/${encodeURIComponent(id)}/recheck`, { url, text });
export const createAgentPlaceProfile = (id) => post(`/api/owner/agent/places/${encodeURIComponent(id)}/create-profile`, {});
export const runAgentAgain = (id, body = {}) => post(`/api/owner/agent/objectives/${encodeURIComponent(id)}/run-again`, body);
export const listAgentPublished = () => get("/api/owner/agent/published");
export const takeDownAgentPlace = (id, reason = null) => post(`/api/owner/agent/places/${encodeURIComponent(id)}/take-down`, { reason });
// Published by the agent → Take down selected: { done: [...], failed: [{ candidate_id, error }] }
export const takeDownAgentPlaces = (ids, reason = null) => post("/api/owner/agent/published/take-down", { ids, reason });
export const publishAllAgentRun = (id) => post(`/api/owner/agent/objectives/${encodeURIComponent(id)}/publish-all`, {});

// ─── Profile billboards (entrance splash + Windows panel) ─────────────────────

const menuConsoleRestaurantPath = (restaurantId) =>
  `/api/owner/menu-console/restaurants/${encodeURIComponent(restaurantId)}`;

export const listOwnerRestaurantBillboards = (restaurantId, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`${menuConsoleRestaurantPath(restaurantId)}/billboards${qs ? `?${qs}` : ""}`);
};
export const createOwnerRestaurantBillboard = (restaurantId, body) =>
  post(`${menuConsoleRestaurantPath(restaurantId)}/billboards`, body);
export const updateOwnerRestaurantBillboard = (restaurantId, postId, body) =>
  put(`${menuConsoleRestaurantPath(restaurantId)}/billboards/${encodeURIComponent(postId)}`, body);
export const pauseOwnerRestaurantBillboard = (restaurantId, postId) =>
  del(`${menuConsoleRestaurantPath(restaurantId)}/billboards/${encodeURIComponent(postId)}`);
export const uploadOwnerRestaurantBillboardPhoto = (restaurantId, file, { postId = null } = {}) => {
  const formData = new FormData();
  formData.append("photo", file);
  const path = postId
    ? `${menuConsoleRestaurantPath(restaurantId)}/billboards/${encodeURIComponent(postId)}/photo`
    : `${menuConsoleRestaurantPath(restaurantId)}/billboards/photo`;
  return postFormData(path, formData);
};

export const listOwnerRestaurantWindows = (restaurantId) =>
  get(`${menuConsoleRestaurantPath(restaurantId)}/windows`);
export const createOwnerRestaurantWindow = (restaurantId, body) =>
  post(`${menuConsoleRestaurantPath(restaurantId)}/windows`, body);
export const updateOwnerRestaurantWindow = (restaurantId, postId, body) =>
  put(`${menuConsoleRestaurantPath(restaurantId)}/windows/${encodeURIComponent(postId)}`, body);
export const pauseOwnerRestaurantWindow = (restaurantId, postId) =>
  del(`${menuConsoleRestaurantPath(restaurantId)}/windows/${encodeURIComponent(postId)}`);
export const uploadOwnerRestaurantWindowPhoto = (restaurantId, file, { postId = null } = {}) => {
  const formData = new FormData();
  formData.append("photo", file);
  const path = postId
    ? `${menuConsoleRestaurantPath(restaurantId)}/windows/${encodeURIComponent(postId)}/photo`
    : `${menuConsoleRestaurantPath(restaurantId)}/windows/photo`;
  return postFormData(path, formData);
};

export const getOwnerMarketExpansion = () => get("/api/owner/market-expansion/summary");
export const getOwnerMarketExpansionByZip = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/market-expansion/by-zip${qs ? `?${qs}` : ""}`);
};

export const getOwnerQrStickers = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/qr-stickers${qs ? `?${qs}` : ""}`);
};
export const getOwnerQrStickersForRestaurant = (restaurantId) =>
  get(`/api/owner/qr-stickers/${restaurantId}`);
export const validateOwnerQrStickerActivation = (restaurantId, body) =>
  post(`/api/owner/qr-stickers/${restaurantId}/activate/validate`, body);
export const activateOwnerQrSticker = (restaurantId, body) =>
  post(`/api/owner/qr-stickers/${restaurantId}/activate`, body);
export const generateOwnerQrStickerBatch = (body) =>
  post(`/api/owner/qr-stickers/generate-batch`, body);
export const previewOwnerInventoryQrStickerUrl = (qrCode) =>
  `${API}/api/owner/qr-stickers/inventory/${encodeURIComponent(qrCode)}/preview`;
export const previewOwnerQrStickerUrl = (restaurantId, qrCode) =>
  `${API}/api/owner/qr-stickers/${restaurantId}/${encodeURIComponent(qrCode)}/preview`;
export const downloadOwnerQrStickerUrl = (restaurantId, qrCode) =>
  `${API}/api/owner/qr-stickers/${restaurantId}/${encodeURIComponent(qrCode)}/download`;
export const downloadOwnerQrStickerPngUrl = (restaurantId, qrCode) =>
  `${API}/api/owner/qr-stickers/${restaurantId}/${encodeURIComponent(qrCode)}/download-png`;
export const deactivateOwnerQrSticker = (restaurantId, qrCode) =>
  post(`/api/owner/qr-stickers/${restaurantId}/${encodeURIComponent(qrCode)}/deactivate`, {});
export const replaceOwnerQrSticker = (restaurantId, qrCode) =>
  post(`/api/owner/qr-stickers/${restaurantId}/${encodeURIComponent(qrCode)}/replace`, {});

export const searchOwnerRestaurantsForQr = (q) =>
  get(`/api/owner/qr-stickers/restaurant-search?q=${encodeURIComponent(q)}`);

// Feed invite QR (platform growth poster — editable copy)
export const getOwnerFeedInviteQr = () => get("/api/owner/feed-invite-qr");
export const saveOwnerFeedInviteQrCopy = (copy) =>
  put("/api/owner/feed-invite-qr", { copy });
export const resetOwnerFeedInviteQrCopy = () =>
  put("/api/owner/feed-invite-qr", { reset: true });
export const ownerFeedInviteQrImageUrl = (cacheBust) => {
  const base = `${API}/api/owner/feed-invite-qr/image.png`;
  if (cacheBust == null || cacheBust === "") return base;
  return `${base}?v=${encodeURIComponent(String(cacheBust))}`;
};
export const ownerFeedInviteQrCodeUrl = () =>
  `${API}/api/owner/feed-invite-qr/qr.png`;

// PHMS Dashboard
export const getOwnerPhmsHealth = () => get("/api/owner/phms/health");
export const getOwnerPhmsHomeFeedCache = () => get("/api/owner/phms/home-feed-cache");
export const refreshOwnerPhmsHomeFeedCache = () => post("/api/owner/phms/home-feed-cache/refresh", {});
export const getOwnerPhmsMenuStatus = () => get("/api/owner/phms/menu-status");
export const getOwnerPhmsDisplayAudit = () => get("/api/owner/phms/display-audit");
export const getOwnerPhmsDeploymentHealth = () => get("/api/owner/phms/deployment-health");
export const getOwnerPhmsAuthHealth = () => get("/api/owner/phms/auth-health");
export const captureOwnerPhmsDisplaySnapshot = (body) =>
  post("/api/owner/phms/display-audit/capture", body);
export const getOwnerPhmsRepairTickets = () => get("/api/owner/phms/repair-tickets");
export const reopenOwnerPhmsRepairTicket = (checkId) =>
  post(`/api/owner/phms/repair-tickets/${encodeURIComponent(checkId)}/reopen`, {});
export const getOwnerPhmsRepairTicket = (checkId) =>
  get(`/api/owner/phms/repair-tickets/${encodeURIComponent(checkId)}`);
export const acknowledgeOwnerPhmsRepairTicket = (checkId) =>
  post(`/api/owner/phms/repair-tickets/${encodeURIComponent(checkId)}/acknowledge`, {});

export const getOwnerPhmsIncidents = (query = "") =>
  get(`/api/owner/phms/incidents${query ? `?${query}` : ""}`);
export const getOwnerPhmsIncident = (incidentId) =>
  get(`/api/owner/phms/incidents/${encodeURIComponent(incidentId)}`);
export const assignOwnerPhmsIncident = (incidentId, body) =>
  post(`/api/owner/phms/incidents/${encodeURIComponent(incidentId)}/assign`, body);
export const setOwnerPhmsIncidentStatus = (incidentId, status, message) =>
  post(`/api/owner/phms/incidents/${encodeURIComponent(incidentId)}/status`, { status, message });
export const verifyOwnerPhmsIncident = (incidentId, body = {}) =>
  post(`/api/owner/phms/incidents/${encodeURIComponent(incidentId)}/verify`, body);
export const closeOwnerPhmsIncident = (incidentId) =>
  post(`/api/owner/phms/incidents/${encodeURIComponent(incidentId)}/close`, {});
export const setOwnerPhmsDeploymentBlocker = (incidentId, deploymentBlocker) =>
  post(`/api/owner/phms/incidents/${encodeURIComponent(incidentId)}/deployment-blocker`, { deploymentBlocker });

// Subscription Designer
export const listSdPlans = () => get("/api/owner/subscription-designer/plans");
export const getSdPlan = (id) =>
  get(`/api/owner/subscription-designer/plans/${encodeURIComponent(id)}`);
export const createSdPlan = (body) => post("/api/owner/subscription-designer/plans", body);
export const updateSdPlan = (id, body) =>
  put(`/api/owner/subscription-designer/plans/${encodeURIComponent(id)}`, body);
export const duplicateSdPlan = (id) =>
  post(`/api/owner/subscription-designer/plans/${encodeURIComponent(id)}/duplicate`, {});
export const activateSdPlan = (id) =>
  post(`/api/owner/subscription-designer/plans/${encodeURIComponent(id)}/activate`, {});
export const deactivateSdPlan = (id) =>
  post(`/api/owner/subscription-designer/plans/${encodeURIComponent(id)}/deactivate`, {});
export const archiveSdPlan = (id) =>
  post(`/api/owner/subscription-designer/plans/${encodeURIComponent(id)}/archive`, {});
export const reorderSdPlans = (ordered_ids) =>
  post("/api/owner/subscription-designer/plans/reorder", { ordered_ids });
export const listSdFeatures = () => get("/api/owner/subscription-designer/features");
export const createSdFeature = (body) => post("/api/owner/subscription-designer/features", body);
export const updateSdFeature = (id, body) =>
  put(`/api/owner/subscription-designer/features/${encodeURIComponent(id)}`, body);
export const reorderSdFeatures = (ordered_ids) =>
  post("/api/owner/subscription-designer/features/reorder", { ordered_ids });
export const getSdChartPreview = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/subscription-designer/chart-preview${qs ? `?${qs}` : ""}`);
};
export const getSdChangeLog = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/subscription-designer/change-log${qs ? `?${qs}` : ""}`);
};

// Deployment Operations
export const getDeploymentOperationsSummary = () => get("/api/owner/deployment-operations/summary");
export const runDeploymentSmoke = () => post("/api/owner/deployment-operations/smoke", {});
export const runDeploymentWatchdog = () => post("/api/owner/deployment-operations/watchdog", {});
export const freezeDeployments = (reason) => post("/api/owner/deployment-operations/freeze", { reason });
export const resumeDeployments = (reason) => post("/api/owner/deployment-operations/resume", { reason });

// ─── Platform video manager (all Feed video sources) ─────────────────────────

/**
 * Video Manager upload — sign → PUT direct to Supabase → complete (Cause 2).
 * @param {{
 *   file: File|Blob,
 *   title?: string,
 *   comment?: string,
 *   restaurant_id?: number|string|null,
 *   menu_item_id?: number|string|null,
 *   cluster_id?: number|string|null,
 *   market_discoverable?: boolean,
 *   onProgress?: (p: { percent: number, loaded: number, total: number }) => void,
 * }} opts
 */
export async function uploadOwnerVideo({
  file,
  title,
  comment,
  restaurant_id,
  menu_item_id,
  cluster_id,
  market_discoverable = true,
  onProgress,
} = {}) {
  if (!file) throw new Error("No file selected");
  const timeoutMs = clipManagerUploadTimeoutMs(file.size);
  try {
    const grant = await post("/api/owner/videos/upload/sign", {
      filename: file.name || "video.mp4",
      content_type: file.type || "video/mp4",
      byte_size: Number(file.size) || 0,
    });
    if (!grant?.signed_url || !grant?.storage_key) {
      throw new Error("Sign response missing signed_url or storage_key");
    }

    await putBlobWithProgress({
      url: grant.signed_url,
      blob: file,
      headers: grant.upload_headers || {
        "Content-Type": grant.content_type || file.type || "video/mp4",
        "x-upsert": "false",
      },
      timeoutMs,
      onProgress,
    });

    return post("/api/owner/videos/upload/complete", {
      storage_key: grant.storage_key,
      content_type: grant.content_type || file.type || "video/mp4",
      byte_size: Number(file.size) || 0,
      title: title || undefined,
      comment: comment || undefined,
      restaurant_id: restaurant_id != null && restaurant_id !== "" ? restaurant_id : undefined,
      menu_item_id: menu_item_id != null && menu_item_id !== "" ? menu_item_id : undefined,
      cluster_id: cluster_id != null && cluster_id !== "" ? cluster_id : undefined,
      market_discoverable: market_discoverable ? "1" : "0",
    });
  } catch (err) {
    if (err && typeof err === "object" && Number(err.status) > 0) throw err;
    throw mapOwnerUploadNetworkError(err, "upload");
  }
}

export const listOwnerVideos = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.kind) qs.set("kind", params.kind);
  if (params.untagged_only) qs.set("untagged_only", "1");
  if (params.no_admin_description) qs.set("no_admin_description", "1");
  if (params.q) qs.set("q", params.q);
  if (params.date) qs.set("date", params.date);
  if (params.date_from) qs.set("date_from", params.date_from);
  if (params.date_to) qs.set("date_to", params.date_to);
  if (params.cursor) qs.set("cursor", params.cursor);
  if (params.limit != null) qs.set("limit", String(params.limit));
  const serialized = qs.toString();
  return get(`/api/owner/videos${serialized ? `?${serialized}` : ""}`);
};

export const getOwnerVideo = (kind, sourceId) =>
  get(`/api/owner/videos/${encodeURIComponent(kind)}/${encodeURIComponent(String(sourceId))}`);

export const lookupOwnerVideo = ({ videoId, assetNumber } = {}) => {
  const qs = new URLSearchParams();
  if (videoId) qs.set("video_id", videoId);
  if (assetNumber != null) qs.set("asset_number", String(assetNumber));
  return get(`/api/owner/videos/lookup?${qs.toString()}`);
};

export const patchOwnerVideoMetadata = (kind, sourceId, body) =>
  patch(`/api/owner/videos/${encodeURIComponent(kind)}/${encodeURIComponent(String(sourceId))}`, body);

export const getOwnerVideoSearchMetadata = (kind, sourceId) =>
  get(
    `/api/owner/videos/${encodeURIComponent(kind)}/${encodeURIComponent(String(sourceId))}/search-metadata`
  );

export const putOwnerVideoSearchMetadata = (kind, sourceId, body) =>
  put(
    `/api/owner/videos/${encodeURIComponent(kind)}/${encodeURIComponent(String(sourceId))}/search-metadata`,
    body
  );

export const resetOwnerVideoSearchMetadataField = (kind, sourceId, field) =>
  post(
    `/api/owner/videos/${encodeURIComponent(kind)}/${encodeURIComponent(String(sourceId))}/search-metadata/reset`,
    { field }
  );

/**
 * Upload or replace the search/Feed thumbnail for a curated video.
 * Multipart photo only — does not change the video file or Cause 2 video PUT path.
 */
export const uploadOwnerVideoThumbnail = (kind, sourceId, file) => {
  if (!file) throw new Error("No thumbnail file selected");
  const form = new FormData();
  form.append("photo", file);
  return postFormData(
    `/api/owner/videos/${encodeURIComponent(kind)}/${encodeURIComponent(String(sourceId))}/thumbnail`,
    form,
    { timeoutMs: 60_000, mapNetworkError: true }
  );
};

/**
 * Replace the playable video file on an existing Video Manager row (same id / tags / SEO).
 * Cause 2: sign → browser PUT → complete. Does not create a new catalog row.
 */
export async function replaceOwnerVideoMedia({ kind, sourceId, file, onProgress } = {}) {
  if (!kind || sourceId == null) throw new Error("Missing video reference");
  if (!file) throw new Error("No file selected");
  const timeoutMs = clipManagerUploadTimeoutMs(file.size);
  const base = `/api/owner/videos/${encodeURIComponent(kind)}/${encodeURIComponent(String(sourceId))}/replace-media`;
  try {
    const grant = await post(`${base}/sign`, {
      filename: file.name || "video.mp4",
      content_type: file.type || "video/mp4",
      byte_size: Number(file.size) || 0,
    });
    if (!grant?.signed_url || !grant?.storage_key) {
      throw new Error("Sign response missing signed_url or storage_key");
    }

    await putBlobWithProgress({
      url: grant.signed_url,
      blob: file,
      headers: grant.upload_headers || {
        "Content-Type": grant.content_type || file.type || "video/mp4",
        "x-upsert": "false",
      },
      timeoutMs,
      onProgress,
    });

    return post(`${base}/complete`, {
      storage_key: grant.storage_key,
      content_type: grant.content_type || file.type || "video/mp4",
      byte_size: Number(file.size) || 0,
    });
  } catch (err) {
    if (err && typeof err === "object" && Number(err.status) > 0) throw err;
    throw mapOwnerUploadNetworkError(err, "upload");
  }
}

export const listOwnerVideoClusters = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.limit != null) qs.set("limit", String(params.limit));
  const serialized = qs.toString();
  return get(`/api/owner/videos/clusters${serialized ? `?${serialized}` : ""}`);
};

export const listOwnerVideoFoodForms = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.family) qs.set("family", params.family);
  if (params.limit != null) qs.set("limit", String(params.limit));
  const serialized = qs.toString();
  return get(`/api/owner/videos/food-forms${serialized ? `?${serialized}` : ""}`);
};

export const addOwnerVideoFoodForm = (body) => post("/api/owner/videos/food-forms", body);

export const listOwnerVideoCuisines = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.limit != null) qs.set("limit", String(params.limit));
  const serialized = qs.toString();
  return get(`/api/owner/videos/cuisines${serialized ? `?${serialized}` : ""}`);
};

// ─── Owner deal videos (Feed → Deals category) ───────────────────────────────

export const listOwnerDeals = (restaurantId, params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return get(`/api/owner/restaurants/${restaurantId}/deals${qs ? `?${qs}` : ""}`);
};

/** 2026-11-18: /owner/deals default view — every deal's live status + deal analytics. */
export const getOwnerDealsOverview = ({ days = 30 } = {}) =>
  get(`/api/owner/deals/overview?days=${encodeURIComponent(days)}`);

export const createOwnerDeal = (restaurantId, body) =>
  post(`/api/owner/restaurants/${restaurantId}/deals`, body);

/** Menu items a deal can apply to → { source: "commonknowledge"|"public", items: [{id,name,price}] }. */
export const listOwnerDealMenuItems = (restaurantId) =>
  get(`/api/owner/restaurants/${restaurantId}/deals/menu-items`);

export const updateOwnerDeal = (restaurantId, dealId, body) =>
  patch(`/api/owner/restaurants/${restaurantId}/deals/${dealId}`, body);

/** Clip Manager publishes to Feed → Deals (video required); the Deals panel passes
 * { require_video: false } so structured deals without a video can go live. */
export const publishOwnerDeal = (restaurantId, dealId, body = {}) =>
  post(`/api/owner/restaurants/${restaurantId}/deals/${dealId}/publish`, body);

// ─── Diner deal reports (plan 78, 2026-11-27): informational use only, never a deal ─
// CK decides every write. "Create my deal" = the normal deal editor, then response made_own_deal.
export const listOwnerDealReports = (restaurantId) =>
  get(`/api/owner/deal-reports/restaurants/${restaurantId}`);
export const listOwnerUnlistedDealReports = () => get(`/api/owner/deal-reports/unlisted`);
export const extendOwnerDealReport = (reportId, showUntil) =>
  post(`/api/owner/deal-reports/${reportId}/extend`, { show_until: showUntil });
export const respondOwnerDealReport = (reportId, response, ownerDealId = null) =>
  post(`/api/owner/deal-reports/${reportId}/response`, ownerDealId ? { response, owner_deal_id: ownerDealId } : { response });
export const linkOwnerDealReportRestaurant = (reportId, restaurantId) =>
  post(`/api/owner/deal-reports/${reportId}/link-restaurant`, { restaurant_id: restaurantId });
export const linkOwnerDealReportDish = (reportId, menuItemId, linkedItemsSource) =>
  post(`/api/owner/deal-reports/${reportId}/link-dish`, { menu_item_id: menuItemId, linked_items_source: linkedItemsSource });
// 2026-11-28 (Andre): edit the report's details (any subset; then "Confirmed by restaurant") and remove a
// report (the report only; the diner's clip stays their post).
export const editOwnerDealReport = (reportId, body) => post(`/api/owner/deal-reports/${reportId}/edit`, body);
export const removeOwnerDealReport = (reportId) => post(`/api/owner/deal-reports/${reportId}/remove`, {});

export const pauseOwnerDeal = (restaurantId, dealId) =>
  post(`/api/owner/restaurants/${restaurantId}/deals/${dealId}/pause`, {});

export const removeOwnerDeal = (restaurantId, dealId) =>
  del(`/api/owner/restaurants/${restaurantId}/deals/${dealId}`);

export const uploadOwnerDealMediaVideo = (restaurantId, dealId, file) => {
  const form = new FormData();
  form.append("video", file);
  return postFormData(`/api/owner/restaurants/${restaurantId}/deals/${dealId}/media/video`, form, {
    timeoutMs: OWNER_VIDEO_UPLOAD_TIMEOUT_MS,
    mapNetworkError: true,
  });
};

// ─── Menubot (formerly Knowledge Bot) — restaurant / franchise menu ingestion ─

export const listKnowledgeBotJobs = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.limit != null) qs.set("limit", String(params.limit));
  if (params.offset != null) qs.set("offset", String(params.offset));
  if (params.restaurant_id != null) qs.set("restaurant_id", String(params.restaurant_id));
  if (params.status) qs.set("status", params.status);
  const serialized = qs.toString();
  return get(`/api/owner/knowledge-bot/jobs${serialized ? `?${serialized}` : ""}`);
};

/** One row and one current draft per restaurant; with restaurantId, just that one. */
export const getMenuWorkList = (restaurantId) =>
  get(`/api/owner/knowledge-bot/menu-list${restaurantId ? `?restaurant_id=${encodeURIComponent(restaurantId)}` : ""}`);

export const createKnowledgeBotJob = (body) => post("/api/owner/knowledge-bot/jobs", body);

export const getKnowledgeBotJob = (jobId) =>
  get(`/api/owner/knowledge-bot/jobs/${encodeURIComponent(String(jobId))}`);

export const updateKnowledgeBotJob = (jobId, body) =>
  patch(`/api/owner/knowledge-bot/jobs/${encodeURIComponent(String(jobId))}`, body);

// Review step → Edit: replace the parsed items with the owner's corrected list (rebuilds the plan).
export const saveKnowledgeBotMenuItems = (jobId, items) =>
  put(`/api/owner/knowledge-bot/jobs/${encodeURIComponent(String(jobId))}/menu-items`, { items });

export const uploadKnowledgeBotEvidence = (jobId, formData) =>
  postFormData(`/api/owner/knowledge-bot/jobs/${encodeURIComponent(String(jobId))}/evidence`, formData);

export const runKnowledgeBotResearch = (jobId) =>
  post(`/api/owner/knowledge-bot/jobs/${encodeURIComponent(String(jobId))}/research`, {});

export const runKnowledgeBotPreview = (jobId) =>
  post(`/api/owner/knowledge-bot/jobs/${encodeURIComponent(String(jobId))}/preview`, {});

// Menubot: locate sources (if none given), parse, and build the review plan in one call.
export const findKnowledgeBotMenu = (jobId) =>
  post(`/api/owner/knowledge-bot/jobs/${encodeURIComponent(String(jobId))}/find`, {});

export const listKnowledgeBotClusters = () => get("/api/owner/knowledge-bot/lookup/clusters");

/** Menubot cluster run — every member with its latest cluster-run job. */
export const getMenubotClusterRun = (slug) =>
  get(`/api/owner/knowledge-bot/clusters/${encodeURIComponent(slug)}/run`);

/** Queue the next batch (default 10, max 15) of restaurants without a menu. */
export const startMenubotClusterBatch = (slug, batchSize) =>
  post(`/api/owner/knowledge-bot/clusters/${encodeURIComponent(slug)}/run/batch`, { batch_size: batchSize });

/** Publish reviewed cluster-run jobs. */
export const approveMenubotClusterJobs = (slug, jobIds) =>
  post(`/api/owner/knowledge-bot/clusters/${encodeURIComponent(slug)}/run/approve`, { job_ids: jobIds });

export const applyKnowledgeBotJob = (jobId, body = {}) =>
  post(`/api/owner/knowledge-bot/jobs/${encodeURIComponent(String(jobId))}/apply`, body);

// R-025: verification against the original sources.
const kbJob = (jobId) => `/api/owner/knowledge-bot/jobs/${encodeURIComponent(String(jobId))}`;
// Price reviews: correct the lines, then answer what CK held.
export const getKnowledgeBotPriceDishes = (jobId) => get(`${kbJob(jobId)}/price-dishes`);
export const saveKnowledgeBotPriceLines = (jobId, lines) => put(`${kbJob(jobId)}/price-lines`, { lines });
export const resolveKnowledgeBotPriceHold = (jobId, holdId, action) =>
  post(`${kbJob(jobId)}/price-holds/${encodeURIComponent(String(holdId))}`, { action });
export const getKnowledgeBotVerification = (jobId) => get(`${kbJob(jobId)}/verification`);
export const verifyKnowledgeBotJob = (jobId, body) => post(`${kbJob(jobId)}/verification`, body);
export const rejectKnowledgeBotJob = (jobId, reason) => post(`${kbJob(jobId)}/reject`, { reason });
export const reprocessKnowledgeBotSource = (jobId, evidenceId) =>
  post(`${kbJob(jobId)}/sources/${encodeURIComponent(String(evidenceId))}/reprocess`, {});
export const fetchKnowledgeBotSource = (jobId, sha256) =>
  ownerAnalyticsDownload(`${kbJob(jobId)}/source-evidence/${encodeURIComponent(sha256)}`);

export const retryKnowledgeBotFailed = (jobId) =>
  post(`/api/owner/knowledge-bot/jobs/${encodeURIComponent(String(jobId))}/retry-failed`, {});

// 2026-12-07 (Vistango): where added dishes go, and menu restore points. Restaurant ids are public restaurant ids.
const kbRestaurant = (id) => `/api/owner/knowledge-bot/restaurants/${encodeURIComponent(String(id))}`;
/** Which of a waiting menu's dishes are already on the menu, and which are new. */
export const getMenuAdditions = (jobId) => get(`/api/owner/knowledge-bot/jobs/${encodeURIComponent(jobId)}/menu-additions`);
export const getMenuPlacement = (restaurantId) => get(`${kbRestaurant(restaurantId)}/menu-placement`);
export const listMenuRestorePoints = (restaurantId) => get(`${kbRestaurant(restaurantId)}/restore-points`);
export const saveMenuRestorePoint = (restaurantId, label) => post(`${kbRestaurant(restaurantId)}/restore-points`, { label });
export const previewMenuRestore = (restaurantId, pointId) =>
  get(`${kbRestaurant(restaurantId)}/restore-points/${encodeURIComponent(String(pointId))}/preview`);
export const restoreMenuPoint = (restaurantId, pointId) =>
  post(`${kbRestaurant(restaurantId)}/restore-points/${encodeURIComponent(String(pointId))}/restore`, { confirm: true });

export const lookupKnowledgeBotRestaurant = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.id) qs.set("id", String(params.id));
  if (params.name) qs.set("name", params.name);
  if (params.city) qs.set("city", params.city);
  if (params.state) qs.set("state", params.state);
  if (params.chain_id) qs.set("chain_id", String(params.chain_id));
  return get(`/api/owner/knowledge-bot/lookup/restaurant?${qs.toString()}`);
};

export const lookupKnowledgeBotChain = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.id) qs.set("id", String(params.id));
  if (params.name) qs.set("name", params.name);
  return get(`/api/owner/knowledge-bot/lookup/chain?${qs.toString()}`);
};


// ─── Restaurant Manager → Events (Events restore, Andre 2026-11-15) ─────────
// Venue events for one restaurant. Same service as the restaurant's own /operator/events.

const ownerEventsPath = (restaurantId, rest = "") => `/api/owner/restaurants/${restaurantId}/events${rest}`;

/** → { capability_enabled, events } */
export const listOwnerRestaurantEvents = (restaurantId) => get(ownerEventsPath(restaurantId));
export const setOwnerRestaurantEventsEnabled = (restaurantId, enabled) =>
  put(ownerEventsPath(restaurantId, "/capability"), { enabled: enabled === true });
/** Always saved as a draft; publish is its own step. */
export const createOwnerRestaurantEvent = (restaurantId, body) => post(ownerEventsPath(restaurantId), body);
export const updateOwnerRestaurantEvent = (restaurantId, eventId, body) =>
  patch(ownerEventsPath(restaurantId, `/${eventId}`), body);
/** action: "publish" | "pause" | "cancel" */
export const setOwnerRestaurantEventStatus = (restaurantId, eventId, action) =>
  post(ownerEventsPath(restaurantId, `/${eventId}/${action}`), {});
export const deleteOwnerRestaurantEvent = (restaurantId, eventId) => del(ownerEventsPath(restaurantId, `/${eventId}`));
/** → { rsvp_counts: { going, interested, not_going }, rsvps: [{ display_name, status, answered_at }] } */
export const listOwnerRestaurantEventRsvps = (restaurantId, eventId) =>
  get(ownerEventsPath(restaurantId, `/${eventId}/rsvps`));

// ─── Restaurant Manager → Reservations (Social Dining Phase 4, BE mig 0443) ─────────
// Same service as the restaurant's own /operator/reservations.
const ownerReservationsPath = (restaurantId, rest = "") => `/api/owner/restaurants/${restaurantId}/reservations${rest}`;
export const listOwnerReservations = (restaurantId) => get(ownerReservationsPath(restaurantId));
export const setOwnerReservationsEnabled = (restaurantId, enabled) =>
  put(ownerReservationsPath(restaurantId, "/settings"), { enabled: enabled === true });
export const acceptOwnerReservation = (restaurantId, id) => post(ownerReservationsPath(restaurantId, `/${id}/accept`), {});
export const declineOwnerReservation = (restaurantId, id) => post(ownerReservationsPath(restaurantId, `/${id}/decline`), {});
export const markOwnerReservationEntered = (restaurantId, id, entered) =>
  put(ownerReservationsPath(restaurantId, `/${id}/entered`), { entered: entered === true });

// ───────── Plan 50: Knowledge Library + Menu Training Lab (/api/owner/knowledge) ─────────
const qs = (params = {}) => {
  const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));
  const s = p.toString();
  return s ? `?${s}` : "";
};
export const listKnowledgeSources = (filters = {}) => get(`/api/owner/knowledge/sources${qs(filters)}`);
export const getKnowledgeSource = (id) => get(`/api/owner/knowledge/sources/${encodeURIComponent(id)}`);
export const createKnowledgeSources = (formData) => postFormData("/api/owner/knowledge/sources", formData, { timeoutMs: 300000 });
export const addKnowledgeVersion = (id, formData) => postFormData(`/api/owner/knowledge/sources/${encodeURIComponent(id)}/versions`, formData, { timeoutMs: 300000 });
export const updateKnowledgeSource = (id, body) => patch(`/api/owner/knowledge/sources/${encodeURIComponent(id)}`, body);
export const knowledgeSourceAction = (id, action, note) => post(`/api/owner/knowledge/sources/${encodeURIComponent(id)}/${action}`, { note });
export const rollbackKnowledgeSource = (id, versionId) => post(`/api/owner/knowledge/sources/${encodeURIComponent(id)}/rollback`, { version_id: versionId });
export const reprocessKnowledgeSource = (id) => post(`/api/owner/knowledge/sources/${encodeURIComponent(id)}/reprocess`, {});
export const reviewKnowledgeConcept = (linkId, decision) => post(`/api/owner/knowledge/concepts/${linkId}/${decision}`, {});
export const addKnowledgeConcept = (id, body) => post(`/api/owner/knowledge/sources/${encodeURIComponent(id)}/concepts`, body);
export const resolveKnowledgeConflict = (conflictId, resolution) => post(`/api/owner/knowledge/conflicts/${conflictId}/resolve`, { resolution });
export const getLabMeta = () => get("/api/owner/knowledge/lab/meta");
export const getLabDashboard = () => get("/api/owner/knowledge/lab/dashboard");
export const listLabCases = (filters = {}) => get(`/api/owner/knowledge/lab/cases${qs(filters)}`);
export const createLabBatch = (formData) => postFormData("/api/owner/knowledge/lab/batches", formData, { timeoutMs: 600000 });
export const getLabCase = (id) => get(`/api/owner/knowledge/lab/cases/${encodeURIComponent(id)}`);
export const updateLabCase = (id, body) => patch(`/api/owner/knowledge/lab/cases/${encodeURIComponent(id)}`, body);
export const labCasePartUrl = (id, ordinal) => `${API}/api/owner/knowledge/lab/cases/${encodeURIComponent(id)}/parts/${ordinal}`;
export const queueLabRun = (id, body = {}) => post(`/api/owner/knowledge/lab/cases/${encodeURIComponent(id)}/runs`, body);
export const getLabRun = (runId) => get(`/api/owner/knowledge/lab/runs/${runId}`);
export const addLabCorrection = (runId, body) => post(`/api/owner/knowledge/lab/runs/${runId}/corrections`, body);
export const reviewLabCorrection = (id, decision) => post(`/api/owner/knowledge/lab/corrections/${id}/${decision}`, {});
export const saveLabReference = (caseId, body) => post(`/api/owner/knowledge/lab/cases/${encodeURIComponent(caseId)}/references`, body);
export const verifyLabReference = (refId) => post(`/api/owner/knowledge/lab/references/${refId}/verify`, {});

// ── CK teaching conversation, lessons, switches, model profiles, comparisons (plan 50) ──
export const getLearningSwitches = () => get("/api/owner/knowledge/switches");
export const setLearningSwitch = (key, enabled) => post(`/api/owner/knowledge/switches/${encodeURIComponent(key)}`, { enabled });
export const listModelProfiles = () => get("/api/owner/knowledge/models");
export const listConversations = () => get("/api/owner/knowledge/conversations");
export const createConversation = (body) => post("/api/owner/knowledge/conversations", body);
export const getConversation = (id) => get(`/api/owner/knowledge/conversations/${encodeURIComponent(id)}`);
export const sendConversationMessage = (id, text, modelProfile) =>
  post(`/api/owner/knowledge/conversations/${encodeURIComponent(id)}/messages`, { text, model_profile: modelProfile || null }, { timeoutMs: 400000 });
// Agent 000 answers in the background and the page polls the conversation (Cloudflare cuts requests at 100 s).
export const startConversationMessage = (id, text, modelProfile) =>
  post(`/api/owner/knowledge/conversations/${encodeURIComponent(id)}/messages`, { text, model_profile: modelProfile || null, background: true }, { timeoutMs: 60000 });
export const proposeConversationLesson = (id, body) => post(`/api/owner/knowledge/conversations/${encodeURIComponent(id)}/lessons`, body);
export const listLessons = (status) => get(`/api/owner/knowledge/lessons${qs(status ? { status } : {})}`);
export const reviewLesson = (id, decision, body = {}) => post(`/api/owner/knowledge/lessons/${id}/${decision}`, body);
export const promoteLabCorrection = (id, body = {}) => post(`/api/owner/knowledge/lab/corrections/${id}/lesson`, body);
export const listLabComparisons = () => get("/api/owner/knowledge/lab/comparisons");
export const startLabComparison = (body) => post("/api/owner/knowledge/lab/comparisons", body);
export const getLabComparison = (id) => get(`/api/owner/knowledge/lab/comparisons/${encodeURIComponent(id)}`);

// ── Agent 000 workspace (plan 55) ──
export const listConversationFiles = (id) => get(`/api/owner/knowledge/conversations/${encodeURIComponent(id)}/files`);
export const attachConversationFiles = (id, formData) => postFormData(`/api/owner/knowledge/conversations/${encodeURIComponent(id)}/files`, formData, { timeoutMs: 600000 });
export const getAgent000Status = () => get("/api/owner/agent-000/status");
export const listAgent000Assignments = () => get("/api/owner/agent-000/assignments");
export const createAgent000Assignment = (body) => post("/api/owner/agent-000/assignments", body);
export const getAgent000Assignment = (id, filters = {}) => get(`/api/owner/agent-000/assignments/${encodeURIComponent(id)}${qs(filters)}`);
export const agent000AssignmentAction = (id, action) => post(`/api/owner/agent-000/assignments/${encodeURIComponent(id)}/${action}`, {});
export const listAgent000Proposals = (filters = {}) => get(`/api/owner/agent-000/proposals${qs(filters)}`);
export const decideAgent000Proposals = (ids, approve, note) => post("/api/owner/agent-000/proposals/decide", { ids, approve, note: note || null });
export const applyAgent000Proposals = (ids) => post("/api/owner/agent-000/proposals/apply", { ids }, { timeoutMs: 300000 });
export const getAgent000ReviewPacket = (kind, id) => get(`/api/owner/agent-000/review-packet/${kind}/${encodeURIComponent(id)}`);
export const recordAgent000Review = (kind, id, body) => post(`/api/owner/agent-000/review-packet/${kind}/${encodeURIComponent(id)}/review`, body);
export const getAgent000History = (limit = 100) => get(`/api/owner/agent-000/history${qs({ limit })}`);

/** What diners actually see: the menus the public page offers and the dishes on them. */
export async function getPublicMenuShown(restaurantId) {
  const read = async (path) => {
    const res = await fetch(`${OWNER_API_BASE}/public/restaurants/${restaurantId}${path}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Live menu not read (${res.status}).`);
    return res.json();
  };
  const menuIds = ((await read("/menus")).menus || []).map((menu) => Number(menu.id));
  const pages = await Promise.all(menuIds.map((id) => read(`/menu?menu=${id}`)));
  const count = pages.reduce((n, page) => n + (page.sections || []).reduce((m, s) => m + (s.items || []).length, 0), 0);
  return { menuIds, count };
}
