/**
 * Server feature flags for the signed-in diner (mig 0411), as the app's useFeatureFlags: everything
 * is OFF while signed out, while loading and when the server can't be reached, so the website looks
 * exactly as before unless a flag is really on. One read per diner per page load (shared cache);
 * coming back to the tab re-reads, so turning a flag off on the server needs no release.
 */
import { useEffect, useState } from "react";
import { useConsumer } from "../context/ConsumerContext.jsx";
import { getConsumerFeatureFlags } from "../lib/consumerApi.js";

export const FLAGS_OFF = Object.freeze({ todayHome: false, socialPlans: false, planPush: false, feedComments: false, reservations: false, unifiedPost: false, peopleFeedStrip: false, publicCircles: false });

// Signed out the server can't be asked. Create a Post is for everyone (Andre 2026-12-10).
const GUEST_FLAGS = Object.freeze({ ...FLAGS_OFF, unifiedPost: true });

export function parseFeatureFlags(body) {
  const f = (body && typeof body === "object" && body.flags) || {};
  return {
    todayHome: f.today_home === true,
    socialPlans: f.social_plans === true,
    planPush: f.plan_push === true,
    feedComments: f.feed_comments === true,
    // Reservations (Phase 4, mig 0443): "Takes reservations" on restaurant pages.
    reservations: f.reservations === true,
    // Create a Post (mig 0500): five ways to post, as in the app.
    unifiedPost: f.unified_post === true,
    // People You May Know card on the Feed (2026-12-21, plan 88 Phase 2).
    peopleFeedStrip: f.people_you_may_know_feed === true,
    // Public Circles (Andre 2026-12-20): independent of social_plans; Private Circles and Connects never depend on it.
    publicCircles: f.public_circles === true,
  };
}

let cache = null; // { userId, flags }
const listeners = new Set();

async function load(userId) {
  try {
    const flags = parseFeatureFlags(await getConsumerFeatureFlags());
    cache = { userId, flags };
    for (const l of listeners) l(cache);
  } catch {
    // Keep what we had (or all off): a failed read never turns a feature on.
  }
}

export default function useConsumerFeatureFlags() {
  const { consumer, isAuthenticated } = useConsumer();
  const userId = isAuthenticated && consumer?.id ? Number(consumer.id) : null;
  const [latest, setLatest] = useState(cache);

  useEffect(() => {
    listeners.add(setLatest);
    return () => {
      listeners.delete(setLatest);
    };
  }, []);

  useEffect(() => {
    if (!userId) return undefined;
    if (cache?.userId !== userId) void load(userId);
    function onVisible() {
      if (document.visibilityState === "visible") void load(userId);
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId]);

  if (!userId) return GUEST_FLAGS;
  if (latest?.userId === userId) return latest.flags;
  return cache?.userId === userId ? cache.flags : FLAGS_OFF;
}
