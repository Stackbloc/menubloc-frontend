// @vitest-environment jsdom
/** The diner's meal sharing choice is sent explicitly and never defaults words or photos to public. */
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const create = vi.fn(async () => ({}));
vi.mock("../../../lib/consumerApi.js", () => ({ createWhatIAteToday: (b) => create(b), whatIAteTodayLocalDate: () => "2026-12-25" }));
vi.mock("../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true }) }));
vi.mock("../../social/MenuplyMediaPicker.jsx", () => ({
  default: ({ onFile }) => (
    <button type="button" onClick={() => onFile(new File(["x"], "clip.mp4", { type: "video/mp4" }))}>
      pick clip
    </button>
  ),
}));

import WhatIAteTodayAddButton from "../WhatIAteTodayAddButton.jsx";
import QuickCompose from "../../../pages/consumer/myMenuply/QuickCompose.jsx";
import EatingCompose from "../../../pages/consumer/myMenuply/EatingCompose.jsx";

afterEach(() => {
  cleanup();
  create.mockClear();
});

const add = () => render(<MemoryRouter><WhatIAteTodayAddButton menuItemId={5} foodName="Soup" /></MemoryRouter>);

describe("meal sharing choice", () => {
  it("Add to What I Ate Today sends not shared unless the diner ticks the box", async () => {
    add();
    fireEvent.click(screen.getByRole("button", { name: "Add to What I Ate Today" }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][0].market_discoverable).toBe(false);
  });

  it("sends shared when the diner ticks it", async () => {
    add();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Add to What I Ate Today" }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][0].market_discoverable).toBe(true);
  });

  it("quick add: words start unticked; a clip starts ticked as before and can be unticked", async () => {
    const onSubmit = vi.fn(async () => {});
    render(<QuickCompose askSharing acceptVideo onSubmit={onSubmit} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Soup" } });
    expect(screen.getByRole("checkbox").checked).toBe(false);
    fireEvent.click(screen.getByText("pick clip"));
    expect(screen.getByRole("checkbox").checked).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].shareEveryone).toBe(false);
  });

  it("main composer: a words-only meal is sent not shared unless the box is ticked", async () => {
    for (const tick of [false, true]) {
      const onSubmit = vi.fn(async () => {});
      render(<MemoryRouter><EatingCompose onSubmit={onSubmit} initialWhereType="home" /></MemoryRouter>);
      fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "Soup" } });
      if (tick) fireEvent.click(screen.getByRole("checkbox", { name: /Share with everyone/ }));
      fireEvent.submit(screen.getByRole("button", { name: "Post" }).closest("form"));
      await waitFor(() => expect(onSubmit).toHaveBeenCalled());
      expect(onSubmit.mock.calls[0][0].marketDiscoverable).toBe(tick);
      cleanup();
    }
  });
});
