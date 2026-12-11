import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const src = new URL("../src/", import.meta.url);
const files = readdirSync(src, { recursive: true })
  .map(String)
  .filter((f) => /\.(js|jsx|ts|tsx)$/.test(f))
  .map((f) => [f, readFileSync(new URL(f, src), "utf8")]);

test("Stripe is only imported from the pure entry, in one place", () => {
  const importers = files.filter(([, text]) => /["']@stripe\/stripe-js(\/[\w-]+)?["']/.test(text));
  assert.deepEqual(importers.map(([f]) => f), ["components/payments/stripeClient.js"]);
  assert.match(importers[0][1], /from "@stripe\/stripe-js\/pure"/);
});

test("no file starts loading Stripe when it is imported", () => {
  const eager = files.filter(([, text]) => /^(export )?(const|let|var) .*(loadStripe|getStripePromise)\(/m.test(text));
  assert.deepEqual(eager.map(([f]) => f), []);
});
