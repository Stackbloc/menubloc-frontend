/** Happy Hour bound 🍸 · where (Andre 2026-11-28, mig 0483): parse + labels on web. */
import { describe, expect, it } from "vitest";
import { parseOpen } from "../todayHome.js";
import { happyHourLine, mealsAheadToday, parseAvailability, upForLine, ymd } from "../myVibe.js";

describe("Happy Hour bound 🍸 · where", () => {
  it("Today rows carry a Happy Hour's place; a meal row never does", () => {
    const open = parseOpen({
      plans: [],
      people: [],
      up_for: [
        { user_id: 8, name: "Maya", label: "Happy Hour bound 🍸 · Pho House", window: "happy_hour", place: { name: "Pho House", restaurant_id: 3, slug: "pho-house", city: "Los Angeles", state: "CA" } },
        { user_id: 9, name: "Jordan", label: "Happy Hour bound 🍸 · The Varnish", window: "happy_hour", place: { name: "The Varnish", restaurant_id: null } },
        { user_id: 10, name: "Lee", label: "Open for dinner", window: "dinner", place: { name: "Nope", restaurant_id: 4 } },
      ],
    });
    expect(open.upFor.map((p) => p.place)).toEqual([
      { name: "Pho House", restaurantId: 3, slug: "pho-house", city: "Los Angeles", state: "CA" },
      { name: "The Varnish", restaurantId: null, slug: null, city: null, state: null },
      null,
    ]);
  });

  it("My Vibe rows: Happy Hour bound 🍸 · place · day; coffee is Up for coffee", () => {
    const now = Date.now();
    const today = ymd(new Date(now));
    const a = parseAvailability({ availability: { available: true, up_for: [{ date: today, window: "happy_hour", place: { name: "Pho House", restaurant_id: 3 } }, { date: today, window: "coffee" }] } });
    expect(a.upFor[0].place).toEqual({ name: "Pho House", restaurantId: 3 });
    expect(upForLine(a.upFor[0], now)).toBe("Happy Hour bound 🍸 · Pho House · Today");
    expect(upForLine(a.upFor[1], now)).toBe("Up for coffee · Today");
    expect(happyHourLine(null)).toBe("Happy Hour bound 🍸");
  });

  it("meals still ahead today", () => {
    const at = (h, m = 0) => {
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return d.getTime();
    };
    expect(mealsAheadToday(at(8))).toEqual(["breakfast", "lunch", "dinner", "late"]);
    expect(mealsAheadToday(at(14))).toEqual(["dinner", "late"]);
    expect(mealsAheadToday(at(2))).toEqual(["late"]);
  });
});
