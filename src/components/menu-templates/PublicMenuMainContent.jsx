import ClassicMenuTemplate from "./ClassicMenuTemplate.jsx";
import DarkPremiumMenuTemplate from "./DarkPremiumMenuTemplate.jsx";
import PremiumBistroMenuTemplate from "./PremiumBistroMenuTemplate.jsx";
import ModernAsianMenuTemplate from "./ModernAsianMenuTemplate.jsx";
import RusticItalianMenuTemplate from "./RusticItalianMenuTemplate.jsx";
import FineMenuTemplate from "./FineMenuTemplate.jsx";
import BoldCasualMenuTemplate from "./BoldCasualMenuTemplate.jsx";
import EditorialCasualMenuTemplate from "./EditorialCasualMenuTemplate.jsx";
import EditorialSteakhouseMenuTemplate from "./EditorialSteakhouseMenuTemplate.jsx";
import FamilyDinerMenuTemplate from "./FamilyDinerMenuTemplate.jsx";
import TakeoutMenuTemplate from "./TakeoutMenuTemplate.jsx";
import ModernFastCasualMenuTemplate from "./ModernFastCasualMenuTemplate.jsx";
import MenuVerificationFooter from "./MenuVerificationFooter.jsx";
import ErrorBoundary from "../ErrorBoundary.jsx";
import { useCallback, useState } from "react";
import ComposedMenu from "./ComposedMenu.jsx";
import { menuVersion } from "../../lib/menuIdentity.js";
import MenuStructuredData from "./MenuStructuredData.jsx";
import useScrollToDish from "./useScrollToDish.js";
import { useMenuComposition, useMenuView } from "./useMenuComposition.js";
import { resolveTemplateMenuStyle } from "./menuPresentationUtils.js";
import { addedMenuLayoutTone } from "./menuLayouts.js";

// 2026-11-28 (plan 83 D2): layouts added beyond v1/v12–v17 (names in menuLayouts.js).
const ADDED_LAYOUT_TEMPLATES = {
  v18: BoldCasualMenuTemplate,
  v19: EditorialCasualMenuTemplate,
  v20: EditorialSteakhouseMenuTemplate,
  v21: FamilyDinerMenuTemplate,
  v22: TakeoutMenuTemplate,
  v23: ModernFastCasualMenuTemplate,
};

/**
 * Presentation-only layer: same structured ctx object for every template.
 *
 * Gallery styles map to distinct photo-forward layouts:
 *   v1  Default / Classic (Apple-inspired — Yellow Browser foundation)
 *   v12 Modern Dark → DarkPremiumMenuTemplate
 *   v13 Steakhouse → PremiumBistroMenuTemplate
 *   v14 Fast Casual → ModernAsianMenuTemplate (photo card grid)
 *   v15 Family Dining → RusticItalianMenuTemplate
 *   v16 Brand Tint → ClassicMenuTemplate + operator shell tint
 *   v17 Fine → FineMenuTemplate (warm serif + Klaudette-style dish thumbs when enabled)
 */
export default function PublicMenuMainContent({ menuStyle: rawStyle, templateContext: ctx }) {
  const menuStyle = resolveTemplateMenuStyle(rawStyle);
  const addedTone = addedMenuLayoutTone(menuStyle);
  const darkFooter = menuStyle === "v12" || menuStyle === "v13" || menuStyle === "v14" || addedTone === "dark";
  const footerColor =
    darkFooter
      ? "rgba(255,255,255,0.55)"
      : menuStyle === "v17"
        ? "#5C4030"
        : "#64748b";

  let content = null;
  if (menuStyle === "v12") content = <DarkPremiumMenuTemplate {...ctx} />;
  else if (menuStyle === "v13") content = <PremiumBistroMenuTemplate {...ctx} />;
  else if (menuStyle === "v14") content = <ModernAsianMenuTemplate {...ctx} />;
  else if (menuStyle === "v15") content = <RusticItalianMenuTemplate {...ctx} />;
  else if (menuStyle === "v17") content = <FineMenuTemplate {...ctx} />;
  else if (ADDED_LAYOUT_TEMPLATES[menuStyle]) {
    const Added = ADDED_LAYOUT_TEMPLATES[menuStyle];
    content = <Added {...ctx} />;
  }
  else content = <ClassicMenuTemplate {...ctx} />;

  // 2026-11-28 (plan 83 D2): if a layout fails to render, show the same menu in Classic instead of an error.
  if (menuStyle !== "v1") {
    content = (
      <ErrorBoundary key={menuStyle} fallback={<ClassicMenuTemplate {...ctx} />}>
        {content}
      </ErrorBoundary>
    );
  }

  // 2026-11-29 (plan 83 P2): an artistic composition, when the restaurant has one. A diner can choose
  // Standard in their settings. Basket, filters and the dish sheet live in the page either way.
  // The published menu (not the diner's filtered view) is what gets a version and structured data.
  const published = ctx?.data?.sections || ctx?.displaySections;
  const composition = useMenuComposition(ctx?.currentRestaurantId);
  const view = useMenuView(Boolean(composition));
  const [failed, setFailed] = useState(null);
  const onFallback = useCallback(() => setFailed(composition), [composition]);
  const canDesign = Boolean(composition) && failed !== composition && ctx?.displayableItemCount > 0;
  const designed = canDesign && view === "designed";
  useScrollToDish([published, designed]);
  if (designed) {
    content = (
      <ErrorBoundary key={composition.slug || "composition"} fallback={content}>
        <ComposedMenu ctx={ctx} composition={composition} onFallback={onFallback} publishedSections={published} />
      </ErrorBoundary>
    );
  }

  return (
    <>
      <MenuStructuredData data={ctx?.data} sections={published} restaurantId={ctx?.currentRestaurantId} restaurantName={ctx?.restaurantName} />
      {/* 2026-11-29: invisible identifiers, the same for composed and standard menus. */}
      <div
        style={{ display: "contents" }}
        data-menuply-restaurant={ctx?.currentRestaurantId || undefined}
        data-menuply-menu={ctx?.selectedMenuId || undefined}
        data-menuply-version={menuVersion(published)}
      >
        {content}
      </div>
      {designed && ctx?.claimStatus !== "claimed" ? (
        <div style={{ textAlign: "center", fontSize: 13, color: "#64748b", padding: "8px 16px" }}>Menu design by Menuply</div>
      ) : null}
      <div style={{ padding: darkFooter ? "0 16px 24px" : "0 24px 24px" }}>
        <MenuVerificationFooter data={ctx?.data} tone={ctx?.tone} menuLastVerifiedAt={ctx?.menuLastVerifiedAt} color={footerColor} />
      </div>
    </>
  );
}
