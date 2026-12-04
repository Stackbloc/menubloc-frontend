/**
 * ============================================================
 * Path: menubloc-frontend/src/pages/PublicMenuPage.jsx
 * File: PublicMenuPage.jsx
 * Date: 2026-04-03
 * Purpose:
 *   Renders the public menu for a restaurant.
 *   React route: /restaurants/:slugOrId/menu
 *   Back-compat redirect: /public/restaurants/:id/menu
 *   Data source: GET /public/restaurants/:id/menu
 *
 *   Unified browse + order experience: tapping any item opens an
 *   ItemDetailSheet where the user can add to their order.
 *   No View/Order toggle — ordering is always accessible.
 * ============================================================
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MenuRowActionsContext } from "../components/menuCatalog/menuRowActionsContext.js";
import useMenuItemHighlight from "../hooks/useMenuItemHighlight.js";
import { useLocation, useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useOrderCart } from "../context/OrderCartContext.jsx";
import { getLocalizedField } from "../utils/getLocalizedField.js";
import BasketSummaryBar from "../components/basket/BasketSummaryBar.jsx";
import IndulgenceMeter from "../components/IndulgenceMeter.jsx";
import ModifierSheet from "../components/basket/ModifierSheet.jsx";
import MenuItemOrderSheet from "../components/basket/MenuItemOrderSheet.jsx";
import CartAddedPopover from "../components/basket/CartAddedPopover.jsx";
import SmartCustomizationSheet, { isCustomizableItem } from "../components/basket/SmartCustomizationSheet.jsx";
import { itemHasRequiredModifiers } from "../components/basket/modifierModel.js";
import { itemHasInsightsData } from "../components/basket/ItemInsightsSheet.jsx";
import ShareButton from "../components/share/ShareButton.jsx";
import MenuItemInsightsPanel from "../components/MenuItemInsightsPanel.jsx";
import { formatMoney, getBaseMenuPrice, getConsumerDisplayPrice } from "../lib/pricingDisplay.js";
import { getMenuItemImageUrl } from "../components/menu-templates/menuImageUtils.js";
import { DISH_PHOTO_COVER_IMG_STYLE } from "../lib/dishPhotoDisplay.js";
import {
  applyDocumentSocialMetadata,
  buildCanonicalMenuPath,
  buildMenuShareMetadata,
} from "../components/share/shareUtils.js";
import { canonicalRestaurantPath, restaurantMenuPath } from "../lib/canonicalUrl.js";
import { resolvePublicMenuAddressDisplay } from "../lib/displayAddress.js";
import BottomNav from "../components/BottomNav.jsx";

function useIsMobile(breakpoint = 900) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth <= breakpoint : false
  );
  useEffect(() => {
    function onResize() { setIsMobile(window.innerWidth <= breakpoint); }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [breakpoint]);
  return isMobile;
}
import StickyPageHeader from "../components/StickyPageHeader.jsx";
import ReturnToSourceBar from "../components/navigation/ReturnToSourceBar.jsx";
import {
  hasClusterReturnContext,
  resolveReturnTarget,
  resolveReturnLabel,
} from "../lib/clusterReturnNavigation.js";
import MenuPreferencesAppliedBanner from "../components/menu/MenuPreferencesAppliedBanner.jsx";
import MenuPurchaseWaiterHint from "../components/menu/MenuPurchaseWaiterHint.jsx";
import MenuInfoButton from "../components/menu/MenuInfoButton.jsx";
import { MenuAddressPinContext, MenuHeaderShareContext, MenuHeaderTrailingActionContext } from "../components/menuCatalog/menuHeaderTrailingActionContext.js";
import OrderingUnavailableBanner from "../components/menu/OrderingUnavailableBanner.jsx";
import MenuRestaurantContextualVideo from "../components/menu/MenuRestaurantContextualVideo.jsx";
import PublicMenuMainContent from "../components/menu-templates/PublicMenuMainContent.jsx";
import MenuSocialTop from "../components/social/MenuSocialTop.jsx";
import AddMenuAction from "../components/AddMenuAction.jsx";
import { restaurantFromAddMenuContext, canShowAddMenu } from "../lib/addMenuContribution.js";
import { normalizeMenuStyle, pickHeroImageUrl, resolveTemplateMenuStyle } from "../components/menu-templates/menuPresentationUtils.js";
import {
  enrichMenuPayloadWithStyleStockPhotos,
  stylePreviewImageThemeOverrides,
} from "../components/menu-templates/menuStylePreviewEnrichment.js";
import { buildRestaurantMenuBrand, fontStackForPreset } from "../components/menu-templates/restaurantMenuBrand.js";
import { normalizeMenuThemeSettings, resolveMenuPageBackground, resolveMenuShellTextColor } from "../components/menu-templates/menuThemeSettings.js";
import {
  buildMenuAppearanceRootStyle,
  getMenuAppearanceTokens,
  isValidMenuAppearanceKey,
  shouldApplyMenuAppearance,
} from "../lib/menuAppearances.js";
import { resolveEffectiveMenuAppearance } from "../lib/menuAppearanceRecommendation.js";
import { buildMenuChromeRootStyle } from "../lib/menuWallpapers.js";
import { buildBrandMenuRootStyle, resolveBrandMenuTheme } from "../lib/brandMenuThemes.js";
import BrandMenuStripe from "../components/menu-templates/BrandMenuStripe.jsx";
import {
  readMenuAppearanceQueryOverride,
  readMenuWallpaperQueryOverride,
  readPreviewBackgroundStyleOverride,
  readPreviewColorOverride,
} from "../lib/menuLabPreviewUrl.js";
import { MENU_TEMPLATE_PREVIEW_SAMPLE } from "../data/menuTemplatePreviewSample.js";
import useSavedMenuPreferences from "../hooks/useSavedMenuPreferences.js";
import useCatalogDietaryPreferencesSession from "../hooks/useCatalogDietaryPreferencesSession.js";
import useMenuPreferenceBannerSession from "../hooks/useMenuPreferenceBannerSession.js";
import {
  buildAllergenPreferenceLabels,
  buildDietPreferenceLabels,
  countMenuDisplayItems,
  getMenuDisplaySectionsWithPreferences,
} from "../lib/menuClientPreferenceFilter.js";
import { useConsumer } from "../context/ConsumerContext.jsx";
import { toConsumerErrorMessage, API_BASE } from "../lib/api.js";
import { appendSavedMenuPreferenceQueryParams } from "../lib/dietaryParams.js";
import { trackRestaurantView } from "../lib/analytics.js";
import {
  buildRestaurantStatusLightProps,
  isOnlineOrderingAvailable,
  shouldShowMenuPurchaseWaiterHint,
} from "../lib/restaurantStatusLight.js";
import { sendPageVisit } from "../lib/analyticsPageVisitSend.js";
import { trackEngagement } from "../lib/engagementTracking.js";
import useEngagementPage from "../hooks/useEngagementPage.js";
import { classifyRestaurantLink } from "../lib/engagementLinkClassifier.js";
import { getNormalizedMenuItemId, parseMenuItemRouteId } from "../lib/menuItemIdentity.js";
import TasteIndexBadge from "../components/TasteIndexBadge.jsx";
import { useOperator } from "../context/OperatorContext.jsx";
import {
  DesignEditUndoToast,
  MenuDesignPhotoEditProvider,
  useMenuDesignPhotoEditController,
  sectionPhotoSlotKey,
} from "../components/menu-templates/MenuDesignPhotoEditOverlay.jsx";

const API = API_BASE;

/* ---- Utilities ---- */

function asStr(v) {
  return v === undefined || v === null ? "" : String(v);
}

function fmtMoney(item) {
  const cents = getConsumerDisplayPrice(item);
  return cents != null ? formatMoney(cents) : "";
}

const formatMoneyFromCents = formatMoney;

function IndulgenceInline({ presentation }) {
  if (!presentation?.indulgence) return null;

  return (
    <div
      style={{
        marginTop: 10,
        padding: "10px 12px",
        borderRadius: 14,
        background: "linear-gradient(135deg, rgba(255,247,237,1), rgba(255,255,255,1))",
        border: "1px solid rgba(249,115,22,0.16)",
      }}
    >
      <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: "0.08em", textTransform: "uppercase", color: "#c2410c", marginBottom: 6 }}>
        {presentation.verdict || "Indulgent"}
      </div>
      <IndulgenceMeter indulgence={presentation.indulgence} />
      {presentation.interpretation ? (
        <div style={{ marginTop: 8, fontSize: 12.5, lineHeight: 1.45, color: "#7c2d12", fontWeight: 700 }}>
          {presentation.interpretation}
        </div>
      ) : null}
    </div>
  );
}

function buildGoogleMapsDirectionsUrl(destination) {
  const raw = asStr(destination).trim();
  if (!raw) return "";
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(raw)}`;
}

function buildAddressLocalityLine(city, state, zip) {
  const locality = [asStr(city).trim(), asStr(state).trim()].filter(Boolean).join(", ");
  const postal = asStr(zip).trim();
  if (locality && postal) return `${locality} ${postal}`;
  return locality || postal;
}

function asFiniteNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function isFoodTruckCategory(value) {
  const normalized = asStr(value).trim().toLowerCase();
  return normalized === "food truck" || normalized === "food_truck" || normalized === "foodtruck";
}

function normalizeSections(data) {
  if (Array.isArray(data?.sections)) return data.sections;
  if (Array.isArray(data?.menu_sections)) return data.menu_sections;
  if (Array.isArray(data?.menu)) return data.menu;
  return [];
}

function isDisplayableMenuItem(item) {
  return asStr(item?.name).trim().length > 0;
}

/** A tap within this window after the page scrolled is a scroll gesture, not a selection. */
const MENU_SCROLL_TAP_GUARD_MS = 350;

function getCartItemState(cartItems, menuItemId) {
  const matchingLines = (Array.isArray(cartItems) ? cartItems : []).filter(
    (line) => Number(line?.menuItemId) === Number(menuItemId)
  );
  const simpleLine = matchingLines.find(
    (line) =>
      (!Array.isArray(line?.modifiers) || line.modifiers.length === 0) &&
      !asStr(line?.preparationInstructions || line?.specialInstructions).trim()
  ) || null;

  return {
    matchingLines,
    simpleLine,
    totalQuantity: matchingLines.reduce((sum, line) => sum + Number(line?.quantity || 0), 0),
    simpleQuantity: simpleLine ? Number(simpleLine.quantity || 0) : 0,
  };
}

function IntakePreviewBanner({ show }) {
  const { t } = useLanguage();
  if (!show) return null;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "10px 16px",
        borderRadius: 12,
        background: "#1c1a0a",
        border: "1px solid #44400a",
        color: "#FCD34D",
        fontSize: 13,
        fontWeight: 700,
        marginBottom: 16,
      }}
    >
      <span style={{ fontSize: 16 }}>📋</span>
      {t("publicMenu.preview")}
    </div>
  );
}

function FranchiseLocationSheet({ locations, currentRestaurantId, brandName, onSelect, onClose, accent }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${brandName} locations`}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 300,
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
      }}
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.65)" }}
      />

      {/* Panel */}
      <div
        style={{
          position: "relative",
          background: "#111816",
          borderRadius: "20px 20px 0 0",
          border: "1px solid rgba(255,255,255,0.08)",
          borderBottom: "none",
          maxHeight: "55vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Handle */}
        <div style={{ display: "flex", justifyContent: "center", paddingTop: 8, paddingBottom: 2, flexShrink: 0 }}>
          <div style={{ width: 32, height: 3, borderRadius: 999, background: "rgba(255,255,255,0.15)" }} />
        </div>

        {/* Header */}
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "6px 16px 10px",
          flexShrink: 0,
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#FFFFFF" }}>
            {brandName}
            <span style={{ marginLeft: 6, fontSize: 12, fontWeight: 500, color: "rgba(255,255,255,0.4)" }}>
              · {locations.length} locations
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close locations"
            style={{
              background: "rgba(255,255,255,0.07)",
              border: "none",
              borderRadius: 999,
              width: 24,
              height: 24,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "rgba(255,255,255,0.5)",
              fontSize: 14,
              lineHeight: 1,
            }}
          >
            ×
          </button>
        </div>

        {/* Location list */}
        <div style={{ overflowY: "auto", padding: "4px 0 16px" }}>
          {locations.map((loc, idx) => {
            const isCurrent = Number(loc.restaurant_id) === Number(currentRestaurantId);
            const name = asStr(loc.restaurant_name || loc.label).trim();
            const addressLine = asStr(loc.address_line || loc.address_line1 || loc.address).trim();
            const cityState = [asStr(loc.city).trim(), asStr(loc.state).trim()].filter(Boolean).join(", ");
            const secondaryLine = addressLine || cityState || null;
            const distanceMiles =
              loc.distance_miles != null && Number.isFinite(Number(loc.distance_miles))
                ? Number(loc.distance_miles)
                : null; // Number(null) is 0 — a missing distance must not render as "< 0.1 mi"

            return (
              <button
                key={loc.restaurant_id ?? idx}
                type="button"
                onClick={() => !isCurrent && onSelect(loc)}
                disabled={isCurrent}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "9px 16px",
                  background: isCurrent ? "rgba(255,255,255,0.04)" : "transparent",
                  border: "none",
                  borderBottom: "1px solid rgba(255,255,255,0.05)",
                  cursor: isCurrent ? "default" : "pointer",
                  textAlign: "left",
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 13,
                    fontWeight: isCurrent ? 700 : 600,
                    color: isCurrent ? accent : "#FFFFFF",
                    lineHeight: 1.3,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}>
                    {name}
                    {isCurrent ? (
                      <span style={{ marginLeft: 7, fontSize: 10, fontWeight: 700, color: accent, opacity: 0.8 }}>
                        current
                      </span>
                    ) : null}
                  </div>
                  {secondaryLine ? (
                    <div style={{
                      fontSize: 11,
                      color: "rgba(255,255,255,0.38)",
                      marginTop: 1,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}>
                      {secondaryLine}
                    </div>
                  ) : null}
                </div>
                <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 6 }}>
                  {distanceMiles != null ? (
                    <span style={{ fontSize: 11, color: "rgba(255,255,255,0.32)", fontWeight: 500 }}>
                      {distanceMiles < 0.1 ? "< 0.1 mi" : `${distanceMiles.toFixed(1)} mi`}
                    </span>
                  ) : null}
                  {!isCurrent ? (
                    <span style={{ fontSize: 14, color: "rgba(255,255,255,0.25)" }}>›</span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function FranchiseBanner({ group, currentRestaurantId, onSelectLocation, brand, selectedLocation = null }) {
  const accent = brand?.accent ?? "#22C55E";
  const [sheetOpen, setSheetOpen] = useState(false);
  const locations = (Array.isArray(group?.locations) ? group.locations : []).filter(
    (loc) => loc?.is_displayable !== false && loc?.restaurant_id
  );
  const currentIndex = locations.findIndex((loc) => Number(loc.restaurant_id) === Number(currentRestaurantId));
  const fallbackIndex = Number.isFinite(Number(group?.current_index)) ? Number(group.current_index) : 0;
  const resolvedIndex = currentIndex >= 0 ? currentIndex : fallbackIndex;
  const currentLocation = locations[resolvedIndex] || group?.current_location || null;
  const brandName = asStr(group?.brand_name || currentLocation?.restaurant_name).trim();

  if (locations.length <= 1 || !currentLocation) return null;

  // Address is already rendered by the menu template header. Keep this slot as a
  // left-aligned locations control only — a side-by-side "Closest location" label
  // used hard-coded light text and pushed the link off the address column on light menus.
  const selectedLocationLabel = selectedLocation
    ? [
        asStr(selectedLocation.address_line1).trim(),
        [asStr(selectedLocation.city).trim(), asStr(selectedLocation.state).trim()].filter(Boolean).join(", "),
      ].filter(Boolean).join(" · ")
    : "";

  return (
    <>
      <div style={{ marginTop: 6, textAlign: "left" }}>
        {selectedLocationLabel ? (
          <div data-testid="franchise-selected-location" style={{ fontSize: 12, opacity: 0.8, marginBottom: 2 }}>
            Menu for location: {selectedLocationLabel}
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            margin: 0,
            cursor: "pointer",
            fontSize: 12,
            color: accent,
            fontWeight: 600,
            textDecoration: "underline",
            textUnderlineOffset: 2,
            display: "block",
            textAlign: "left",
          }}
        >
          See all {locations.length} locations →
        </button>
      </div>

      {sheetOpen ? (
        <FranchiseLocationSheet
          locations={locations}
          currentRestaurantId={currentRestaurantId}
          brandName={brandName}
          accent={accent}
          onSelect={(loc) => {
            setSheetOpen(false);
            onSelectLocation(loc.restaurant_id, loc.slug);
          }}
          onClose={() => setSheetOpen(false)}
        />
      ) : null}
    </>
  );
}

/* ---- Filter chip ---- */


/* ---- Badge ---- */

function Badge({ label, bg, color, border }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        height: 18,
        padding: "0 7px",
        borderRadius: 999,
        fontSize: 10,
        fontWeight: 800,
        letterSpacing: 0.3,
        background: bg,
        color: color,
        border: border || "none",
        whiteSpace: "nowrap",
        flexShrink: 0,
      }}
    >
      {label}
    </span>
  );
}

function getItemPriceCents(item) {
  return getConsumerDisplayPrice(item) ?? 0;
}

function isItemOrderable(item) {
  return getItemPriceCents(item) > 0;
}

/* ---- Item Detail Sheet ---- */

function ItemDetailSheet({
  sheetData,
  activeCartItems,
  onClose,
  onAddSimple,
  onOpenModifiers,
  onUpdateQuantity,
  onRemoveItem,
  t,
  brand,
  navigate,
}) {
  const accent = brand?.accent ?? "#22C55E";
  const accentStrong = brand?.accentStrong ?? "#16A34A";
  const onAccent = brand?.onAccent ?? "#0B0F0C";
  const softBg = brand?.accentSoftBg ?? "rgba(34,197,94,0.12)";
  const softBorder = brand?.accentBorder ?? "1px solid rgba(34,197,94,0.3)";
  const primaryGradient = `linear-gradient(180deg, ${accent} 0%, ${accentStrong} 100%)`;
  const { item, name, desc, price, hasDeal, indulgencePresentation, canNavigate } = sheetData;
  const itemPhotoUrl = getMenuItemImageUrl(item);
  const nutritionChip = item?.chips?.nutrition_chip || null;
  const hasItemInsightsContent = !!(
    itemHasInsightsData(item) ||
    (
      nutritionChip &&
      (
        nutritionChip.calories_kcal != null ||
        nutritionChip.protein_g != null ||
        nutritionChip.fat_g != null ||
        nutritionChip.sodium_mg != null ||
        nutritionChip.sugar_g != null ||
        (Array.isArray(nutritionChip.allergens) && nutritionChip.allergens.length > 0) ||
        String(nutritionChip.allergen_alert || "").trim()
      )
    )
  );
  const hasRequiredOptions = itemHasRequiredModifiers(item);
  const canAddToOrder = isItemOrderable(item);
  const cartState = getCartItemState(activeCartItems, item?.menu_item_id);
  const hasSelected = hasRequiredOptions ? cartState.totalQuantity > 0 : cartState.simpleQuantity > 0;
  const selectedQty = hasRequiredOptions ? cartState.totalQuantity : cartState.simpleQuantity;

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  return (
    <>
      <div
        onClick={onClose}
        style={{
          position: "fixed", inset: 0,
          background: "rgba(0,0,0,0.38)",
          zIndex: 500,
        }}
      />
      <div
        style={{
          position: "fixed", bottom: 0, left: 0, right: 0,
          background: "#121A14",
          borderRadius: "24px 24px 0 0",
          zIndex: 501,
          maxHeight: "88vh",
          overflowY: "auto",
          boxShadow: "0 -8px 40px rgba(0,0,0,0.16)",
        }}
      >
        {/* drag handle */}
        <div style={{ paddingTop: 14, paddingBottom: 6, display: "flex", justifyContent: "center" }}>
          <div style={{ width: 36, height: 4, borderRadius: 2, background: "#374151" }} />
        </div>

        <div style={{ padding: "4px 20px 96px" }}>

          {itemPhotoUrl ? (
            <div
              style={{
                marginBottom: 14,
                width: "100%",
                maxHeight: 220,
                aspectRatio: "4 / 3",
                borderRadius: 16,
                overflow: "hidden",
                border: "1px solid rgba(255,255,255,0.08)",
                background: "#0f1720",
              }}
            >
              <img
                src={itemPhotoUrl}
                alt={`${name || "Dish"} photo`}
                style={DISH_PHOTO_COVER_IMG_STYLE}
              />
            </div>
          ) : null}

          {/* Name + badges */}
          <div style={{ marginBottom: 6 }}>
            <div style={{ fontSize: 21, fontWeight: 900, color: "#FFFFFF", lineHeight: 1.2 }}>{name}</div>
            {(hasDeal || item?.is_vegan || item?.is_gluten_free) && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                {hasDeal && <Badge label={t("common.deals", "Deal")} bg={softBg} color={accent} border={softBorder} />}
                {item?.is_vegan && <Badge label={t("diet.vegan", "Vegan")} bg={softBg} color={accent} border={softBorder} />}
                {item?.is_gluten_free && <Badge label="GF" bg="#1c1a0a" color="#FCD34D" border="1px solid #44400a" />}
              </div>
            )}
            {item?.menu_item_id && <TasteIndexBadge menuItemId={item.menu_item_id} accent={accent} />}
          </div>

          {/* Price */}
          {price ? (
            <div style={{ fontSize: 22, fontWeight: 900, color: accent, marginBottom: 14 }}>{price}</div>
          ) : null}

          {/* Description */}
          {desc ? (
            <div style={{ fontSize: 14, color: "#9CA3AF", lineHeight: 1.65, marginBottom: 16 }}>{desc}</div>
          ) : null}

          {hasItemInsightsContent ? (
            <div style={{ marginBottom: 16 }}>
              <MenuItemInsightsPanel
                item={item}
                colors={{
                  panel2: "#141418",
                  border: "rgba(255,255,255,0.08)",
                  text: "rgba(255,255,255,0.92)",
                  subtext: "rgba(255,255,255,0.65)",
                  chipBg: "rgba(255,255,255,0.06)",
                }}
              />
            </div>
          ) : null}

          {/* Indulgence */}
          {indulgencePresentation ? <IndulgenceInline presentation={indulgencePresentation} /> : null}

          {/* Full detail page link */}
          {canNavigate && navigate ? (
            <button
              type="button"
              onClick={() => { onClose(); navigate(`/menu-items/${item.menu_item_id}?from=menu`); }}
              style={{
                display: "block",
                width: "100%",
                marginTop: 16,
                padding: "10px 0",
                background: "transparent",
                border: "none",
                color: "rgba(34,197,94,0.75)",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                textAlign: "center",
                letterSpacing: "0.01em",
              }}
            >
              View full item details →
            </button>
          ) : null}

          {/* Add to order / quantity controls */}
          <div style={{ marginTop: 22 }}>
            {!canAddToOrder ? null : hasRequiredOptions ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => { onOpenModifiers(item, name, desc); onClose(); }}
                  style={{
                    width: "100%",
                    border: "none",
                    borderRadius: 14,
                    background: primaryGradient,
                    color: onAccent,
                    padding: "14px 20px",
                    fontSize: 15,
                    fontWeight: 900,
                    cursor: "pointer",
                  }}
                >
                  {hasSelected ? "Add another customized item" : "Customize to add"}
                </button>
                {hasSelected ? (
                  <div style={{ textAlign: "center", fontSize: 13, fontWeight: 700, color: accentStrong }}>
                    {`${selectedQty} ${selectedQty === 1 ? "custom item" : "custom items"} in order`}
                  </div>
                ) : null}
              </div>
            ) : hasSelected ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 0 }}>
                <button
                  type="button"
                  aria-label={`Decrease quantity for ${name}`}
                  onClick={() => {
                    const next = selectedQty - 1;
                    if (next <= 0) { onRemoveItem(cartState.simpleLine?.lineId); onClose(); }
                    else onUpdateQuantity(cartState.simpleLine?.lineId, next);
                  }}
                  style={{
                    width: 44, height: 44, borderRadius: 999,
                    border: "1px solid #1F2937",
                    background: "#1A2419", color: "#9CA3AF",
                    fontSize: 20, fontWeight: 900, cursor: "pointer",
                  }}
                >
                  −
                </button>
                <span aria-live="polite" style={{
                  minWidth: 48, textAlign: "center",
                  fontSize: 18, fontWeight: 900, color: "#FFFFFF",
                }}>
                  {selectedQty}
                </span>
                <button
                  type="button"
                  aria-label={`Increase quantity for ${name}`}
                  onClick={() => onUpdateQuantity(cartState.simpleLine?.lineId, selectedQty + 1)}
                  style={{
                    width: 44, height: 44, borderRadius: 999,
                    border: "none",
                    background: accent, color: onAccent,
                    fontSize: 20, fontWeight: 900, cursor: "pointer",
                  }}
                >
                  +
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => { onAddSimple(item, name, desc); onClose(); }}
                style={{
                  width: "100%",
                  border: "none",
                  borderRadius: 14,
                  background: primaryGradient,
                  color: onAccent,
                  padding: "14px 20px",
                  fontSize: 15,
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                Add to order
              </button>
            )}
          </div>


        </div>
      </div>
    </>
  );
}

/* ---- Added-to-order confirmation toast ---- */

function AddedConfirmation({ name, onRemove, setConfirmation, brand }) {
  const accent = brand?.accent ?? "#22C55E";
  const accentBorder = brand?.accentBorder ?? "rgba(34,197,94,0.24)";
  useEffect(() => {
    const timer = setTimeout(() => setConfirmation(null), 2500);
    return () => clearTimeout(timer);
  }, [setConfirmation]);

  return (
    <div
      style={{
        position: "fixed",
        bottom: 88,
        left: "50%",
        transform: "translateX(-50%)",
        background: "#121A14",
        borderRadius: 14,
        padding: "11px 16px",
        boxShadow: "0 4px 24px rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        gap: 10,
        zIndex: 600,
        maxWidth: 360,
        width: "calc(100% - 32px)",
        border: `1px solid ${accentBorder}`,
      }}
    >
      <span style={{ color: accent, fontSize: 18, lineHeight: 1 }}>✓</span>
      <span style={{ fontSize: 14, fontWeight: 700, color: "#FFFFFF", flex: 1 }}>
        {name ? `${name} added` : "Added to order"}
      </span>
      <button
        type="button"
        onClick={onRemove}
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          fontSize: 13,
          fontWeight: 700,
          color: "#667085",
          padding: "4px 0",
          textDecoration: "underline",
          whiteSpace: "nowrap",
        }}
      >
        Remove
      </button>
    </div>
  );
}

/* ---- Main component ---- */

export default function PublicMenuPage() {
  const trackedRestaurantViewRef = useRef(new Set());
  const { language, t } = useLanguage();
  const location = useLocation();
  const isMenuTemplatePreview = location.pathname === "/menu-template-preview";
  const {
    id,
    slugOrId,
    restaurantSlug: routeRestaurantSlug,
    state: routeStateParam,
    city: routeCityParam,
  } = useParams();
  const navigate = useNavigate();
  // Templates navigate straight to /menu-items/:id for some items — that open is a menu_item_click too.
  const navigateWithItemTracking = useCallback((to, options) => {
    const match = typeof to === "string" ? to.match(/^\/menu-items\/([^/?#]+)/) : null;
    const route = match ? parseMenuItemRouteId(match[1]) : null;
    if (route?.kind === "ck") trackEngagement("menu_item_click", { menu_item_id: route.numericId, subtype: "detail_page" });
    return navigate(to, options);
  }, [navigate]);
  const routeRestaurantParam = asStr(routeRestaurantSlug || slugOrId || id).trim();
  const numericRouteRestaurantId = asFiniteNumber(routeRestaurantParam);
  const {
    addMenuItem,
    restaurant: cartRestaurantState,
    items: cartItems,
    itemCount,
    subtotalCents,
    updateQuantity,
    removeItem,
  } = useOrderCart();
  const isMobile = useIsMobile();
  const { foodsToAvoid = [] } = useConsumer();
  const {
    dietPrefs,
    enabledAllergenKeys,
    hasSavedPreferences,
    dietPreferenceActive,
    allergenPreferenceActive,
  } = useSavedMenuPreferences();
  const [applySavedPreferences, setApplySavedPreferences] = useCatalogDietaryPreferencesSession(
    dietPreferenceActive
  );
  const dietaryFilterActive = applySavedPreferences && dietPreferenceActive;
  const allergenFilterActive = allergenPreferenceActive;
  const filtersActive = dietaryFilterActive || allergenFilterActive;
  const preferenceBannerVisible = hasSavedPreferences;
  const { isFirstMenuView } = useMenuPreferenceBannerSession(preferenceBannerVisible);
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated: isOperatorAuthenticated, restaurants: operatorRestaurants = [] } = useOperator();
  const designEditRequested = searchParams.get("designEdit") === "1";
  const fromCluster = hasClusterReturnContext(searchParams);
  const clusterReturnTo = resolveReturnTarget(searchParams);
  const clusterBackLabel = fromCluster
    ? `Back to ${resolveReturnLabel(searchParams)}`
    : null;
  const [modifierItem, setModifierItem] = useState(null);
  const [modifierInitialInstructions, setModifierInitialInstructions] = useState("");
  const [smartSheetItem, setSmartSheetItem] = useState(null);
  const [itemSheet, setItemSheetState] = useState(null);
  // Engagement analytics: opening an item's details sheet = one menu_item_click.
  const setItemSheet = useCallback((next) => {
    // Only numeric menu_items ids are trackable; franchise canonical (cmi:) items are not menu_items rows.
    const route = next && typeof next === "object" ? parseMenuItemRouteId(getNormalizedMenuItemId(next.item)) : null;
    const itemId = route?.kind === "ck" ? route.numericId : null;
    if (itemId != null) {
      trackEngagement("menu_item_click", {
        menu_item_id: itemId,
        subtype: "details_sheet",
        label: next.name || next.item?.name || null,
      });
    }
    setItemSheetState(next);
  }, []);
  const [addedConfirmation, setAddedConfirmation] = useState(null);
  // "Your cart (N)" popover after adding from the item sheet: { lineId, photoUrl }.
  const [cartPopover, setCartPopover] = useState(null);
  const [hoveredItemId, setHoveredItemId] = useState(null);
  // Multi-menu tab state
  const [selectedMenuId, setSelectedMenuId] = useState(null);
  // tabSections stores { menuId, sections } — separate from selectedMenuId so current content
  // stays visible during a background fetch for a new tab (never blank on switch).
  const [tabSections, setTabSections] = useState(null);
  const [tabLoading, setTabLoading] = useState(false);
  const [tabError, setTabError] = useState(null);
  const userSelectedTabRef = useRef(false);
  // Owner tabs inside one menu (e.g. Food / Drinks): position in data.section_tabs.
  const [activeSectionTab, setActiveSectionTab] = useState(0);
  const [resolvedRouteState, setResolvedRouteState] = useState({
    status: "loading",
    restaurantId: "",
    error: null,
  });

  const [pageState, setPageState] = useState(() => ({
    status: location.pathname === "/menu-template-preview" ? "ok" : "loading",
    data: location.pathname === "/menu-template-preview" ? MENU_TEMPLATE_PREVIEW_SAMPLE : null,
    error: null,
  }));

  const proximityLat = asFiniteNumber(searchParams.get("lat"));
  const proximityLng = asFiniteNumber(searchParams.get("lng"));
  // Franchise brand profile: ?location=<store id> selects the physical location. The
  // page keeps the brand header (corporate address); the store only supplies its menu
  // differences and centres the location picker.
  const selectedLocationId = asFiniteNumber(searchParams.get("location"));
  // An explicit location must not be swapped for another same-chain store by market.
  const contextCity  = selectedLocationId != null ? null : searchParams.get("city")  || null;
  const contextState = selectedLocationId != null ? null : searchParams.get("state") || null;

  useEffect(() => {
    let cancelled = false;

    if (isMenuTemplatePreview) {
      return undefined;
    }

    if (numericRouteRestaurantId != null) {
      return undefined;
    }

    async function resolveRouteRestaurant() {
      try {
        setResolvedRouteState({ status: "loading", restaurantId: "", error: null });

        const res = await fetch(
          `${API}/public/restaurants/${encodeURIComponent(routeRestaurantParam)}${
            routeRestaurantSlug && routeStateParam && routeCityParam
              ? `?${new URLSearchParams({ route_state: routeStateParam, route_city: routeCityParam }).toString()}`
              : ""
          }`,
          { credentials: "include" }
        );
        const json = await res.json().catch(() => null);

        if (cancelled) return;

        const resolvedRestaurantId = asFiniteNumber(
          json?.id ||
          json?.restaurant_id ||
          json?.restaurant?.id ||
          json?.restaurant?.restaurant_id
        );
        if (!res.ok || resolvedRestaurantId == null) {
          const msg = toConsumerErrorMessage(
            json?.detail || json?.error || "We couldn't resolve this menu link.",
            "We couldn't resolve this menu link right now."
          );
          setResolvedRouteState({
            status: "error",
            restaurantId: "",
            error: msg,
          });
          setPageState({ status: "error", data: null, error: msg });
          return;
        }

        setResolvedRouteState({
          status: "ok",
          restaurantId: String(resolvedRestaurantId),
          error: null,
        });
      } catch (error) {
        if (cancelled) return;
        const msg = toConsumerErrorMessage(
          error,
          "We couldn't resolve this menu link right now."
        );
        setResolvedRouteState({
          status: "error",
          restaurantId: "",
          error: msg,
        });
        setPageState({ status: "error", data: null, error: msg });
      }
    }

    if (!routeRestaurantParam) return undefined;

    resolveRouteRestaurant();
    return () => { cancelled = true; };
  }, [numericRouteRestaurantId, routeRestaurantParam, routeRestaurantSlug, routeStateParam, routeCityParam, isMenuTemplatePreview]);

  const routeState = useMemo(() => {
    if (isMenuTemplatePreview) {
      return { status: "ok", restaurantId: "0", error: null };
    }
    if (!routeRestaurantParam) {
      return {
        status: "error",
        restaurantId: "",
        error: "Missing restaurant identifier.",
      };
    }
    if (numericRouteRestaurantId != null) {
      return {
        status: "ok",
        restaurantId: String(numericRouteRestaurantId),
        error: null,
      };
    }
    return resolvedRouteState;
  }, [
    isMenuTemplatePreview,
    routeRestaurantParam,
    numericRouteRestaurantId,
    resolvedRouteState,
  ]);


  const apiUrl = useMemo(() => {
    const rid = encodeURIComponent(asStr(routeState.restaurantId).trim());
    const params = new URLSearchParams();
    if (selectedLocationId != null) params.set("franchise_location", String(selectedLocationId));
    if (proximityLat != null && proximityLng != null) {
      params.set("lat", String(proximityLat));
      params.set("lng", String(proximityLng));
    }
    if (contextCity)  params.set("city",  contextCity);
    if (contextState) params.set("state", contextState);
    if (language && language !== "en") params.set("lang", language);
    appendSavedMenuPreferenceQueryParams(params, {
      applyDietaryPreferences: dietaryFilterActive,
      dietPrefs,
      enabledAllergenKeys,
    });
    const qs = params.toString();
    return `${API}/public/restaurants/${rid}/menu${qs ? `?${qs}` : ""}`;
  }, [
    routeState.restaurantId,
    selectedLocationId,
    proximityLat,
    proximityLng,
    contextCity,
    contextState,
    language,
    dietaryFilterActive,
    dietPrefs,
    enabledAllergenKeys,
  ]);

  useEffect(() => {
    if (isMenuTemplatePreview) return;
    if (proximityLat != null && proximityLng != null) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;

    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled) return;
        const lat = Number(position.coords?.latitude);
        const lng = Number(position.coords?.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("lat", String(lat));
          next.set("lng", String(lng));
          return next;
        }, { replace: true });
      },
      () => {},
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
    );

    return () => { cancelled = true; };
  }, [proximityLat, proximityLng, setSearchParams, isMenuTemplatePreview]);

  useEffect(() => {
    let cancelled = false;

    if (isMenuTemplatePreview) return undefined;

    if (routeState.status !== "ok" || !routeState.restaurantId) return undefined;

    async function run() {
      try {
        setPageState({ status: "loading", data: null, error: null });

        const res = await fetch(apiUrl);
        const json = await res.json().catch(() => null);

        if (cancelled) return;

        if (!res.ok || !json || json.ok !== true) {
          const msg = toConsumerErrorMessage(
            json?.detail || json?.error || `Request failed (${res.status})`,
            "We couldn't load this menu right now. Please try again in a moment."
          );
          setPageState({ status: "error", data: null, error: msg });
          return;
        }

        setPageState({ status: "ok", data: json, error: null });
      } catch (e) {
        if (cancelled) return;
        setPageState({
          status: "error",
          data: null,
          error: toConsumerErrorMessage(
            e,
            "We couldn't load this menu right now. Please try again in a moment."
          ),
        });
      }
    }

    run();
    return () => { cancelled = true; };
  }, [apiUrl, routeState.restaurantId, routeState.status, isMenuTemplatePreview]);

  // Set default selected menu from initial API response.
  // Only fires on first load; once the user manually picks a tab, userSelectedTabRef
  // blocks this effect from overriding their choice.
  useEffect(() => {
    const d = pageState.data;
    if (d?.selected_menu_id && !userSelectedTabRef.current) {
      setSelectedMenuId(d.selected_menu_id);
    }
  }, [pageState.data]);

  // Tab switch handler — never blanks the currently visible menu.
  // Highlights new tab immediately, fetches sections in background, swaps atomically on success.
  // On fetch failure or empty response, reverts tab highlight and shows a non-blocking message.
  const handleSelectMenu = useCallback(async (menuId) => {
    if (menuId === selectedMenuId) return;
    const prevMenuId = selectedMenuId;
    userSelectedTabRef.current = true;
    setSelectedMenuId(menuId);
    setTabError(null);
    setTabLoading(true);
    try {
      const rid = encodeURIComponent(asStr(routeState.restaurantId).trim());
      const params = new URLSearchParams();
      params.set("menu", String(menuId));
      if (selectedLocationId != null) params.set("franchise_location", String(selectedLocationId));
      appendSavedMenuPreferenceQueryParams(params, {
        applyDietaryPreferences: dietaryFilterActive,
        dietPrefs,
        enabledAllergenKeys,
      });
      const res = await fetch(`${API}/public/restaurants/${rid}/menu?${params.toString()}`);
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        const newSections = normalizeSections(json);
        if (newSections.length > 0) {
          setTabSections({ menuId, sections: newSections });
        } else {
          // Zero sections: preserve prior visible menu; show lightweight non-blocking message.
          setSelectedMenuId(prevMenuId);
          setTabError("Unable to load menu section.");
        }
      } else {
        setSelectedMenuId(prevMenuId);
        setTabError("Unable to load menu section.");
      }
    } catch {
      setSelectedMenuId(prevMenuId);
      setTabError("Unable to load menu section.");
    } finally {
      setTabLoading(false);
    }
  }, [selectedMenuId, routeState.restaurantId, dietaryFilterActive, dietPrefs, enabledAllergenKeys]);

  const dealMap = useMemo(() => {
    const m = new Map();
    for (const d of pageState.data?.deal_items || []) {
      const key = d.menu_item_id ?? d.id;
      if (key == null) continue;
      m.set(key, d);
      const numericKey = Number(key);
      if (Number.isFinite(numericKey)) m.set(numericKey, d);
    }
    return m;
  }, [pageState.data]);

  useEffect(() => {
    if (routeState.status !== "ok" || pageState.status !== "ok" || !pageState.data) {
      return undefined;
    }

    const liveData = pageState.data;
    const liveRestaurantName =
      getLocalizedField(liveData, "restaurant_name", language) ||
      getLocalizedField(liveData, "name", language) ||
      asStr(liveData?.restaurant_name || liveData?.name || `Restaurant ${routeState.restaurantId}`).trim();
    const liveRestaurantId = liveData?.restaurant_id || routeState.restaurantId;
    const liveShareData = buildMenuShareMetadata({
      restaurantName: liveRestaurantName,
      restaurantSlug: liveData?.slug,
      restaurantId: liveRestaurantId,
      city: liveData?.city,
      state: liveData?.state,
      logoUrl: liveData?.logo_url,
    });

    return applyDocumentSocialMetadata({
      title: liveShareData.title,
      description: liveShareData.description || liveShareData.text,
      url: liveShareData.url,
      image: liveShareData.image,
    });
  }, [language, pageState.data, pageState.status, routeState.restaurantId, routeState.status]);

  const data = pageState.status === "ok" ? pageState.data : null;
  const stylePreviewParam = searchParams.get("menuStyle") || searchParams.get("previewStyle");
  const [heroOverrideUrl, setHeroOverrideUrl] = useState(undefined);
  const [itemPhotoOverrides, setItemPhotoOverrides] = useState({});
  const [sectionPhotoOverrides, setSectionPhotoOverrides] = useState({});
  const operatorOwnsRestaurant = useMemo(() => {
    if (!isOperatorAuthenticated || !data?.restaurant_id) return false;
    const rid = Number(data.restaurant_id);
    return operatorRestaurants.some((r) => Number(r.id) === rid);
  }, [isOperatorAuthenticated, operatorRestaurants, data?.restaurant_id]);
  const designEditEnabled = designEditRequested && operatorOwnsRestaurant;

  const presentationData = useMemo(() => {
    if (!data) return null;
    let next = stylePreviewParam ? enrichMenuPayloadWithStyleStockPhotos(data, stylePreviewParam) : data;
    if (heroOverrideUrl !== undefined) {
      next = { ...next, hero_image_url: heroOverrideUrl };
    }
    if (Object.keys(itemPhotoOverrides).length > 0) {
      next = {
        ...next,
        sections: (next.sections || []).map((section) => ({
          ...section,
          items: (section.items || []).map((item) => {
            const key = String(item?.menu_item_id ?? item?.id ?? "");
            const override = itemPhotoOverrides[key];
            if (!override) return item;
            return {
              ...item,
              image_url: override.imageUrl,
              photo_url: override.imageUrl,
              photo_id: override.photoId ?? null,
              public_menu_item_id: override.publicMenuItemId ?? item.public_menu_item_id,
            };
          }),
        })),
      };
    }
    if (Object.keys(sectionPhotoOverrides).length > 0) {
      next = {
        ...next,
        sections: (next.sections || []).map((section, sIdx) => {
          const slotKey = sectionPhotoSlotKey(section, sIdx);
          const override = sectionPhotoOverrides[slotKey];
          if (!override || override.imageUrl == null || override.imageUrl === "") return section;
          return {
            ...section,
            image_url: override.imageUrl,
            photo_url: override.imageUrl,
          };
        }),
      };
    }
    return next;
  }, [data, stylePreviewParam, heroOverrideUrl, itemPhotoOverrides, sectionPhotoOverrides]);

  const designHeroIsStock = Boolean(
    stylePreviewParam &&
      presentationData?.hero_image_url &&
      presentationData.hero_image_url !== data?.hero_image_url
  );

  const designSectionIsStock = useMemo(() => {
    if (!stylePreviewParam || !presentationData?.sections?.length) return {};
    const stockBySlot = {};
    (presentationData.sections || []).forEach((section, sIdx) => {
      const slotKey = sectionPhotoSlotKey(section, sIdx);
      const currentUrl =
        section?.image_url || section?.photo_url || section?.section_image_url || "";
      if (!currentUrl) return;
      const liveSection = (data?.sections || [])[sIdx];
      const liveUrl =
        liveSection?.image_url ||
        liveSection?.photo_url ||
        liveSection?.section_image_url ||
        "";
      if (currentUrl && currentUrl !== liveUrl) stockBySlot[slotKey] = true;
    });
    return stockBySlot;
  }, [stylePreviewParam, presentationData?.sections, data?.sections]);

  const designPhotoEdit = useMenuDesignPhotoEditController({
    enabled: designEditEnabled,
    restaurantId: data?.restaurant_id || null,
    menuStyle: stylePreviewParam || data?.menu_style || "v1",
    onHeroUrlChange: (url) => setHeroOverrideUrl(url),
    onItemPhotoChange: ({ menuItemId, publicMenuItemId, imageUrl, photoId }) => {
      const key = String(menuItemId ?? "");
      if (!key) return;
      setItemPhotoOverrides((prev) => ({
        ...prev,
        [key]: { imageUrl, photoId, publicMenuItemId },
      }));
    },
    onSectionPhotoChange: ({ slotKey, imageUrl, clear }) => {
      const key = String(slotKey || "");
      if (!key) return;
      setSectionPhotoOverrides((prev) => {
        if (clear) {
          const next = { ...prev };
          delete next[key];
          return next;
        }
        return {
          ...prev,
          [key]: { imageUrl },
        };
      });
    },
  });
  const previewBackgroundStyle = readPreviewBackgroundStyleOverride(searchParams);
  const previewPrimaryColor = readPreviewColorOverride(searchParams, "primaryColor");
  const previewAccentColor = readPreviewColorOverride(searchParams, "accentColor");
  const displaySettingsSource = {
    ...(data?.display_settings || data || {}),
    ...(previewBackgroundStyle ? { background_style: previewBackgroundStyle } : {}),
    ...(previewPrimaryColor
      ? { primary_color: previewPrimaryColor, accent_color: previewAccentColor || previewPrimaryColor }
      : {}),
    ...(previewAccentColor && !previewPrimaryColor ? { accent_color: previewAccentColor } : {}),
  };
  const menuThemeSettingsBase = normalizeMenuThemeSettings(displaySettingsSource);
  const menuThemeSettings = stylePreviewParam
    ? stylePreviewImageThemeOverrides(menuThemeSettingsBase)
    : menuThemeSettingsBase;
  const restaurantName = data
    ? getLocalizedField(data, "restaurant_name", language) ||
      getLocalizedField(data, "name", language) ||
      asStr(data?.restaurant_name || data?.name || `Restaurant ${id}`).trim()
    : "";
  // When multiple tabs are shown, keep the label in sync with the selected tab.
  // For single-menu restaurants fall back to the API's menu_name/menu_label.
  const _allMenus = Array.isArray(data?.menus) ? data.menus : [];
  const _activeMenu = _allMenus.length > 1 && selectedMenuId != null
    ? (_allMenus.find(m => m.id === selectedMenuId) ?? _allMenus[0])
    : null;
  const menuTypeLabel = asStr(
    (_activeMenu ? (_activeMenu.tab_label || _activeMenu.display_name || _activeMenu.name) : null) ||
    data?.menu_name ||
    data?.menu_label ||
    ""
  ).trim() || null;
  // Clock-based "now serving" label — independent of which tab the user has selected.
  // Only set when a menu with a real day+time schedule is currently active.
  const _scheduledActiveMenu = _allMenus.find(m => {
    const days = Array.isArray(m.schedule_days) ? m.schedule_days : [];
    return !!(m.start_time && m.end_time && days.length > 0 && days.length < 7) && m.is_currently_active === true;
  }) || null;
  const scheduledActiveMenuLabel = _scheduledActiveMenu
    ? asStr(_scheduledActiveMenu.tab_label || _scheduledActiveMenu.display_name || _scheduledActiveMenu.name).trim() || null
    : null;
  const isFoodTruck =
    isFoodTruckCategory(data?.category) ||
    isFoodTruckCategory(data?.restaurant_category) ||
    isFoodTruckCategory(data?.type);
  const restaurantProfileTarget = asStr(data?.slug || data?.restaurant_id || routeState.restaurantId).trim();
  // Canonical /restaurants/{state}/{city}/{slug} when the payload has a location, so the
  // profile link doesn't cost a 301 hop; legacy slug/id route only as a fallback.
  const canonicalProfilePath = isFoodTruck
    ? null
    : canonicalRestaurantPath({ slug: data?.slug, city: data?.city, state: data?.state });
  const restaurantProfileHref = restaurantProfileTarget
    ? {
        pathname:
          canonicalProfilePath ||
          `${isFoodTruck ? "/foodtrucks" : "/restaurants"}/${encodeURIComponent(restaurantProfileTarget)}`,
        search: searchParams.toString() ? `?${searchParams.toString()}` : "",
      }
    : null;
  const {
    addressLine1,
    addressLine2,
    addressLine,
    directionsHref,
    isBrandHq: isBrandHqAddress = false,
  } = resolvePublicMenuAddressDisplay(data, { isFoodTruck });
  // Use tabSections if a menu with a real day+time schedule is currently active.
  // tabSections?.sections may still show a prior menu's content during a background fetch —
  // this is intentional: never blank the display while waiting for a new tab to load.
  const allSections     = tabSections?.sections ?? normalizeSections(presentationData || data);
  // Owner tabs inside one menu — only when the menu-level tab bar is not already showing.
  const basePresentation = data?.menu_presentation || data?.presentation || {};
  const menuLevelTabsShown = basePresentation.tabs_allowed_for_public_view === true && _allMenus.length > 1;
  const sectionTabs = useMemo(
    () =>
      !menuLevelTabsShown && !tabSections && Array.isArray(data?.section_tabs) && data.section_tabs.length > 1
        ? data.section_tabs
        : [],
    [menuLevelTabsShown, tabSections, data?.section_tabs]
  );
  const sectionTabPos = sectionTabs.length ? Math.min(activeSectionTab, sectionTabs.length - 1) : 0;
  const sections = useMemo(() => {
    if (!sectionTabs.length) return allSections;
    const want = sectionTabs[sectionTabPos].index;
    return allSections.filter((s) => (Number.isInteger(s?.tab_index) ? s.tab_index : 0) === want);
  }, [allSections, sectionTabs, sectionTabPos]);
  useEffect(() => {
    setActiveSectionTab(0);
  }, [data?.restaurant_id, data?.selected_menu_id]);
  // A search deep link (?highlightItem=) opens the tab that holds the dish.
  const highlightItemParam = searchParams.get("highlightItem");
  // 2026-12-04 (plan 85): highlightItem leaves the URL once the row is marked, so the box on top keeps its own copy.
  const [pickedDish, setPickedDish] = useState({ page: location.pathname, dish: highlightItemParam, from: searchParams.get("from") });
  if (pickedDish.page !== location.pathname || (highlightItemParam && pickedDish.dish !== highlightItemParam)) {
    setPickedDish({ page: location.pathname, dish: highlightItemParam, from: searchParams.get("from") });
  }
  useEffect(() => {
    if (!highlightItemParam || sectionTabs.length < 2) return;
    const target = String(highlightItemParam);
    const hit = allSections.find((s) =>
      (s?.items || []).some((it) =>
        [it?.id, it?.menu_item_id, it?.canonical_menu_item_id].some((v) => v != null && String(v) === target)
      )
    );
    if (!hit) return;
    const pos = sectionTabs.findIndex((t) => t.index === (Number.isInteger(hit.tab_index) ? hit.tab_index : 0));
    if (pos >= 0) setActiveSectionTab(pos);
  }, [highlightItemParam, sectionTabs, allSections]);
  const dietLabels = useMemo(() => buildDietPreferenceLabels(dietPrefs), [dietPrefs]);
  const allergenLabels = useMemo(
    () => buildAllergenPreferenceLabels(enabledAllergenKeys),
    [enabledAllergenKeys]
  );
  const displaySections = useMemo(
    () =>
      getMenuDisplaySectionsWithPreferences(sections, {
        applyDietaryPreferences: dietaryFilterActive,
        dietPrefs,
        enabledAllergenKeys,
      }),
    [sections, dietaryFilterActive, dietPrefs, enabledAllergenKeys]
  );
  const totalMenuItemCount = useMemo(() => countMenuDisplayItems(allSections), [allSections]);
  const displayableItemCount = displaySections.reduce(
    (count, sec) => count + (Array.isArray(sec?.items) ? sec.items.length : 0),
    0
  );

  useMenuItemHighlight({
    highlightMenuItemId: searchParams.get("highlightItem"),
    ready: pageState.status === "ok",
    displaySections,
    setSearchParams,
  });

  const isIntakePreview = data?.menu_source === "intake";
  const franchiseGroup  = data?.franchise_group || null;
  const currentRestaurantId = data?.restaurant_id || routeState.restaurantId;
  const addMenuRestaurant = restaurantFromAddMenuContext({
    profile: data,
    restaurantId: currentRestaurantId,
    name: restaurantName,
    city: data?.city,
    state: data?.state,
    address: data?.address_line1 || data?.address,
    // Never force empty preview — public menu payloads often keep menus[].item_count=0
    // while sections already contain the full menu (Northern Cafe class).
    menuPreviewItems: [],
    menuItemCount: totalMenuItemCount,
  });
  const shareData = buildMenuShareMetadata({
    restaurantName,
    restaurantSlug: data?.slug,
    restaurantId: currentRestaurantId,
    city: data?.city,
    state: data?.state,
    logoUrl: data?.logo_url,
  });
  const shareAnalyticsContext = {
    restaurantId: currentRestaurantId,
    restaurantName,
    restaurantSlug: data?.slug || null,
    menuId: currentRestaurantId,
    pageType: "public_menu",
    shareTarget: "menu",
  };
  const shareHeaderValue = { shareData, analyticsContext: shareAnalyticsContext };

  const cartRestaurant = {
    restaurantId: currentRestaurantId,
    restaurantName,
    deliveryEnabled: data?.delivery_enabled === true,
    defaultDeliveryProvider: data?.default_delivery_provider || null,
    activeDeliveryProviders: Array.isArray(data?.active_delivery_providers)
      ? data.active_delivery_providers
      : [],
    availableFulfillmentTypes:
      Array.isArray(data?.available_fulfillment_types) && data.available_fulfillment_types.includes("delivery")
        ? data.available_fulfillment_types
        : ["pickup", "delivery"],
  };
  const hasBasketItems = itemCount > 0;
  const basketMatchesCurrentRestaurant =
    Number(cartRestaurantState?.restaurantId) === Number(cartRestaurant.restaurantId);
  const activeCartItems = basketMatchesCurrentRestaurant ? cartItems || [] : [];

  const appearanceQueryOverride = readMenuAppearanceQueryOverride(searchParams);
  const wallpaperQueryOverride = readMenuWallpaperQueryOverride(searchParams);
  // National chains: menu wears the same brand colors as the brand profile (display-only).
  // Owner looks, ?menuAppearance/?menuWallpaper previews and template previews win.
  const brandMenuTheme =
    isMenuTemplatePreview || appearanceQueryOverride || wallpaperQueryOverride !== undefined
      ? null
      : resolveBrandMenuTheme(data, restaurantName);
  const menuBrand = data ? buildRestaurantMenuBrand({
    ...data,
    accent_color:
      menuThemeSettings.primary_color ||
      menuThemeSettings.accent_color ||
      data?.accent_color ||
      brandMenuTheme?.tokens.accent ||
      null,
    hero_image_url: menuThemeSettings.hero_enabled === false ? null : data?.hero_image_url || null,
    font_preset: data?.font_preset || "default",
  }, restaurantName) : null;
  const resolvedPageBackground = resolveMenuPageBackground(displaySettingsSource, menuBrand);
  const shellTextColor = resolveMenuShellTextColor(displaySettingsSource);

  const appearanceStyleSource =
    searchParams.get("menuStyle") ||
    searchParams.get("previewStyle") ||
    data?.menu_style ||
    "v1";
  const applyMenuAppearance = shouldApplyMenuAppearance(appearanceStyleSource);
  const effectiveMenuAppearance = applyMenuAppearance
    ? appearanceQueryOverride ||
      (isValidMenuAppearanceKey(data?.effective_menu_appearance)
        ? String(data.effective_menu_appearance).trim()
        : null) ||
      resolveEffectiveMenuAppearance({
        menu_appearance_key: data?.menu_appearance_key,
        category: data?.category,
        cuisine: data?.cuisine,
      })
    : null;
  const effectiveMenuWallpaper = applyMenuAppearance
    ? wallpaperQueryOverride !== undefined
      ? wallpaperQueryOverride
      : data?.menu_wallpaper_key == null || data?.menu_wallpaper_key === ""
        ? null
        : String(data.menu_wallpaper_key).trim()
    : null;
  const appearanceTokens = applyMenuAppearance
    ? brandMenuTheme?.tokens || getMenuAppearanceTokens(effectiveMenuAppearance)
    : null;
  const stickyBarBackground = applyMenuAppearance
    ? appearanceTokens.pageBackground
    : resolvedPageBackground;
  const pageShellStyle = applyMenuAppearance
    ? {
        minHeight: "100vh",
        ...(brandMenuTheme
          ? buildBrandMenuRootStyle(brandMenuTheme.tokens)
          : buildMenuChromeRootStyle(
              effectiveMenuAppearance,
              effectiveMenuWallpaper,
              data?.resolved_menu_wallpaper || null
            )),
      }
    : {
        minHeight: "100vh",
        background: resolvedPageBackground,
      };
  const effectiveShellTextColor = applyMenuAppearance
    ? appearanceTokens.onPage || appearanceTokens.ink || "#101828"
    : shellTextColor;

  useEffect(() => {
    if (pageState.status !== "ok" || !data?.restaurant_id) return;
    const key = String(data.restaurant_id);
    if (trackedRestaurantViewRef.current.has(key)) return;
    trackedRestaurantViewRef.current.add(key);
    trackRestaurantView({
      restaurantId: data.restaurant_id,
      restaurantName,
      slug: data?.slug || routeRestaurantParam,
      source: "public_menu",
    });
    sendPageVisit({
      path: window.location.pathname + window.location.search,
      restaurant_id: Number(data.restaurant_id),
    });
  }, [pageState.status, data?.restaurant_id, data?.slug, restaurantName, routeRestaurantParam]);

  const engagementRootRef = useRef(null);
  useEngagementPage(engagementRootRef, {
    pageType: "menu",
    ready: !isMenuTemplatePreview && pageState.status === "ok" && Boolean(data?.restaurant_id),
    restaurantId: data?.restaurant_id,
    classifyLink: (anchor) =>
      classifyRestaurantLink(anchor, {
        restaurantId: data?.restaurant_id,
        website: data?.website || data?.website_url || null,
        pageType: "menu",
      }),
  });

  function handleRemoveAdded() {
    if (!addedConfirmation) return;
    const state = getCartItemState(activeCartItems, addedConfirmation.itemId);
    if (state.simpleLine) removeItem(state.simpleLine.lineId);
    setAddedConfirmation(null);
  }

  function navigateToFranchiseLocation(restaurantId, restaurantSlug = null) {
    if (!restaurantId) return;
    // On the brand profile, switching location keeps the brand URL.
    if (selectedLocationId != null) {
      const next = new URLSearchParams(searchParams);
      next.set("location", String(restaurantId));
      setSearchParams(next);
      return;
    }
    navigate({
      pathname: buildCanonicalMenuPath({
        restaurantSlug,
        restaurantId,
      }),
      search: searchParams.toString() ? `?${searchParams.toString()}` : "",
    });
  }


  function commitMenuItemToBasket(
    item,
    itemName,
    itemDescription,
    modifiers = [],
    preparationInstructions = null,
    { quantity = 1, announce = true } = {}
  ) {
    if (!isOnlineOrderingAvailable(presentationData || data)) return null;
    return addMenuItem({
      restaurant: cartRestaurant,
      announce,
      item: {
        menu_item_id: item?.menu_item_id,
        restaurant_id: item?.restaurant_id,
        menu_id: item?.menu_id,
        product_key: item?.product_key ?? null,
        name: itemName,
        description: itemDescription,
        basePriceCents: getConsumerDisplayPrice(item) ?? 0,
        originalBasePriceCents: getBaseMenuPrice(item) ?? getConsumerDisplayPrice(item) ?? 0,
        active_deal: item?.active_deal ?? null,
        modifiers,
        preparationInstructions: preparationInstructions || null,
        quantity,
      },
    });
  }

  /** Item sheet "Add to order": basket line + "Your cart" popover instead of the generic toast. */
  function addFromOrderSheet(sheet, { quantity, modifiers, preparationInstructions }) {
    const result = commitMenuItemToBasket(sheet.item, sheet.name, sheet.desc, modifiers, preparationInstructions, {
      quantity,
      announce: false,
    });
    setItemSheet(null);
    if (result?.ok && result.addedLine?.lineId) {
      setAddedConfirmation(null);
      setCartPopover({ lineId: result.addedLine.lineId, photoUrl: getMenuItemImageUrl(sheet.item) || null });
    }
  }

  const closeCartPopover = useCallback(() => setCartPopover(null), []);

  function openCheckout() {
    navigate("/checkout");
  }

  function openModifierFlow(item, itemName, itemDescription, initialInstructions = "") {
    setModifierInitialInstructions(initialInstructions);
    setModifierItem({
      ...item,
      name: itemName,
      description: itemDescription,
    });
  }

  function openSmartOrModifierFlow(item, itemName, itemDescription) {
    if (isCustomizableItem(item)) {
      setSmartSheetItem({ ...item, name: itemName, description: itemDescription });
    } else {
      openModifierFlow(item, itemName, itemDescription);
    }
  }

  /**
   * Restaurant menu rows (Andre, 2026-10-21): no "+" — tap an orderable dish to add it, hold to
   * remove one, dishes with required choices open the options picker. A dish that can't be
   * ordered online still opens its dish page.
   */
  const lastScrollAtRef = useRef(0);
  useEffect(() => {
    const onAnyScroll = () => { lastScrollAtRef.current = Date.now(); };
    document.addEventListener("scroll", onAnyScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onAnyScroll, { capture: true });
  }, []);
  const isScrollTap = useCallback(() => Date.now() - lastScrollAtRef.current < MENU_SCROLL_TAP_GUARD_MS, []);
  const removeOneFromBasket = useCallback(
    (menuItemId) => {
      const state = getCartItemState(activeCartItems, menuItemId);
      const line = state.simpleLine || state.matchingLines[state.matchingLines.length - 1];
      if (!line) return;
      const qty = Number(line.quantity || 0);
      if (qty > 1) updateQuantity(line.lineId, qty - 1);
      else removeItem(line.lineId);
      setAddedConfirmation(null);
    },
    [activeCartItems, updateQuantity, removeItem]
  );
  const openOptionsRef = useRef(null);
  openOptionsRef.current = openSmartOrModifierFlow;
  const onOpenOptions = useCallback((item, itemName, itemDescription) => {
    openOptionsRef.current?.(item, itemName, itemDescription);
  }, []);
  const menuRowActions = useMemo(
    () => ({
      hideDishShare: false,
      tapRowToAdd: true,
      tapRowOpensSheet: true,
      nonOrderableOpensDish: true,
      keepNutritionChip: true,
      onRemoveOne: removeOneFromBasket,
      isScrollTap,
      onOpenOptions,
    }),
    [removeOneFromBasket, isScrollTap, onOpenOptions]
  );

  const menuPresentationStyle = resolveTemplateMenuStyle(
    searchParams.get("menuStyle") || searchParams.get("previewStyle") || pageState.data?.menu_style
  );

  // W4 compact header (Andre, 2026-10-23): templates on the shared header row (Classic, Fine)
  // drop the address under the name; it moves into the ⓘ sheet at the end of the icon row.
  const compactMenuHeader = ["v1", "v16", "v17"].includes(menuPresentationStyle);
  const menuInfoAction = compactMenuHeader ? (
    <MenuInfoButton
      restaurantId={currentRestaurantId || null}
      restaurantName={restaurantName}
      city={data?.city || null}
      state={data?.state || null}
      menuUrl={shareData?.url || null}
      reviewedAt={data?.menu_last_verified_at || null}
    />
  ) : null;

  const franchiseSlot = franchiseGroup ? (
    <FranchiseBanner
      group={franchiseGroup}
      currentRestaurantId={selectedLocationId ?? currentRestaurantId}
      selectedLocation={data?.franchise_location || null}
      onSelectLocation={navigateToFranchiseLocation}
      brand={menuBrand}
    />
  ) : null;

  // 2026-12-04 · Plan 85: the open social strip at the top (and the picked dish, if the link named one).
  const menuSocialTop = !data || isMenuTemplatePreview || isIntakePreview || !currentRestaurantId ? null : (
    <MenuSocialTop
      restaurant={{ id: currentRestaurantId, name: restaurantName, slug: data?.slug || "", city: data?.city || "", state: data?.state || "", logoUrl: data?.logo_url || null }}
      sections={allSections}
      dishId={pickedDish.dish}
      from={pickedDish.from}
      priceOf={fmtMoney}
    />
  );
  const menuTopHasNoSlot = ["v14", "v15"].includes(resolveTemplateMenuStyle(menuPresentationStyle));

  const templateContext =
    data && pageState.status === "ok"
      ? {
          isMobile,
          language,
          t,
          restaurantName,
          restaurantProfileHref,
          menuTypeLabel,
          scheduledActiveMenuLabel,
          // Andre 2026-11-27: every menu shows the address + Google Maps link again, compact
          // headers (Classic/Fine) included; franchise HQ record shows "Franchise HQ: City, ST".
          addressLine1,
          addressLine2,
          addressLine,
          directionsHref: directionsHref || null,
          logoUrl: data?.logo_url || null,
          logoPlacement: menuThemeSettings.logo_placement || "top-left",
          shareData,
          shareAnalyticsContext,
          menuHeaderLeadingAction:
            totalMenuItemCount > 0
              ? null
              : canShowAddMenu(addMenuRestaurant) ? (
            <AddMenuAction restaurant={addMenuRestaurant} testId="add-menu-menu-header" />
          ) : null,
          franchiseSlot,
          intakeBannerSlot: (
            <>
              <IntakePreviewBanner show={isIntakePreview} />
              {!isIntakePreview ? <OrderingUnavailableBanner data={data} /> : null}
              {!isIntakePreview && shouldShowMenuPurchaseWaiterHint(data) ? (
                <MenuPurchaseWaiterHint
                  sticky
                  pinWithStickyMenuHeader
                  stickyBackground={stickyBarBackground}
                />
              ) : null}
            </>
          ),
          allergenBannerSlot: (
            <>
            {menuTopHasNoSlot ? null : menuSocialTop}
            <MenuPreferencesAppliedBanner
              visible={preferenceBannerVisible}
              isFirstMenuView={isFirstMenuView}
              dietaryApplied={dietaryFilterActive}
              filtersActive={filtersActive}
              filteredItemCount={displayableItemCount}
              totalMenuItemCount={totalMenuItemCount}
              dietLabels={dietLabels}
              allergenLabels={allergenLabels}
              onToggleDietary={setApplySavedPreferences}
            />
            </>
          ),
          displaySections,
          displayableItemCount,
          dealItems: data?.deal_items || [],
          filtersActive,
          data: presentationData || data,
          currentRestaurantId,
          dealMap,
          activeCartItems,
          hoveredItemId,
          setHoveredItemId,
          removeItem,
          navigate: navigateWithItemTracking,
          setItemSheet,
          setAddedConfirmation,
          commitMenuItemToBasket,
          fmtMoney,
          getConsumerDisplayPrice,
          heroImageUrl: menuThemeSettings.hero_enabled === false ? null : pickHeroImageUrl(presentationData || data),
          menuThemeSettings,
          cartLineCount: basketMatchesCurrentRestaurant ? itemCount : 0,
          onGoCheckout: openCheckout,
          brand: menuBrand,
          fontStack: fontStackForPreset(menuBrand?.fontPreset),
          menus: data?.menus || [],
          selectedMenuId,
          onSelectMenu: (menuId) => {
            if (menuId !== selectedMenuId) {
              const menu = (data?.menus || []).find((m) => String(m?.id) === String(menuId));
              trackEngagement("menu_category_select", {
                menu_id: menuId,
                label: menu?.tab_label || menu?.display_name || menu?.name || String(menuId),
              });
            }
            return handleSelectMenu(menuId);
          },
          tabLoading,
          tabError,
          menuPresentation: data?.menu_presentation || data?.presentation || {},
          ...(sectionTabs.length
            ? {
                // Synthetic negative ids never collide with real menu ids.
                menus: sectionTabs.map((tab) => ({ id: -(tab.index + 1), tab_label: tab.label, name: tab.label })),
                selectedMenuId: -(sectionTabs[sectionTabPos].index + 1),
                onSelectMenu: (tabId) => {
                  const pos = sectionTabs.findIndex((tab) => -(tab.index + 1) === Number(tabId));
                  if (pos < 0 || pos === sectionTabPos) return;
                  trackEngagement("menu_category_select", {
                    menu_id: data?.selected_menu_id ?? null,
                    label: sectionTabs[pos].label,
                    section_tab: true,
                  });
                  setActiveSectionTab(pos);
                },
                tabLoading: false,
                tabError: null,
                menuPresentation: { ...basePresentation, tabs_allowed_for_public_view: true },
              }
            : null),
          designHeroIsStock,
          designSectionIsStock,
          menuAppearanceKey: applyMenuAppearance ? effectiveMenuAppearance : null,
          ...buildRestaurantStatusLightProps(data),
        }
      : null;

  if (!isMenuTemplatePreview && routeState.status === "loading") {
    return (
      <div style={pageShellStyle}>
        <StickyPageHeader
          barBackground={stickyBarBackground}
          linkAccent={menuBrand?.accent}
          dealsPillBackground={menuBrand?.accentSoftBg}
          dealsPillBorder={menuBrand ? `1.5px solid ${menuBrand.accentBorder}` : undefined}
          logoPageColor={stickyBarBackground}
        />
        <div style={{ maxWidth: 860, margin: "0 auto", padding: isMobile ? "16px 12px" : "28px 20px", color: "#101828" }}>
          <div style={{ fontSize: 14, color: "#667085", fontWeight: 600 }}>Loading menu…</div>
        </div>
      </div>
    );
  }

  if (!isMenuTemplatePreview && routeState.status === "ok" && pageState.status === "loading") {
    return (
      <div style={pageShellStyle}>
        <StickyPageHeader
          barBackground={stickyBarBackground}
          linkAccent={menuBrand?.accent}
          dealsPillBackground={menuBrand?.accentSoftBg}
          dealsPillBorder={menuBrand ? `1.5px solid ${menuBrand.accentBorder}` : undefined}
          logoPageColor={stickyBarBackground}
        />
        <div style={{ maxWidth: 860, margin: "0 auto", padding: isMobile ? "16px 12px" : "28px 20px", color: "#101828" }}>
          <div style={{ fontSize: 14, color: "#667085", fontWeight: 600 }}>Loading menu…</div>
        </div>
      </div>
    );
  }

  if (!isMenuTemplatePreview && (routeState.status === "error" || pageState.status === "error")) {
    return (
      <div style={pageShellStyle}>
        <StickyPageHeader
          barBackground={stickyBarBackground}
          linkAccent={menuBrand?.accent}
          dealsPillBackground={menuBrand?.accentSoftBg}
          dealsPillBorder={menuBrand ? `1.5px solid ${menuBrand.accentBorder}` : undefined}
          logoPageColor={stickyBarBackground}
        />
        <div style={{ maxWidth: 860, margin: "0 auto", padding: isMobile ? "14px 12px 80px" : "20px 20px 80px", color: "#101828" }}>
          <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 8 }}>{t("publicMenu.loadError", "Couldn't load menu")}</div>
          <div style={{ color: "var(--muted, #5b6675)", fontSize: 14 }}>{routeState.error || pageState.error}</div>
        </div>
      </div>
    );
  }

  if (!templateContext) {
    return (
      <div style={pageShellStyle}>
        <StickyPageHeader
          barBackground={stickyBarBackground}
          linkAccent={menuBrand?.accent}
          dealsPillBackground={menuBrand?.accentSoftBg}
          dealsPillBorder={menuBrand ? `1.5px solid ${menuBrand.accentBorder}` : undefined}
          logoPageColor={stickyBarBackground}
        />
        <div style={{ maxWidth: 860, margin: "0 auto", padding: isMobile ? "16px 12px" : "28px 20px", color: "#101828" }}>
          <div style={{ fontSize: 14, color: "#667085", fontWeight: 600 }}>Loading menu…</div>
        </div>
      </div>
    );
  }

  return (
    <MenuDesignPhotoEditProvider value={designPhotoEdit}>
    <div
      ref={engagementRootRef}
      style={pageShellStyle}
      data-menu-appearance={applyMenuAppearance ? effectiveMenuAppearance : undefined}
      data-brand-theme={applyMenuAppearance && brandMenuTheme ? brandMenuTheme.name : undefined}
    >
      <StickyPageHeader
        barBackground={stickyBarBackground}
        linkAccent={menuBrand?.accent}
        dealsPillBackground={menuBrand?.accentSoftBg}
        dealsPillBorder={menuBrand ? `1.5px solid ${menuBrand.accentBorder}` : undefined}
        logoPageColor={stickyBarBackground}
      />
      <div style={{
        maxWidth: 860,
        margin: "0 auto",
        padding: isMobile ? "16px 12px 80px" : "28px 20px 80px",
        color: effectiveShellTextColor,
      }}>
        {fromCluster && clusterReturnTo ? (
          <ReturnToSourceBar to={clusterReturnTo} label={clusterBackLabel} />
        ) : null}
        {designEditEnabled ? (
          <div
            style={{
              marginBottom: 14,
              padding: "10px 12px",
              borderRadius: 12,
              background: "#0f172a",
              border: "1px solid #334155",
              color: "#e2e8f0",
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            Design edit mode — hover photos to Delete, Replace, or set Fill/Fit.
          </div>
        ) : null}
        {isMenuTemplatePreview ? (
          <div
            style={{
              marginBottom: 14,
              padding: "10px 12px",
              borderRadius: 12,
              background: "#1c1a0a",
              border: "1px solid #44400a",
              color: "#FCD34D",
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            {t(
              "menuTemplates.previewBanner",
              "Preview mode — sample data only. Use ?previewStyle=v1|v12|v13|v14|v15. On a live menu add ?menuStyle=v13."
            )}
          </div>
        ) : null}

        {menuTopHasNoSlot && templateContext ? menuSocialTop : null}
        <MenuHeaderShareContext.Provider value={shareHeaderValue}>
          <MenuHeaderTrailingActionContext.Provider value={menuInfoAction}>
          <MenuAddressPinContext.Provider value={!isBrandHqAddress}>
        {applyMenuAppearance && appearanceTokens ? (
          <div
            style={{
              backgroundColor: appearanceTokens.menuSurface,
              border: `1px solid ${appearanceTokens.border}`,
              boxShadow: appearanceTokens.shadow,
              borderRadius: 12,
              // Keep overflow visible so Classic/Fine sticky headers do not cover
              // the first section title (Fixins LIL' BITS regression, 2026-08-03).
              color: appearanceTokens.ink,
            }}
          >
            {appearanceTokens.heroStripe ? <BrandMenuStripe background={appearanceTokens.heroStripe} /> : null}
            <MenuRowActionsContext.Provider value={menuRowActions}>
              <PublicMenuMainContent menuStyle={menuPresentationStyle} templateContext={templateContext} />
            </MenuRowActionsContext.Provider>
          </div>
        ) : (
          <MenuRowActionsContext.Provider value={menuRowActions}>
            <PublicMenuMainContent menuStyle={menuPresentationStyle} templateContext={templateContext} />
          </MenuRowActionsContext.Provider>
        )}
          </MenuAddressPinContext.Provider>
        </MenuHeaderTrailingActionContext.Provider>
          </MenuHeaderShareContext.Provider>
      </div>

      {/* Orderable dish → order sheet (photo, quantity, choices, Add to order $X); otherwise info sheet. */}
      {itemSheet && isItemOrderable(itemSheet.item) && isOnlineOrderingAvailable(presentationData || data) ? (
        <MenuItemOrderSheet
          key={String(getNormalizedMenuItemId(itemSheet.item) ?? itemSheet.name)}
          item={itemSheet.item}
          name={itemSheet.name}
          description={itemSheet.desc}
          basePriceCents={getConsumerDisplayPrice(itemSheet.item) ?? 0}
          foodsToAvoid={foodsToAvoid}
          brand={menuBrand}
          onClose={() => setItemSheet(null)}
          onAdd={(choice) => addFromOrderSheet(itemSheet, choice)}
          onOpenDetails={
            itemSheet.canNavigate
              ? () => {
                  const target = getNormalizedMenuItemId(itemSheet.item);
                  setItemSheet(null);
                  navigate(`/menu-items/${target}?from=menu`);
                }
              : null
          }
        />
      ) : itemSheet ? (
        <ItemDetailSheet
          sheetData={itemSheet}
          activeCartItems={activeCartItems}
          onClose={() => setItemSheet(null)}
          onAddSimple={(item, name, desc) => {
            if (isCustomizableItem(item)) {
              setItemSheet(null);
              setSmartSheetItem({ ...item, name, description: desc });
            } else {
              commitMenuItemToBasket(item, name, desc);
            }
          }}
          onOpenModifiers={(item, name, desc) => openSmartOrModifierFlow(item, name, desc)}
          onUpdateQuantity={(lineId, qty) => updateQuantity(lineId, qty)}
          onRemoveItem={(lineId) => removeItem(lineId)}
          t={t}
          brand={menuBrand}
          menuThemeSettings={menuThemeSettings}
          navigate={navigate}
        />
      ) : null}

      <ModifierSheet
        open={!!modifierItem}
        item={modifierItem}
        initialSpecialInstructions={modifierInitialInstructions}
        onClose={() => { setModifierItem(null); setModifierInitialInstructions(""); }}
        onConfirm={(modifiers, preparationInstructions) => {
          if (!modifierItem) return;
          commitMenuItemToBasket(
            modifierItem,
            modifierItem.name,
            modifierItem.description,
            modifiers,
            preparationInstructions
          );
          setModifierItem(null);
          setModifierInitialInstructions("");
        }}
      />

      <SmartCustomizationSheet
        open={!!smartSheetItem}
        item={smartSheetItem}
        foodsToAvoid={foodsToAvoid}
        onClose={() => setSmartSheetItem(null)}
        onAddToCart={(item, preparationInstructions) => {
          commitMenuItemToBasket(item, item.name, item.description, [], preparationInstructions);
          setSmartSheetItem(null);
        }}
        onCustomize={(item, initialInstructions) => {
          setSmartSheetItem(null);
          openModifierFlow(item, item.name, item.description, initialInstructions || "");
        }}
      />

      {hasBasketItems ? (
        <BasketSummaryBar
          itemCount={itemCount}
          subtotal={subtotalCents}
          restaurantName={cartRestaurantState?.restaurantName}
          isCurrentRestaurant={basketMatchesCurrentRestaurant}
          summaryLabel={`${itemCount} ${itemCount === 1 ? "item" : "items"} · ${formatMoneyFromCents(subtotalCents)}`}
          onOpenBasket={() => navigate("/checkout")}
          onClear={() => { for (const line of activeCartItems) removeItem(line.lineId); }}
        />
      ) : null}

      {cartPopover ? (
        <CartAddedPopover
          line={activeCartItems.find((line) => line.lineId === cartPopover.lineId) || null}
          photoUrl={cartPopover.photoUrl}
          itemCount={itemCount}
          subtotalCents={subtotalCents}
          brand={menuBrand}
          onUpdateQuantity={(lineId, qty) => updateQuantity(lineId, qty)}
          onRemove={(lineId) => { removeItem(lineId); setCartPopover(null); }}
          onContinue={() => { setCartPopover(null); navigate("/checkout"); }}
          onClose={closeCartPopover}
        />
      ) : null}

      {addedConfirmation ? (
        <AddedConfirmation
          name={addedConfirmation.name}
          onRemove={handleRemoveAdded}
          setConfirmation={setAddedConfirmation}
          brand={menuBrand}
        />
      ) : null}

      <BottomNav />
      {!isIntakePreview && routeState.status === "ok" && routeState.restaurantId ? (
        <MenuRestaurantContextualVideo
          restaurantId={data?.restaurant_id || routeState.restaurantId}
          preferredMenuItemId={searchParams.get("highlightItem")}
          bottomInset={hasBasketItems ? 72 : 56}
        />
      ) : null}
      <DesignEditUndoToast toast={designPhotoEdit.toast} onClose={designPhotoEdit.clearToast} />
    </div>
    </MenuDesignPhotoEditProvider>
  );
}
