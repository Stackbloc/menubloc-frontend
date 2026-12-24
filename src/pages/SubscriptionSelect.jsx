/**
 * /restaurant/subscription — onboarding pass-through.
 *
 * Paid restaurant plans are retired (Andre, 2026-12-23), so there is nothing to choose
 * or pay here. Signup, saved checkpoints and old links still arrive at this address:
 * it records the free Menuply account and moves on to restaurant information.
 */
import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  fetchRestaurantOnboardingProgress,
  navigateWithRestaurantOnboardingState,
  resolveRestaurantOnboardingState,
  syncRestaurantOnboardingProgress,
} from "../lib/restaurantOnboardingState.js";
import { FREE_PLAN_CODE, clearIntendedCheckoutPlanCode } from "../lib/menuplyCheckoutPlans.js";

/** Per Frontend API Base URL guardrail — never fall back to same-origin "" in production. */
const DEFAULT_PROD_API_BASE = "https://menubloc-backend-production.up.railway.app";
const API = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? "http://localhost:3001" : DEFAULT_PROD_API_BASE)
).replace(/\/$/, "");

const NEXT_ROUTE = "/restaurant/onboarding/information";
const SIGNUP_ROUTE = "/restaurant/signup";

export default function SubscriptionSelect() {
  const nav = useNavigate();
  const location = useLocation();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const startedAttempt = useRef(-1);

  useEffect(() => {
    if (startedAttempt.current === attempt) return;
    startedAttempt.current = attempt;

    const recovered = resolveRestaurantOnboardingState({
      routeState: location.state,
      search: location.search,
    }).state;

    if (!recovered?.restaurant_id || !recovered?.owner_token) {
      nav(SIGNUP_ROUTE, { replace: true });
      return;
    }

    (async () => {
      const saved =
        (await fetchRestaurantOnboardingProgress(recovered).catch(() => null)) || recovered;
      const synced = await syncRestaurantOnboardingProgress(saved, {
        current_step_key: "restaurant_information",
        completed_step_keys: ["choose_plan", "subscription_checkout", "payment"],
        intake_path: saved.intake_path || "independent_single_location",
        requested_location_count: saved.requested_location_count || 1,
        selected_plan_code: FREE_PLAN_CODE,
        manual_review_required: false,
        draft_payload: { temporary_selections: { selected_plan_code: FREE_PLAN_CODE } },
      });

      let qr_token = null;
      try {
        const res = await fetch(`${API}/owner/qr/primary`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restaurant_id: synced.restaurant_id,
            email: synced.email,
            owner_token: synced.owner_token,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (json.ok && json.token) qr_token = json.token;
      } catch {
        // QR failure is non-blocking — onboarding continues regardless
      }

      clearIntendedCheckoutPlanCode();
      navigateWithRestaurantOnboardingState(nav, NEXT_ROUTE, {
        ...synced,
        plan: FREE_PLAN_CODE,
        selected_plan: FREE_PLAN_CODE,
        selected_plan_code: FREE_PLAN_CODE,
        qr_token,
      });
    })().catch((err) => setError(err.message || "Unable to continue."));
  }, [attempt, location.state, location.search, nav]);

  return (
    <main style={{ padding: 32, textAlign: "center", fontFamily: "inherit" }}>
      {error ? (
        <>
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        </>
      ) : (
        <p>Setting up your account…</p>
      )}
    </main>
  );
}
