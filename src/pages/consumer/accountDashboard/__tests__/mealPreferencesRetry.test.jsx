/* @vitest-environment jsdom */
// 2026-12-23: a failed Customize Today save said "Try again" with nothing to press.
import React from "react";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const options = {
  meals: [{ key: "lunch", label: "Lunch" }],
  matrix: [{ key: "budget", label: "Budget", control: "single", operational: true, stored: "budget", options: [{ key: "10", label: "$10" }] }],
};
const put = vi.fn().mockRejectedValueOnce(new Error("400")).mockResolvedValue({ ok: true });
vi.mock("../../../../lib/consumerApi.js", () => ({ getMealPreferences: async () => ({ ok: true, preferences: {}, options }), updateMealPreferences: (...a) => put(...a) }));
import MealPreferencesSection from "../MealPreferencesSection.jsx";

it("offers Try again after a failed save and resends the same choice", async () => {
  render(<MealPreferencesSection />);
  await waitFor(() => expect(screen.getByText("Edit")).toBeTruthy());
  fireEvent.click(screen.getByText("Edit"));
  fireEvent.click(within(await screen.findByTestId("cell-budget-lunch")).getByRole("button"));
  fireEvent.click(screen.getByRole("option", { name: "$10" }));
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }, { timeout: 3000 }));
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(put.mock.calls[1][0].lunch.budget).toBe(10);
  await waitFor(() => expect(screen.queryByRole("button", { name: "Try again" })).toBeNull());
});
