/** R-024: start website capture once, from main.jsx. */
import { createUxMonitor } from "./uxMonitor.js";
import { setCrashReporter } from "./uxCrash.js";
import { OWNER_API_BASE } from "./ownerApi.js";
import { getAnalyticsVisitorId } from "./analyticsSessionId.js";

export function installUxMonitor() {
  try {
    if (typeof window === "undefined" || window.__menuplyUx) return;
    const apiOrigin = new URL(OWNER_API_BASE || window.location.origin, window.location.origin).origin;
    const ua = window.navigator.userAgent || "";
    const monitor = createUxMonitor({
      apiOrigin,
      pageOrigin: window.location.origin,
      fetchImpl: window.fetch.bind(window),
      storage: window.localStorage,
      sessionStore: window.sessionStorage,
      anonymousId: getAnalyticsVisitorId,
      // The bundle file name identifies the website build.
      appVersion: (import.meta.url.match(/index-[A-Za-z0-9_-]+(?=\.js)/) || ["dev"])[0],
      deviceType: /iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop",
      osVersion: (ua.match(/Android [\d.]+|iPhone OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_.]+/) || [null])[0],
      isOnline: () => window.navigator.onLine !== false,
    });
    window.__menuplyUx = true;
    window.fetch = monitor.wrapFetch(window.fetch);
    setCrashReporter((error) => monitor.reportCrash(error, window.location.pathname.replace(/\d+/g, ":id")));
    window.addEventListener("error", (e) => { if (e.error) monitor.reportCrash(e.error, window.location.pathname.replace(/\d+/g, ":id")); });
    window.addEventListener("unhandledrejection", (e) => monitor.reportCrash(e.reason, window.location.pathname.replace(/\d+/g, ":id")));
    window.addEventListener("online", () => monitor.flush());
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") monitor.flush({ leaving: true });
    });
  } catch { /* monitoring must never stop the app from starting */ }
}
