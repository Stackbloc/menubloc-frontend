/**
 * ============================================================
 * Path: menubloc-frontend/src/lib/consumerApi.js
 * Purpose:
 *   Consumer API client. Uses session cookies (credentials:include).
 *   Mirrors the pattern used in operatorApi.js.
 * ============================================================
 */

import { appendLanguageParam, readStoredLanguage, withLanguageHeaders } from "./languageApi.js";
import { appendGuestFeedClaimToAuthBody } from "./guestFeedClaimSession.js";
import {
  formatBytes,
  MAX_UPLOAD_VIDEO_BYTES,
} from "./consumerCameraCapture.js";
import { formatVideoMaxDurationLabel, SOCIAL_VIDEO_MAX_UPLOAD_SECONDS } from "./eatingMediaUtils.js";
import { notifyFeedMenuFollowsChanged } from "./feedMenuLibrary.js";
import { localDateYmd } from "./calendarDayYmd.js";
import {
  isLikelyVideoUploadFile,
  mapMultipartUploadNetworkError,
  postMultipartWithProgress,
  putBlobWithProgress,
  videoUploadTimeoutMs,
  VIDEO_UPLOAD_TIMEOUT_FLOOR_MS,
} from "./multipartUpload.js";

const VITE_ENV = import.meta.env || {};
const DEFAULT_PROD_API_BASE = "https://menubloc-backend-production.up.railway.app";
const API = (
  VITE_ENV.VITE_API_BASE_URL ||
  (VITE_ENV.DEV ? "http://localhost:3001" : DEFAULT_PROD_API_BASE)
).replace(/\/$/, "");

/** @deprecated Prefer videoUploadTimeoutMs(file.size) — floor kept for contract tests. */
const UPLOAD_TIMEOUT_MS = VIDEO_UPLOAD_TIMEOUT_FLOOR_MS;

/**
 * Videos: sign → PUT direct to Supabase → complete (Railway is gateway only).
 * Photos: multipart through BE (unchanged).
 */
async function postDinerMediaMultipart(path, file, { onProgress } = {}) {
  if (!file) throw new Error("No file selected");
  const isVideo = isLikelyVideoUploadFile(file);
  if (isVideo && Number(file.size || 0) > MAX_UPLOAD_VIDEO_BYTES) {
    throw new Error(
      `Video is too large (${formatBytes(file.size)}). Keep it under ${formatBytes(MAX_UPLOAD_VIDEO_BYTES)} (TikTok-class mobile ceiling; about ${formatVideoMaxDurationLabel(SOCIAL_VIDEO_MAX_UPLOAD_SECONDS)} at typical quality).`
    );
  }

  const language = readStoredLanguage();
  const timeoutMs = isVideo ? videoUploadTimeoutMs(file.size) : UPLOAD_TIMEOUT_MS;

  if (isVideo) {
    try {
      const signPath = appendLanguageParam(`${path}/sign`, language);
      const grantRes = await fetch(`${API}${signPath}`, {
        method: "POST",
        credentials: "include",
        headers: withLanguageHeaders(
          { "Content-Type": "application/json" },
          language
        ),
        body: JSON.stringify({
          filename: file.name || "video.mp4",
          content_type: file.type || "video/mp4",
          byte_size: Number(file.size) || 0,
        }),
      });
      const grant = await grantRes.json().catch(() => ({}));
      if (!grantRes.ok) {
        const error = new Error(grant.error || `Sign failed (${grantRes.status})`);
        error.status = grantRes.status;
        error.payload = grant;
        throw error;
      }
      if (!grant.signed_url || !grant.storage_key) {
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

      const completePath = appendLanguageParam(`${path}/complete`, language);
      const completeRes = await fetch(`${API}${completePath}`, {
        method: "POST",
        credentials: "include",
        headers: withLanguageHeaders(
          { "Content-Type": "application/json" },
          language
        ),
        body: JSON.stringify({
          storage_key: grant.storage_key,
          content_type: grant.content_type || file.type || "video/mp4",
          byte_size: Number(file.size) || 0,
        }),
      });
      const complete = await completeRes.json().catch(() => ({}));
      if (!completeRes.ok) {
        const error = new Error(complete.error || `Complete failed (${completeRes.status})`);
        error.status = completeRes.status;
        error.payload = complete;
        throw error;
      }
      return complete;
    } catch (err) {
      throw mapMultipartUploadNetworkError(err, {
        isVideo: true,
        timedOutByClient: Boolean(err?.timedOutByClient) || err?.code === "UPLOAD_CLIENT_TIMEOUT",
      });
    }
  }

  const form = new FormData();
  form.append("photo", file);
  const localizedPath = appendLanguageParam(path, language);

  try {
    return await postMultipartWithProgress({
      url: `${API}${localizedPath}`,
      formData: form,
      headers: withLanguageHeaders({}, language),
      timeoutMs,
      credentials: "include",
      onProgress,
    });
  } catch (err) {
    throw mapMultipartUploadNetworkError(err, {
      isVideo: false,
      timedOutByClient: Boolean(err?.timedOutByClient) || err?.code === "UPLOAD_CLIENT_TIMEOUT",
    });
  }
}

async function req(path, opts = {}) {
  const { language: langOpt, headers: hdrs, ...fetchOpts } = opts;
  const language = langOpt || readStoredLanguage();
  const localizedPath = appendLanguageParam(path, language);
  const res = await fetch(`${API}${localizedPath}`, {
    credentials: "include",
    ...fetchOpts,
    headers: withLanguageHeaders(
      { "Content-Type": "application/json", ...(hdrs || {}) },
      language,
    ),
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

const get  = (path, opts = {}) => req(path, opts);
const post = (path, body)  => req(path, { method: "POST",   body: JSON.stringify(body) });
const put  = (path, body)  => req(path, { method: "PUT",    body: JSON.stringify(body) });
const patch = (path, body) => req(path, { method: "PATCH",  body: JSON.stringify(body) });
const del  = (path)        => req(path, { method: "DELETE" });

// ── Auth ──────────────────────────────────────────────────────────────────
export const getConsumerSession    = ()                    => get("/api/consumer-auth/me");
export const signupConsumer        = (body)                => post("/api/consumer-auth/signup", appendGuestFeedClaimToAuthBody(body));
export const loginConsumer         = (email, password)     => post("/api/consumer-auth/login", appendGuestFeedClaimToAuthBody({ email, password }));
export const loginConsumerWithGoogle = (credential, consent = {}) => post("/api/consumer-auth/google", { credential, ...consent });
export const loginConsumerWithApple  = (body)              => post("/api/consumer-auth/apple", body);
export const logoutConsumer        = ()                    => post("/api/consumer-auth/logout", {});
export const forgotPassword        = (email)               => post("/api/consumer-auth/forgot-password", { email });
export const validateResetToken    = (token)               => get(`/api/consumer-auth/reset-password?token=${encodeURIComponent(token)}`);
export const resetPassword         = (token, password)     => post("/api/consumer-auth/reset-password", { token, password });
export const changePassword        = (currentPassword, newPassword) => post("/api/consumer-auth/change-password", { current_password: currentPassword, new_password: newPassword });
export const sendSmsCode           = (phone_number, phone_verification_token = null) =>
  post("/api/consumer-auth/sms/send", {
    phone_number,
    ...(phone_verification_token ? { phone_verification_token } : {}),
  });
export const verifySmsCode         = (phone_number, code, verification_sid = null, phone_verification_token = null)  =>
  post("/api/consumer-auth/sms/verify", appendGuestFeedClaimToAuthBody({
    phone_number,
    code,
    verification_sid,
    ...(phone_verification_token ? { phone_verification_token } : {}),
  }));
export const sendPhoneChangeCode   = (phone_number)        => post("/api/consumer-auth/phone/send", { phone_number });
export const verifyPhoneChangeCode = (phone_number, code, verification_sid = null) =>
  post("/api/consumer-auth/phone/verify", { phone_number, code, verification_sid });
export const sendEduVerification = (edu_email) =>
  post("/api/consumer-auth/edu/send", { edu_email });
export const peekEduVerification = (token) =>
  get(`/api/consumer-auth/edu/verify?token=${encodeURIComponent(token)}`);
export const confirmEduVerification = (token) =>
  post("/api/consumer-auth/edu/verify", { token });
// Account email verification (2026-10-24). `pendingToken` = email_verification_token from a 202.
export const requestEmailVerification = (pendingToken = null) =>
  post("/api/consumer-auth/email/verify/request", pendingToken ? { email_verification_token: pendingToken } : {});
export const peekEmailVerification = (token) =>
  get(`/api/consumer-auth/email/verify?token=${encodeURIComponent(token)}`);
export const confirmEmailVerification = (token) =>
  post("/api/consumer-auth/email/verify", { token });

// ── Connections (people — not restaurant Following) ───────────────────────
export const listConnections = (status = null, peerId = null) => {
  const q = new URLSearchParams();
  if (status) q.set("status", String(status));
  if (peerId) q.set("peer_id", String(peerId));
  const qs = q.toString();
  return get(qs ? `/api/consumer/connections?${qs}` : "/api/consumer/connections");
};
export const requestConnection = (body) => post("/api/consumer/connections", body);
/** People You May Know (plan 88, 2026-12-21): suggestions the server may show me, and why. surface = where they appear. */
export const getPeopleYouMayKnow = ({ surface, limit, offset = 0 }) =>
  get(`/api/consumer/connects/people-you-may-know?${new URLSearchParams({ surface, limit, offset })}`);
/** The Feed card (Phase 2, 2026-12-21): { on, after, people }; `on` is false once it was shown today. */
export const getFeedPeopleStrip = () => get("/api/consumer/connects/people-you-may-know/feed-strip");
/** Contacts (Phase 2): { available, on, find_me }. Matching itself is app-only; the website has the settings. */
export const getContactMatching = () => get("/api/consumer/connects/contacts");
export const forgetContacts = () => del("/api/consumer/connects/contacts");
export const setContactFindMe = (on) => put("/api/consumer/connects/contacts/find-me", { on });
export const dismissPersonYouMayKnow = (userId) => post(`/api/consumer/connects/people-you-may-know/${encodeURIComponent(String(userId))}/dismiss`, {});
export const restorePersonYouMayKnow = (userId) => del(`/api/consumer/connects/people-you-may-know/${encodeURIComponent(String(userId))}/dismiss`);
/** Quick Invite "In Menuply": notify these Connects about an invite I made (non-Connects are skipped). */
export const sendEatInvitationInApp = (token, userIds) =>
  post(`/api/consumer/eat-invitations/${encodeURIComponent(String(token))}/send`, { user_ids: userIds });
export const acceptConnection = (id) =>
  post(`/api/consumer/connections/${encodeURIComponent(String(id))}/accept`, {});
export const declineConnection = (id) =>
  post(`/api/consumer/connections/${encodeURIComponent(String(id))}/decline`, {});
export const removeConnection = (id) =>
  del(`/api/consumer/connections/${encodeURIComponent(String(id))}`);

/** Discoverable diner profile (Find Diners / incoming Connect review). */
export const getDiscoverableDiner = (userId) =>
  get(`/api/consumer/diners/${encodeURIComponent(String(userId))}`);
/** Same profile for signed-out visitors — anyone can see it (Feed name tap, Andre 2026-11-05). */
export const getPublicDiner = (userId) =>
  get(`/api/consumer/public/diners/${encodeURIComponent(String(userId))}`);
/** Their public Feed clips (profile grid) and Connects list (owner's setting decides). */
// { wall: true } adds their Cluster Wall posts (media_kind "wall", Andre 2026-11-05).
export const getPublicDinerClips = (userId, { wall = false } = {}) =>
  get(`/api/consumer/public/diners/${encodeURIComponent(String(userId))}/clips${wall ? "?include=wall" : ""}`);
export const getPublicDinerConnects = (userId) =>
  get(`/api/consumer/public/diners/${encodeURIComponent(String(userId))}/connects`);
export const blockDiner = (userId) =>
  post(`/api/consumer/diners/${encodeURIComponent(String(userId))}/block`, {});
export const unblockDiner = (userId) =>
  del(`/api/consumer/diners/${encodeURIComponent(String(userId))}/block`);
/** Block whoever posted this, without being told who it is. */
export const blockPoster = (kind, contentId) => post("/api/consumer/blocks/content", { kind, content_id: contentId });
export const unblockById = (blockId) => del(`/api/consumer/blocks/${encodeURIComponent(String(blockId))}`);
export const reportDinerAbuse = (userId, body) =>
  post(`/api/consumer/diners/${encodeURIComponent(String(userId))}/report`, body || {});
export const listDinerAbuseReasons = () => get("/api/consumer/diners/abuse-reasons");

// Play Store safety (Andre approved 2026-11-02, plan 18): report one clip, Blocked list, delete account.
/** kind = feed/restaurant clip kind ("ate", "want", "managed"…) or "video_comment"; reason from listContentReportReasons. */
export const reportContent = ({ kind, contentId, reason, note }) =>
  post("/api/consumer/reports", { kind, content_id: contentId, reason, note: note || undefined });
export const listContentReportReasons = () => get("/api/consumer/reports/reasons");

// Feed comments (backend mig 0423, flag feed_comments). post = Feed item id, e.g. "ate:12".
const feedPostPath = (postId) => `/api/consumer/feed-posts/${encodeURIComponent(String(postId || ""))}/comments`;
const pageQuery = (cursor) => (cursor ? `?cursor=${encodeURIComponent(cursor)}` : "");
export const listFeedComments = (postId, { cursor = null } = {}) => get(`${feedPostPath(postId)}${pageQuery(cursor)}`);
export const listFeedCommentReplies = (commentId, { cursor = null } = {}) =>
  get(`/api/consumer/feed-comments/${encodeURIComponent(String(commentId))}/replies${pageQuery(cursor)}`);
export const createFeedComment = (postId, { body, parentId = null, clientKey }) =>
  post(feedPostPath(postId), { body, parent_id: parentId ?? undefined, client_key: clientKey });
/** Change the text of your own comment or reply. */
export const updateFeedComment = (commentId, { body }) =>
  patch(`/api/consumer/feed-comments/${encodeURIComponent(String(commentId))}`, { body });
export const deleteFeedComment = (commentId) => del(`/api/consumer/feed-comments/${encodeURIComponent(String(commentId))}`);
/** Restaurant profile: Feed comments about the place + its dishes; my_items = dishes you commented on (signed in). */
export const listRestaurantFeedComments = (restaurantId, { limit = 10 } = {}) =>
  get(`/api/consumer/restaurants/${encodeURIComponent(String(restaurantId))}/feed-comments?limit=${Number(limit) || 10}`);
export const listBlockedDiners = () => get("/api/consumer/blocks");
/** Accounts with a password send it; an account without one sends confirm: "DELETE". */
export const deleteConsumerAccount = ({ password, confirm }) =>
  post("/api/consumer/account/delete", { password: password || undefined, confirm: confirm || undefined });

export const listConnectionsEating = (limit = 30, peerId = null) => {
  const q = new URLSearchParams({ limit: String(limit) });
  if (peerId) q.set("peer_id", String(peerId));
  return get(`/api/consumer/connections/eating?${q}`);
};

/** Market See Who's Eating video reel (CK menu_item_id on items). */
/**
 * Hide a diner clip from the Public Feed (market discoverability).
 * ate/want/plan: market_discoverable=false (keeps diary / want / plan rows).
 */
export async function hidePublicFeedItem(item) {
  const kind = String(item?.kind || "")
    .trim()
    .toLowerCase();
  const sourceId = item?.source_id != null ? Number(item.source_id) : null;
  if (!Number.isFinite(sourceId) || sourceId <= 0) {
    const err = new Error("Invalid Public Feed item");
    err.code = "invalid_feed_item";
    throw err;
  }
  if (kind === "ate") {
    return updateWhatIAteToday(sourceId, { market_discoverable: false });
  }
  if (kind === "want") {
    return updateWantToEat(sourceId, { market_discoverable: false });
  }
  if (kind === "plan") {
    return updateWhatWeDoingSession(sourceId, { market_discoverable: false });
  }
  if (kind === "cooking") {
    const { setHomemadeDishMarketDiscoverable } = await import("./homemadeDishApi.js");
    return setHomemadeDishMarketDiscoverable(sourceId, false);
  }
  const err = new Error("This clip cannot be removed from Public Feed here");
  err.code = "feed_hide_unsupported";
  throw err;
}

export const listSeeWhosEating = ({ city, state, limit = 20, cursor, kind, channel } = {}) => {
  const q = new URLSearchParams();
  if (city) q.set("city", String(city));
  if (state) q.set("state", String(state));
  if (limit) q.set("limit", String(limit));
  if (cursor) q.set("cursor", String(cursor));
  const feedKind = kind || channel;
  if (feedKind && String(feedKind) !== "all") q.set("kind", String(feedKind));
  const qs = q.toString();
  return get(`/api/consumer/see-whos-eating${qs ? `?${qs}` : ""}`);
};

/** Post–Wanna Eat / Nearby discovery return (value-extraction). */
export const fetchWantDiscovery = ({
  foodName,
  foodInterestKey,
  limit = 12,
} = {}) => {
  const q = new URLSearchParams();
  if (foodName) q.set("food_name", String(foodName));
  if (foodInterestKey) q.set("food_interest_key", String(foodInterestKey));
  if (limit) q.set("limit", String(limit));
  const qs = q.toString();
  return get(`/api/consumer/want-to-eat/discovery${qs ? `?${qs}` : ""}`);
};

/** Phase 5 — connects’ food signals (informational; not matching). */
export const listSocialFoodInfo = ({ limit = 12 } = {}) => {
  const q = new URLSearchParams();
  if (limit) q.set("limit", String(limit));
  const qs = q.toString();
  return get(`/api/consumer/connections/social-food-info${qs ? `?${qs}` : ""}`);
};

/** Phase 7 — Meal Intel from diner food intent (not public Deals). */
export const listMealIntel = ({ limit = 8 } = {}) => {
  const q = new URLSearchParams();
  if (limit) q.set("limit", String(limit));
  const qs = q.toString();
  return get(`/api/consumer/meal-intel${qs ? `?${qs}` : ""}`);
};
export const listConnectionsPlanning = (limit = 30, peerId = null) => {
  const q = new URLSearchParams({ limit: String(limit) });
  if (peerId) q.set("peer_id", String(peerId));
  return get(`/api/consumer/connections/planning?${q}`);
};
export const listConnectionsEvents = (limit = 20, peerId = null) => {
  const q = new URLSearchParams({ limit: String(limit) });
  if (peerId) q.set("peer_id", String(peerId));
  return get(`/api/consumer/connections/events?${q}`);
};

export const fetchRestaurantConnectionSocialProof = (restaurantId) =>
  get(
    `/api/consumer/connections/social-proof/restaurant/${encodeURIComponent(String(restaurantId))}`
  );

export const fetchMenuItemConnectionSocialProof = (menuItemId) =>
  get(
    `/api/consumer/connections/social-proof/menu-item/${encodeURIComponent(String(menuItemId))}`
  );

// ── Personal Diner QR (Phase 1) ───────────────────────────────────────────
export const getMyDinerQr = () => get("/api/consumer/diner-qr");
export const updateDinerQrPrivacy = (body) => put("/api/consumer/diner-qr/privacy", body);
/** Share My Profile QR message + photo (Andre 2026-11-04): { message?, photo_mode?: avatar|custom|none }. */
export const updateDinerQrSettings = (body) => put("/api/consumer/diner-qr/settings", body);
export const connectViaDinerQr = (token) =>
  post(`/api/consumer/diner-qr/${encodeURIComponent(String(token))}/connect`, {});
export const fetchPublicDinerQr = (token) =>
  get(`/api/public/diner-qr/${encodeURIComponent(String(token))}`);

// Network links (/n/:code): referral attribution only, never membership (mig 0410).
export const getNetworkLink = (code) => get(`/api/consumer/network-links/${encodeURIComponent(String(code))}`);
export const attachNetworkLink = (code, openedAt = null) =>
  post(`/api/consumer/network-links/${encodeURIComponent(String(code))}/attach`, { opened_at: openedAt });

/** Invite friends link code (mig 0415). Attribution only: no connection, request or notification. */
export const getMyInviteCode = () => get("/api/consumer/invite-code");
export const recordInviteCodeOpen = (code, visitorId) =>
  post(`/api/consumer/invite-codes/${encodeURIComponent(String(code))}/open`, { visitor_id: visitorId });
export const creditInviteCode = (code, openedAt = null) =>
  post(`/api/consumer/invite-codes/${encodeURIComponent(String(code))}/credit`, { opened_at: openedAt });

/** Resolve scan landing for /d/:token (personal or Meet Me Here). Hits API host directly. */
export async function resolveDinerQrScan(token) {
  const language = readStoredLanguage();
  const path = `/d/${encodeURIComponent(String(token))}?format=json`;
  const localizedPath = appendLanguageParam(path, language);
  const res = await fetch(`${API}${localizedPath}`, {
    credentials: "omit",
    headers: withLanguageHeaders({ Accept: "application/json" }, language),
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

/** Phase 7 Meet Me Here — creates eat invitation + temporary contextual QR */
export const createMeetMeHere = (body) => post("/api/consumer/meet-me-here", body);

// ── What We Doing? (group planning) ───────────────────────────────────────
export const listWhatWeDoingSessions = () => get("/api/consumer/what-we-doing");
export const deleteWhatWeDoingSession = (tokenOrId) =>
  del(`/api/consumer/what-we-doing/${encodeURIComponent(String(tokenOrId))}`);
export const createWhatWeDoingSession = (body) => post("/api/consumer/what-we-doing", body);
export const updateWhatWeDoingSession = (tokenOrId, body) =>
  patch(`/api/consumer/what-we-doing/${encodeURIComponent(String(tokenOrId))}`, body);
export const getWhatWeDoingSession = (tokenOrId) =>
  get(`/api/consumer/what-we-doing/${encodeURIComponent(String(tokenOrId))}`);
export const addWhatWeDoingParticipants = (tokenOrId, body) =>
  post(`/api/consumer/what-we-doing/${encodeURIComponent(String(tokenOrId))}/participants`, body);
export const joinWhatWeDoingSession = (tokenOrId) =>
  post(`/api/consumer/what-we-doing/${encodeURIComponent(String(tokenOrId))}/join`, {});
export const listPendingEatInvitePeople = () =>
  get("/api/consumer/eat-invitations/pending-people");
export const addWhatWeDoingSuggestion = (tokenOrId, body) =>
  post(`/api/consumer/what-we-doing/${encodeURIComponent(String(tokenOrId))}/suggestions`, body);
export const voteWhatWeDoing = (tokenOrId, suggestion_id) =>
  post(`/api/consumer/what-we-doing/${encodeURIComponent(String(tokenOrId))}/votes`, {
    suggestion_id,
  });
export const closeWhatWeDoingVoting = (tokenOrId) =>
  post(`/api/consumer/what-we-doing/${encodeURIComponent(String(tokenOrId))}/close-voting`, {});
export const makeWhatWeDoingPlan = (tokenOrId, body = {}) =>
  post(`/api/consumer/what-we-doing/${encodeURIComponent(String(tokenOrId))}/make-plan`, body);
export const searchWhatWeDoingRestaurants = (q) =>
  get(`/api/consumer/what-we-doing/search/restaurants?q=${encodeURIComponent(String(q || ""))}`);
export const searchWhatWeDoingVenues = (q) =>
  get(`/api/consumer/what-we-doing/search/venues?q=${encodeURIComponent(String(q || ""))}`);
export const searchWhatWeDoingEvents = (q) =>
  get(`/api/consumer/what-we-doing/search/events?q=${encodeURIComponent(String(q || ""))}`);
export const listConsumerNotifications = () => get("/api/consumer/notifications");
// Badge (plan 40): unread notices newer than `since` (ISO), or all unread without it.
export const getConsumerUnreadNotificationCount = (since = "") =>
  get(`/api/consumer/notifications/unread-count${since ? `?since=${encodeURIComponent(since)}` : ""}`);
export const markConsumerNotificationRead = (id) =>
  post(`/api/consumer/notifications/${encodeURIComponent(String(id))}/read`, {});

export async function uploadDinerAvatar(file) {
  const language = readStoredLanguage();
  const form = new FormData();
  form.append("avatar", file);
  const localizedPath = appendLanguageParam("/api/consumer/profile/avatar", language);
  const res = await fetch(`${API}${localizedPath}`, {
    method: "POST",
    credentials: "include",
    headers: withLanguageHeaders({}, language),
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.error || `Upload failed (${res.status})`);
    error.status = res.status;
    error.payload = json;
    throw error;
  }
  return json;
}

/** A photo just for the Share My Profile QR; the profile photo is unchanged. */
export async function uploadDinerQrPhoto(file) {
  const language = readStoredLanguage();
  const form = new FormData();
  form.append("photo", file);
  const localizedPath = appendLanguageParam("/api/consumer/diner-qr/photo", language);
  const res = await fetch(`${API}${localizedPath}`, {
    method: "POST",
    credentials: "include",
    headers: withLanguageHeaders({}, language),
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.error || `Upload failed (${res.status})`);
    error.status = res.status;
    error.payload = json;
    throw error;
  }
  return json;
}

export async function uploadConsumerProfileMedia(file, { is_highlight = false } = {}) {
  const language = readStoredLanguage();
  const form = new FormData();
  form.append("media", file);
  if (is_highlight) form.append("is_highlight", "true");
  const localizedPath = appendLanguageParam("/api/consumer/profile/media", language);
  const res = await fetch(`${API}${localizedPath}`, {
    method: "POST",
    credentials: "include",
    headers: withLanguageHeaders({}, language),
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.error || `Upload failed (${res.status})`);
    error.status = res.status;
    error.payload = json;
    throw error;
  }
  return json;
}

// { feed: true } adds Feed clips (ids "ate:88", Andre 2026-11-04); { wall: true } adds Cluster Wall posts
// (ids "wall:<public_id>", media_kind "wall", Andre 2026-11-05); { asConnect: true } = what my Connects see.
// No options = uploads only (My Highlights manager edits those by numeric id).
const profileMediaQuery = ({ feed = false, wall = false, asConnect = false } = {}) => {
  const include = [feed ? "feed" : null, wall ? "wall" : null].filter(Boolean).join(",");
  if (!include) return "";
  return `?include=${include}${asConnect ? "&as=connect" : ""}`;
};
export const listConsumerProfileMedia = (options) => get(`/api/consumer/profile/media${profileMediaQuery(options)}`);
export const listPeerProfileMedia = (userId, options) =>
  get(`/api/consumer/profile/users/${encodeURIComponent(String(userId))}/media${profileMediaQuery(options)}`);
export const deleteConsumerProfileMedia = (id) =>
  del(`/api/consumer/profile/media/${encodeURIComponent(String(id))}`);
export const setConsumerProfileMediaHighlight = (id, isHighlight) =>
  patch(`/api/consumer/profile/media/${encodeURIComponent(String(id))}`, {
    is_highlight: Boolean(isHighlight),
  });

/** Absolute URL for diner avatar or QR image paths served by the API. */
export function resolveConsumerMediaUrl(pathOrUrl) {
  const raw = String(pathOrUrl || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("/")) return `${API}${raw}`;
  return `${API}/${raw}`;
}

// ── Dining Crews ──────────────────────────────────────────────────────────
export const listDiningCrews = () => get("/api/consumer/dining-crews");
// Circle invite links (plan 38): the code rides inside menuply.com/invite/circle/<code>; nobody types it.
export const getCircleLinkPreview = (code) => get(`/api/consumer/circles/link/${encodeURIComponent(String(code || ""))}`);
export const joinCircleByLink = (code) => post("/api/consumer/circles/join", { code: String(code || "") });
export const listDinerDiningCrews = (dinerId) =>
  get(`/api/consumer/dining-crews/for-diner/${encodeURIComponent(String(dinerId))}`);
export const discoverPublicDiningCrews = ({ q = "", limit = 20, offset = 0 } = {}) => {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (limit) params.set("limit", String(limit));
  if (offset) params.set("offset", String(offset));
  const qs = params.toString();
  return get(`/api/consumer/dining-crews/discover${qs ? `?${qs}` : ""}`);
};
export const deleteDiningCrew = (crewId) =>
  del(`/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}`);

export const removeDiningCrewMember = (crewId, userId) =>
  del(`/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}/members/${encodeURIComponent(String(userId))}`);

export const createDiningCrew = (payload) => {
  const body =
    typeof payload === "string" || payload == null
      ? { name: payload }
      : {
          name: payload.name,
          description: payload.description,
          visibility: payload.visibility,
          max_members: payload.max_members,
          membership_approval: payload.membership_approval,
        };
  return post("/api/consumer/dining-crews", body);
};
// Public Circles (flag public_circles): open join, governance, profile line. Rules are enforced on the server.
const circleId = (id) => encodeURIComponent(String(id));
export const joinPublicCircle = (crewId) => post(`/api/consumer/public-circles/${circleId(crewId)}/join`, {});
export const transferPublicCircleAdministration = (crewId, userId) =>
  post(`/api/consumer/public-circles/${circleId(crewId)}/transfer`, { user_id: userId, confirm: true });
export const removePublicCircleMember = (crewId, userId) =>
  del(`/api/consumer/public-circles/${circleId(crewId)}/members/${circleId(userId)}`);
export const listPublicCirclesForDiner = (dinerId) =>
  get(`/api/consumer/public-circles/for-diner/${circleId(dinerId)}`);
export const setPublicCirclesProfileVisibility = (on) =>
  put("/api/consumer/public-circles/profile-visibility", { on: on === true });
// Leave needs public_circles only (not social_plans). 409 transfer_required / delete_instead for an Administrator.
export const leavePublicCircle = (crewId) => del(`/api/consumer/public-circles/${circleId(crewId)}/membership`);
// Circle events (venue event groups linked to a Circle). Not meal invitations: no invite-everyone, no new notifications.
export const listPublicCircleEvents = (crewId) => get(`/api/consumer/public-circles/${circleId(crewId)}/events`);
export const updatePublicCircleEvent = (crewId, groupId, body) =>
  patch(`/api/consumer/public-circles/${circleId(crewId)}/events/${circleId(groupId)}`, body);
export const archivePublicCircleEvent = (crewId, groupId) =>
  post(`/api/consumer/public-circles/${circleId(crewId)}/events/${circleId(groupId)}/archive`, {});
export const removePublicCircleEventMember = (crewId, groupId, userId) =>
  del(`/api/consumer/public-circles/${circleId(crewId)}/events/${circleId(groupId)}/members/${circleId(userId)}`);
export const getDiningCrew = (crewId) =>
  get(`/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}`);
export const updateDiningCrew = (crewId, body = {}) =>
  patch(`/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}`, body);
export const inviteToDiningCrew = (crewId, body = {}) =>
  post(`/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}/invitations`, body);
export const requestJoinDiningCrew = (crewId) =>
  post(`/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}/join-requests`, {});
export const listDiningCrewJoinRequests = (crewId) =>
  get(`/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}/join-requests`);
export const resolveDiningCrewJoinRequest = (crewId, requestId, decision) =>
  post(
    `/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}/join-requests/${encodeURIComponent(String(requestId))}/resolve`,
    { decision }
  );
export const voteDiningCrewJoinRequest = (crewId, requestId, vote) =>
  post(
    `/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}/join-requests/${encodeURIComponent(String(requestId))}/vote`,
    { vote }
  );
export const setDiningCrewMemberRole = (crewId, userId, role) =>
  post(
    `/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}/members/${encodeURIComponent(String(userId))}/role`,
    { role }
  );
export const getDiningCrewInvitation = (token) =>
  get(`/api/consumer/dining-crews/invitations/${encodeURIComponent(String(token))}`);
export const acceptDiningCrewInvitation = (token) =>
  post(`/api/consumer/dining-crews/invitations/${encodeURIComponent(String(token))}/accept`, {});
export const declineDiningCrewInvitation = (token) =>
  post(`/api/consumer/dining-crews/invitations/${encodeURIComponent(String(token))}/decline`, {});
export const listDiningCrewConversations = (crewId) =>
  get(`/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}/conversations`);
export const startDiningCrewConversation = (crewId, title = null) =>
  post(`/api/consumer/dining-crews/${encodeURIComponent(String(crewId))}/conversations`, {
    title,
  });
export const listDiningCrewMessages = (conversationId) =>
  get(
    `/api/consumer/dining-crews/conversations/${encodeURIComponent(String(conversationId))}/messages`
  );
export const postDiningCrewMessage = (conversationId, body) =>
  post(
    `/api/consumer/dining-crews/conversations/${encodeURIComponent(String(conversationId))}/messages`,
    body
  );
export async function postDiningCrewPhoto(conversationId, { file, body = null, restaurant_id = null, menu_item_id = null, cluster_id = null } = {}) {
  const language = readStoredLanguage();
  const path = appendLanguageParam(
    `/api/consumer/dining-crews/conversations/${encodeURIComponent(String(conversationId))}/photos`,
    language
  );
  const form = new FormData();
  form.append("photo", file);
  if (body) form.append("body", body);
  if (restaurant_id) form.append("restaurant_id", String(restaurant_id));
  if (menu_item_id) form.append("menu_item_id", String(menu_item_id));
  if (cluster_id) form.append("cluster_id", String(cluster_id));
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    credentials: "include",
    headers: withLanguageHeaders({}, language),
    body: form,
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
export const CONSUMER_API_BASE = API;

/** Common Knowledge cuisine vocabulary for Want-to-Eat cuisine picker. */
export async function listMetaCuisines() {
  return req("/api/meta/cuisines?source=vocabulary");
}

export const searchDiningCrewEntities = ({ type, q = "", restaurant_id = null, limit = 8 } = {}) => {
  const params = new URLSearchParams();
  if (type) params.set("type", String(type));
  if (q) params.set("q", String(q));
  if (restaurant_id) params.set("restaurant_id", String(restaurant_id));
  if (limit) params.set("limit", String(limit));
  return get(`/api/consumer/dining-crews/entity-search?${params.toString()}`);
};

// ── I'm Eating / food activity ────────────────────────────────────────────
export const listMyFoodActivity = (limit = null) =>
  get(
    limit
      ? `/api/consumer/food-activity?limit=${encodeURIComponent(String(limit))}`
      : "/api/consumer/food-activity"
  );
export const createImEating = (body) => post("/api/consumer/food-activity", body);

export async function uploadFoodActivityPhoto(file) {
  const language = readStoredLanguage();
  const form = new FormData();
  form.append("photo", file);
  const localizedPath = appendLanguageParam("/api/consumer/food-activity/photo", language);
  const res = await fetch(`${API}${localizedPath}`, {
    method: "POST",
    credentials: "include",
    headers: withLanguageHeaders({}, language),
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.error || `Upload failed (${res.status})`);
    error.status = res.status;
    error.payload = json;
    throw error;
  }
  return json;
}
export const deleteMyFoodActivity = (id) =>
  del(`/api/consumer/food-activity/${encodeURIComponent(String(id))}`);

export const activateJoinMe = (body) => post("/api/consumer/join-me", body);
export const endJoinMe = (token) =>
  post(`/api/consumer/join-me/${encodeURIComponent(String(token))}/end`, {});

// ── Diner Status (quick emoji signals) ────────────────────────────────────
export const listMyDinerStatuses = (limit = null) =>
  get(
    limit
      ? `/api/consumer/diner-statuses?limit=${encodeURIComponent(String(limit))}`
      : "/api/consumer/diner-statuses"
  );
export const createDinerStatus = (body) => post("/api/consumer/diner-statuses", body);
export const deleteMyDinerStatus = (id) =>
  del(`/api/consumer/diner-statuses/${encodeURIComponent(String(id))}`);

// ── Cluster subscriptions (food report feed) ──────────────────────────────
export const listMyClusterSubscriptions = (includePaused = false) =>
  get(
    `/api/consumer/cluster-subscriptions${includePaused ? "?include_paused=1" : ""}`
  );
export const getClusterSubscriptionStatus = (clusterId) =>
  get(`/api/consumer/cluster-subscriptions/${encodeURIComponent(String(clusterId))}`);
export const subscribeToCluster = (clusterId) =>
  post(`/api/consumer/cluster-subscriptions/${encodeURIComponent(String(clusterId))}`, {});
export const unsubscribeFromCluster = (clusterId) =>
  del(`/api/consumer/cluster-subscriptions/${encodeURIComponent(String(clusterId))}`);
export const fetchClusterReportFeed = ({ hours = 72, maxClusters = 8 } = {}) => {
  const params = new URLSearchParams();
  if (hours) params.set("hours", String(hours));
  if (maxClusters) params.set("max_clusters", String(maxClusters));
  const qs = params.toString();
  return get(`/api/consumer/cluster-report-feed${qs ? `?${qs}` : ""}`);
};

export const getSocialOnboarding = () => get("/api/consumer/social-onboarding");
export const putSocialOnboarding = (onboarding) =>
  put("/api/consumer/social-onboarding", { onboarding });

// ── Profile ───────────────────────────────────────────────────────────────
export const getConsumerProfile    = ()     => get("/api/consumer/profile");
export const updateConsumerProfile = (body) => put("/api/consumer/profile", body);
export const updatePrimaryLocation = (body) => put("/api/consumer/profile/primary-location", body);
export const updateCatchMe = (body) => put("/api/consumer/profile/catch-me", body);
export const clearCatchMe = () => del("/api/consumer/profile/catch-me");
export const getCurrentVibe = () => get("/api/consumer/profile/current-vibe");
/** docs/16: { vibes: [...], until: "today" | "week" | {hours} | {days} }; older { currentVibe } still works. */
export const updateCurrentVibe = (body) =>
  put(
    "/api/consumer/profile/current-vibe",
    Array.isArray(body?.vibes)
      ? { vibes: body.vibes, until: body.until || "today" }
      : { currentVibe: body?.currentVibe ?? body?.current_vibe ?? body }
  );
/** Who may see my vibe in search: "connects" | "connects_of_connects". */
export const updateSearchVibeAudience = (audience) =>
  put("/api/consumer/profile/current-vibe", { search_vibe_audience: audience });
export const searchDiners = (query, cityId = null, filter = {}) => {
  const q = new URLSearchParams();
  if (query) q.set("q", String(query));
  if (cityId) q.set("city_id", String(cityId));
  // Plan 58 Vibes search: people whose right-now vibe matches (exact for a picked suggestion).
  if (filter.vibe) q.set("vibe", String(filter.vibe));
  if (filter.vibe && filter.vibeExact) q.set("vibe_exact", "1");
  return get(`/api/consumer/diners/search?${q}`);
};
/** Plan 58: live vibes I may see that match what I type: { suggestions: ["Up for tacos", …] }, text only. */
export const suggestVibes = (q) => get(`/api/consumer/diners/vibes/suggest?${new URLSearchParams({ q }).toString()}`);
/** 2026-11-30: the vibes people have on right now, before anything is typed. */
export const browseVibes = () => get("/api/consumer/diners/vibes/suggest?browse=1");
export const getFollowedRestaurants = ()    => get("/api/consumer/followed-restaurants");
/** A Connect's restaurant Favs (accepted Connects only). */
export const listPeerFollowedRestaurants = (userId) =>
  get(`/api/consumer/followed-restaurants/users/${encodeURIComponent(String(userId))}`);

// ── Preferences ───────────────────────────────────────────────────────────
export const getPreferences        = ()     => get("/api/consumer/profile/preferences");
export const updatePreferences     = (body) => put("/api/consumer/profile/preferences", body);
export const getNotificationPreferences = () =>
  get("/api/consumer/notification-preferences");
export const updateNotificationPreferences = (body) =>
  put("/api/consumer/notification-preferences", body);

// ── Saved Locations ───────────────────────────────────────────────────────
export const getLocations          = ()         => get("/api/consumer/profile/locations");
export const addLocation           = (body)     => post("/api/consumer/profile/locations", body);
export const updateLocation        = (id, body) => put(`/api/consumer/profile/locations/${id}`, body);
export const deleteLocation        = (id)       => del(`/api/consumer/profile/locations/${id}`);

// ── Foods To Avoid ────────────────────────────────────────────────────────
export const getFoodsToAvoid     = ()     => get("/api/consumer/foods-to-avoid");
export const updateFoodsToAvoid  = (keys) => put("/api/consumer/foods-to-avoid", { foods_to_avoid: keys });

// ── Mealtime Preferences (R-020) ──────────────────────────────────────────
export const getMealPreferences    = (place = null) => {
  // The city the diner is viewing: the server returns that market's defaults (e.g. Max Distance).
  const m = /^\s*(.+?)\s*,\s*([A-Za-z]{2})\s*$/.exec(place || "");
  return get(m ? `/api/consumer/meal-preferences?city=${encodeURIComponent(m[1])}&state=${encodeURIComponent(m[2].toUpperCase())}` : "/api/consumer/meal-preferences");
};
export const updateMealPreferences = (prefs) => put("/api/consumer/meal-preferences", { preferences: prefs });

// ── Restaurant Follows ─────────────────────────────────────────────────────
export const getRestaurantFollowStatus = (restaurantId) =>
  get(`/api/restaurants/${encodeURIComponent(String(restaurantId))}/follow-status`);
export const followRestaurant = async (restaurantId) => {
  const result = await post(`/api/restaurants/${encodeURIComponent(String(restaurantId))}/follow`, {});
  notifyFeedMenuFollowsChanged();
  return result;
};
export const unfollowRestaurant = async (restaurantId) => {
  const result = await del(`/api/restaurants/${encodeURIComponent(String(restaurantId))}/follow`);
  notifyFeedMenuFollowsChanged();
  return result;
};

// ── Menu Item Likes ────────────────────────────────────────────────────────────
export const getLikedMenuItems = () =>
  get(`/api/consumer/menu-item-likes`);
export const getMenuItemLikeStatus = (menuItemId) =>
  get(`/api/consumer/menu-item-likes/${encodeURIComponent(String(menuItemId))}`);
export const likeMenuItem = (menuItemId) =>
  post(`/api/consumer/menu-item-likes/${encodeURIComponent(String(menuItemId))}`, {});
export const unlikeMenuItem = (menuItemId) =>
  del(`/api/consumer/menu-item-likes/${encodeURIComponent(String(menuItemId))}`);

// ── Private order feedback ────────────────────────────────────────────────
export const getEligibleOrderFeedback = () =>
  get("/api/consumer/order-feedback/eligible");
export const getMyOrderFeedback = () => get("/api/consumer/order-feedback");
export const getOrderFeedbackMenuCandidates = (orderId, q = "", { signal } = {}) => {
  const params = new URLSearchParams({ order_id: String(orderId) });
  const query = String(q || "").trim();
  if (query) params.set("q", query);
  return get(
    `/api/consumer/order-feedback/menu-candidates?${params.toString()}`,
    signal ? { signal } : undefined
  );
};
export const submitOrderFeedback = (body) =>
  post("/api/consumer/order-feedback", body);

// ── Venue Event Groups + RSVP (Phase 5) ───────────────────────────────────
export const listMyVenueEvents = () => get("/api/consumer/my/events");
export const listMyVenueEventGroups = () => get("/api/consumer/my/event-groups");

/** Social Plans (docs/15 Phase A): my meals, events, invites and venue RSVPs in one list. */
export const listMySocialPlans = (scope = "upcoming") =>
  get(`/api/consumer/social-plans?scope=${encodeURIComponent(scope)}`);
/** Social Plans Phase C: My Menuply Connects section (requests, live vibes + Join Me, plans to join). */
export const getConnectsNow = () => get("/api/consumer/social-plans/connects");
/** Social Plans Phase B (docs/15): who can see my calendar, my plan's sharing, Ask to Join. */
/** Add a meal or event from the calendar: { kind, date, time, restaurant_id, place_name, title, who: "invite" | "ask" }. */
export const createSocialPlan = (body) => post("/api/consumer/social-plans", body);
export const getSocialCalendarSettings = () => get("/api/consumer/social-plans/settings");
export const saveSocialCalendarSettings = (body) => put("/api/consumer/social-plans/settings", body);
const socialPlanPath = (source, ref) =>
  `/api/consumer/social-plans/${encodeURIComponent(String(source))}/${encodeURIComponent(String(ref))}`;
export const saveSocialPlanSharing = (source, ref, body) => patch(socialPlanPath(source, ref), body);
/** Invite people → Who's Available (2026-12-26): send my plan to Connects in Menuply. */
export const sendSocialPlan = (source, ref, userIds) => post(`${socialPlanPath(source, ref)}/invites`, { user_ids: userIds });
/** "Can't go" on a plan sent to me (2026-12-26). */
export const declineSocialPlan = (source, ref) => post(`${socialPlanPath(source, ref)}/invites/decline`, {});
/** "On my way, N minutes away" on a plan today; 30 means 30+. */
export const setPlanArrival = (source, ref, minutes) => put(`${socialPlanPath(source, ref)}/arrival`, { minutes });
export const clearPlanArrival = (source, ref) => del(`${socialPlanPath(source, ref)}/arrival`);
export const askToJoinSocialPlan = (source, ref, message) =>
  post(`${socialPlanPath(source, ref)}/join-requests`, message ? { message } : {});
export const cancelSocialPlanAsk = (source, ref) => del(`${socialPlanPath(source, ref)}/join-requests/mine`);
export const answerSocialPlanJoinRequest = (requestId, approve) =>
  post(`/api/consumer/social-plans/join-requests/${encodeURIComponent(String(requestId))}/${approve ? "approve" : "decline"}`, {});
export const getPeerSocialCalendar = (peerId) =>
  get(`/api/consumer/social-plans/connections/${encodeURIComponent(String(peerId))}`);
// Plans in my calendar (plan 37, mig 0422, flag calendar_sync): 404 feature_off while the flag is off.
export const getCalendarFeed = () => get("/api/consumer/social-plans/calendar-feed");
export const resetCalendarFeed = () => post("/api/consumer/social-plans/calendar-feed/reset", {});
export const getPlanCalendarLinks = (source, ref) => get(`${socialPlanPath(source, ref)}/calendar`);

// Today (web follows the app, Andre 2026-11-13): server flags (mig 0411) and the Today home.
export const getConsumerFeatureFlags = () => get("/api/consumer/feature-flags");
export const getTodayHome = (query, opts = {}) => get(`/api/consumer/today?${query}`, opts);
export const postTodayYes = (body) => post("/api/consumer/today/yes", body);
export const postTodaySkip = (body) => post("/api/consumer/today/skip", body);
export const postTodayEvent = (body) => post("/api/consumer/today/events", body);
export const leaveSocialPlan = (source, ref) => del(`${socialPlanPath(source, ref)}/going`);
export const deleteSocialPlan = (source, ref) => del(socialPlanPath(source, ref));
export const getSocialPlanDetail = (source, ref) => get(socialPlanPath(source, ref));

// My Vibe on Profile (app AvailabilityCard, plan 41, Andre 2026-11-12/13): you're available unless
// paused; Hungry now, Up for <meal or coffee> (mig 0430) and Eating at home (an at-home plan, mig 0427).
const browserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
};
/**
 * R-027: the Connects dashboard in one read (same endpoint and data as the app, flag nav_v2).
 * { window: "breakfast|lunch|dinner|late", date: "YYYY-MM-DD" } both optional; tz is the browser's.
 */
export const getConnectsHome = ({ window: win = null, date = null } = {}) => {
  const q = new URLSearchParams();
  const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";
  if (tz) q.set("tz", tz);
  if (win) q.set("window", win);
  if (date) q.set("date", date);
  return get(`/api/consumer/connects/home?${q.toString()}`);
};
/** R-027: Who's Available, View all: everyone with a vibe for this day + meal, with details. */
export const getWhosAvailableAll = ({ window: win = null, date = null } = {}) => {
  const q = new URLSearchParams();
  const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";
  if (tz) q.set("tz", tz);
  if (win) q.set("window", win);
  if (date) q.set("date", date);
  return get(`/api/consumer/connects/whos-available?${q.toString()}`);
};
/** R-027 addendum: Meet Someone New, non-Connects open to sharing a meal for this day + meal (server decides who). */
export const getMeetSomeoneNew = ({ window: win = null, date = null } = {}) => {
  const q = new URLSearchParams();
  const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";
  if (tz) q.set("tz", tz);
  if (win) q.set("window", win);
  if (date) q.set("date", date);
  return get(`/api/consumer/connects/meet-new?${q.toString()}`);
};
export const getAvailability = () => get("/api/consumer/profile/availability");
/** { pause: "3h" | "today" | "week" | "month" | "forever" | "resume" } */
export const setAvailability = (change) => put("/api/consumer/profile/availability", change);
/** "Hungry now for?" (Andre 2026-11-14): optional food; the server fixes misspellings. */
export const postHungryNow = (food = null, hours = null) =>
  post("/api/consumer/hungry", {
    when: "now",
    cravings: [],
    ...(String(food || "").trim() ? { food: String(food).trim() } : {}),
    // Plan 58: 2, 4 or 8 hours (none = the server's default).
    ...(hours ? { hours } : {}),
  });
/**
 * Plan 58: the one right-now vibe. { kind: "feeling_social" | "custom", hours: 2|4|8, text? } sets it
 * (replacing the one I have); { kind: null } clears it. Returns { availability }.
 */
export const setRightNowVibe = (change) => put("/api/consumer/profile/vibe", change);
/** Craving (Andre 2026-12-26). 404 while the feature is off for this diner: show nothing about it. */
export const getCravingFoods = () => get("/api/consumer/craving/foods");
export const getCravingRestaurants = (foodKey, q) => get(`/api/consumer/craving/restaurants?${new URLSearchParams({ food_key: String(foodKey), q }).toString()}`);
export const getCravingOffers = () => get("/api/consumer/craving/offers");
/** Typing help for "Hungry now for?": { suggestions: [{ name, kind }] }, names only. */
export const suggestHungryFor = (q) => get(`/api/consumer/hungry/suggest?${new URLSearchParams({ q }).toString()}`);
export const clearHungryNow = () => del("/api/consumer/hungry");
/** Up for breakfast | coffee | lunch | dinner | late; `date` YYYY-MM-DD, or null for today. */
export const postUpFor = (window, date = null) =>
  post("/api/consumer/today/up-for", { window, tz: browserTimeZone(), ...(date ? { date } : {}) });
/** Happy Hour bound 🍸 today (2026-11-28, mig 0483): a Menuply restaurant id, a typed place name, or none. */
export const postHappyHour = (place = null) =>
  post("/api/consumer/today/up-for", {
    window: "happy_hour",
    tz: browserTimeZone(),
    ...(place?.restaurantId ? { restaurant_id: place.restaurantId } : place?.name ? { place_name: place.name } : {}),
  });
export const clearUpFor = (window, date = null) => {
  const q = new URLSearchParams({ window });
  const tz = browserTimeZone();
  if (tz) q.set("tz", tz);
  if (date) q.set("date", date);
  return del(`/api/consumer/today/up-for?${q.toString()}`);
};
export const listMyCircles = () => get("/api/consumer/circles");

/** Diner-created social events (My Menuply My Events — not venue_events). */
export const listDinerSocialEvents = () => get("/api/consumer/social-events");
export const listPeerDinerSocialEvents = (peerId) =>
  get(`/api/consumer/connections/${encodeURIComponent(String(peerId))}/social-events`);
export const getDinerSocialEvent = (eventId) =>
  get(`/api/consumer/social-events/${encodeURIComponent(String(eventId))}`);
export const createDinerSocialEvent = (body) => post("/api/consumer/social-events", body);
export const updateDinerSocialEvent = (eventId, body) =>
  patch(`/api/consumer/social-events/${encodeURIComponent(String(eventId))}`, body);
export const deleteDinerSocialEvent = (eventId) =>
  del(`/api/consumer/social-events/${encodeURIComponent(String(eventId))}`);
export const ensureDinerSocialEventShareLink = (eventId) =>
  post(`/api/consumer/social-events/${encodeURIComponent(String(eventId))}/share-link`, {});
export const fetchPublicSocialEventJoin = (token, { guestKey } = {}) => {
  const params = new URLSearchParams();
  if (guestKey) params.set("guest_key", guestKey);
  const qs = params.toString();
  return get(`/public/social-events/join/${encodeURIComponent(String(token))}${qs ? `?${qs}` : ""}`);
};
export const respondToSocialEventJoin = (token, body) =>
  post(`/public/social-events/join/${encodeURIComponent(String(token))}/respond`, body);

export const setVenueEventRsvp = (eventIdOrSlug, status) =>
  post(`/api/consumer/events/${encodeURIComponent(String(eventIdOrSlug))}/rsvp`, { status });
export const createVenueEventGroup = (eventIdOrSlug, body) =>
  post(`/api/consumer/events/${encodeURIComponent(String(eventIdOrSlug))}/groups`, body);
export const getVenueEventGroup = (groupIdOrSlug) =>
  get(`/api/consumer/event-groups/${encodeURIComponent(String(groupIdOrSlug))}`);
export const joinVenueEventGroup = (groupIdOrSlug) =>
  post(`/api/consumer/event-groups/${encodeURIComponent(String(groupIdOrSlug))}/join`, {});
export const leaveVenueEventGroup = (groupIdOrSlug) =>
  post(`/api/consumer/event-groups/${encodeURIComponent(String(groupIdOrSlug))}/leave`, {});
export const inviteToVenueEventGroup = (groupIdOrSlug, body = {}) =>
  post(
    `/api/consumer/event-groups/${encodeURIComponent(String(groupIdOrSlug))}/invitations`,
    body
  );
export const getVenueEventGroupInvitation = (token) =>
  get(`/api/consumer/event-groups/invitations/${encodeURIComponent(String(token))}`);
export const acceptVenueEventGroupInvitation = (token) =>
  post(`/api/consumer/event-groups/invitations/${encodeURIComponent(String(token))}/accept`, {});

export const listWhatIAteToday = (eatenOn = localDateYmd()) =>
  get(`/api/consumer/what-i-ate-today?eaten_on=${encodeURIComponent(eatenOn)}`);
export const listWhatIAteTodayCalendar = (from, to) =>
  get(
    `/api/consumer/what-i-ate-today/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
  );
export const listPeerWhatIAteToday = (userId, eatenOn = localDateYmd()) =>
  get(
    `/api/consumer/what-i-ate-today/users/${encodeURIComponent(String(userId))}?eaten_on=${encodeURIComponent(eatenOn)}`
  );
export const listPeerWhatIAteTodayCalendar = (userId, from, to) =>
  get(
    `/api/consumer/what-i-ate-today/users/${encodeURIComponent(String(userId))}/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
  );
export const setWhatIAteTodayVisibility = (visible) =>
  put("/api/consumer/what-i-ate-today/visibility", { visible: Boolean(visible) });
export const suggestWhatIAteTodayMenuItems = (q, { signal } = {}) =>
  get(
    `/api/consumer/what-i-ate-today/suggestions?q=${encodeURIComponent(String(q || ""))}`,
    signal ? { signal } : undefined
  );
export const createWhatIAteToday = (body) => post("/api/consumer/what-i-ate-today", body);
/** One meal occasion with one or more food items (video/photo on primary item). */
export const createWhatIAteMeal = (body) => post("/api/consumer/what-i-ate-today/meals", body);
export const updateWhatIAteToday = (id, body) =>
  patch(`/api/consumer/what-i-ate-today/${encodeURIComponent(String(id))}`, body);
export const deleteWhatIAteToday = (id) =>
  del(`/api/consumer/what-i-ate-today/${encodeURIComponent(String(id))}`);

export const listWantToEat = () => get("/api/consumer/want-to-eat");
export const listPeerWantToEat = (userId) =>
  get(`/api/consumer/want-to-eat/users/${encodeURIComponent(String(userId))}`);
export const createWantToEat = (body) => post("/api/consumer/want-to-eat", body);
export const updateWantToEat = (id, body) =>
  patch(`/api/consumer/want-to-eat/${encodeURIComponent(String(id))}`, body);
export const deleteWantToEat = (id) =>
  del(`/api/consumer/want-to-eat/${encodeURIComponent(String(id))}`);

/** My Month in Food scoreboard (calendar month YYYY-MM). */
export const getMonthInFood = (ym) =>
  get(`/api/consumer/month-in-food${ym ? `?ym=${encodeURIComponent(String(ym))}` : ""}`, {
    cache: "no-store",
    headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
  });
/** The public link for my report, or a Connect's (peer_id). */
export const getMonthInFoodLink = (ym, peerId = null) => {
  const q = new URLSearchParams();
  if (ym) q.set("ym", String(ym));
  if (peerId) q.set("peer_id", String(peerId));
  return get(`/api/consumer/month-in-food/link?${q}`);
};
/** A shared report, no sign-in. */
export const getPublicMonthInFood = (token) => get(`/public/month-in-food/${encodeURIComponent(String(token))}`);
export const getPeerMonthInFood = (peerId, ym) =>
  get(
    `/api/consumer/connections/${encodeURIComponent(String(peerId))}/month-in-food${
      ym ? `?ym=${encodeURIComponent(String(ym))}` : ""
    }`,
    {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
    }
  );

export async function uploadWantToEatPhoto(file, opts = {}) {
  return postDinerMediaMultipart("/api/consumer/want-to-eat/photo", file, opts);
}

export async function uploadWhatIAteTodayPhoto(file, opts = {}) {
  return postDinerMediaMultipart("/api/consumer/what-i-ate-today/photo", file, opts);
}

export async function uploadEatingPlanMedia(file, opts = {}) {
  return postDinerMediaMultipart("/api/consumer/what-we-doing/photo", file, opts);
}

/** Restaurant dining intent — explicit Wanna Go! (not Food I Want to Eat). */
export const fetchRestaurantDiningIntent = (restaurantId) =>
  get(`/api/public/restaurants/${encodeURIComponent(String(restaurantId))}/dining-intent`);

export const fetchMyRestaurantDiningIntent = (restaurantId) =>
  get(
    `/api/consumer/dining-intent/mine?restaurant_id=${encodeURIComponent(String(restaurantId))}`
  );

/** Owner hub — all active Wanna Go! restaurant intents (union UI with Wanna Eat). */
export const listMyDiningIntents = () => get("/api/consumer/dining-intent/mine");

export const createRestaurantDiningIntent = (body) => post("/api/consumer/dining-intent", body);

export const removeRestaurantDiningIntent = (intentId) =>
  del(`/api/consumer/dining-intent/${encodeURIComponent(String(intentId))}`);

export { localDateYmd as whatIAteTodayLocalDate };

// ── @home — Homemade Dish photos ─────────────────────────────────────────
// Public listing for a user's @home profile section.
export const getHomeDishesForUser = (userId) =>
  get(`/api/consumer/homemade-dishes/users/${encodeURIComponent(String(userId))}`);

// Upload a photo to a homemade dish entry (returns photo_url).
export async function uploadHomeDishPhoto(file) {
  const language = readStoredLanguage();
  const form = new FormData();
  form.append("photo", file);
  const localizedPath = appendLanguageParam("/api/consumer/homemade-dishes/photo", language);
  const res = await fetch(`${API}${localizedPath}`, {
    method: "POST",
    credentials: "include",
    headers: withLanguageHeaders({}, language),
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.error || `Upload failed (${res.status})`);
    error.status = res.status;
    error.payload = json;
    throw error;
  }
  return json; // { ok, photo_url }
}

// Create a homemade dish entry (used for @home photo posts).
export const createHomeDish = (body) => post("/api/consumer/homemade-dishes", body);

// Soft-delete own homemade dish (ownership enforced server-side).
export const deleteHomeDish = (dishId) =>
  del(`/api/consumer/homemade-dishes/${encodeURIComponent(String(dishId))}`);

// ── Profile Media / Flash Video ───────────────────────────────────────────
// Public Flash Videos for any diner (no connection required).
export const getPublicFlashVideos = (userId) =>
  get(`/api/consumer/profile/users/${encodeURIComponent(String(userId))}/flash-videos`);

// Upload a Flash Video (or any profile media).
// Pass media_subtype="flash_video" for Flash Videos.
export async function uploadProfileMedia(file, { media_subtype = null } = {}) {
  const language = readStoredLanguage();
  const form = new FormData();
  form.append("media", file);
  if (media_subtype) form.append("media_subtype", media_subtype);
  const localizedPath = appendLanguageParam("/api/consumer/profile/media", language);
  const res = await fetch(`${API}${localizedPath}`, {
    method: "POST",
    credentials: "include",
    headers: withLanguageHeaders({}, language),
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(json.error || `Upload failed (${res.status})`);
    error.status = res.status;
    error.payload = json;
    throw error;
  }
  return json; // { ok, item }
}

// Delete a profile media item (owner only).
export const deleteProfileMedia = (mediaId) =>
  del(`/api/consumer/profile/media/${encodeURIComponent(String(mediaId))}`);
