// Today Responsiveness Contract (web): the four meal tabs answer at once, whatever the server does.
// docs/guardrails/2026-12-09_today-responsiveness-contract.md
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getTodayHome = vi.fn();

vi.mock("../../../../lib/consumerApi.js", async (orig) => ({
  ...(await orig()),
  getTodayHome: (...a) => getTodayHome(...a),
  postTodayEvent: () => Promise.resolve({}),
  postTodaySkip: () => Promise.resolve({}),
  postTodayYes: () => Promise.resolve({}),
}));
vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true, loading: false }) }));
vi.mock("../../../../hooks/useConsumerFeatureFlags.js", () => ({ default: () => ({ todayHome: true, socialPlans: false }) }));
vi.mock("../../../../lib/useFeedShellDesktop.js", () => ({ useFeedShellDesktop: () => false }));

import FeedTodayPage from "../FeedTodayPage.jsx";

const KEYS = ["breakfast", "lunch", "dinner", "late"];
const pick = (id, name) => ({
  restaurant: { id, name, slug: `r-${id}` },
  dish: null,
  rank: 1,
  kind: "restaurant",
  reason: { tag: "fave", text: "A favorite" },
});
const body = (window, names = []) => ({
  window: { key: window },
  date: "2026-12-09",
  days: [],
  has_saves: true,
  picks: names.map((n, i) => ({ ...pick(i + 1, n), restaurant_id: i + 1 })),
  more: [],
  cravings: [],
});
const windowOf = (url) => new URLSearchParams(String(url).split("?")[1]).get("window");

/** A request the test settles by hand. */
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}

function open() {
  return render(
    <MemoryRouter>
      <FeedTodayPage />
    </MemoryRouter>,
  );
}
const tab = (k) => screen.getByTestId(`today-window-${k}`);
const selected = () => KEYS.filter((k) => tab(k).getAttribute("aria-selected") === "true");

beforeEach(() => {
  getTodayHome.mockReset();
  window.localStorage.clear();
});
afterEach(cleanup);

describe("Today meal tabs stay responsive", () => {
  it("all four tabs are enabled and select at once while a request is still pending", () => {
    getTodayHome.mockImplementation(() => new Promise(() => {})); // never answers
    open();
    for (const k of KEYS) {
      expect(tab(k).hasAttribute("disabled")).toBe(false);
      fireEvent.click(tab(k));
      expect(selected()).toEqual([k]); // immediately, no await
    }
  });

  it("rapid switching with slow, out-of-order answers shows only the last meal chosen", async () => {
    const calls = {};
    getTodayHome.mockImplementation((q) => {
      const w = windowOf(`?${q}`);
      calls[w] = deferred();
      return calls[w].promise;
    });
    open();
    for (const k of ["breakfast", "lunch", "dinner", "late", "dinner"]) fireEvent.click(tab(k));
    expect(selected()).toEqual(["dinner"]);
    // The answers come back backwards: the meals left behind arrive last.
    await act(async () => calls.dinner.resolve(body("dinner", ["Dinner Place"])));
    await act(async () => calls.late.resolve(body("late", ["Late Place"])));
    await act(async () => calls.lunch.resolve(body("lunch", ["Lunch Place"])));
    await act(async () => calls.breakfast.resolve(body("breakfast", ["Breakfast Place"])));
    expect(await screen.findByText(/Dinner Place/)).toBeTruthy();
    expect(screen.queryByText(/Lunch Place/)).toBeNull();
    expect(screen.queryByText(/Breakfast Place/)).toBeNull();
    expect(screen.queryByText(/Late Place/)).toBeNull();
    expect(selected()).toEqual(["dinner"]);
  });

  it("a request that never answers does not stop the next meal from loading", async () => {
    getTodayHome.mockImplementation((q) => (windowOf(`?${q}`) === "breakfast" ? new Promise(() => {}) : Promise.resolve(body(windowOf(`?${q}`), ["Fast Place"]))));
    open();
    fireEvent.click(tab("breakfast"));
    fireEvent.click(tab("dinner"));
    expect(await screen.findByText(/Fast Place/)).toBeTruthy();
    expect(screen.queryByText("Loading…")).toBeNull();
  });

  it("a request that never answers is given up on, so Today is not stuck loading", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      getTodayHome.mockImplementation(() => new Promise(() => {}));
      open();
      fireEvent.click(tab("lunch"));
      expect(screen.getByText("Loading…")).toBeTruthy();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(16_000);
      });
      expect(screen.queryByText("Loading…")).toBeNull(); // an error line instead
      expect(screen.getByTestId("today-error")).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("a failed request leaves the tabs working and the next meal loads and clears the error", async () => {
    getTodayHome.mockImplementation((q) => {
      const w = windowOf(`?${q}`);
      return w === "lunch" ? Promise.reject(Object.assign(new Error("boom"), { status: 500 })) : Promise.resolve(body(w, ["Okay Place"]));
    });
    open();
    fireEvent.click(tab("lunch"));
    await waitFor(() => expect(screen.queryByText("Loading…")).toBeNull());
    expect(screen.getByTestId("today-error")).toBeTruthy();
    fireEvent.click(tab("dinner"));
    expect(await screen.findByText(/Okay Place/)).toBeTruthy();
    expect(screen.queryByTestId("today-error")).toBeNull();
    expect(selected()).toEqual(["dinner"]);
  });

  it("an error from one meal is not shown on the next meal while it loads", async () => {
    const dinner = deferred();
    getTodayHome.mockImplementation((q) => (windowOf(`?${q}`) === "lunch" ? Promise.reject(new Error("boom")) : dinner.promise));
    open();
    fireEvent.click(tab("lunch"));
    await screen.findByTestId("today-error");
    fireEvent.click(tab("dinner"));
    expect(screen.queryByTestId("today-error")).toBeNull();
    expect(screen.getByText("Loading…")).toBeTruthy();
    await act(async () => dinner.resolve(body("dinner", ["Dinner Place"])));
    expect(await screen.findByText(/Dinner Place/)).toBeTruthy();
  });

  it("an empty list for one meal does not affect the others", async () => {
    getTodayHome.mockImplementation((q) => {
      const w = windowOf(`?${q}`);
      return Promise.resolve(body(w, w === "lunch" ? [] : ["Some Place"]));
    });
    open();
    fireEvent.click(tab("lunch"));
    expect(await screen.findByTestId("today-empty")).toBeTruthy();
    for (const k of ["breakfast", "dinner", "late", "lunch"]) {
      fireEvent.click(tab(k));
      expect(selected()).toEqual([k]);
    }
    fireEvent.click(tab("dinner"));
    expect(await screen.findByText(/Some Place/)).toBeTruthy();
  });

  it("coming back to Today after going elsewhere loads fresh, with no manual refresh", async () => {
    getTodayHome.mockImplementation((q) => Promise.resolve(body(windowOf(`?${q}`), ["First Visit"])));
    const first = open();
    fireEvent.click(tab("dinner"));
    await screen.findByText(/First Visit/);
    first.unmount(); // navigated to Search / Profile
    getTodayHome.mockImplementation((q) => Promise.resolve(body(windowOf(`?${q}`), ["Second Visit"])));
    open();
    expect(await screen.findByText(/Second Visit/)).toBeTruthy();
    for (const k of KEYS) {
      fireEvent.click(tab(k));
      expect(selected()).toEqual([k]);
    }
  });

  it("returning to the browser tab reloads Today, and a request left over from before cannot overwrite the meal on screen", async () => {
    const old = deferred();
    let n = 0;
    getTodayHome.mockImplementation((q) => {
      const w = windowOf(`?${q}`);
      n += 1;
      return n === 1 ? old.promise : Promise.resolve(body(w, ["Fresh Place"]));
    });
    open();
    fireEvent.click(tab("dinner"));
    await act(async () => {
      Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(await screen.findByText(/Fresh Place/)).toBeTruthy();
    await act(async () => old.resolve(body("breakfast", ["Stale Place"])));
    expect(screen.queryByText(/Stale Place/)).toBeNull();
  });
});
