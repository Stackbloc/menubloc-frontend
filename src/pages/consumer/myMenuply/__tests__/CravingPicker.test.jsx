import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("../../../../lib/consumerApi.js", async (orig) => ({ ...(await orig()), getCravingRestaurants: vi.fn(async () => ({ results: [{ id: 11, name: "Domino's" }] })) }));

import CravingPicker from "../CravingPicker.jsx";
import { parseAvailability } from "../../../../lib/myVibe.js";

afterEach(cleanup);
const choices = [{ key: 400000, label: "Pizza" }, { key: 0, label: "Something good" }];

describe("CravingPicker", () => {
  it("offers the choices with no food search, and Something good can be set on its own", () => {
    const onSet = vi.fn();
    render(<CravingPicker choices={choices} onCancel={() => {}} onSet={onSet} />);
    expect(screen.getAllByRole("radio").map((r) => r.textContent)).toEqual(["Pizza", "Something good"]);
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByTestId("craving-set"));
    expect(onSet).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("craving-food-0"));
    fireEvent.click(screen.getByTestId("craving-set"));
    expect(onSet).toHaveBeenCalledWith({ kind: "craving", food_key: 0, hours: 4 });
  });

  it("takes an optional restaurant and meal", async () => {
    const onSet = vi.fn();
    render(<CravingPicker choices={choices} onCancel={() => {}} onSet={onSet} />);
    fireEvent.click(screen.getByTestId("craving-food-400000"));
    fireEvent.change(screen.getByTestId("craving-place-input"), { target: { value: "dom" } });
    fireEvent.click(await screen.findByTestId("craving-place-11"));
    fireEvent.click(screen.getByTestId("craving-meal-dinner"));
    fireEvent.click(screen.getByTestId("craving-set"));
    expect(onSet).toHaveBeenCalledWith({ kind: "craving", food_key: 400000, restaurant_id: 11, meal: "dinner", hours: 4 });
  });

  it("an app-set craving reads as the active vibe on the website", () => {
    const a = parseAvailability({ availability: { available: true, active_vibe: { kind: "craving", label: "Craving Pizza", until: null } } });
    expect(a.activeVibe).toEqual({ kind: "craving", label: "Craving Pizza", until: null });
  });
});
