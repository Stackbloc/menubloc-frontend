/**
 * Loads Stripe.js only when a payment form renders.
 * The "/pure" entry matters: the plain "@stripe/stripe-js" entry adds the Stripe script on import,
 * which put it on every page of the website.
 */
import { loadStripe } from "@stripe/stripe-js/pure";

let stripePromise = null;

/** Same promise on every call, as <Elements> requires. */
export function getStripePromise(publishableKey) {
  if (!publishableKey) return null;
  if (!stripePromise) stripePromise = loadStripe(publishableKey);
  return stripePromise;
}
