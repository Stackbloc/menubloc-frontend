/**
 * R-024 website capture (User Action Monitoring Contract).
 *
 * Watches calls to the Menuply API and page crashes, and reports outcomes to POST /api/ux/events.
 * Rules that must hold:
 *  - The caller always gets the browser's own fetch promise: nothing here changes a request,
 *    a response or an error.
 *  - Nothing here can throw into the page, and a failed report is dropped.
 *  - Never sent: request or response bodies, query strings, ids in paths, passwords, tokens.
 *  - The server answers { enabled:false } when monitoring is off; the page then stops.
 */

const QUEUE_KEY = "menuply.ux.queue";
const OFF_KEY = "menuply.ux.off";
const FLUSH_MS = 5000;
const QUEUE_CAP = 100;
const BATCH_MAX = 50;
const RETRY_WINDOW_MS = 5 * 60 * 1000;
const CRASH_CAP = 5;

/** Reads worth measuring; every data-changing call is measured. */
const MEASURED_READS = [/^\/search$/, /^\/api\/consumer\/today$/, /^\/public\/restaurants\/[^/]+\/menu$/];

/**
 * Never observed. Video upload steps are left completely alone (Video Upload System Protection
 * Contract; stage tracking is a later phase). Waiter is zero-touch. The rest are not user actions.
 */
const IGNORED = [
  /\/(photo|video)\/(sign|complete)$/,
  /\/(videos|feed-video|video-comments)(\/|$)/,
  /^\/api\/waiter/,
  /^\/api\/(ux|analytics|presence|owner|crm|admin)(\/|$)/,
  /^\/(menu-upload|menus-claim-upload-clean|uploads)(\/|$)/,
  /^\/(public\/)?search\/track$/,
];

const NOISE = /ResizeObserver loop|^Script error\.?$|Failed to fetch|Load failed|NetworkError|AbortError|chrome-extension:|moz-extension:/i;

export function uxId(prefix = "web") {
  const random = globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
}

/** Collapse ids so no record or token leaves the page and routes group together. */
export function pathPattern(path) {
  return String(path || "/")
    .split("?")[0]
    .split("#")[0]
    .split("/")
    .map((part) => {
      if (!part) return part;
      if (/^\d+$/.test(part) || /^[0-9a-f-]{16,}$/i.test(part) || part.length > 24) return ":id";
      if (/\d/.test(part) && /[-_]/.test(part)) return ":id";
      return part;
    })
    .join("/");
}

/** @returns {{method, path, rawPath}|null} null = not something we watch. */
export function describeRequest(input, init, apiOrigin, pageOrigin) {
  const url = new URL(typeof input === "string" ? input : input?.url || String(input), pageOrigin);
  if (url.origin !== apiOrigin) return null;
  const method = String(init?.method || input?.method || "GET").toUpperCase();
  const rawPath = url.pathname.replace(/\/+$/, "") || "/";
  if (method === "OPTIONS" || method === "HEAD" || IGNORED.some((re) => re.test(rawPath))) return null;
  if (method === "GET" && !MEASURED_READS.some((re) => re.test(rawPath))) return null;
  return { method, path: pathPattern(rawPath), rawPath };
}

function shortHash(text) {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function createUxMonitor({
  apiOrigin,
  pageOrigin,
  fetchImpl,
  storage = null,
  sessionStore = null,
  anonymousId = () => null,
  appVersion = null,
  deviceType = null,
  osVersion = null,
  isOnline = () => true,
  now = () => Date.now(),
  schedule = (fn, ms) => setTimeout(fn, ms),
}) {
  const read = (store, key) => { try { return store?.getItem(key); } catch { return null; } };
  const write = (store, key, value) => { try { store?.setItem(key, value); } catch { /* storage full or blocked */ } };

  let off = read(sessionStore, OFF_KEY) === "1";
  let queue = [];
  try {
    const saved = JSON.parse(read(storage, QUEUE_KEY) || "[]");
    if (Array.isArray(saved)) queue = saved.slice(-QUEUE_CAP);
  } catch { queue = []; }
  let timer = false;
  let crashes = 0;
  const failures = new Map(); // method + real path → { group, attempt, at }

  const persist = () => write(storage, QUEUE_KEY, JSON.stringify(queue));

  function arm() {
    if (timer || off || !queue.length) return;
    timer = true;
    schedule(() => { timer = false; flush(); }, FLUSH_MS);
  }

  function push(event) {
    if (off) return;
    queue.push(event);
    if (queue.length > QUEUE_CAP) queue = queue.slice(-QUEUE_CAP);
    persist();
    arm();
  }

  function flush({ leaving = false } = {}) {
    if (off || !queue.length || !isOnline()) return Promise.resolve();
    const events = queue.splice(0, BATCH_MAX);
    persist();
    const body = JSON.stringify({
      batch_id: uxId("batch"),
      platform: "web",
      app_version: appVersion,
      os_version: osVersion,
      device_type: deviceType,
      anonymous_id: anonymousId(),
      events,
    });
    const giveBack = () => {
      queue = [...events, ...queue].slice(-QUEUE_CAP);
      persist();
    };
    return Promise.resolve()
      .then(() => fetchImpl(`${apiOrigin}/api/ux/events`, {
        method: "POST",
        credentials: "include",
        keepalive: leaving,
        headers: { "Content-Type": "application/json" },
        body,
      }))
      .then(async (res) => {
        if (res.status >= 500 || res.status === 429) return giveBack();
        const reply = await res.json().catch(() => null);
        if (reply?.enabled === false) {
          off = true;
          queue = [];
          persist();
          write(sessionStore, OFF_KEY, "1");
        }
        return arm();
      })
      .catch(giveBack);
  }

  function record(info, outcome, extra = {}) {
    const key = `${info.method} ${info.rawPath}`;
    const at = now();
    const previous = failures.get(key);
    const retry = previous && at - previous.at < RETRY_WINDOW_MS ? previous : null;
    const group = retry?.group || uxId("try");
    const attempt = retry ? retry.attempt + 1 : 1;
    if (outcome === "success") failures.delete(key);
    else failures.set(key, { group, attempt, at });
    push({
      event_id: uxId("evt"),
      occurred_at: new Date(at).toISOString(),
      method: info.method,
      path: info.path,
      outcome,
      attempt_group: group,
      attempt_no: attempt,
      ...extra,
    });
  }

  async function observeResponse(info, response) {
    const write_ = info.method !== "GET";
    const isJson = /application\/json/i.test(response.headers?.get?.("content-type") || "");
    // Reads are large and only checked when they fail.
    const body = isJson && (write_ || !response.ok) ? await response.clone().json().catch(() => null) : null;
    if (response.ok && !(write_ && body?.ok === false)) return record(info, "success");
    return record(info, "failed", {
      error_kind: response.ok ? "ok_false" : "http",
      http_status: response.status,
      error_code: typeof body?.code === "string" ? body.code : undefined,
      user_message: typeof body?.error === "string" ? body.error : undefined,
      request_id: body?.request_id || response.headers?.get?.("x-request-id") || undefined,
    });
  }

  function observeError(info, error) {
    // Cancelled by the page (navigation, a newer search): not a failure.
    if (error?.name === "AbortError") return;
    const kind = error?.name === "TimeoutError" ? "timeout" : isOnline() ? "network" : "offline";
    record(info, "failed", { error_kind: kind, technical_error: String(error?.message || error).slice(0, 300) });
  }

  function reportCrash(error, where) {
    try {
      const message = String(error?.message || error || "");
      if (!message || NOISE.test(message) || crashes >= CRASH_CAP) return;
      crashes += 1;
      const name = String(error?.name || "Error").slice(0, 30);
      push({
        event_id: uxId("evt"),
        occurred_at: new Date(now()).toISOString(),
        action_key: "client.crash",
        outcome: "failed",
        error_kind: "crash",
        error_code: `${name}:${shortHash(message)}`,
        technical_error: `${where || "/"} | ${message} | ${String(error?.stack || "").split("\n").slice(1, 4).join(" ").trim()}`.slice(0, 900),
      });
    } catch { /* never throw */ }
  }

  /** Same promise in and out: observation hangs off a side branch. */
  function wrapFetch(original) {
    return function monitoredFetch(input, init) {
      const result = original.apply(this ?? globalThis, arguments);
      try {
        const info = off ? null : describeRequest(input, init, apiOrigin, pageOrigin);
        if (info) {
          result.then(
            (response) => observeResponse(info, response).catch(() => {}),
            (error) => { try { observeError(info, error); } catch { /* never throw */ } }
          );
        }
      } catch { /* never throw */ }
      return result;
    };
  }

  arm();
  return { wrapFetch, reportCrash, flush, record, pending: () => queue.length, isOff: () => off };
}
