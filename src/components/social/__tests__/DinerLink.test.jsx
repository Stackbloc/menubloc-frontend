// A diner's picture always opens their profile (Andre 2026-12-26).
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, Link, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";

import DinerAvatar from "../DinerAvatar.jsx";

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

const show = (ui) =>
  render(
    <MemoryRouter initialEntries={["/start"]}>
      <Routes>
        <Route path="*" element={<>{ui}<Where /></>} />
      </Routes>
    </MemoryRouter>
  );

describe("diner avatar", () => {
  it("opens the diner's profile, even inside a row that links somewhere else", () => {
    show(
      <Link to="/invite/abc">
        <DinerAvatar userId={7} displayName="Maya Lee" />
      </Link>
    );
    fireEvent.click(screen.getByTestId("diner-avatar-7"));
    expect(screen.getByTestId("where").textContent).toBe("/account/diners/7");
  });

  it("is only a picture when there is no account behind it", () => {
    show(<DinerAvatar userId={null} displayName="Link guest" />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
