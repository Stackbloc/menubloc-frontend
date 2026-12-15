import { describe, it, expect } from "vitest";
import { connectsCountLabel } from "../FeedConnectsDashboardPage.jsx";

describe("connectsCountLabel", () => {
  it("formats the Socialize tile count", () => {
    expect(connectsCountLabel(0)).toBe("0 Connects");
    expect(connectsCountLabel(1)).toBe("1 Connect");
    expect(connectsCountLabel(6)).toBe("6 Connects");
    expect(connectsCountLabel(1000)).toBe("1k Connects");
    expect(connectsCountLabel(2500)).toBe("2.5k Connects");
  });
});
