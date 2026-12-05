/**
 * Shared public-profile hero: cover/banner + logo + name + contact under the name
 * + hours on the right of the green box (stacked on mobile).
 * Under the address (2026-12-04): Menu · Invite · On the Way · Share · Review · Wish List · Fav.
 * Phone stays as text under the name — not a Call icon in the rail.
 */
import { Link } from "react-router-dom";
import RestaurantStatusLight from "../../RestaurantStatusLight.jsx";
import FoodTruckCurrentLocation from "./FoodTruckCurrentLocation.jsx";
import {
  LogoMark,
  PROFILE_CONTENT_MAX,
  canShowOrderAction,
  formatWeeklyHoursRows,
} from "./profilePrimitives.jsx";
import AddMenuAction from "../../AddMenuAction.jsx";
import AppIcon from "../../icons/AppIcon.jsx";
import SocialStrip from "../../social/SocialStrip.jsx";
import { STRIP_LOOK, STRIP_QUIET } from "../../../lib/socialStrip.js";
import { canShowAddMenu } from "../../../lib/addMenuContribution.js";
import { appendMenuHighlightQuery } from "../../share/shareUtils.js";
import { formatWebsiteHostLabel } from "../../../lib/formatWebsiteHostLabel.js";
import { formatPhoneDisplay } from "../../../lib/restaurantInformationSchema.js";
import {
  normalizeBillboardImageFit,
  resolveBillboardDisplayImageUrl,
  resolveBillboardImageObjectPosition,
} from "../../../lib/billboardImageObjectPosition.js";

/** LogoMark's size and the space beside it (the identity row). */
const LOGO_SIZE = 64;
const IDENTITY_GAP = 14;

function MapsPin() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 22s7-7.2 7-12a7 7 0 1 0-14 0c0 4.8 7 12 7 12z"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="rgba(250,250,249,0.12)"
      />
      <circle cx="12" cy="10" r="2.4" fill="currentColor" />
    </svg>
  );
}

export default function ProfileHero({
  profileType = "restaurant",
  name,
  businessTypeLabel = "",
  cityLine,
  streetAddr,
  directionsUrl,
  logoUrl,
  bannerPhotoUrl,
  bannerImageFit = "cover",
  statusLightProps,
  restaurantId,
  menuHref,
  addMenuRestaurant = null,
  // eslint-disable-next-line no-unused-vars
  shareData,
  // eslint-disable-next-line no-unused-vars
  shareAnalytics,
  followSource = "restaurant_profile",
  viewMenuTestId = "restaurant-profile-view-menu",
  showClaimInvites = false,
  metaBits = [],
  /** "Est. 1998" — Founded shown inline beside the cuisine (no separate block). */
  establishedLabel = "",
  /** Reservations (Phase 4): "Takes reservations" after Est. (diners with the reservations flag). */
  takesReservations = false,
  venueLabel = "",
  clusterName = "",
  clusterHref = null,
  saveContactControl = null,
  foodTruckLocation = null,
  phone = "",
  website = "",
  websiteRaw = "",
  shortDescription = "",
  openStatus = null,
  operatingHours = [],
  profile = null,
  isMobile = false,
  contentMax,
  /** Signed-in diner's dishes here they commented on: [{ id, name }] (Andre 2026-11-12). */
  myCommentedItems = [],
}) {
  void shortDescription;
  void showClaimInvites;

  const maxW = contentMax ?? PROFILE_CONTENT_MAX;
  const resolvedBannerUrl = resolveBillboardDisplayImageUrl(bannerPhotoUrl, {
    narrow: isMobile,
  });
  const hasPhoto = Boolean(resolvedBannerUrl);
  const resolvedBannerFit = normalizeBillboardImageFit(bannerImageFit);
  const bannerObjectPosition =
    resolvedBannerFit === "contain"
      ? "center center"
      : resolveBillboardImageObjectPosition(bannerPhotoUrl, {
          narrow: isMobile,
        });
  const bannerBackgroundSize =
    resolvedBannerFit === "contain"
      ? "contain"
      : resolvedBannerFit === "fill"
        ? "100% 100%"
        : "cover";
  const onPhoto = true;
  const ink = "#fafaf9";
  const muted = "rgba(250,250,249,0.88)";
  const linkColor = "rgba(250,250,249,0.92)";

  const venue = String(venueLabel || "").trim();
  const cluster = String(clusterName || "").trim();
  const established = String(establishedLabel || "").trim();
  const showIdentityMeta =
    profileType === "restaurant" && (venue || metaBits.length || established || takesReservations);
  const establishedSpan = (withSeparator) =>
    established ? (
      <span data-testid="profile-hero-established">
        {withSeparator ? "\u00a0·\u00a0" : ""}
        {established}
      </span>
    ) : null;
  const cuisineLabel = metaBits[0] || "";
  const showOrder = profileType !== "food_truck" && canShowOrderAction(profile, menuHref);
  const showAddMenu = profileType !== "dining_hall" && canShowAddMenu(addMenuRestaurant);
  const callHref = phone ? `tel:${String(phone).replace(/\s+/g, "")}` : "";
  const mapsHref =
    profileType === "food_truck"
      ? foodTruckLocation?.directionsUrl || directionsUrl || ""
      : directionsUrl || "";
  const websiteLabel = formatWebsiteHostLabel(websiteRaw || website);
  // US numbers read (213) 555-0100; anything else stays as entered (the formatter keeps only 10 digits).
  const phoneDigits = String(phone || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  const phoneLabel = phoneDigits.length === 10 ? formatPhoneDisplay(phoneDigits) : phone;
  const isFoodTruck = profileType === "food_truck";
  const hoursTimezone =
    profile?.timezone || profile?.restaurant_timezone || null;
  // All public profiles (2026-10-21): typical weekly hours, Mon → Sun, no dates; today's row bold.
  const hoursRows = formatWeeklyHoursRows(operatingHours, { timezone: hoursTimezone });
  const showRestaurantContact = profileType === "restaurant";
  const hasAddress = Boolean(streetAddr || cityLine);
  const showFoodTruckHomeAddress =
    isFoodTruck &&
    !foodTruckLocation?.hasPostedLocation &&
    hasAddress;
  const foodTruckHomeMapsHref = showFoodTruckHomeAddress
    ? mapsHref || directionsUrl || ""
    : "";

  // No posted hours → no hours panel at all.
  const hoursStatus =
    openStatus?.is_open === true ? "Open now" : openStatus?.is_open === false ? "Closed now" : "";
  const commentedItems = (Array.isArray(myCommentedItems) ? myCommentedItems : []).filter(
    (it) => it?.id && String(it?.name || "").trim()
  );
  const commentedPanel = commentedItems.length ? (
    <div
      data-testid="profile-hero-you-commented"
      style={{
        marginTop: 10,
        padding: isMobile ? "10px 12px" : "12px 14px",
        borderRadius: 12,
        background: "rgba(28,25,23,0.28)",
        border: "1px solid rgba(250,250,249,0.18)",
        boxSizing: "border-box",
        maxWidth: "100%",
      }}
    >
      <div style={{ fontSize: 14, fontWeight: 700, color: muted, marginBottom: 6, lineHeight: 1.4 }}>
        You Commented on this
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 14, lineHeight: 1.4 }}>
        {commentedItems.map((it) =>
          menuHref ? (
            <Link
              key={it.id}
              to={appendMenuHighlightQuery(menuHref, { menuItemId: it.id })}
              data-testid="profile-hero-you-commented-item"
              style={{ color: linkColor, textDecoration: "underline", fontWeight: 600 }}
            >
              {it.name}
            </Link>
          ) : (
            <span key={it.id} data-testid="profile-hero-you-commented-item" style={{ color: linkColor, fontWeight: 600 }}>
              {it.name}
            </span>
          )
        )}
      </div>
    </div>
  ) : null;

  const hoursPanel = hoursRows.length ? (
    <div
      data-testid="profile-hero-hours"
      style={{
        flex: isMobile ? "1 1 auto" : "0 0 240px",
        alignSelf: "flex-start",
        minWidth: isMobile ? 0 : 200,
        maxWidth: isMobile ? "100%" : 280,
        marginTop: isMobile ? 10 : 0,
        padding: isMobile ? "10px 12px" : "12px 14px",
        borderRadius: 12,
        background: "rgba(28,25,23,0.28)",
        border: "1px solid rgba(250,250,249,0.18)",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 10,
          fontSize: 14,
          fontWeight: 700,
          color: muted,
          marginBottom: 8,
          lineHeight: 1.4,
        }}
      >
        <span>Hours</span>
        {hoursStatus ? (
          <span
            data-testid="profile-hero-hours-status"
            style={{ fontSize: 12, color: openStatus?.is_open ? "#86efac" : "#fca5a5" }}
          >
            {hoursStatus}
          </span>
        ) : null}
      </div>
      <div style={{ display: "grid", gap: 3 }}>
        {hoursRows.map((row) => (
          <div
            key={row.day}
            data-today={row.isToday ? "true" : undefined}
            style={{
              display: "grid",
              gridTemplateColumns: "auto 1fr",
              gap: 10,
              fontSize: 12,
              color: ink,
              fontWeight: row.isToday ? 700 : 400,
            }}
          >
            <span style={{ color: row.isToday ? ink : muted, fontWeight: 700, whiteSpace: "nowrap" }}>
              {row.day}
            </span>
            <span>{row.text}</span>
          </div>
        ))}
      </div>
    </div>
  ) : null;

  const isDiningHall = profileType === "dining_hall";
  const menuLead = showAddMenu ? (
    <>
      <span style={{ ...STRIP_LOOK.circle, background: STRIP_QUIET.circle, color: STRIP_QUIET.ink }}>
        <AddMenuAction restaurant={addMenuRestaurant} testId="add-menu-profile-hero" dark />
      </span>
      <span style={{ ...STRIP_LOOK.label, color: STRIP_QUIET.ink, fontWeight: 500 }}>Add menu</span>
    </>
  ) : menuHref ? (
    <Link to={menuHref} data-testid={viewMenuTestId} aria-label="View menu" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, textDecoration: "none" }}>
      <span style={{ ...STRIP_LOOK.circle, background: STRIP_QUIET.circle, color: STRIP_QUIET.ink }}>
        <AppIcon name="menu" size={15} color={STRIP_QUIET.ink} />
      </span>
      <span style={{ ...STRIP_LOOK.label, color: STRIP_QUIET.ink, fontWeight: 500 }}>Menu</span>
    </Link>
  ) : null;
  // 2026-12-04 (Andre): whatever contact a profile shows — a food truck's posted or home location
  // included — sits above the icons.
  const infoAbove =
    (showRestaurantContact && (hasAddress || phone || website)) ||
    (isFoodTruck && Boolean(phone || website)) ||
    showFoodTruckHomeAddress ||
    (isFoodTruck && Boolean(foodTruckLocation?.hasPostedLocation));
  const socialActions = restaurantId ? (
    <div
      data-testid="profile-hero-actions"
      // Without an address above them, extra room keeps the icons clear of the logo.
      // As wide as the strip itself, so its left edge lines up with the text above.
      style={{ marginTop: isMobile && !infoAbove ? 40 : 14, marginLeft: isMobile ? -(LOGO_SIZE + IDENTITY_GAP) : 0, maxWidth: 400 }}
    >
      <SocialStrip
        restaurant={{ id: restaurantId, name, slug: profile?.slug || "", city: profile?.city || "", state: profile?.state || profile?.region || "", logoUrl }}
        source="profile"
        quiet
        followSource={followSource}
        lead={menuLead}
        omit={isDiningHall ? ["wish_list"] : null}
        // Dining halls keep their public #food-comments thread (2026-10-21).
        onReview={
          isDiningHall
            ? () => document.getElementById("food-comments")?.scrollIntoView({ behavior: "smooth", block: "start" })
            : null
        }
      />
    </div>
  ) : null;

  // 2026-12-04 (Andre): on phones this follows the icons, so nothing splits name, type and address.
  const extraActions = showOrder || saveContactControl ? (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
              {/* 2026-12-04: says "Order" in words; as a bare ≡ it read as a second Menu icon. */}
              {showOrder ? (
                <Link
                  to={menuHref}
                  data-testid="profile-action-order"
                  style={{ display: "inline-flex", alignItems: "center", minHeight: 30, padding: "0 12px", borderRadius: 8, border: "1px solid rgba(250,250,249,0.5)", background: "rgba(0,0,0,0.32)", color: ink, fontSize: 13, fontWeight: 700, textDecoration: "none" }}
                >
                  Order
                </Link>
              ) : null}
              {saveContactControl || null}
            </div>
  ) : null;

  const identityLeft = (
    <div style={{ display: "flex", alignItems: "flex-start", gap: IDENTITY_GAP, minWidth: 0, flex: "1 1 280px" }}>
      <LogoMark name={name} logoUrl={logoUrl} onPhoto={onPhoto} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            alignItems: isMobile ? "flex-start" : "center",
            flexDirection: isMobile ? "column" : "row",
            gap: 6,
            flexWrap: "wrap",
            minWidth: 0,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              minWidth: 0,
              maxWidth: "100%",
            }}
          >
          {statusLightProps ? <RestaurantStatusLight {...statusLightProps} size={7} /> : null}
          <h1
            style={{
              margin: 0,
              fontSize: isMobile ? 24 : 32,
              fontWeight: 800,
              letterSpacing: "-0.03em",
              lineHeight: 1.2,
              color: ink,
              overflow: isMobile ? "visible" : "hidden",
              textOverflow: isMobile ? undefined : "ellipsis",
              whiteSpace: isMobile ? "normal" : "nowrap",
              overflowWrap: isMobile ? "anywhere" : undefined,
              flex: "0 1 auto",
              minWidth: 0,
              maxWidth: "100%",
            }}
          >
            {name}
          </h1>
          </div>
          {isMobile ? null : extraActions}
        </div>

        {businessTypeLabel ? (
          <div
            style={{
              marginTop: 6,
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: 0.4,
              color: muted,
              textTransform: "uppercase",
            }}
          >
            {businessTypeLabel}
          </div>
        ) : null}

        {profileType === "dining_hall" && established ? (
          <div style={{ marginTop: 6, fontSize: 13, fontWeight: 600, color: muted, lineHeight: 1.35 }}>
            {establishedSpan(false)}
          </div>
        ) : null}

        {profileType === "food_truck" && (cuisineLabel || cluster || established) ? (
          <div
            data-testid="profile-hero-cuisine-cluster"
            style={{
              marginTop: 6,
              fontSize: 13,
              fontWeight: 600,
              color: muted,
              lineHeight: 1.35,
            }}
          >
            {cuisineLabel ? <span data-testid="profile-hero-cuisine">{cuisineLabel}</span> : null}
            {cuisineLabel && cluster ? <span aria-hidden="true">{" - "}</span> : null}
            {cluster ? (
              clusterHref ? (
                <Link
                  to={clusterHref}
                  data-testid="profile-hero-cluster"
                  style={{ color: linkColor, textDecoration: "none", fontWeight: 700 }}
                >
                  {cluster}
                </Link>
              ) : (
                <span data-testid="profile-hero-cluster">{cluster}</span>
              )
            ) : null}
            {establishedSpan(Boolean(cuisineLabel || cluster))}
          </div>
        ) : null}

        {showIdentityMeta ? (
          <div
            data-testid="profile-hero-identity-meta"
            style={{
              marginTop: 6,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "baseline",
              gap: "4px 0",
              fontSize: 13,
              fontWeight: 600,
              lineHeight: 1.35,
              color: muted,
            }}
          >
            {venue ? (
              <span data-testid="profile-hero-venue">{venue}</span>
            ) : metaBits[0] ? (
              <span data-testid="profile-hero-venue">{metaBits[0]}</span>
            ) : null}
            {establishedSpan(Boolean(venue || metaBits[0]))}
            {takesReservations ? (
              <span data-testid="profile-hero-takes-reservations">
                {venue || metaBits[0] || established ? "\u00a0·\u00a0" : ""}
                Takes reservations
              </span>
            ) : null}
          </div>
        ) : null}

        {profileType !== "food_truck" && cluster ? (
          <div
            data-testid="profile-hero-cluster-field"
            style={{
              marginTop: 8,
              fontSize: 14,
              lineHeight: 1.4,
              color: muted,
              fontWeight: 600,
            }}
          >
            {"Cluster: "}
            {clusterHref ? (
              <Link
                to={clusterHref}
                data-testid="profile-hero-cluster"
                style={{ color: linkColor, textDecoration: "none", fontWeight: 700 }}
              >
                {cluster}
              </Link>
            ) : (
              <span data-testid="profile-hero-cluster">{cluster}</span>
            )}
          </div>
        ) : null}

        {showRestaurantContact && hasAddress ? (
          mapsHref ? (
            <a
              href={mapsHref}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${name} in Google Maps`}
              title="Open in Google Maps"
              data-testid="profile-hero-maps-address"
              style={{
                margin: "8px 0 0",
                display: "inline-flex",
                alignItems: "flex-start",
                gap: 8,
                fontSize: 14,
                lineHeight: 1.4,
                color: muted,
                textDecoration: "none",
                maxWidth: "100%",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  flexShrink: 0,
                  marginTop: 1,
                  width: 16,
                  height: 16,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <MapsPin />
              </span>
              <span style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
                {streetAddr ? <span>{streetAddr}</span> : null}
                {cityLine ? <span>{cityLine}</span> : null}
              </span>
            </a>
          ) : (
            <div
              data-testid="profile-hero-maps-address"
              style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.4, color: muted }}
            >
              {streetAddr ? <div>{streetAddr}</div> : null}
              {cityLine ? <div>{cityLine}</div> : null}
            </div>
          )
        ) : null}

        {profileType === "food_truck" && foodTruckLocation?.hasPostedLocation ? (
          <FoodTruckCurrentLocation
            locationText={foodTruckLocation.text || ""}
            directionsUrl={foodTruckLocation.directionsUrl || ""}
            hasPostedLocation
            statusLabel={foodTruckLocation.statusLabel || ""}
            name={name}
            onPhoto={onPhoto}
          />
        ) : null}

        {showFoodTruckHomeAddress ? (
          <div
            data-testid="food-truck-home-address"
            style={{
              margin: "8px 0 0",
              fontSize: 14,
              lineHeight: 1.4,
              color: muted,
            }}
          >
            <div style={{ fontWeight: 700, color: ink, marginBottom: 4 }}>Current Location:</div>
            {foodTruckHomeMapsHref ? (
              <a
                href={foodTruckHomeMapsHref}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${name} in Google Maps`}
                title="Open in Google Maps"
                style={{
                  display: "inline-flex",
                  alignItems: "flex-start",
                  gap: 8,
                  color: muted,
                  textDecoration: "none",
                  maxWidth: "100%",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    flexShrink: 0,
                    marginTop: 1,
                    width: 16,
                    height: 16,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <MapsPin />
                </span>
                <span style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
                  {streetAddr ? <span>{streetAddr}</span> : null}
                  {cityLine ? <span>{cityLine}</span> : null}
                </span>
              </a>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                {streetAddr ? <div>{streetAddr}</div> : null}
                {cityLine ? <div>{cityLine}</div> : null}
              </div>
            )}
          </div>
        ) : null}

        {showRestaurantContact && (phone || website) ? (
          <div
            data-testid="profile-hero-contact"
            style={{
              marginTop: 4,
              display: "flex",
              flexDirection: "column",
              gap: 4,
              fontSize: 14,
              lineHeight: 1.4,
              color: muted,
              paddingLeft: hasAddress ? 24 : 0,
            }}
          >
            {phone ? (
              <a
                href={callHref}
                data-testid="profile-hero-phone"
                style={{ color: linkColor, textDecoration: "none", fontWeight: 600 }}
              >
                {phoneLabel}
              </a>
            ) : null}
            {website ? (
              <a
                href={website}
                target="_blank"
                rel="noreferrer"
                data-testid="profile-hero-website"
                style={{ color: linkColor, textDecoration: "none", fontWeight: 600 }}
              >
                {websiteLabel} ↗
              </a>
            ) : null}
          </div>
        ) : null}

        {profileType === "food_truck" && (phone || website) ? (
          <div
            data-testid="food-truck-contact"
            style={{
              paddingLeft: showFoodTruckHomeAddress ? 24 : 0,
              marginTop: 4,
              display: "flex",
              flexDirection: "column",
              gap: 4,
              fontSize: 14,
              lineHeight: 1.45,
              color: muted,
            }}
          >
            {phone ? (
              // Save contact sits by the number it saves.
              <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <a
                href={callHref}
                data-testid="food-truck-hero-phone"
                style={{ color: linkColor, textDecoration: "none", fontWeight: 600 }}
              >
                {phoneLabel}
              </a>
              {isMobile ? saveContactControl : null}
              </span>
            ) : null}
            {website ? (
              <a
                href={website}
                target="_blank"
                rel="noreferrer"
                data-testid="food-truck-hero-website"
                style={{ color: linkColor, textDecoration: "none", fontWeight: 600 }}
              >
                {websiteLabel} ↗
              </a>
            ) : null}
          </div>
        ) : null}

        {/* 2026-12-04 (Andre): address, phone and website stay together; the social icons follow them,
            Menu first. On phones they reach back under the logo to the full width. */}
        {socialActions}
        {isMobile && !(isFoodTruck && phone) && extraActions ? <div style={{ marginTop: 10 }}>{extraActions}</div> : null}

        {isMobile ? hoursPanel : null}
        {commentedPanel}
      </div>
    </div>
  );

  const overlayPad = {
    position: "relative",
    padding: isMobile ? "20px 16px 18px" : "28px 28px 24px",
    width: "100%",
    boxSizing: "border-box",
  };

  const headerStyle = hasPhoto
    ? {
        position: "relative",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        minHeight: isMobile ? 260 : 340,
        // 2026-12-04: dark behind a fitted banner, so the white name stays readable above the photo.
        // The shade runs to the top: busy photos (signs) were showing through the address.
        backgroundColor: "#292524",
        backgroundImage: `linear-gradient(to top, rgba(28,25,23,0.86) 0%, rgba(28,25,23,0.68) 62%, rgba(28,25,23,0.46) 100%), url(${JSON.stringify(
          String(resolvedBannerUrl)
        )})`,
        backgroundSize: bannerBackgroundSize,
        backgroundPosition: bannerObjectPosition,
        backgroundRepeat: "no-repeat",
      }
    : {
        position: "relative",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        minHeight: isMobile ? 220 : 280,
        background:
          "linear-gradient(160deg, var(--profile-hero-from, #052e16) 0%, var(--profile-hero-via, #14532d) 38%, var(--profile-hero-to, #292524) 100%)",
      };

  return (
    <header
      aria-label={hasPhoto ? `${name} banner` : name}
      data-testid={hasPhoto ? "profile-hero-photo" : "profile-hero-placeholder"}
      style={headerStyle}
    >
      {!hasPhoto ? (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse at 20% 30%, rgba(250,250,249,0.18), transparent 55%), radial-gradient(ellipse at 80% 70%, rgba(28,25,23,0.2), transparent 50%)",
          }}
        />
      ) : null}
      <div style={overlayPad}>
        <div style={{ maxWidth: maxW, margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: isMobile ? 14 : 24,
            }}
          >
            {identityLeft}
            {!isMobile ? hoursPanel : null}
          </div>
        </div>
      </div>
    </header>
  );
}
