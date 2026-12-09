// Split hours in the website hours forms (2026-12-08).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { addShift, applyHoursToDays, removeShift, setShift, shiftsOf, noteSplitHoursSupport, splitHoursSupported } from "../src/lib/weeklyHours.js";

const day = { day_of_week: 1, opens_at: "11:00", closes_at: "22:00", is_closed: false, label: null };

test("add, edit and remove a second shift", () => {
  const split = addShift(day);
  assert.deepEqual(shiftsOf(split), [{ opens_at: "11:00", closes_at: "14:00" }, { opens_at: "17:00", closes_at: "22:00" }]);
  const edited = setShift(split, 1, "closes_at", "23:00");
  assert.equal(edited.closes_at, "23:00");
  assert.equal(edited.opens_at, "11:00");
  assert.equal(removeShift(edited).periods, null);
});

test("a plain day never gains a periods key; setting several days clears a split", () => {
  assert.equal("periods" in setShift(day, 0, "opens_at", "10:00"), false);
  const [row] = applyHoursToDays([addShift(day)], [1], { mode: "hours", opens_at: "09:00", closes_at: "17:00" });
  assert.equal(row.periods, null);
});

test("every weekly hours form offers the second shift", () => {
  for (const f of ["components/hours/WeeklyHoursForm.jsx", "pages/owner/OwnerHoursWeek.jsx", "pages/operator/OperatorHoursEditor.jsx"]) {
    assert.match(fs.readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"), /<ShiftFields/);
  }
});

test("split-hours controls are hidden until the server says it can save them", () => {
  assert.equal(splitHoursSupported(), false);
  noteSplitHoursSupport({ ok: true, schedule: [] });
  assert.equal(splitHoursSupported(), false);
  noteSplitHoursSupport({ ok: true, split_hours_supported: true });
  assert.equal(splitHoursSupported(), true);
  noteSplitHoursSupport({ ok: true, split_hours_supported: false });
  assert.equal(splitHoursSupported(), false);
  const src = fs.readFileSync(new URL("../src/components/hours/ShiftFields.jsx", import.meta.url), "utf8");
  assert.match(src, /if \(!supported\) return null/);
  for (const f of ["lib/ownerApi.js", "lib/operatorApi.js"]) {
    assert.match(fs.readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"), /noteSplitHoursSupport/);
  }
});

test("special / holiday days do NOT offer a second shift (not enabled on the server); the list still prints every stored shift", () => {
  const src = fs.readFileSync(new URL("../src/pages/operator/OperatorHoursEditor.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /<ShiftFields row=\{excForm\}/);
  assert.match(src, /shiftsOf\(exc\)/);
  assert.match(fs.readFileSync(new URL("../src/lib/operatorApi.js", import.meta.url), "utf8"), /getExceptions[^\n]*noteSplitHoursSupport/);
});
