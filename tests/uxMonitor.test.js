/** R-024 website capture: observes without changing anything, sends no private data. */
import test from "node:test";
import assert from "node:assert/strict";
import { createUxMonitor, describeRequest, pathPattern } from "../src/lib/uxMonitor.js";

const API = "https://api.example.test";
const PAGE = "https://menuply.com";

function memory() {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
}

function setup({ reply = () => new Response(JSON.stringify({ ok: true, enabled: true }), { status: 202 }), online = () => true } = {}) {
  const sent = [];
  const monitor = createUxMonitor({
    apiOrigin: API,
    pageOrigin: PAGE,
    storage: memory(),
    sessionStore: memory(),
    anonymousId: () => "visitor-0001",
    isOnline: online,
    schedule: () => {},
    fetchImpl: async (url, init) => {
      sent.push(JSON.parse(init.body));
      return reply();
    },
  });
  return { monitor, sent };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 10));
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("only our API; writes and three reads; video upload, Waiter and monitoring itself left alone", () => {
  const watch = (method, url) => describeRequest(url, { method }, API, PAGE);
  assert.ok(watch("POST", `${API}/api/consumer/want-to-eat`));
  assert.ok(watch("GET", `${API}/search?q=secret`));
  assert.equal(watch("GET", `${API}/search?q=secret`).path, "/search");
  assert.equal(watch("GET", `${API}/api/consumer/profile`), null);
  assert.equal(watch("PUT", "https://x.supabase.co/storage/v1/object/upload/sign/a.mp4"), null);
  for (const path of [
    "/api/consumer/what-i-ate-today/photo/sign",
    "/api/consumer/what-i-ate-today/photo/complete",
    "/api/owner/videos/sign",
    "/public/feed-video",
    "/api/waiter/briefing",
    "/api/ux/events",
    "/api/analytics/events",
    "/menus-claim-upload-clean/capture-session/start",
  ]) assert.equal(watch("POST", `${API}${path}`), null, path);
});

test("ids and tokens never leave the page", () => {
  assert.equal(pathPattern("/public/eat-invitations/8f3a9c2e71b44d0a9e21/respond?x=1"), "/public/eat-invitations/:id/respond");
  assert.equal(pathPattern("/api/consumer/want-to-eat/46"), "/api/consumer/want-to-eat/:id");
});

test("the caller gets the very same promise, response and error", async () => {
  const { monitor } = setup();
  const response = json(500, { ok: false, error: "x" });
  const promise = Promise.resolve(response);
  const wrapped = monitor.wrapFetch(() => promise);
  assert.equal(wrapped(`${API}/api/consumer/want-to-eat`, { method: "POST" }), promise);
  assert.equal(await promise, response);
  await settle();
  assert.deepEqual(await response.json(), { ok: false, error: "x" }, "body still readable by the page");

  const boom = new TypeError("Failed to fetch");
  await assert.rejects(monitor.wrapFetch(() => Promise.reject(boom))(`${API}/search`), (e) => e === boom);
});

test("Wish List error, then a retry that works", async () => {
  const { monitor, sent } = setup();
  let status = 500;
  const call = monitor.wrapFetch(async () =>
    status === 500
      ? json(500, { ok: false, error: "Couldn't update your Wish List.", code: "INTERNAL_ERROR", request_id: "req-00000001" })
      : json(200, { ok: true }));
  await call(`${API}/api/consumer/want-to-eat`, { method: "POST", body: JSON.stringify({ note: "private words" }) });
  await settle();
  status = 200;
  await call(`${API}/api/consumer/want-to-eat`, { method: "POST" });
  await settle();
  await monitor.flush();
  const [failed, ok] = sent[0].events;
  assert.deepEqual([failed.outcome, failed.http_status, failed.error_code, failed.request_id], ["failed", 500, "INTERNAL_ERROR", "req-00000001"]);
  assert.deepEqual([ok.outcome, ok.attempt_no, ok.attempt_group], ["success", 2, failed.attempt_group]);
  assert.ok(!JSON.stringify(sent).includes("private words"));
});

test("a 200 that says ok:false is a failure; a cancelled request is nothing", async () => {
  const { monitor, sent } = setup();
  await monitor.wrapFetch(async () => json(200, { ok: false, error: "nope" }))(`${API}/api/consumer/want-to-eat`, { method: "POST" });
  const abort = Object.assign(new Error("aborted"), { name: "AbortError" });
  await monitor.wrapFetch(() => Promise.reject(abort))(`${API}/search`).catch(() => {});
  await settle();
  await monitor.flush();
  assert.deepEqual(sent[0].events.map((e) => [e.outcome, e.error_kind]), [["failed", "ok_false"]]);
});

test("offline failures wait and are sent later", async () => {
  let online = false;
  const { monitor, sent } = setup({ online: () => online });
  await monitor.wrapFetch(() => Promise.reject(new TypeError("Failed to fetch")))(`${API}/search`).catch(() => {});
  await settle();
  await monitor.flush();
  assert.equal(sent.length, 0);
  online = true;
  await monitor.flush();
  assert.equal(sent[0].events[0].error_kind, "offline");
});

test("switched off on the server: the page stops", async () => {
  const { monitor, sent } = setup({ reply: () => json(202, { ok: true, enabled: false }) });
  monitor.reportCrash(new TypeError("x is not a function"), "/feed");
  await monitor.flush();
  assert.equal(monitor.isOff(), true);
  monitor.reportCrash(new TypeError("again"), "/feed");
  assert.equal(monitor.pending(), 0);
  assert.equal(sent.length, 1);
});

test("monitoring down: the user action is untouched and the report waits", async () => {
  const { monitor } = setup({ reply: () => { throw new Error("unreachable"); } });
  const response = await monitor.wrapFetch(async () => json(500, { ok: false }))(`${API}/api/consumer/want-to-eat`, { method: "POST" });
  assert.equal(response.status, 500);
  await settle();
  await monitor.flush();
  assert.equal(monitor.pending(), 1);
});

test("crashes are capped and browser noise ignored", () => {
  const { monitor } = setup();
  monitor.reportCrash(new Error("ResizeObserver loop limit exceeded"));
  assert.equal(monitor.pending(), 0);
  for (let i = 0; i < 20; i += 1) monitor.reportCrash(new Error(`boom ${i}`));
  assert.equal(monitor.pending(), 5);
});
