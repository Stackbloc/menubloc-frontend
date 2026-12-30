import React, { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import OwnerLayout, { EmptyState, PageCard } from "./OwnerLayout.jsx";
import MenusTabs from "./MenusTabs.jsx";
import { useFilterRestaurant } from "./useFilterRestaurant.js";
import { useActiveRestaurant } from "./OwnerRestaurantContextHeader.jsx";
import { useHeldLineUploads } from "./useHeldLineUploads.js";
import { HeldMenuDetail, confirmResolve, sendResolve } from "./OwnerHeldMenus.jsx";
import { VerificationDetail, outcomeText } from "../../components/HeldMenuVerificationPanel.jsx";
import { getMenus, getEditableMenu, resubmitMenu, rejectMenu } from "../../lib/ownerMenusApi.js";
import { getHeldMenu } from "../../lib/ownerHeldMenusApi.js";
import { getHeldSubmission, verifyHeldSubmission } from "../../lib/ownerMenuVerificationApi.js";
import { formatApiErrorForDisplay } from "../../lib/apiErrorDisplay.js";

/**
 * Owner → Menus (2026-12-24, Andre): one list of what is waiting and one log of what was added or
 * rejected. Every decision goes to CK; this screen writes no menu itself.
 */
const STATUS = {
  waiting_verification: "Check against the original",
  held: "Held: needs your decision",
  checking: "CK is checking. It updates here by itself (usually within 10 minutes).",
  added: "Added",
  rejected: "Rejected",
  error: "Could not publish",
};
const cell = { textAlign: "left", padding: "8px 10px", borderTop: "1px solid #eadfd3", fontSize: 14, verticalAlign: "top" };
const field = { width: "100%", boxSizing: "border-box", padding: "7px 8px", border: "1px solid #eadfd3", borderRadius: 8, fontSize: 14 };
const pill = (bg, fg) => ({ borderRadius: 999, padding: "9px 18px", fontSize: 14, fontWeight: 600, cursor: "pointer", background: bg, color: fg, border: "1px solid #1f7a3d" });
const linkStyle = { color: "#1f7a3d", fontWeight: 700 };
const day = (v) => (v ? new Date(v).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
const keyOf = (m) => `${m.src}:${m.id}`;

export default function OwnerMenus() {
  const active = useActiveRestaurant();
  const [params, setParams] = useSearchParams();
  const view = params.get("tab") === "log" ? "log" : "waiting";
  const editing = view === "log" ? params.get("edit") : null;
  const [message, setMessage] = useState("");

  // Only the picked restaurant is listed here; there is no all-restaurant menus page (2026-12-27, Andre).
  if (params.get("scope") === "all") {
    return <Navigate to={`/owner/menus${view === "log" ? "?tab=log" : ""}`} replace />;
  }

  return (
    <OwnerLayout title="Menus">
      <MenusTabs active={view} />
      {message ? <p role="status">{message}</p> : null}
      {!active && !editing ? <p style={{ fontSize: 14 }}>Pick a restaurant above to see its menus.</p> : editing ? (
        <EditMenu
          key={editing}
          target={editing}
          onSent={(said) => { setMessage(said); setParams({}); }}
        />
      ) : view === "log" ? <MenuLog /> : <Waiting onSaid={setMessage} />}
    </OwnerLayout>
  );
}

function useMenus(view) {
  const [menus, setMenus] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    getMenus(view)
      .then((d) => setMenus(d.menus || []))
      .catch((err) => setError(formatApiErrorForDisplay(err)));
  }, [view]);
  useEffect(load, [load]);
  return { menus, error, setError, load };
}

function Waiting({ onSaid }) {
  const { menus, error, setError, load } = useMenus("waiting");
  const lines = useHeldLineUploads();
  const { only } = useFilterRestaurant();
  const mine = (id) => !only || Number(id) === Number(only.id);
  const shown = (menus || []).filter((m) => mine(m.restaurant?.id));
  const shownLines = (lines.uploads || []).filter((u) => mine(u.restaurant_id));
  const hidden = (menus || []).length - shown.length + (lines.uploads || []).length - shownLines.length;
  const [open, setOpen] = useState(null); // { key, status, detail }
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const checking = shown.some((m) => m.status === "checking");
  useEffect(() => {
    if (!checking) return undefined;
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [checking, load]);

  async function show(m) {
    setError(""); onSaid(""); setChecked(false); setOpen(null);
    if (m.status === "checking") return;
    try {
      const detail = m.status === "held"
        ? (await getHeldMenu(m.hold_id)).menu
        : await getHeldSubmission(m.src, m.id);
      setOpen({ key: keyOf(m), status: m.status, src: m.src, id: m.id, detail });
    } catch (err) {
      setError(formatApiErrorForDisplay(err));
    }
  }

  async function finish(work) {
    setBusy(true); setError(""); onSaid("");
    try {
      onSaid(await work());
      setOpen(null);
      load();
    } catch (err) {
      setError(formatApiErrorForDisplay(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {error ? <p role="alert" style={{ color: "#b42318" }}>{error}</p> : null}
      {only ? <p style={{ fontSize: 13 }}><Link to={`/owner/menu-items?metro_id=all&restaurant_id=${encodeURIComponent(only.id)}`} style={linkStyle}>Menu items for this restaurant ›</Link></p> : null}
      {menus && lines.uploads && !shown.length && !shownLines.length ? (
        <PageCard style={{ padding: 22 }}>
          <EmptyState>{hidden ? `Nothing is waiting for this restaurant. ${hidden} waiting elsewhere.` : "Nothing is waiting."}</EmptyState>
        </PageCard>
      ) : null}
      {lines.failed ? <p style={{ color: "#b42318" }}>Held menu lines could not be loaded. Reload to try again.</p> : null}
      {shownLines.map((u) => (
        <PageCard key={`lines:${u.id}`} style={{ padding: 14, marginBottom: 8 }}>
          <Link to={`/owner/menu-manager/uploads/${u.id}/review-items`} style={{ color: "inherit", textDecoration: "none", display: "block" }}>
            <strong>{u.restaurant_name || "Unknown restaurant"}</strong>
            {` · ${u.human_review_items} ${u.human_review_items === 1 ? "line" : "lines"} held back · ${day(u.created_at)}`}
            <div style={{ fontSize: 13, opacity: 0.75 }}>Held lines: check each one</div>
          </Link>
        </PageCard>
      ))}
      {lines.more ? <p style={{ fontSize: 13 }}>Older uploads are not listed here. <Link to="/owner/restaurant-manager?tab=activity&status=needs_review" style={linkStyle}>See all</Link></p> : null}
      {shown.map((m) => (
        <PageCard key={keyOf(m)} style={{ padding: 14, marginBottom: 8 }}>
          <button
            type="button"
            onClick={() => show(m)}
            aria-current={open?.key === keyOf(m)}
            style={{ all: "unset", cursor: m.status === "checking" ? "default" : "pointer", display: "block", width: "100%" }}
          >
            <strong>{m.restaurant.name}</strong>
            {` · ${m.item_count} ${m.item_count === 1 ? "dish" : "dishes"} · ${m.source} · ${day(m.submitted_at)}`}
            <div style={{ fontSize: 13, opacity: 0.75 }}>{STATUS[m.status]}{m.status === "held" && m.reason ? `. ${m.reason}` : ""}</div>
          </button>
        </PageCard>
      ))}
      {open?.status === "held" ? (
        <HeldMenuDetail
          key={open.key}
          menu={open.detail}
          busy={busy}
          onResolve={(resolution, existingId, note) => {
            if (confirmResolve(open.detail, resolution)) finish(() => sendResolve(open.detail, resolution, existingId, note));
          }}
        />
      ) : null}
      {open?.status === "waiting_verification" ? (
        <VerificationDetail
          open={open.detail}
          checked={checked}
          onChecked={setChecked}
          busy={busy}
          key={open.key}
          onVerify={() => finish(async () => outcomeText(await verifyHeldSubmission(open.src, open.id)))}
          onReject={(reason) => finish(async () => {
            const out = await rejectMenu(open.src, open.id, reason);
            return out?.results?.[0]?.ck_status === "rejected"
              ? "Rejected. Nothing was published. It's in the Log, where you can edit it."
              : "Not rejected. It may already have been decided; check the Log.";
          })}
        />
      ) : null}
    </>
  );
}

function MenuLog() {
  const { menus: all, error } = useMenus("log");
  const { only } = useFilterRestaurant();
  const menus = all && only ? all.filter((m) => Number(m.restaurant?.id) === Number(only.id)) : all;
  return (
    <>
      {error ? <p role="alert" style={{ color: "#b42318" }}>{error}</p> : null}
      {menus && !menus.length ? <PageCard style={{ padding: 22 }}><EmptyState>{only && all.length ? "No past menus for this restaurant." : "No menus have been added or rejected yet."}</EmptyState></PageCard> : null}
      {menus?.length ? (
        <PageCard style={{ padding: 8, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>{["Date", "Restaurant", "Result", "Dishes", "Reason", ""].map((h) => <th key={h} style={cell}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {menus.map((m) => (
                <tr key={keyOf(m)}>
                  <td style={{ ...cell, whiteSpace: "nowrap" }}>{day(m.decided_at || m.submitted_at)}</td>
                  <td style={cell}>
                    {m.status === "added" && m.restaurant.id
                      ? <Link to={`/public/restaurants/${m.restaurant.id}/menu`} style={linkStyle}>{m.restaurant.name}</Link>
                      : m.restaurant.name}
                    <div style={{ fontSize: 12, opacity: 0.7 }}>{m.source}</div>
                  </td>
                  <td style={{ ...cell, color: m.status === "added" ? "#1f7a3d" : "#b42318", fontWeight: 700 }}>{STATUS[m.status]}</td>
                  <td style={cell}>{m.item_count}</td>
                  <td style={cell}>{m.reason}</td>
                  <td style={cell}>
                    {m.can_edit
                      ? <Link to={`/owner/menus?tab=log&edit=${encodeURIComponent(keyOf(m))}`} style={linkStyle}>Edit</Link>
                      : <span style={{ fontSize: 12, opacity: 0.7 }}>{m.edit_blocker || ""}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </PageCard>
      ) : null}
    </>
  );
}

function EditMenu({ target, onSent }) {
  const at = target.indexOf(":");
  const src = target.slice(0, at);
  const id = target.slice(at + 1);
  const [menu, setMenu] = useState(null);
  const [lines, setLines] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getEditableMenu(src, id)
      .then((d) => {
        setMenu(d.menu);
        setLines((d.menu.lines || []).map((l) => ({ ...l, key: `line-${l.index}` })));
      })
      .catch((err) => setError(formatApiErrorForDisplay(err)));
  }, [src, id]);

  const change = (key, name, value) => setLines((all) => all.map((l) => (l.key === key ? { ...l, [name]: value } : l)));

  async function send() {
    setBusy(true); setError("");
    try {
      await resubmitMenu(src, id, lines.map(({ key, ...line }) => line));
      onSent(`Sent to CK again. ${menu.restaurant.name} is under Waiting for you to check; it is not live yet.`);
    } catch (err) {
      setError(formatApiErrorForDisplay(err));
      setBusy(false);
    }
  }

  return (
    <>
      <p><Link to="/owner/menus?tab=log" style={linkStyle}>← Back to the log</Link></p>
      {error ? <p role="alert" style={{ color: "#b42318" }}>{error}</p> : null}
      {menu ? (
        <PageCard style={{ padding: 18 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>{menu.restaurant.name}</h2>
          <p style={{ fontSize: 14, color: "#b42318" }}>{menu.reason}</p>
          {menu.can_edit ? (
            <>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 560 }}>
                  <thead>
                    <tr>{["Section", "Dish", "Price", "Description", ""].map((h) => <th key={h} style={cell}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {lines.map((l, i) => (
                      <tr key={l.key}>
                        {[["section", "Section", "18%"], ["name", "Dish", "34%"], ["price", "Price", "12%"], ["description", "Description", "30%"]].map(([name, label, width]) => (
                          <td key={name} style={{ ...cell, width }}>
                            <input aria-label={`${label}, line ${i + 1}`} value={l[name] ?? ""} onChange={(e) => change(l.key, name, e.target.value)} style={field} />
                          </td>
                        ))}
                        <td style={cell}>
                          <button type="button" aria-label={`Remove line ${i + 1}`} onClick={() => setLines((all) => all.filter((x) => x.key !== l.key))}>✕</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                <button type="button" style={pill("#fff", "#1f7a3d")} onClick={() => setLines((all) => [...all, { key: `new-${Date.now()}`, name: "", price: "", section: all[all.length - 1]?.section || "", description: "" }])}>
                  Add line
                </button>
                <button type="button" disabled={busy || !lines.some((l) => String(l.name).trim())} style={pill("#1f7a3d", "#fff")} onClick={send}>
                  {busy ? "Sending…" : "Send to CK again"}
                </button>
              </div>
            </>
          ) : <p>{menu.edit_blocker}</p>}
        </PageCard>
      ) : null}
    </>
  );
}
