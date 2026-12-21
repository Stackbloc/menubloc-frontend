/* @vitest-environment jsdom */
/** People You May Know Phase 2 on the website (plan 88, 2026-12-21): the Feed card and the contacts settings. */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const t = vi.hoisted(() => ({ api: {}, flags: {} }));
vi.mock("../../../hooks/useConsumerFeatureFlags.js", () => ({ default: () => t.flags }));
vi.mock("../../../lib/consumerApi.js", async (original) => {
  const names = ["getPeopleYouMayKnow", "getFeedPeopleStrip", "getContactMatching", "forgetContacts", "setContactFindMe", "requestConnection", "dismissPersonYouMayKnow"];
  return { ...(await original()), ...Object.fromEntries(names.map((n) => [n, (...a) => t.api[n](...a)])) };
});

import FeedPeopleStrip from "../../../components/consumer/feed/FeedPeopleStrip.jsx";
import { AppContactsSetting } from "../myMenuply/AppProfileCards.jsx";

const { api } = t;
let people;
beforeEach(() => {
  t.flags = { peopleFeedStrip: true };
  people = [{ user_id: 21, name: "Nora", reason: "In your contacts" }, { user_id: 22, name: "Omar", reason: "2 mutual Connects" }];
  api.getFeedPeopleStrip = vi.fn(async () => ({ ok: true, on: true, after: 2, people: 2 }));
  api.getPeopleYouMayKnow = vi.fn(async () => ({ people, has_more: false }));
  api.getContactMatching = vi.fn(async () => ({ ok: true, available: true, on: true, find_me: true }));
  api.forgetContacts = vi.fn(async () => ({}));
  api.setContactFindMe = vi.fn(async () => ({}));
  api.requestConnection = vi.fn(async () => ({}));
});
afterEach(cleanup);

describe("Feed card", () => {
  const ui = (clipId, extra) => <MemoryRouter><FeedPeopleStrip clipId={clipId} sponsored={false} hidden={false} {...extra} /></MemoryRouter>;
  async function open(clipId = "a") {
    const r = render(ui(clipId));
    await waitFor(() => expect(t.flags.peopleFeedStrip ? api.getFeedPeopleStrip.mock.calls.length : 1).toBe(1));
    await new Promise((res) => setTimeout(res, 0));
    return (id, extra) => r.rerender(ui(id, extra));
  }

  it("waits for its turn, sits on one clip, and leaves with it", async () => {
    const go = await open();
    go("b");
    expect(api.getPeopleYouMayKnow).not.toHaveBeenCalled();
    go("a"); // the playlist wrapped: still counts as the next clip
    const card = await screen.findByTestId("feed-pymk");
    expect(card.textContent).toMatch(/Nora.*In your contacts.*Omar/);
    expect(api.getPeopleYouMayKnow.mock.calls).toEqual([[{ surface: "feed", limit: 2 }]]);
    expect(screen.getByTestId("feed-pymk-all").getAttribute("href")).toBe("/feed/connects/may-know");
    go("c");
    expect(screen.queryByTestId("feed-pymk")).toBeNull();
    go("d");
    expect(screen.queryByTestId("feed-pymk")).toBeNull();
    expect(api.getPeopleYouMayKnow).toHaveBeenCalledTimes(1);
  });

  it("never over a sponsored clip or an open menu", async () => {
    const go = await open();
    go("b");
    go("ad", { sponsored: true });
    go("c", { hidden: true });
    expect(api.getPeopleYouMayKnow).not.toHaveBeenCalled();
    go("d");
    expect(await screen.findByTestId("feed-pymk")).toBeTruthy();
  });

  it("Connect sends the ordinary request; Close puts the card away", async () => {
    const go = await open();
    go("b");
    go("c");
    fireEvent.click(await screen.findByTestId("may-know-21-connect"));
    expect(api.requestConnection).toHaveBeenCalledWith({ recipient_user_id: 21, source: "people_you_may_know" });
    fireEvent.click(screen.getByTestId("feed-pymk-close"));
    expect(screen.queryByTestId("feed-pymk")).toBeNull();
  });

  it.each([
    ["the switch off", () => (t.flags = {}), 0],
    ["already shown today", () => (api.getFeedPeopleStrip = vi.fn(async () => ({ on: false, after: 2, people: 2 }))), 0],
    ["nobody to suggest", () => (people = []), 1],
  ])("%s: no card", async (_n, set, loads) => {
    set();
    const go = await open();
    for (const id of ["b", "c", "d"]) go(id);
    await new Promise((res) => setTimeout(res, 10));
    expect(api.getPeopleYouMayKnow).toHaveBeenCalledTimes(loads);
    expect(screen.queryByTestId("feed-pymk")).toBeNull();
  });
});

describe("Contacts in Settings", () => {
  it("on by default, one tap to turn off, and it goes back if the save fails", async () => {
    render(<AppContactsSetting />);
    const box = await screen.findByTestId("settings-contacts-find-me");
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    expect(api.setContactFindMe).toHaveBeenCalledWith(false);
    expect(box.checked).toBe(false);
    api.setContactFindMe = vi.fn(async () => {
      throw new Error("no");
    });
    fireEvent.click(box);
    await screen.findByText(/Couldn't save/);
    expect(box.checked).toBe(false);
  });

  it("Stop ends the use of my contacts", async () => {
    render(<AppContactsSetting />);
    fireEvent.click(await screen.findByTestId("settings-contacts-stop"));
    expect(api.forgetContacts).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("settings-contacts-stop")).toBeNull();
  });

  it("switched off: nothing", async () => {
    api.getContactMatching = vi.fn(async () => ({ ok: true, available: false, on: false, find_me: null }));
    const { container } = render(<AppContactsSetting />);
    await new Promise((res) => setTimeout(res, 0));
    expect(container.innerHTML).toBe("");
  });
});
