/* @vitest-environment jsdom */

/** Andre 2026-12-14: "Any Connect can join" is one of the Who can come choices, never at home. */
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { WhoCanCome } from "../SocialPlanSharing.jsx";

afterEach(cleanup);
const radio = (id) => screen.getByTestId(id).querySelector("input");

describe("Who can come", () => {
  it("offers Any Connect can join and reports it", () => {
    const onChange = vi.fn();
    render(<WhoCanCome value="ask" onChange={onChange} testId="who" />);
    expect(screen.getByTestId("who-open").textContent).toContain("Any Connect can join");
    fireEvent.click(radio("who-open"));
    expect(onChange).toHaveBeenCalledWith("open");
  });

  it("shows an open plan as picked", () => {
    render(<WhoCanCome value="open" onChange={() => {}} testId="who" />);
    expect(radio("who-open").checked).toBe(true);
    expect(radio("who-ask").checked).toBe(false);
  });

  it("is not offered for eating at home", () => {
    render(<WhoCanCome value="ask" onChange={() => {}} testId="who" atHome />);
    expect(screen.queryByTestId("who-open")).toBeNull();
  });
});
