// 2026-12-30 (Andre): the menu source sits beside the dishes, so correcting them does not mean scrolling away.
import React, { useEffect, useState } from "react";
import { OWNER_COLORS } from "./OwnerLayout.jsx";

const button = { border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 8, background: "#fff", color: OWNER_COLORS.ink, padding: "6px 12px", fontSize: 13, cursor: "pointer" };
const isWeb = (url) => /^https?:\/\//i.test(url || "");
const link = { fontSize: 13, color: OWNER_COLORS.accent, textDecoration: "underline" };

/** The empty column; its child is pinned over it while the page scrolls under the title and restaurant bars. */
export function SourceColumn({ slotRef }) {
  const [el, setEl] = useState(null);
  const [box, setBox] = useState(null);
  useEffect(() => {
    if (!el) return undefined;
    const place = () => {
      const rect = el.getBoundingClientRect();
      const bars = [...document.querySelectorAll(".admin-console__header, .admin-console__banner")];
      const top = Math.max(12, ...bars.map((bar) => bar.getBoundingClientRect().bottom + 8));
      setBox((old) => (old && old.top === top && old.left === rect.left && old.width === rect.width ? old : { top, left: rect.left, width: rect.width }));
    };
    place();
    const resize = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null;
    resize?.observe(el.parentElement || el);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      resize?.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [el]);
  return (
    <aside ref={setEl} style={{ flex: "1 1 0", minWidth: 360, alignSelf: "stretch" }} data-testid="menu-source-column">
      <div ref={slotRef} style={{ position: "fixed", top: box?.top ?? 160, left: box?.left ?? 0, width: box?.width ?? 360, bottom: 12 }} />
    </aside>
  );
}

/** A second window over the right side of this one: other sites cannot be shown inside Menuply. */
function openBeside(url) {
  const width = Math.max(420, Math.round(window.outerWidth * 0.38));
  const left = window.screenX + window.outerWidth - width;
  window.open(url, "_blank", `popup=yes,noopener,noreferrer,width=${width},height=${window.outerHeight},left=${left},top=${window.screenY}`);
}

export default function MenuSourcePanel({ sources, label, open, busy, message, onPick }) {
  const current = sources.find((s) => s.sha256 === open?.sha256) || null;
  const fill = { width: "100%", height: "100%", border: 0 };
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 8, border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 12, background: "#fff", padding: 12, boxSizing: "border-box" }} data-testid="menu-source-panel">
      <strong>Menu source</strong>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }} role="tablist" aria-label="Menu sources">
        {sources.map((s, i) => (
          <button key={s.sha256} type="button" role="tab" aria-selected={s.sha256 === open?.sha256} disabled={busy} onClick={() => onPick(s)}
            style={{ ...button, overflowWrap: "anywhere", borderColor: s.sha256 === open?.sha256 ? OWNER_COLORS.accent : OWNER_COLORS.line, fontWeight: s.sha256 === open?.sha256 ? 700 : 400 }}>
            {s.viewed ? "✓ " : ""}
            {label(s, i)}
          </button>
        ))}
      </div>
      {isWeb(current?.url) ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", fontSize: 13 }}>
          <button type="button" style={button} onClick={() => openBeside(current.url)}>Open web page beside</button>
          <a href={current.url} target="_blank" rel="noopener noreferrer" style={link}>Open in a new tab</a>
        </div>
      ) : null}
      <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
        {!open ? <div style={{ fontSize: 13, color: OWNER_COLORS.muted }}>{sources.length ? "Choose a source to see it here." : "This menu has no saved source."}</div> : null}
        {open?.type.startsWith("image/") ? <img src={open.href} alt="Original menu source" style={{ width: "100%" }} /> : null}
        {open?.type === "application/pdf" ? <iframe src={open.href} title="Original menu source (PDF)" style={fill} /> : null}
        {open && open.text != null ? <pre style={{ whiteSpace: "pre-wrap", fontSize: 13, margin: 0 }}>{open.text}</pre> : null}
        {open && open.text == null && !open.type.startsWith("image/") && open.type !== "application/pdf" ? (
          <a href={open.href} download>Download the source</a>
        ) : null}
      </div>
      {open?.type === "application/pdf" ? <a href={open.href} target="_blank" rel="noreferrer" style={link}>Open the PDF in a new tab</a> : null}
      {message ? <div style={{ fontSize: 13 }}>{message}</div> : null}
    </div>
  );
}
