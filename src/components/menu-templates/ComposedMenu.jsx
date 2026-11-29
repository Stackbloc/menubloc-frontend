/**
 * 2026-11-29 (plan 83 P2): draws a menu with an artistic composition (menuply.composition/1).
 * Art is decoration only. Every dish is the same PublicMenuItemCard the standard menu uses, with the same
 * handlers, so ordering, dish details, filters, deals and favorites behave exactly as before. Filtering
 * has already happened (displaySections). If the menu can't be laid out, onFallback() shows the standard menu.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import PublicMenuItemCard from "./PublicMenuItemCard.jsx";
import GoogleMapsPinIcon from "./GoogleMapsPinIcon.jsx";
import MenuAddressLines from "./MenuAddressLines.jsx";
import MenuHeaderNameWithActions, { MenuHeaderShareBelowAddress } from "./MenuHeaderIconRail.jsx";
import ShareButton from "../share/ShareButton.jsx";
import FollowRestaurantButton from "../FollowRestaurantButton.jsx";
import { shouldShowItemImages } from "./menuThemeSettings.js";
import { MENU_ROW_ICON_SIZE } from "./menuPresentationUtils.js";
import { getLocalizedField } from "../../utils/getLocalizedField.js";
import { layoutMenu, fitText } from "../../lib/menuComposition/layout.js";
import { buildManifest, menuVersion } from "../../lib/menuIdentity.js";

const MOBILE_BELOW = 700;
const MAX_WIDTH = 960;
const SPACING = { airy: 1.15, regular: 1, compact: 0.9 };

const isDark = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
};

function useFonts(pair) {
  useEffect(() => {
    if (!pair) return;
    const families = [pair.display, pair.body].map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}:wght@400;700`).join("&");
    const href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
    if (document.querySelector(`link[href="${href}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
  }, [pair?.display, pair?.body]);
}

function Art({ layer, url, palette, scale }) {
  if (!url) return null;
  const box = {
    position: "absolute", left: layer.x * scale, top: layer.y * scale, width: layer.w * scale, height: layer.h * scale,
    zIndex: 0, pointerEvents: "none",
  };
  if (layer.tint) {
    const mask = `url("${url}") center / contain no-repeat`;
    return <div aria-hidden="true" style={{ ...box, background: palette[layer.tint], WebkitMask: mask, mask }} />;
  }
  if (layer.fit === "tile") return <div aria-hidden="true" style={{ ...box, backgroundImage: `url("${url}")`, backgroundSize: `${box.width}px auto` }} />;
  return <img alt="" aria-hidden="true" src={url} loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ ...box, objectFit: layer.fit || "cover" }} />;
}

export default function ComposedMenu({ ctx, composition, onFallback, publishedSections }) {
  const { document: doc, assets = {}, variant = {} } = composition;
  const palette = doc.params.palettes.find((p) => p.id === variant.palette) || doc.params.palettes[0];
  const pair = doc.params.fonts.find((f) => f.id === variant.font) || doc.params.fonts[0];
  useFonts(pair);
  const display = `"${pair.display}", Georgia, serif`;
  const body = `"${pair.body}", system-ui, sans-serif`;

  const frameRef = useRef(null);
  const measureRef = useRef(null);
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState(null);

  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const read = () => setWidth(Math.min(el.clientWidth, MAX_WIDTH));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const mobile = width > 0 && width < MOBILE_BELOW;
  const set = mobile ? doc.variants.mobile : doc.variants.desktop;
  const scale = width ? width / set.w : 0;
  const region = set.pages.interior.layers.find((l) => l.type === "region");
  const columns = region.columns || 1;
  const columnPx = ((region.w - (columns - 1) * (region.gap ?? 32)) / columns) * scale;

  const sections = (ctx.displaySections || []).map((s) => ({
    ...s,
    title: String(getLocalizedField(s, "title", ctx.language) || s?.title || "Menu").trim(),
    items: Array.isArray(s?.items) ? s.items : [],
  }));

  const showImages = region.item?.photo !== "none" && shouldShowItemImages(ctx.menuThemeSettings);
  const card = (it, sIdx, iIdx, measureOnly = false) => (
    <PublicMenuItemCard
      measureOnly={measureOnly}
      editorialRefresh={true}
      editorialColorScheme={isDark(palette.bg) ? "dark" : "light"}
      density="classic"
      it={it} sIdx={sIdx} iIdx={iIdx}
      language={ctx.language} t={ctx.t} data={ctx.data} restaurantName={ctx.restaurantName}
      currentRestaurantId={ctx.currentRestaurantId} dealMap={ctx.dealMap} activeCartItems={ctx.activeCartItems}
      hoveredItemId={ctx.hoveredItemId} setHoveredItemId={ctx.setHoveredItemId} removeItem={ctx.removeItem}
      navigate={ctx.navigate} setItemSheet={ctx.setItemSheet} setAddedConfirmation={ctx.setAddedConfirmation}
      commitMenuItemToBasket={ctx.commitMenuItemToBasket} fmtMoney={ctx.fmtMoney}
      getConsumerDisplayPrice={ctx.getConsumerDisplayPrice} brand={ctx.brand}
      menuThemeSettings={ctx.menuThemeSettings} showImage={showImages}
      typeset={{ display, body, ink: palette.ink, muted: palette.muted, line: palette.secondary, italic: doc.params.descriptions !== "upright", leader: doc.params.leader !== "none" }}
    />
  );
  const ornate = variant.heading === "centered-ornament";
  const rule = <span aria-hidden="true" style={{ width: 52, height: 1, background: palette.secondary }} />;
  const heading = (title) => variant.heading === "boxed" ? (
    <h2 style={{ margin: 0, padding: "9px 14px", background: palette.primary, color: palette.bg, borderRadius: 4, fontFamily: display, fontSize: mobile ? 21 : 23, letterSpacing: "0.04em", textTransform: "uppercase", fontWeight: 700 }}>{title}</h2>
  ) : variant.heading === "side" ? (
    <h2 style={{ margin: 0, padding: "2px 0 2px 14px", borderLeft: `4px solid ${palette.accent}`, color: palette.ink, fontFamily: display, fontSize: mobile ? 24 : 26, lineHeight: 1.2, fontWeight: 700 }}>{title}</h2>
  ) : ornate ? (
    <div style={{ textAlign: "center", paddingBottom: 2 }}>
      <h2 style={{ margin: 0, fontFamily: display, color: palette.ink, fontSize: mobile ? 22 : 24, letterSpacing: "0.18em", textTransform: "uppercase", fontWeight: 700 }}>
        {title}
      </h2>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, color: palette.secondary, fontSize: 14 }}>{rule}❦{rule}</div>
    </div>
  ) : (
    <h2 style={{
      margin: 0, fontFamily: display, color: palette.primary, fontSize: mobile ? 22 : 24, lineHeight: 1.2, paddingBottom: 6,
      textAlign: variant.heading === "centered-ornament" ? "center" : "left",
      borderBottom: variant.heading === "plain" ? "none" : `1px solid ${palette.secondary}`,
    }}>
      {title}
    </h2>
  );

  // Real heights: render every heading and dish off screen at the column width, then lay out.
  useLayoutEffect(() => {
    const el = measureRef.current;
    if (!el || !columnPx) return undefined;
    const read = () => {
      const next = {};
      el.querySelectorAll("[data-measure]").forEach((n) => { next[n.dataset.measure] = n.offsetHeight; });
      setHeights((prev) => (prev && Object.keys(next).length === Object.keys(prev).length && Object.keys(next).every((k) => prev[k] === next[k]) ? prev : next));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [columnPx, ctx.displaySections, ctx.language, pair.id, variant.density]);

  let result = null;
  if (heights && scale) {
    const spacing = SPACING[variant.density] || 1;
    result = layoutMenu({
      variant: set,
      sections,
      measure: (kind, data) => {
        const sIdx = sections.indexOf(data);
        let key = `h${sIdx}`;
        if (kind === "item") {
          const s = sections.findIndex((x) => x.items.includes(data));
          key = `i${s}-${sections[s]?.items.indexOf(data)}`;
        }
        return ((heights[key] || 60) / scale) * (kind === "item" ? spacing : 1);
      },
    });
  }
  const fallback = result?.fallback || null;
  useEffect(() => { if (fallback) onFallback?.(fallback); }, [fallback, onFallback]);

  const textFor = (bind) =>
    ({ "restaurant.name": ctx.restaurantName, "restaurant.address": ctx.addressLine, "menu.name": ctx.menuTypeLabel })[bind] || "";

  // Art anchored to the bottom of a flowing page gets its own room under the last dish.
  const framed = doc.params.frame === "double" || doc.params.frame === "single";
  const doubled = doc.params.frame === "double";
  const renderPage = (page, source, key, blocks, contentH) => {
    const foot = source.h === "flow" ? Math.max(0, ...source.layers.filter((l) => l.anchor === "bottom").map((l) => l.y + l.h)) : 0;
    const pageH = contentH + foot;
    const isInterior = source !== set.pages.cover;
    return (
    <div key={key} data-testid="composed-page" style={{
      position: "relative", width, height: pageH * scale, background: palette.bg, color: palette.ink,
      overflow: "hidden", margin: "0 auto 16px", fontFamily: body,
    }}>
      {source.layers.map((l, i) => {
        if (l.type === "art") {
          const placed = l.anchor === "bottom" ? { ...l, y: pageH - l.y - l.h } : l;
          return <Art key={i} layer={placed} url={assets[l.asset]} palette={palette} scale={scale} />;
        }
        if (l.type !== "text") return null;
        const value = textFor(l.bind);
        const big = l.style === "display";
        const { size } = fitText(value, { w: l.w * scale, h: l.h * scale }, { size: big ? 40 : 18, minSize: big ? 18 : 12 });
        return (
          <div key={i} style={{
            position: "absolute", left: l.x * scale, top: l.y * scale, width: l.w * scale, minHeight: l.h * scale, zIndex: 1,
            textAlign: l.align || "center", fontFamily: big ? display : body, color: big ? palette.primary : palette.muted,
            fontSize: size, lineHeight: 1.2, fontWeight: big ? 700 : 400,
          }}>{value}</div>
        );
      })}
      {framed && isInterior ? (
        <div aria-hidden="true" style={{ position: "absolute", inset: 8, border: `1px solid ${palette.secondary}`, outline: doubled ? `1px solid ${palette.secondary}55` : "none", outlineOffset: -5, pointerEvents: "none" }} />
      ) : null}
      {blocks.map((b) => {
        const section = sections[b.sectionIndex];
        const iIdx = b.kind === "item" ? section.items.indexOf(b.item) : -1;
        return (
          <div key={`${b.kind}-${b.sectionIndex}-${b.kind === "item" ? iIdx : `${b.column}-${b.y}`}`}
            style={{ position: "absolute", left: b.x * scale, top: b.y * scale, width: b.w * scale, zIndex: 2 }}>
            {b.kind === "heading" ? heading(b.title) : card(b.item, b.sectionIndex, iIdx)}
          </div>
        );
      })}
    </div>
    );
  };

  // A cover without its art would be an empty screen before the first dish: skip it.
  const cover = set.pages.cover?.layers.some((l) => l.type === "art" && assets[l.asset]) ? set.pages.cover : null;
  const menus = ctx.menus || [];

  return (
    <div style={{ background: palette.bg, color: palette.ink, fontFamily: body, padding: "16px 0" }}>
      <header style={{ maxWidth: MAX_WIDTH, margin: "0 auto 12px", padding: "0 16px" }}>
        {ctx.logoUrl && ctx.logoPlacement !== "hidden" ? (
          <img src={ctx.logoUrl} alt="" data-testid="composed-logo" style={{ display: "block", maxHeight: 88, maxWidth: 220, objectFit: "contain", margin: "0 0 10px" }} />
        ) : null}
        <MenuHeaderNameWithActions shareBelowAddress
          leadingAction={ctx.menuHeaderLeadingAction} tone={ctx.tone} claimStatus={ctx.claimStatus}
          subscriptionPlan={ctx.subscriptionPlan} menuStatus={ctx.menuStatus} profileTier={ctx.profileTier}
          listingStatus={ctx.listingStatus} planSlug={ctx.planSlug} isPro={ctx.isPro}
          isPaidSubscriber={ctx.isPaidSubscriber} orderAcceptanceStatus={ctx.orderAcceptanceStatus}
          nameSlot={ctx.restaurantProfileHref
            ? <Link to={ctx.restaurantProfileHref} style={{ color: palette.ink, textDecoration: "none", fontFamily: display, fontSize: 26, fontWeight: 700 }}>{ctx.restaurantName}</Link>
            : <h1 style={{ margin: 0, fontFamily: display, fontSize: 26 }}>{ctx.restaurantName}</h1>}
          onActionsClick={(e) => e.stopPropagation()}
          actions={<>
            <FollowRestaurantButton restaurantId={ctx.currentRestaurantId} restaurantName={ctx.restaurantName} size={MENU_ROW_ICON_SIZE} />
            <ShareButton variant="menu" iconOnly={true} tone="ghost" shareData={ctx.shareData} analyticsContext={ctx.shareAnalyticsContext} />
          </>}
        />
        {ctx.addressLine1 || ctx.addressLine2 ? (
          <div style={{ marginTop: 6, color: palette.muted, fontSize: 13 }}>
            <a href={ctx.directionsHref || undefined} target="_blank" rel="noreferrer" style={{ color: "inherit", textDecoration: "none", display: "inline-flex", gap: 5 }}>
              {ctx.directionsHref ? <GoogleMapsPinIcon size={13} /> : null}
              <MenuAddressLines addressLine1={ctx.addressLine1} addressLine2={ctx.addressLine2} />
            </a>
          </div>
        ) : null}
        <MenuHeaderShareBelowAddress />
        {menus.length > 1 ? (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            {menus.map((m) => (
              <button key={m.id} type="button" onClick={() => ctx.onSelectMenu?.(m.id)} style={{
                border: `1px solid ${palette.secondary}`, borderRadius: 8, padding: "8px 12px", fontSize: 16, cursor: "pointer",
                background: m.id === ctx.selectedMenuId ? palette.primary : "transparent",
                color: m.id === ctx.selectedMenuId ? palette.bg : palette.ink,
              }}>{m.title || m.name || "Menu"}</button>
            ))}
          </div>
        ) : null}
        {ctx.franchiseSlot}
        {ctx.intakeBannerSlot}
        {ctx.allergenBannerSlot}
      </header>

      {result && !fallback ? (
        // 2026-11-29: where each dish sits on each page, for machines only.
        <script type="application/json" data-menuply-manifest="" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildManifest({
          layout: result, variant: set, compositionId: doc.id, restaurantId: ctx.currentRestaurantId, menuId: ctx.selectedMenuId, version: menuVersion(publishedSections || sections),
        })).replace(/</g, "\\u003c") }} />
      ) : null}

      <div ref={frameRef} style={{ width: "100%" }}>
        {scale && cover ? renderPage(null, cover, "cover", [], cover.h) : null}
        {result && !fallback ? result.pages.map((p, i) => renderPage(p, set.pages[p.template] || set.pages.interior, i, p.blocks, p.h)) : null}
      </div>

      <div ref={measureRef} aria-hidden="true" inert="" style={{ position: "absolute", left: -10000, top: 0, width: columnPx || 1, visibility: "hidden", fontFamily: body }}>
        {columnPx ? sections.map((s, sIdx) => (
          <div key={sIdx}>
            <div data-measure={`h${sIdx}`}>{heading(s.title)}</div>
            {s.items.map((it, iIdx) => <div key={iIdx} data-measure={`i${sIdx}-${iIdx}`} style={{ display: "flow-root" }}>{card(it, sIdx, iIdx, true)}</div>)}
          </div>
        )) : null}
      </div>
    </div>
  );
}
