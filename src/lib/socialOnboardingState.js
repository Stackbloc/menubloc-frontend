/**
 * Social onboarding — guided introduction step ids + local/server state helpers.
 * Educational screens with optional actions. Orchestration only — reuses existing APIs.
 */

export const SOCIAL_ONBOARDING_STEPS = [
  "welcome",
  "dining_crew",
  "invite_friends",
  "people_you_may_know",
  "expand_crew",
  "food_camera",
  "student_edu",
  "people_eating",
  "im_eating",
  "waiter",
];

export const SOCIAL_ONBOARDING_ROUTE = "/account/social-onboarding";

const STORAGE_PREFIX = "menuply.socialOnboarding.v1.";

export function emptySocialOnboardingState() {
  const steps = {};
  for (const id of SOCIAL_ONBOARDING_STEPS) steps[id] = "pending";
  return {
    status: "not_started",
    steps,
    completed_at: null,
    updated_at: null,
  };
}

/**
 * Steps added after launch. Users who already finished (or settled every other step)
 * get them marked done so they are not forced back into the introduction.
 */
const LATE_ADDED_STEPS = ["welcome", "invite_friends", "people_you_may_know"];

function applyLateStepSoftMigrate(steps, rawStatus) {
  const wasCompleted = String(rawStatus || "").toLowerCase() === "completed";
  let next = steps;
  for (const stepId of LATE_ADDED_STEPS) {
    if (next[stepId] !== "pending") continue;
    const others = SOCIAL_ONBOARDING_STEPS.filter((id) => !LATE_ADDED_STEPS.includes(id));
    const othersSettled = others.every((id) => next[id] === "done" || next[id] === "skipped");
    if (othersSettled || wasCompleted) next = { ...next, [stepId]: "done" };
  }
  // Already past where People You May Know sits (2026-12-21): don't go back for it.
  const later = SOCIAL_ONBOARDING_STEPS.slice(SOCIAL_ONBOARDING_STEPS.indexOf("people_you_may_know") + 1);
  if (next.people_you_may_know === "pending" && later.some((id) => next[id] !== "pending")) {
    next = { ...next, people_you_may_know: "done" };
  }
  return next;
}

export function normalizeSocialOnboardingState(raw) {
  const base = emptySocialOnboardingState();
  if (!raw || typeof raw !== "object") return base;
  let steps = { ...base.steps };
  const incoming = raw.steps && typeof raw.steps === "object" ? raw.steps : {};
  for (const id of SOCIAL_ONBOARDING_STEPS) {
    const v = String(incoming[id] || "pending").toLowerCase();
    steps[id] = v === "done" || v === "skipped" ? v : "pending";
  }
  steps = applyLateStepSoftMigrate(steps, raw.status);
  let status = String(raw.status || "not_started").toLowerCase();
  const allSettled = SOCIAL_ONBOARDING_STEPS.every(
    (id) => steps[id] === "done" || steps[id] === "skipped"
  );
  if (allSettled) status = "completed";
  else if (SOCIAL_ONBOARDING_STEPS.some((id) => steps[id] !== "pending")) status = "in_progress";
  else status = "not_started";
  return {
    status,
    steps,
    completed_at: status === "completed" ? raw.completed_at || null : null,
    updated_at: raw.updated_at || null,
  };
}

export function isSocialOnboardingComplete(state) {
  return normalizeSocialOnboardingState(state).status === "completed";
}

export function nextPendingStep(state) {
  const normalized = normalizeSocialOnboardingState(state);
  return SOCIAL_ONBOARDING_STEPS.find((id) => normalized.steps[id] === "pending") || null;
}

export function markSocialOnboardingStep(state, stepId, value) {
  const next = normalizeSocialOnboardingState(state);
  if (!SOCIAL_ONBOARDING_STEPS.includes(stepId)) return next;
  const v = value === "done" || value === "skipped" ? value : "pending";
  next.steps[stepId] = v;
  return normalizeSocialOnboardingState(next);
}

export function loadLocalSocialOnboarding(userId) {
  if (!userId || typeof localStorage === "undefined") return emptySocialOnboardingState();
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return emptySocialOnboardingState();
    return normalizeSocialOnboardingState(JSON.parse(raw));
  } catch {
    return emptySocialOnboardingState();
  }
}

export function saveLocalSocialOnboarding(userId, state) {
  if (!userId || typeof localStorage === "undefined") return;
  try {
    const normalized = normalizeSocialOnboardingState(state);
    normalized.updated_at = new Date().toISOString();
    if (normalized.status === "completed" && !normalized.completed_at) {
      normalized.completed_at = normalized.updated_at;
    }
    localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(normalized));
  } catch {
    // ignore quota / private mode
  }
}

/** Default campus cluster for discovery demos (USC) when no other context. */
export const DEFAULT_ONBOARDING_CLUSTER = {
  id: 2,
  name: "USC",
  slug: "usc",
  city: "Los Angeles",
  state: "CA",
};

/** Possessive Dining Crew name from consumer profile identity. */
export function defaultDiningCrewNameFromProfile(profile) {
  const first = String(profile?.first_name || "").trim();
  const display = String(profile?.display_name || "").trim();
  const base = first || display.split(/\s+/)[0] || "";
  if (!base) return "My Circle";
  const possessive = /s$/i.test(base) ? `${base}'` : `${base}'s`;
  return `${possessive} Dining Crew`;
}
