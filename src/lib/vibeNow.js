/**
 * 2026-12-05 (Andre: "make sure My Vibe status updates without delay"): a vibe shows the moment it's
 * tapped. Pure "what it will look like" edits, same as the app's api/vibeNow.ts; the server's answer
 * replaces them when the save lands, and a failed save puts the old vibe back.
 */
import { TREAT_VIBES } from "./myVibe.js";

const HOUR = 3600 * 1000;
const ORDER = ["breakfast", "coffee", "lunch", "happy_hour", "dinner", "late"];

/** The one right-now vibe (setting one replaces the others), or null = off. */
export const withSlot = (kind, { hours = 4, food = null } = {}) => (a) => {
  const given = kind === "hungry" ? String(food || "").trim() || null : null;
  const treat = TREAT_VIBES.find((t) => t.kind === kind) || null;
  const label = kind === "hungry" ? (given ? `Hungry Now - ${given}` : "Hungry now") : kind === "feeling_social" ? "✨ Feeling Social" : treat?.label || "";
  return {
    ...a,
    hungry: kind === "hungry",
    hungryFor: given,
    feelingSocial: kind === "feeling_social",
    treatVibe: treat ? kind : null,
    activeVibe: kind ? { kind, label, until: new Date(Date.now() + hours * HOUR).toISOString() } : null,
  };
};

export const withoutHungry = (a) => ({ ...a, hungry: false, hungryFor: null, activeVibe: a.activeVibe?.kind === "hungry" ? null : a.activeVibe });
export const withoutSocial = (a) => ({ ...a, feelingSocial: false, activeVibe: a.activeVibe?.kind === "feeling_social" ? null : a.activeVibe });

export const withUpFor = (date, windows, place = null) => (a) => {
  const added = windows.map((w) => (w === "happy_hour" ? { date, window: w, place } : { date, window: w }));
  const kept = a.upFor.filter((u) => !(u.date === date && windows.includes(u.window)));
  return { ...a, upFor: [...kept, ...added].sort((x, y) => x.date.localeCompare(y.date) || ORDER.indexOf(x.window) - ORDER.indexOf(y.window)) };
};

export const withoutUpFor = (date, windows) => (a) => ({ ...a, upFor: a.upFor.filter((u) => !(u.date === date && windows.includes(u.window))) });
