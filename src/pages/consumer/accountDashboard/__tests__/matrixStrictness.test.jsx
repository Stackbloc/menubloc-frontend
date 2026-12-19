// Prefer / Require (Andre 2026-12-18): Require is the default; the choice is saved per row and mealtime; Reset restores it.
import { describe, expect, it } from "vitest";
import { isRequired, resetAll, setRequired } from "../customizeMatrixModel.js";
import { toPayload } from "../mealPreferencesModel.js";

const row = { key: "primary_protein", stored: "primary_protein", control: "multi", modes: ["prefer", "require"] };
const meals = [{ key: "lunch" }, { key: "dinner" }];

describe("matrix strictness", () => {
  it("defaults to Require, saves Prefer for one mealtime, and Reset returns to Require", () => {
    const lunch = setRequired({ primary_protein: ["chicken"] }, row, false);
    expect(isRequired({ primary_protein: ["chicken"] }, row)).toBe(true);
    expect(isRequired(lunch, row)).toBe(false);
    const sent = toPayload({ lunch, dinner: { primary_protein: ["beef"] } }, meals);
    expect(sent.lunch.prefer).toEqual(["primary_protein"]);
    expect(isRequired(sent.dinner, row)).toBe(true);
    expect(isRequired(resetAll(sent, meals, [row]).lunch, row)).toBe(true);
    expect(isRequired({}, { stored: "fav_dishes_on" })).toBe(false);
  });
});
