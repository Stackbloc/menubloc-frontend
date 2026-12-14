// Andre 2026-12-14: a meal vibe can be set early, but its timer doesn't start before the meal does.
import { describe, expect, it } from "vitest";

import { mealTimerLabel, parseAvailability } from "../myVibe";

const at = (h, m = 0) => new Date(2026, 11, 14, h, m).toISOString();
const dinner = { startsAt: at(17), endsAt: at(21) };

describe("meal vibe timer", () => {
  it("waits for the meal start, then counts down to its end", () => {
    expect(mealTimerLabel(dinner, Date.parse(at(14)))).toBe("starts 5 PM");
    expect(mealTimerLabel(dinner, Date.parse(at(17)))).toBe("4 h 0 m left");
    expect(mealTimerLabel(dinner, Date.parse(at(20, 30)))).toBe("30 m left");
    expect(mealTimerLabel(dinner, Date.parse(at(21)))).toBeNull();
    expect(mealTimerLabel({}, Date.parse(at(14)))).toBeNull();
  });

  it("reads the server’s times onto my Up for", () => {
    const a = parseAvailability({ availability: { available: true, up_for: [{ date: "2026-12-14", window: "dinner", starts_at: at(17), ends_at: at(21) }] } });
    expect(a.upFor).toEqual([{ date: "2026-12-14", window: "dinner", ...dinner }]);
  });
});
