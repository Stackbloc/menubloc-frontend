// Password managers must be able to save and update diner logins (plan 2026-12-31, stage 1).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const page = (name) => read(`src/pages/consumer/${name}.jsx`);

test("sign-in and sign-up name the email as the account username", () => {
  for (const name of ["ConsumerLogin", "ConsumerSignup", "DinerSignup"]) {
    assert.match(page(name), /name="email"\s+autoComplete="username"/, name);
    assert.match(page(name), /name="password"/, name);
  }
});

test("reset form carries the account email for the password manager", () => {
  assert.match(page("ConsumerResetPassword"), /autoComplete="username"\s+value=\{tokenEmail \|\| ""\}/);
});

test("password managers' change-password link goes to the reset page", () => {
  const rule = JSON.parse(read("vercel.json")).redirects.find((r) => r.source === "/.well-known/change-password");
  assert.deepEqual(rule, { source: "/.well-known/change-password", destination: "/account/forgot-password", permanent: false });
});
