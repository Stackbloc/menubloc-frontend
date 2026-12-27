import React, { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../context/LanguageContext.jsx";
import { useNavigate } from "react-router-dom";
import { useOwner } from "../../context/OwnerContext.jsx";
import AdminConsoleShell from "../../components/adminConsole/AdminConsoleShell.jsx";
import {
  ADMIN_CONSOLE,
  KB_SESSION_KEYS,
  readKbPanelOpen,
  writeKbPanelOpen,
} from "../../components/adminConsole/adminConsoleTokens.js";
import KnowledgeBasePanel from "../../components/helpSearch/KnowledgeBasePanel.jsx";
import { ownerKnowledgeBaseApi } from "../../lib/knowledgeBaseApi.js";
import "./ownerResponsive.css";
import OwnerRestaurantContextHeader from "./OwnerRestaurantContextHeader.jsx";
import {
  confirmLeaveUnsaved,
  resetRestaurantContext,
  runningRestaurantWork,
  unsavedChanges,
} from "../../lib/ownerRestaurantContext.js";

export const OWNER_COLORS = {
  ink: ADMIN_CONSOLE.ink,
  muted: ADMIN_CONSOLE.muted,
  panel: ADMIN_CONSOLE.panel,
  accent: ADMIN_CONSOLE.accent,
  accentSoft: ADMIN_CONSOLE.accentSoft,
  line: ADMIN_CONSOLE.line,
  page: ADMIN_CONSOLE.page,
};

export function PageCard({ children, style = {}, id, className }) {
  return (
    <section
      id={id}
      className={className}
      style={{
        background: OWNER_COLORS.panel,
        border: `1px solid ${OWNER_COLORS.line}`,
        borderRadius: 18,
        boxShadow: "0 12px 40px rgba(11, 15, 12, 0.06)",
        ...style,
      }}
    >
      {children}
    </section>
  );
}

export function SectionTitle({ title, subtitle, action = null }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "flex-start", marginBottom: 18 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 20, color: OWNER_COLORS.ink }}>{title}</h2>
        {subtitle ? <div style={{ marginTop: 6, color: OWNER_COLORS.muted, fontSize: 13 }}>{subtitle}</div> : null}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ children }) {
  return (
    <div style={{ padding: 20, borderRadius: 14, background: "#fff", border: `1px dashed ${OWNER_COLORS.line}`, color: OWNER_COLORS.muted }}>
      {children}
    </div>
  );
}

const NAV_SECTIONS_STATIC = [
  {
    id: "platform",
    label: "Platform",
    items: [
      { to: "/owner", label: "Dashboard", end: true },
      { to: "/owner/analytics", label: "Analytics" },
      { to: "/owner/platform-menus", label: "Menus" },
      { to: "/owner/platform-menu-items", label: "Menu Items" },
      { to: "/owner/platform-deals", label: "Deals" },
      { to: "/owner/diners", label: "Diner accounts" },
      { to: "/owner/connects-live", label: "Connects Live" },
      { to: "/owner/videos", label: "Clip Manager" },
      { to: "/owner/phms", label: "Platform Health" },
      { to: "/owner/health", label: "User Experience & Technical Health" },
      { to: "/owner/errors", label: "Errors" },
      { to: "/owner/feedback", label: "Feedback" },
      { to: "/owner/reports", label: "Reports" },
      { to: "/owner/public-circles", label: "Public Circles" },
      { to: "/owner/deployments", label: "Deployment Operations" },
      { to: "/owner/intelligence", label: "Platform Intelligence" },
      { to: "/owner/venues", label: "Venues" },
      { to: "/owner/ads", label: "Ads" },
    ],
  },
  {
    id: "growth",
    label: "Growth",
    items: [
      { to: "/owner/restaurants", label: "Restaurant Intelligence" },
      { to: "/owner/search/meal-time", label: "Right now meals" },
      { to: "/owner/market-expansion", label: "Market Expansion" },
      { to: "/owner/qr-stickers", label: "QR Stickers" },
      { to: "/owner/feed-invite-qr", label: "Feed Invite QR" },
    ],
  },
  {
    id: "support",
    label: "Support",
    items: [
      { to: "/owner/support", label: "Support Tickets" },
      { to: "/owner/help", label: "Knowledge Base", icon: "?" },
    ],
  },
];

// Everyday pages stay in view; the rest of Platform sits under "More". No page is removed.
const EVERYDAY = ["/owner", "/owner/analytics", "/owner/platform-menus", "/owner/platform-menu-items", "/owner/platform-deals", "/owner/diners", "/owner/reports", "/owner/feedback"];
const PLATFORM = {
  ...NAV_SECTIONS_STATIC[0],
  items: NAV_SECTIONS_STATIC[0].items.filter((item) => EVERYDAY.includes(item.to)),
  moreItems: NAV_SECTIONS_STATIC[0].items.filter((item) => !EVERYDAY.includes(item.to)),
};

const RESTAURANT_PAGES = ["/owner/restaurant-manager"];
// Add a menu (Menubot), checking and past menus are all "Menus".
const MENU_PAGES = ["/owner/menubot", "/owner/held-menus", "/owner/menu-verification"];

export default function OwnerLayout({ title, children, actions = null }) {
  const { t } = useLanguage();
  const { owner, logout } = useOwner();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [knowledgeOpen, setKnowledgeOpen] = useState(() =>
    readKbPanelOpen(KB_SESSION_KEYS.owner)
  );

  // R-026: closing or refreshing with unsaved changes or running work asks first.
  useEffect(() => {
    const warn = (event) => {
      if (!unsavedChanges().length && !runningRestaurantWork().length) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // R-026: any in-app link asks before unsaved changes are left behind.
  function guardLinks(event) {
    const link = event.target.closest?.("a[href]");
    if (!link || link.target === "_blank" || event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (!confirmLeaveUnsaved()) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  async function handleLogout() {
    if (!confirmLeaveUnsaved()) return;
    resetRestaurantContext();
    await logout();
    navigate("/owner/login", { replace: true });
  }

  function toggleKnowledge() {
    setKnowledgeOpen((open) => {
      const next = !open;
      writeKbPanelOpen(KB_SESSION_KEYS.owner, next);
      return next;
    });
  }

  const sections = useMemo(
    () => [
      PLATFORM,
      {
        id: "restaurant-manager",
        label: "Restaurant Manager",
        // 2026-12-27 (Andre): one door for a restaurant. Restaurants lists and opens them (the restaurant page
        // is /owner/restaurant-manager); Menus (2026-12-24: Add, Check new, Past) sits with them.
        items: [
          { to: "/owner/restaurant-management", label: "Restaurants", also: RESTAURANT_PAGES },
          { to: "/owner/clusters", label: "Clusters" },
          { to: "/owner/menus", label: "Menus", also: MENU_PAGES },
          // MIMS v1 (plan 65, 2026-11-19): system-wide menu item catalog.
          { to: "/owner/menu-items", label: "Menu Items" },
          { to: "/owner/deals", label: "Deals" },
        ],
      },
      {
        id: "bots",
        label: "Bots",
        // One link; every bot is listed on the Bots page.
        single: { to: "/owner/bots", label: "Bots" },
        items: [
          { to: "/owner/bots", label: "All bots", end: true },
          { to: "/owner/menubot", label: "Menubot" },
          { to: "/owner/photo-bot", label: "Photo Bot" },
          { to: "/owner/bots/nutribot", label: "Nutribot" },
          { to: "/owner/bots/hours-bot", label: "Hours Bot" },
          { to: "/owner/bots/address-bot", label: "Address Bot" },
          { to: "/owner/bots/seo-bot", label: "SEO Bot" },
          { to: "/owner/bots/franchise-bot", label: "Franchise Bot" },
          { to: "/owner/bots/location-bot", label: "Location Bot" },
          { to: "/owner/bots/health-dept-bot", label: "HealthDeptBot" },
          { to: "/owner/bots/agent", label: "ScoutBot" },
        ],
      },
      {
        id: "ck-learning",
        collapsible: true,
        label: "Agent 000",
        // Plan 50 (Andre 2026-11-16): teach the local agent; Library + Lab. Local Qwen; nothing is published.
        // Plan 55 (2026-11-17): one Agent 000 workspace (Talk, Assignments, Proposals, History, Status).
        items: [
          { to: "/owner/agent-000", label: "Agent 000" },
          { to: "/owner/knowledge", label: "Knowledge Library" },
          { to: "/owner/training-lab", label: "Training Lab" },
        ],
      },
      {
        id: "food-intelligence",
        collapsible: true,
        label: "Food Intelligence",
        // Phase 1 (Andre 2026-11-07): versioned Food Ontology (MKS v2 keys) + MKS food types.
        items: [
          { to: "/owner/food-intelligence", label: "Overview", end: true },
          { to: "/owner/food-intelligence/food_ontology", label: "Food Ontology" },
          { to: "/owner/food-intelligence/mks", label: "MKS" },
          // Phase 2 (Andre 2026-11-07): mealtime codes on MKS food types; ranking preview only (Stage A).
          { to: "/owner/food-intelligence/mealtime", label: "Mealtimes", end: true },
          { to: "/owner/food-intelligence/mealtime/preview", label: "Mealtime preview" },
          // Plan 48 Phase 2 (Andre 2026-11-16): filter rows + Check a dish (read-only).
          { to: "/owner/food-intelligence/filters", label: "Filters" },
          { to: "/owner/food-intelligence/drafts", label: "Draft revisions" },
          { to: "/owner/food-intelligence/versions", label: "Published versions" },
          { to: "/owner/food-intelligence/history", label: "Change history" },
          { to: "/owner/food-intelligence/checks", label: "Checks & recovery" },
        ],
      },
      { ...NAV_SECTIONS_STATIC[1], collapsible: true },
      { ...NAV_SECTIONS_STATIC[2], collapsible: true },
    ],
    [navigate]
  );

  const footer = (
    <>
      <div style={{ fontWeight: 700, fontSize: 13 }}>{owner?.full_name || owner?.email}</div>
      <div style={{ marginTop: 4, color: OWNER_COLORS.muted, fontSize: 12 }}>{owner?.role || "owner_admin"}</div>
      <button
        type="button"
        onClick={handleLogout}
        style={{
          marginTop: 12,
          width: "100%",
          border: `1px solid ${OWNER_COLORS.line}`,
          background: "#fff",
          color: OWNER_COLORS.ink,
          borderRadius: 10,
          padding: "9px 12px",
          fontWeight: 700,
          cursor: "pointer",
          fontFamily: "inherit",
          fontSize: 12,
        }}
      >
        Sign out
      </button>
    </>
  );

  return (
    <div style={{ display: "contents" }} onClickCapture={guardLinks}>
    <AdminConsoleShell
      homeTo="/owner"
      brandSubtitle="Owner Control Center"
      brandAriaLabel="Menuply owner control center home"
      sections={sections}
      sidebarFooter={footer}
      eyebrow={t("owner.platformAdmin", "Platform Admin")}
      title={title}
      headerActions={actions}
      banner={<OwnerRestaurantContextHeader />}
      knowledgeOpen={knowledgeOpen}
      onToggleKnowledge={toggleKnowledge}
      knowledgePanel={
        <KnowledgeBasePanel
          onClose={toggleKnowledge}
          api={ownerKnowledgeBaseApi}
          helpPath="/owner/help"
          supportPath="/owner/support"
        />
      }
      mobileNavOpen={mobileNavOpen}
      onMobileNavOpenChange={setMobileNavOpen}
    >
      {children}
    </AdminConsoleShell>
    </div>
  );
}
