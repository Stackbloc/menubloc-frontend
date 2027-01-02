import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BrandLogo } from "./BrandLogo.jsx";
import { useConsumer } from "../context/ConsumerContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import DiscoveryDrawer from "./grubbid/DiscoveryDrawer.jsx";
import { loadDietPrefs, saveDietPrefs } from "../hooks/useDietPreferences.js";
import { withoutRetiredAllergens } from "../lib/retiredFilters.js";
import { MY_MENUPLY_PROFILE_PATH } from "../lib/myMenuplyRoutes.js";

const ALLERGEN_KEY = "grubbid.allergen.exclusions";
const ALLERGEN_NONE_ID = "none";

export default function StickyPageHeader({
  title,
  children,
  /** Optional node rendered beside the page title (e.g. share / settings). */
  titleAccessory = null,
  /** Optional back link shown above the title (e.g. peer diner hub → My Menuply). */
  backTo,
  backLabel = "Back",
  /** When set (e.g. public menu), tints bar + accents so the page matches restaurant brand */
  barBackground,
  linkAccent,
  dealsPillBackground,
  dealsPillBorder,
  logoPageColor,
}) {
  const barRef = useRef(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const set = () =>
      document.documentElement.style.setProperty("--sph-h", el.offsetHeight + "px");
    const ro = new ResizeObserver(set);
    ro.observe(el);
    set();
    return () => ro.disconnect();
  }, []);
  const { isAuthenticated: consumerLoggedIn, loading: consumerLoading } = useConsumer();
  const { t } = useLanguage();
  const location = useLocation();
  // On My Menuply, 👤 goes to Settings (/account) — same icon otherwise opens the hub.
  const path = String(location.pathname || "");
  const onMyMenuply = path === MY_MENUPLY_PROFILE_PATH || path.startsWith("/my-menuply");
  const accountHref = onMyMenuply ? "/account" : MY_MENUPLY_PROFILE_PATH;
  const accountAria = onMyMenuply
    ? t("nav.settings", "Settings")
    : t("nav.myMenuply", "My Menuply");

  const [filters, setFilters] = useState(() => loadDietPrefs());
  const [excludedAllergens, setExcludedAllergens] = useState(() => {
    try {
      const stored = localStorage.getItem(ALLERGEN_KEY);
      return stored ? new Set(withoutRetiredAllergens(JSON.parse(stored))) : new Set();
    } catch { return new Set(); }
  });

  useEffect(() => { saveDietPrefs(filters); }, [filters]);
  useEffect(() => {
    try { localStorage.setItem(ALLERGEN_KEY, JSON.stringify([...excludedAllergens])); } catch { /* ignore */ }
  }, [excludedAllergens]);

  function handleAllergenToggle(id) {
    setExcludedAllergens((prev) => {
      if (id === ALLERGEN_NONE_ID) {
        return prev.has(ALLERGEN_NONE_ID) ? new Set() : new Set([ALLERGEN_NONE_ID]);
      }
      const next = new Set(prev);
      if (next.has(ALLERGEN_NONE_ID)) next.delete(ALLERGEN_NONE_ID);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  const hasNoneAllergenSelected = excludedAllergens.has(ALLERGEN_NONE_ID);

  const headerBg = barBackground ?? "var(--gb-color-page)";
  const accent = linkAccent ?? "var(--gb-color-accent)";
  const dealsBg = dealsPillBackground ?? "rgba(34,197,94,0.08)";
  const dealsBorder = dealsPillBorder ?? "1.5px solid rgba(34,197,94,0.3)";
  const brandLogoPage = logoPageColor ?? headerBg;

  return (
    <>
      <DiscoveryDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        filters={filters}
        setFilters={setFilters}
        excludedAllergens={excludedAllergens}
        allergenNoneSelected={hasNoneAllergenSelected}
        onAllergenToggle={handleAllergenToggle}
      />

      {/* Full-width opaque bar so wide viewports do not show scrolling page content in the side gutters. */}
      <div ref={barRef} style={{
        position: "sticky",
        top: 0,
        zIndex: 100,
        background: headerBg,
        borderBottom: "1px solid var(--gb-color-border)",
      }}>
        <div style={{
          maxWidth: 576, margin: "0 auto",
          paddingBottom: title || children || backTo ? 12 : 0,
        }}>
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "14px 16px 10px",
          }}>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t("nav.openMenu", "Open menu")}
              style={{
                border: "none", background: "transparent",
                fontSize: 22, color: "#9CA3AF", cursor: "pointer",
                padding: 4, lineHeight: 1, flexShrink: 0,
              }}
            >☰</button>
            <Link to="/" style={{ display: "inline-flex", textDecoration: "none" }}>
              <BrandLogo height={36} radius={8} pageColor={brandLogoPage} />
            </Link>
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexShrink: 0 }}>
              <Link
                to="/feed/deals"
                style={{
                  display: "inline-flex", alignItems: "center", gap: 3,
                  minHeight: 32, padding: "0 12px", borderRadius: 999,
                  border: dealsBorder,
                  background: dealsBg,
                  color: accent, fontSize: 13, fontWeight: 800,
                  textDecoration: "none", whiteSpace: "nowrap", letterSpacing: "0.01em",
                }}
              >🔥 {t("nav.deals", "Deals")}</Link>
              {!consumerLoading && (
                consumerLoggedIn
                  ? (
                    <Link
                      to={accountHref}
                      aria-label={accountAria}
                      title={accountAria}
                      data-testid={onMyMenuply ? "sticky-header-account-settings" : "sticky-header-my-menuply"}
                      style={{ fontSize: 22, textDecoration: "none" }}
                    >
                      👤
                    </Link>
                  )
                  : <Link to="/account/login" style={{ fontSize: 13, fontWeight: 700, color: accent, textDecoration: "none" }}>{t("nav.signIn", "Sign in")}</Link>
              )}
            </div>
          </div>
          {(backTo || title) && (
            <div style={{ padding: "0 16px" }}>
              {backTo ? (
                <Link
                  to={backTo}
                  data-testid="sticky-page-header-back"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    marginBottom: title ? 6 : 0,
                    color: barBackground ? "#E5E7EB" : "#374151",
                    fontSize: 14,
                    fontWeight: 600,
                    textDecoration: "none",
                    lineHeight: 1.2,
                  }}
                >
                  <span aria-hidden="true">←</span>
                  <span>{backLabel}</span>
                </Link>
              ) : null}
              {title ? (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    minWidth: 0,
                  }}
                >
                  <span style={{ display: "block", fontSize: 17, fontWeight: 900, color: barBackground ? "#FFFFFF" : "#0B0F0C", letterSpacing: "-0.02em", flex: "1 1 auto", minWidth: 0 }}>
                    {title}
                  </span>
                  {titleAccessory ? (
                    <span style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}>
                      {titleAccessory}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
          {children}
        </div>
      </div>
    </>
  );
}
