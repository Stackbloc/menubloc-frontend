import React, { useEffect, useState } from "react";
import { OWNER_COLORS } from "./OwnerLayout.jsx";
import { getMenuAdditions, getMenuPlacement } from "../../lib/ownerApi.js";

/**
 * 2026-12-07 (Vistango): "Where should these menu items go?" on Menubot's review step, shown only when the restaurant
 * already has a menu showing. The choice is saved on the job (scope.add_mode, tab_name, existing_tab_name,
 * replace_confirmed) and Menubot follows it on Publish.
 *
 *   add      the current menu keeps every dish; the new ones join it (default)
 *   tab      same, and the new dishes get their own tab (works on every plan)
 *   replace  hides the dishes showing now (nothing deleted; a restore point is saved first)
 *   menus    separate menus by section name; diners see them as tabs only on plans that show menu tabs
 *
 * 2026-12-30 (Andre): with jobId, it says how many dishes read are already on the menu, lists the new ones and asks only
 * about those. onAdditions(data) gives the page the same answer.
 *
 * value = { add_mode, tab_name, existing_tab_name, replace_confirmed }; onChange(patch); onInfo(info) tells the
 * page whether the choices apply (info.has_menu).
 */

const box = (active) => ({
  display: "block",
  padding: "12px 14px",
  marginBottom: 8,
  borderRadius: 10,
  border: `1px solid ${active ? OWNER_COLORS.accent : OWNER_COLORS.line}`,
  background: active ? "#fbf8f5" : "#fff",
  cursor: "pointer",
});
const inputStyle = {
  width: "100%",
  maxWidth: 320,
  boxSizing: "border-box",
  border: `1px solid ${OWNER_COLORS.line}`,
  borderRadius: 8,
  padding: "8px 10px",
  fontFamily: "inherit",
  fontSize: 14,
  marginTop: 6,
};
const hint = { fontSize: 12, color: OWNER_COLORS.muted, lineHeight: 1.45, marginTop: 3 };

export default function MenuAddChoices({ restaurantId, dishCount, value, onChange, onInfo, disabled, jobId, revision, onAdditions, hideList }) {
  const [additions, setAdditions] = useState(null);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!restaurantId) {
      setInfo(null);
      onInfo?.(null);
      return undefined;
    }
    let stopped = false;
    getMenuPlacement(restaurantId)
      .then((data) => {
        if (stopped) return;
        setInfo(data);
        onInfo?.(data);
        if (data?.has_menu && !value.add_mode) onChange({ add_mode: data.default_mode });
      })
      .catch((err) => {
        if (!stopped) setError(err?.payload?.error || "Couldn't check where these menu items would go.");
      });
    return () => {
      stopped = true;
    };
    // Reload only when the restaurant changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  // Looked up again when the dishes change. Unknown (null) is never shown as "all new".
  useEffect(() => {
    setAdditions(null);
    onAdditions?.(null);
    if (!jobId || !restaurantId) return undefined;
    let stopped = false;
    getMenuAdditions(jobId)
      .then((data) => {
        if (stopped || !Array.isArray(data?.new_items)) return;
        setAdditions(data);
        onAdditions?.(data);
      })
      .catch(() => {});
    return () => {
      stopped = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId, restaurantId, dishCount, revision]);

  if (error) return <div style={{ ...hint, color: "#8b2e1a", marginBottom: 12 }}>{error}</div>;
  if (!info?.has_menu) return null;

  const menu = info.target_menu;
  const mode = value.add_mode || info.default_mode;
  const pick = (m) => () => {
    if (disabled) return;
    onChange({ add_mode: m, ...(m === "replace" ? {} : { replace_confirmed: false }) });
  };
  const n = dishCount || 0;
  const fresh = additions?.new_items.length;
  const known = fresh != null;
  const newWords = known ? `${fresh} new ${fresh === 1 ? "item" : "items"}` : "new menu items";
  const nothingNew = known && fresh === 0;

  return (
    <div style={{ marginTop: 16, marginBottom: 6 }}>
      {known ? (
        <div style={{ marginBottom: 12 }} data-testid="menu-additions">
          <div style={{ fontSize: 14, fontWeight: 800 }}>
            {additions.already_on_menu} of the {additions.read} dishes read are already live. {nothingNew ? "Nothing is new." : `${fresh} ${fresh === 1 ? "is" : "are"} new:`}
          </div>
          {(hideList ? [] : additions.new_items).map((item, i) => (
            <div key={`${item.name}-${i}`} style={{ display: "flex", justifyContent: "space-between", gap: 12, maxWidth: 460, fontSize: 14, padding: "2px 0" }}>
              <span>{item.name}</span>
              <span>{item.price == null || item.price === "" ? "no price" : `$${Number(item.price).toFixed(2)}`}</span>
            </div>
          ))}
          {additions.price_differences?.length ? (
            <div style={hint}>
              A different price was read for {additions.price_differences.map((d) => `${d.name} (live $${Number(d.on_menu).toFixed(2)}, read $${Number(d.in_sources).toFixed(2)})`).join(", ")}. Adding keeps the live price.
            </div>
          ) : null}
        </div>
      ) : null}
      <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 4 }}>{nothingNew ? "There is nothing to add." : known ? `Where should the ${newWords} go?` : "Where should these menu items go?"}</div>
      <div style={{ ...hint, marginBottom: 10 }}>
        This restaurant already shows <strong>{menu.visible_items} menu items</strong> on “{menu.name}”.
        {info.note ? ` ${info.note}` : ""}
      </div>

      {nothingNew ? null : (
      <>
      <div style={box(mode === "add")} onClick={pick("add")}>
        <label style={{ cursor: "pointer" }}>
          <input type="radio" name="add_mode" checked={mode === "add"} onChange={pick("add")} disabled={disabled} />{" "}
          <strong>Add to “{menu.name}”</strong>
        </label>
        <div style={hint}>The {menu.visible_items} menu items now showing stay exactly as they are. {known ? `The ${newWords} ${fresh === 1 ? "joins" : "join"} this menu.` : "Only dishes not already on it join this menu."}</div>
      </div>

      <div style={box(mode === "tab")} onClick={pick("tab")}>
        <label style={{ cursor: "pointer" }}>
          <input type="radio" name="add_mode" checked={mode === "tab"} onChange={pick("tab")} disabled={disabled} />{" "}
          <strong>Add as a new tab</strong>
        </label>
        <div style={hint}>The {known ? newWords : "new menu items"} get their own tab on “{menu.name}” (for example Breakfast). Diners see the tabs on every plan.</div>
        {mode === "tab" ? (
          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: OWNER_COLORS.muted }}>Name of the new tab</div>
            <input
              style={inputStyle}
              value={value.tab_name || ""}
              maxLength={40}
              placeholder="Breakfast"
              disabled={disabled}
              onChange={(e) => onChange({ tab_name: e.target.value })}
            />
            {menu.tabs?.length ? (
              <div style={hint}>Current tabs: {menu.tabs.join(", ")}. The new tab is added after them.</div>
            ) : (
              <>
                <div style={{ fontSize: 12, fontWeight: 700, color: OWNER_COLORS.muted, marginTop: 10 }}>Name of the tab for the menu items already there</div>
                <input
                  style={inputStyle}
                  value={value.existing_tab_name ?? ""}
                  maxLength={40}
                  placeholder="Menu"
                  disabled={disabled}
                  onChange={(e) => onChange({ existing_tab_name: e.target.value })}
                />
                <div style={hint}>For example Dinner. Leave it empty to call it “Menu”.</div>
              </>
            )}
          </div>
        ) : null}
      </div>

      </>
      )}

      <div style={box(mode === "replace")} onClick={pick("replace")}>
        <label style={{ cursor: "pointer" }}>
          <input type="radio" name="add_mode" checked={mode === "replace"} onChange={pick("replace")} disabled={disabled} />{" "}
          <strong>Replace the menu</strong>
        </label>
        <div style={hint}>Hides the {menu.visible_items} menu items showing now and shows only the {n} dishes read. Nothing is deleted, and a restore point is saved first so you can put them back.</div>
        {mode === "replace" ? (
          <div style={{ marginTop: 8, fontSize: 13 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
              <input
                type="checkbox"
                checked={value.replace_confirmed === true}
                disabled={disabled}
                onChange={(e) => onChange({ replace_confirmed: e.target.checked })}
              />
              <span>Yes, hide the {menu.visible_items} menu items now showing on “{menu.name}”.</span>
            </label>
          </div>
        ) : null}
      </div>

      {info.tabs_shown_to_diners || mode === "menus" ? (
        <div style={box(mode === "menus")} onClick={pick("menus")}>
          <label style={{ cursor: "pointer" }}>
            <input type="radio" name="add_mode" checked={mode === "menus"} onChange={pick("menus")} disabled={disabled} />{" "}
            <strong>Separate menus by section</strong>
          </label>
          <div style={hint}>Menu items are filed into Breakfast, Lunch, Drinks… menus by their section names. This plan shows those menus to diners as tabs.</div>
        </div>
      ) : null}
    </div>
  );
}
