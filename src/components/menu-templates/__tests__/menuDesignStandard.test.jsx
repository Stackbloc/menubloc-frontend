// Menu design standard 2026-12-24: a category is headed once, its shared note is shown once under
// that heading, and dish descriptions are left as the restaurant gave them.
import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import ClassicMenuTemplate from "../ClassicMenuTemplate.jsx";
import DarkPremiumMenuTemplate from "../DarkPremiumMenuTemplate.jsx";
import PremiumBistroMenuTemplate from "../PremiumBistroMenuTemplate.jsx";
import ModernAsianMenuTemplate from "../ModernAsianMenuTemplate.jsx";
import RusticItalianMenuTemplate from "../RusticItalianMenuTemplate.jsx";
import FineMenuTemplate from "../FineMenuTemplate.jsx";
import BoldCasualMenuTemplate from "../BoldCasualMenuTemplate.jsx";
import EditorialCasualMenuTemplate from "../EditorialCasualMenuTemplate.jsx";
import EditorialSteakhouseMenuTemplate from "../EditorialSteakhouseMenuTemplate.jsx";
import FamilyDinerMenuTemplate from "../FamilyDinerMenuTemplate.jsx";
import TakeoutMenuTemplate from "../TakeoutMenuTemplate.jsx";
import ModernFastCasualMenuTemplate from "../ModernFastCasualMenuTemplate.jsx";
import SectionNote from "../SectionNote.jsx";

vi.mock("../PublicMenuItemCard.jsx", () => ({ default: ({ it }) => <div>{it.description}</div> }));
vi.mock("../MenuHeaderIconRail.jsx", () => ({
  default: () => null,
  MenuHeaderShareBelowAddress: () => null,
  MenuHeaderSocialSlot: () => null,
  ReplacedByMenuSocial: () => null,
}));
vi.mock("../MenuplyAttribution.jsx", () => ({ default: () => null }));
vi.mock("../../share/ShareButton.jsx", () => ({ default: () => null }));
vi.mock("../../FollowRestaurantButton.jsx", () => ({ default: () => null }));

const NOTE = "Ask your server about allergens.";
const ctx = {
  language: "en",
  t: (key, fallback) => fallback || key,
  restaurantName: "Test Kitchen",
  data: {},
  menus: [],
  displayableItemCount: 2,
  displaySections: [
    { title: "Bowls", description: NOTE, items: [{ id: 1, name: "One", description: "Rice and kimchi." }, { id: 2, name: "Two", description: "Contains sesame." }] },
  ],
  dealMap: new Map(),
  activeCartItems: [],
  brand: {},
  fmtMoney: () => "$1.00",
  menuThemeSettings: {},
};

afterEach(cleanup);

describe("menu design standard: category notes", () => {
  const layouts = {
    ClassicMenuTemplate, DarkPremiumMenuTemplate, PremiumBistroMenuTemplate, ModernAsianMenuTemplate,
    RusticItalianMenuTemplate, FineMenuTemplate, BoldCasualMenuTemplate, EditorialCasualMenuTemplate,
    EditorialSteakhouseMenuTemplate, FamilyDinerMenuTemplate, TakeoutMenuTemplate, ModernFastCasualMenuTemplate,
  };
  it.each(Object.entries(layouts))("%s shows the note once and keeps dish descriptions", (_name, Layout) => {
    render(<MemoryRouter><Layout {...ctx} /></MemoryRouter>);
    expect(screen.getAllByText(NOTE)).toHaveLength(1);
    expect(screen.getByText("Contains sesame.")).toBeTruthy();
  });

  it("draws nothing for a category without a note", () => {
    const { container } = render(<SectionNote section={{ title: "Bowls" }} />);
    expect(container.innerHTML).toBe("");
  });
});
