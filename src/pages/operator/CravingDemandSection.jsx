/**
 * "Cravings near you": how many diners in the restaurant's city are craving a food it serves, and
 * offers for them (Andre 2026-12-26). Counts only: no diner is ever named or listed, and each count
 * is printed exactly as the server sends it ("under 5" included), never added or subtracted.
 */

import React, { useCallback, useEffect, useState } from "react";
import * as api from "../../lib/operatorApi.js";

export const isCravingOffer = (item) => String(item?.food_interest_key || "").startsWith("craving:");

const COUNT_LABELS = [
  ["craving_now", "Craving now"],
  ["asked_for_you", "Asked for you by name"],
];
const MEAL_LABELS = [
  ["breakfast", "Breakfast"],
  ["lunch", "Lunch"],
  ["dinner", "Dinner"],
  ["late", "Late night"],
];
const EMPTY_DRAFT = { food_key: "", title: "", detail: "", hours: "24", publish: true };

const LABEL = { display: "block", fontSize: 13, fontWeight: 800, color: "#0f1720", marginBottom: 14 };
const SMALL = { fontSize: 13, color: "#667085" };
const ROW = { border: "1px solid #e4e9f0", borderRadius: 12, padding: "12px 14px", background: "#f8fafc", marginBottom: 10 };
const GHOST = { borderRadius: 8, background: "#fff", padding: "6px 10px", fontWeight: 700, cursor: "pointer" };

function endText(item) {
  if (!item.ends_at) return "";
  const end = new Date(item.ends_at);
  const when = end.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return ` · ${end.getTime() <= Date.now() ? "ended" : "ends"} ${when}`;
}

export default function CravingDemandSection({ restaurantId, cardStyle, inputStyle }) {
  const [demand, setDemand] = useState(null);
  const [failed, setFailed] = useState(false);
  const [offers, setOffers] = useState([]);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await api.getCravingDemand(restaurantId);
      setDemand(response);
      const list = await api.listRestaurantMealIntel(restaurantId);
      setOffers((list.items || []).filter(isCravingOffer));
    } catch (error) {
      // Switched off for everyone: the card does not exist.
      if (error.payload?.code !== "craving_off") setFailed(true);
    }
  }, [restaurantId]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(action) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      setMessage(error.payload?.error || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!demand && !failed) return null;

  const foods = demand?.foods || [];
  const foodKey = draft.food_key || String(foods[0]?.food_key ?? "");
  const foodLabel = (item) => {
    const key = String(item.food_interest_key).slice("craving:".length);
    return foods.find((food) => String(food.food_key) === key)?.label || "";
  };
  const set = (field) => (event) => {
    const value = field === "publish" ? event.target.checked : event.target.value;
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const create = (event) => {
    event.preventDefault();
    if (!draft.title.trim()) {
      setMessage("Add an offer title.");
      return;
    }
    run(async () => {
      const response = await api.createCravingOffer(restaurantId, {
        food_key: Number(foodKey),
        title: draft.title.trim(),
        detail: draft.detail.trim(),
        hours: Number(draft.hours),
        publish: draft.publish,
      });
      setOffers((current) => [response.item, ...current]);
      setDraft((current) => ({ ...current, title: "", detail: "" }));
    });
  };

  const publish = (id) =>
    run(async () => {
      const response = await api.publishRestaurantMealIntel(restaurantId, id);
      setOffers((current) => current.map((row) => (row.id === id ? response.item : row)));
    });

  const archive = (id) =>
    run(async () => {
      await api.archiveRestaurantMealIntel(restaurantId, id);
      setOffers((current) => current.filter((row) => row.id !== id));
    });

  return (
    <div style={cardStyle} data-testid="operator-cravings">
      <div style={{ fontSize: 18, fontWeight: 800, color: "#0f1720", marginBottom: 6 }}>Cravings near you</div>
      {failed ? (
        <div style={SMALL}>Cravings couldn't be loaded. Reload the page to try again.</div>
      ) : (
        <>
          <div style={{ fontSize: 14, color: "#475467", lineHeight: 1.6, marginBottom: 14 }}>
            Diners in {demand.city || "your city"} craving a food on your published menu. You see counts only, never who.
          </div>

          {foods.length === 0 ? (
            <div style={SMALL}>No food on your published menu is matched to cravings yet.</div>
          ) : (
            <>
              {foods.map((food) => (
                <div key={food.food_key} style={ROW}>
                  <div style={{ fontWeight: 800, color: "#0f1720", marginBottom: 6 }}>{food.label}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 18px", ...SMALL }}>
                    {COUNT_LABELS.map(([key, label]) => (
                      <span key={key}>
                        {label}: <strong style={{ color: "#0f1720" }}>{food[key]}</strong>
                      </span>
                    ))}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 18px", marginTop: 4, ...SMALL }}>
                    {MEAL_LABELS.map(([key, label]) => (
                      <span key={key}>
                        {label}: {food.by_meal?.[key]}
                      </span>
                    ))}
                  </div>
                </div>
              ))}

              <form onSubmit={create} style={{ marginTop: 16 }}>
                <label style={LABEL}>
                  Food
                  <select value={foodKey} onChange={set("food_key")} style={{ ...inputStyle, marginTop: 6 }}>
                    {foods.map((food) => (
                      <option key={food.food_key} value={String(food.food_key)}>
                        {food.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={LABEL}>
                  Offer title
                  <input value={draft.title} onChange={set("title")} style={{ ...inputStyle, marginTop: 6 }} />
                </label>
                <label style={LABEL}>
                  Offer detail (optional)
                  <input value={draft.detail} onChange={set("detail")} style={{ ...inputStyle, marginTop: 6 }} />
                </label>
                <label style={LABEL}>
                  Runs for (hours, 1 to 168)
                  <input type="number" min="1" max="168" step="1" value={draft.hours} onChange={set("hours")} style={{ ...inputStyle, marginTop: 6 }} />
                </label>
                <label style={{ display: "flex", gap: 8, alignItems: "center", ...SMALL, marginBottom: 14 }}>
                  <input type="checkbox" checked={draft.publish} onChange={set("publish")} />
                  Publish right away
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  style={{ border: "none", borderRadius: 12, background: busy ? "#98a2b3" : "#124734", color: "#fff", padding: "12px 18px", fontSize: 14, fontWeight: 800, cursor: busy ? "wait" : "pointer" }}
                >
                  {busy ? "Saving…" : "Create craving offer"}
                </button>
              </form>
            </>
          )}

          {message ? (
            <div role="alert" style={{ color: "#b42318", fontSize: 13, marginTop: 10 }}>{message}</div>
          ) : null}

          {offers.length ? (
            <ul style={{ listStyle: "none", margin: "16px 0 0", padding: 0 }}>
              {offers.map((item) => (
                <li key={item.id} style={ROW}>
                  <div style={{ fontWeight: 800, color: "#0f1720" }}>{item.title}</div>
                  {item.detail ? <div style={SMALL}>{item.detail}</div> : null}
                  <div style={{ fontSize: 12, color: "#667085", marginTop: 4 }}>
                    {[foodLabel(item), item.status].filter(Boolean).join(" · ")}
                    {endText(item)}
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    {item.status !== "published" ? (
                      <button type="button" disabled={busy} onClick={() => publish(item.id)} style={{ ...GHOST, border: "1px solid #124734", color: "#124734" }}>
                        Publish
                      </button>
                    ) : null}
                    <button type="button" disabled={busy} onClick={() => archive(item.id)} style={{ ...GHOST, border: "1px solid #d6dde7", color: "#667085" }}>
                      Archive
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  );
}
