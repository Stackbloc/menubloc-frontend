import React, { useCallback, useEffect, useState } from "react";
import { OWNER_COLORS } from "./OwnerLayout.jsx";
import { listMenuRestorePoints, previewMenuRestore, restoreMenuPoint, saveMenuRestorePoint } from "../../lib/ownerApi.js";

/**
 * 2026-12-07 (Vistango): "Restore a previous menu". Lists the restore points saved for one restaurant (Menubot saves
 * one before it adds or replaces anything, and a restore saves one of today's menu first). Preview says what would
 * change in plain counts; Restore needs a second click. Nothing is ever deleted: dishes added since are hidden and
 * menus made since are archived, and today's menu is saved so the restore can be undone.
 */

const SOURCE_LABELS = {
  menubot_add: "Menubot add",
  menubot_replace: "Menubot replace",
  owner: "Saved by hand",
  before_restore: "Before a restore",
};
const linkButton = {
  background: "none",
  border: "none",
  padding: 0,
  color: OWNER_COLORS.accent,
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  fontFamily: "inherit",
};
const smallButton = {
  border: `1px solid ${OWNER_COLORS.line}`,
  background: "#fff",
  borderRadius: 8,
  padding: "6px 12px",
  fontSize: 13,
  fontWeight: 700,
  cursor: "pointer",
  fontFamily: "inherit",
};

function when(ts) {
  try {
    return new Date(ts).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return String(ts || "");
  }
}

export default function MenuRestorePanel({ restaurantId, refreshKey = 0 }) {
  const [points, setPoints] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [preview, setPreview] = useState(null); // { id, data }
  const [done, setDone] = useState("");

  const load = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const data = await listMenuRestorePoints(restaurantId);
      setPoints(data?.restore_points || []);
      setError("");
    } catch (err) {
      setError(err?.payload?.error || "Couldn't load the restore points.");
    }
  }, [restaurantId]);

  useEffect(() => {
    setPreview(null);
    setDone("");
    load();
  }, [load, refreshKey]);

  async function run(label, fn) {
    setBusy(label);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(err?.payload?.error || err?.message || "Something went wrong.");
    } finally {
      setBusy("");
    }
  }

  const onPreview = (id) =>
    run(`preview-${id}`, async () => {
      setDone("");
      setPreview({ id, data: await previewMenuRestore(restaurantId, id) });
    });

  const onRestore = (id) =>
    run(`restore-${id}`, async () => {
      const out = await restoreMenuPoint(restaurantId, id);
      setPreview(null);
      setDone(
        `Restored. ${out.shown_again || 0} menu item${out.shown_again === 1 ? "" : "s"} showing again, ${out.hidden_added_since || 0} added since hidden` +
          `${out.menus_archived ? `, ${out.menus_archived} menu${out.menus_archived === 1 ? "" : "s"} made since archived` : ""}. ` +
          `Today's menu was saved first, so you can switch back from this list.`
      );
      await load();
    });

  const onSave = () =>
    run("save", async () => {
      await saveMenuRestorePoint(restaurantId);
      setDone("Saved a restore point of the menu as it is now.");
      await load();
    });

  if (!restaurantId) return null;

  return (
    <details style={{ marginTop: 18 }}>
      <summary style={{ cursor: "pointer", fontSize: 14, fontWeight: 800 }}>Restore a previous menu</summary>
      <div style={{ marginTop: 10, fontSize: 13, lineHeight: 1.5 }}>
        <div style={{ color: OWNER_COLORS.muted, marginBottom: 10 }}>
          A restore point is saved before Menubot adds or replaces menu items. Restoring never deletes anything.
        </div>
        {error ? <div style={{ marginBottom: 10, color: "#8b2e1a" }}>{error}</div> : null}
        {done ? <div style={{ marginBottom: 10, color: "#1d4d22" }}>{done}</div> : null}
        {points === null ? (
          <div style={{ color: OWNER_COLORS.muted }}>Loading…</div>
        ) : points.length === 0 ? (
          <div style={{ color: OWNER_COLORS.muted }}>No restore points yet for this restaurant.</div>
        ) : (
          <div style={{ border: `1px solid ${OWNER_COLORS.line}`, borderRadius: 10 }}>
            {points.map((p, i) => (
              <div key={p.id} style={{ padding: "10px 12px", borderTop: i ? `1px solid ${OWNER_COLORS.line}` : "none" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{p.label}</div>
                    <div style={{ fontSize: 12, color: OWNER_COLORS.muted }}>
                      {when(p.created_at)} · {SOURCE_LABELS[p.source] || p.source} · {p.visible_item_count} menu items showing, {p.menu_count} menu{p.menu_count === 1 ? "" : "s"}
                      {p.restored_at ? ` · restored ${when(p.restored_at)}` : ""}
                    </div>
                  </div>
                  <div>
                    <button type="button" style={linkButton} disabled={Boolean(busy)} onClick={() => onPreview(p.id)}>
                      {busy === `preview-${p.id}` ? "Checking…" : "See what restoring does"}
                    </button>
                  </div>
                </div>
                {preview?.id === p.id ? (
                  <div style={{ marginTop: 8, padding: 10, borderRadius: 8, background: "#faf8f6" }}>
                    {preview.data.nothing_to_do ? (
                      <div>The menu is already exactly as it was at this restore point.</div>
                    ) : (
                      <>
                        <div>
                          Restoring will show <strong>{preview.data.will_show}</strong> menu item{preview.data.will_show === 1 ? "" : "s"} again and hide{" "}
                          <strong>{preview.data.will_hide}</strong> added since
                          {preview.data.menus_archived ? `, and archive ${preview.data.menus_archived} menu${preview.data.menus_archived === 1 ? "" : "s"} made since` : ""}
                          {preview.data.menus_put_back ? `, and put ${preview.data.menus_put_back} menu${preview.data.menus_put_back === 1 ? "" : "s"} back as they were` : ""}.
                        </div>
                        {preview.data.examples?.hide?.length ? (
                          <div style={{ fontSize: 12, color: OWNER_COLORS.muted, marginTop: 4 }}>
                            Hidden: {preview.data.examples.hide.map((x) => x.name).join(", ")}{preview.data.will_hide > preview.data.examples.hide.length ? "…" : ""}
                          </div>
                        ) : null}
                        {preview.data.examples?.show?.length ? (
                          <div style={{ fontSize: 12, color: OWNER_COLORS.muted, marginTop: 2 }}>
                            Shown again: {preview.data.examples.show.map((x) => x.name).join(", ")}{preview.data.will_show > preview.data.examples.show.length ? "…" : ""}
                          </div>
                        ) : null}
                        <div style={{ fontSize: 12, color: OWNER_COLORS.muted, marginTop: 4 }}>{preview.data.note}</div>
                        <div style={{ marginTop: 8, display: "flex", gap: 10 }}>
                          <button type="button" style={smallButton} disabled={Boolean(busy)} onClick={() => onRestore(p.id)}>
                            {busy === `restore-${p.id}` ? "Restoring…" : "Restore this menu"}
                          </button>
                          <button type="button" style={linkButton} disabled={Boolean(busy)} onClick={() => setPreview(null)}>Cancel</button>
                        </div>
                      </>
                    )}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
        <div style={{ marginTop: 10 }}>
          <button type="button" style={linkButton} disabled={Boolean(busy)} onClick={onSave}>
            {busy === "save" ? "Saving…" : "Save a restore point of the menu as it is now"}
          </button>
        </div>
      </div>
    </details>
  );
}
