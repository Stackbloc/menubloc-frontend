import React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BrandOrLocationChoice from "../BrandOrLocationChoice.jsx";

const chain = { id: 27, name: "Wendy's", canonical_restaurant_id: 900 };

describe("BrandOrLocationChoice", () => {
  afterEach(cleanup);

  it("brand-level activity on a chain asks for no store", async () => {
    const onScope = vi.fn();
    render(<BrandOrLocationChoice restaurantId={5} activity="menu_content" onScope={onScope} renderLocationPicker={() => <div>picker</div>}
      getScope={async () => ({ chain, requires_location: false, known: true })} />);
    await screen.findByTestId("brand-level");
    expect(screen.queryByText("picker")).toBeNull();
    expect(onScope).toHaveBeenCalledWith(expect.objectContaining({ requires_location: false }));
  });

  it("a location-specific activity shows the form's picker and reports that a location is required", async () => {
    const onScope = vi.fn();
    render(<BrandOrLocationChoice restaurantId={5} activity="store_prices" onScope={onScope} renderLocationPicker={() => <div>picker</div>}
      getScope={async () => ({ chain, requires_location: true, known: true, picked_is_brand_record: true })} />);
    await screen.findByText("picker");
    expect(onScope).toHaveBeenCalledWith(expect.objectContaining({ requires_location: true }));
  });

  it("an independent restaurant renders nothing; a failed check fails closed to location required", async () => {
    const onScope = vi.fn();
    const { container, rerender } = render(<BrandOrLocationChoice restaurantId={8} activity="store_prices" onScope={onScope}
      getScope={async () => ({ chain: null, requires_location: false, known: true })} />);
    await waitFor(() => expect(onScope).toHaveBeenCalled());
    expect(container.textContent).toBe("");
    rerender(<BrandOrLocationChoice restaurantId={9} activity="menu_content" onScope={onScope} getScope={async () => { throw new Error("down"); }} />);
    await waitFor(() => expect(onScope).toHaveBeenLastCalledWith({ requires_location: true, known: false }));
  });

  it("a chain store that is already chosen needs no picker: the information is for that location only", async () => {
    render(<BrandOrLocationChoice restaurantId={5} activity="store_prices" renderLocationPicker={() => <div>picker</div>}
      getScope={async () => ({ chain, requires_location: true, known: true, picked_is_brand_record: false })} />);
    await screen.findByTestId("this-location-only");
    expect(screen.queryByText("picker")).toBeNull();
  });
});
