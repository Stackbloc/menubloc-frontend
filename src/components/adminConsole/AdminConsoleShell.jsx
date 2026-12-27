import React from "react";
import { NavLink, useLocation } from "react-router-dom";
import { BrandLogo } from "../BrandLogo.jsx";
import { ADMIN_CONSOLE } from "./adminConsoleTokens.js";
import "./adminConsoleShell.css";

function isItemActive(item, pathname, search) {
  if (!item?.to) return false;
  const [base, queryPart = ""] = String(item.to).split("?");
  if (queryPart) {
    return pathname === base && search.includes(queryPart);
  }
  if (item.end) return pathname === base;
  return pathname === base || pathname.startsWith(`${base}/`);
}

// `also`: other addresses that belong to this entry.
function isAlsoActive(item, pathname) {
  return (item.also || []).some((base) => pathname === base || pathname.startsWith(`${base}/`));
}

function childOrSelfActive(item, pathname, search) {
  if (isItemActive(item, pathname, search)) return true;
  if (isAlsoActive(item, pathname)) return true;
  return (item.children || []).some((child) => isItemActive(child, pathname, search));
}

function NavItem({ item, onNavigate, nested = false }) {
  const location = useLocation();
  const {
    to,
    label,
    icon,
    end,
    sensitive,
    onSensitiveClick,
    button,
    onClick,
  } = item;

  const classNameFor = (active) =>
    `admin-console__link${nested ? " admin-console__link--nested" : ""}${
      active ? " admin-console__link--active" : ""
    }`;

  if (button) {
    return (
      <button
        type="button"
        className={`admin-console__link${nested ? " admin-console__link--nested" : ""}`}
        onClick={() => {
          onClick?.();
          onNavigate?.();
        }}
      >
        {icon ? <span className="admin-console__link-icon">{icon}</span> : null}
        <span>{label}</span>
        {sensitive ? <span className="admin-console__link-lock">🔒</span> : null}
      </button>
    );
  }

  if (sensitive && onSensitiveClick) {
    return (
      <NavLink
        to={to}
        end={Boolean(end)}
        className={() =>
          classNameFor(childOrSelfActive(item, location.pathname, location.search))
        }
        onClick={(e) => {
          e.preventDefault();
          onSensitiveClick(to);
          onNavigate?.();
        }}
      >
        {icon ? <span className="admin-console__link-icon">{icon}</span> : null}
        <span>{label}</span>
        <span className="admin-console__link-lock">🔒</span>
      </NavLink>
    );
  }

  const basePath = to?.split("?")[0];

  return (
    <NavLink
      to={to}
      end={Boolean(end)}
      className={({ isActive }) => {
        if (to?.includes("?")) {
          const queryPart = to.split("?")[1] || "";
          const queryActive =
            location.pathname === basePath && location.search.includes(queryPart);
          return classNameFor(queryActive);
        }
        const childActive = (item.children || []).some((child) =>
          isItemActive(child, location.pathname, location.search)
        );
        return classNameFor(isActive || childActive || isAlsoActive(item, location.pathname));
      }}
      onClick={() => onNavigate?.()}
    >
      {icon ? <span className="admin-console__link-icon">{icon}</span> : null}
      <span>{label}</span>
    </NavLink>
  );
}

function NavItemTree({ item, onNavigate }) {
  const children = Array.isArray(item.children) ? item.children : [];
  return (
    <div className="admin-console__nav-item-tree">
      <NavItem item={item} onNavigate={onNavigate} />
      {children.length > 0 ? (
        <div className="admin-console__nav-children" role="group" aria-label={`${item.label} submenu`}>
          {children.map((child) => (
            <NavItem
              key={child.key || child.to || child.label}
              item={child}
              onNavigate={onNavigate}
              nested
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

// Optional per section, so a long menu can be folded (the Owner menu uses these):
//   single      one link shown in place of the whole section
//   collapsible the label opens and closes the section
//   moreItems   less-used links under "More"
//   folds       named groups inside a section, each opened by its own label
// A folded group opens by itself when the current page is inside it.
function NavSection({ section, onNavigate }) {
  const { pathname, search } = useLocation();
  const holdsPage = (items) => items.some((item) => childOrSelfActive(item, pathname, search));
  const tree = (item) => (
    <NavItemTree key={item.key || item.to || item.label} item={item} onNavigate={onNavigate} />
  );
  if (section.single) return tree(section.single);
  const items = section.items || [];
  const more = section.moreItems || [];
  const body = (
    <>
      {items.map(tree)}
      {(section.folds || []).map((fold) => (
        <details key={fold.label} open={holdsPage(fold.items) || undefined}>
          <summary className="admin-console__section-label" style={{ cursor: "pointer" }}>{fold.label}</summary>
          {fold.items.map(tree)}
        </details>
      ))}
      {more.length ? (
        <details open={holdsPage(more) || undefined}>
          <summary className="admin-console__section-label" style={{ cursor: "pointer" }}>More</summary>
          {more.map(tree)}
        </details>
      ) : null}
    </>
  );
  if (section.collapsible) {
    return (
      <details open={holdsPage(items) || undefined}>
        <summary className="admin-console__section-label" style={{ cursor: "pointer" }}>{section.label}</summary>
        {body}
      </details>
    );
  }
  return (
    <>
      {section.label ? <div className="admin-console__section-label">{section.label}</div> : null}
      {body}
    </>
  );
}

/**
 * Shared 3-column admin chrome: left nav + main + optional Knowledge Base rail.
 */
export default function AdminConsoleShell({
  homeTo,
  brandSubtitle,
  brandAriaLabel,
  sidebarExtra = null,
  sections = [],
  sidebarFooter = null,
  eyebrow = null,
  title,
  mobileSubtitle = null,
  headerActions = null,
  banner = null,
  knowledgeOpen = false,
  onToggleKnowledge,
  knowledgePanel = null,
  mobileNavOpen = false,
  onMobileNavOpenChange,
  children,
}) {
  const closeMobile = () => onMobileNavOpenChange?.(false);

  return (
    <div
      className="admin-console"
      style={{
        "--admin-sidebar-w": `${ADMIN_CONSOLE.sidebarW}px`,
        "--admin-kb-w": `${ADMIN_CONSOLE.knowledgeW}px`,
      }}
    >
      <div
        className={`admin-console__backdrop${mobileNavOpen ? " admin-console__backdrop--visible" : ""}`}
        onClick={closeMobile}
        aria-hidden="true"
      />

      <aside
        className={`admin-console__sidebar${mobileNavOpen ? " admin-console__sidebar--open" : ""}`}
      >
        <div className="admin-console__brand">
          <BrandLogo
            to={homeTo}
            height={28}
            radius={6}
            matchPageBackground={false}
            pageColor={ADMIN_CONSOLE.sidebar}
            wordmarkColor={ADMIN_CONSOLE.ink}
            ariaLabel={brandAriaLabel}
          />
          {brandSubtitle ? (
            <div className="admin-console__brand-sub">{brandSubtitle}</div>
          ) : null}
        </div>

        {sidebarExtra ? (
          <div className="admin-console__sidebar-extra">{sidebarExtra}</div>
        ) : null}

        <nav className="admin-console__nav" aria-label="Console navigation">
          {sections.map((section) => (
            <div
              key={section.id || section.label}
              className={`admin-console__section${section.accent ? " admin-console__section--accent" : ""}${
                section.spaced ? " admin-console__section--spaced" : ""
              }`}
            >
              <NavSection section={section} onNavigate={closeMobile} />
            </div>
          ))}
        </nav>

        {sidebarFooter ? (
          <div className="admin-console__sidebar-footer">{sidebarFooter}</div>
        ) : null}
      </aside>

      <div className="admin-console__column">
        <div className="admin-console__main">
          <header className="admin-console__header">
            <div className="admin-console__header-left">
              <button
                type="button"
                className="admin-console__menu-button"
                onClick={() => onMobileNavOpenChange?.(!mobileNavOpen)}
                aria-label={mobileNavOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileNavOpen}
              >
                ☰
              </button>
              <div className="admin-console__title-wrap">
                {eyebrow ? (
                  <div className="admin-console__eyebrow">{eyebrow}</div>
                ) : null}
                <h1 className="admin-console__title">{title}</h1>
                {mobileSubtitle ? (
                  <div className="admin-console__mobile-subtitle">{mobileSubtitle}</div>
                ) : null}
              </div>
            </div>
            <div className="admin-console__header-right">
              {headerActions}
              {onToggleKnowledge ? (
                <button
                  type="button"
                  className={`admin-console__kb-toggle${knowledgeOpen ? " admin-console__kb-toggle--active" : ""}`}
                  onClick={onToggleKnowledge}
                  aria-pressed={knowledgeOpen}
                  aria-label={knowledgeOpen ? "Close Knowledge Base" : "Open Knowledge Base"}
                >
                  ✦ <span>Knowledge Base</span>
                </button>
              ) : null}
            </div>
          </header>
          {banner ? <div className="admin-console__banner">{banner}</div> : null}
          <main className="admin-console__content">{children}</main>
        </div>

        <div
          className={`admin-console__kb-backdrop${knowledgeOpen ? " admin-console__kb-backdrop--visible" : ""}`}
          onClick={() => knowledgeOpen && onToggleKnowledge?.()}
          aria-hidden="true"
        />
        <aside
          className={`admin-console__kb${knowledgeOpen ? " admin-console__kb--open" : ""}`}
          aria-hidden={!knowledgeOpen}
        >
          {knowledgeOpen ? knowledgePanel : null}
        </aside>
      </div>
    </div>
  );
}
