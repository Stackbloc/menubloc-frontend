// 2026-12-04 (Andre: "i cannot type: I ❤️ you"): an emoji tap types it where the cursor is.
import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import BrickComposer from "../BrickComposer.jsx";

afterEach(cleanup);

describe("Wall emojis", () => {
  it("types the emoji at the cursor, more than once", () => {
    render(<MemoryRouter><BrickComposer clusterSlug="usc" onClose={() => {}} /></MemoryRouter>);
    const box = screen.getByTestId("wall-body");
    fireEvent.change(box, { target: { value: "I  you." } });
    box.setSelectionRange(2, 2);
    fireEvent.select(box);
    fireEvent.click(screen.getByTestId("brick-emoji-❤️"));
    expect(box.value).toBe("I ❤️ you.");
    box.setSelectionRange(box.value.length, box.value.length);
    fireEvent.select(box);
    fireEvent.click(screen.getByTestId("brick-emoji-🔥"));
    expect(box.value).toBe("I ❤️ you.🔥");
  });
});
