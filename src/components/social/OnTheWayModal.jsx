/**
 * 2026-12-04 · Plan 85 (Andre, app wins): turn 🚶 On the Way on. The restaurant (and dish) come attached
 * from the menu; from My Vibe I pick them. One hour, then it ends by itself; Cancel ends it anytime.
 * No GPS, no order. Mirrors the app's OnTheWaySheet.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { getAvailability, setRightNowVibe } from "../../lib/consumerApi.js";
import { searchReportPlaces } from "../../lib/foodActivityApi.js";
import { discoverLabelOf } from "../../lib/discoverLevels.js";
import { trackSocialAction } from "../../lib/engagementTracking.js";
import { parseAvailability, untilLabel } from "../../lib/myVibe.js";
import { socialModal as st } from "./socialModalStyles.js";

function useTypedSearch(query, params) {
  const [rows, setRows] = useState([]);
  const typed = query.trim();
  const key = JSON.stringify(params);
  useEffect(() => {
    if (typed.length < 2) return undefined;
    let alive = true;
    const t = setTimeout(() => {
      searchReportPlaces({ ...JSON.parse(key), q: typed, limit: 6 })
        .then((r) => alive && setRows(r?.results || []))
        .catch(() => alive && setRows([]));
    }, 220);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [typed, key]);
  return typed.length >= 2 ? rows : [];
}

function PlacePicker({ onPick }) {
  const [q, setQ] = useState("");
  const rows = useTypedSearch(q, { type: "restaurant" });
  const typed = q.trim();
  return (
    <div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Which restaurant?" aria-label="Which restaurant?" autoComplete="off" style={st.input} data-testid="on-the-way-search" />
      {rows.map((r) => {
        const id = Number(r.restaurant_id ?? r.id);
        const name = String(r.restaurant_name || r.name || "").trim();
        if (!(id > 0) || !name) return null;
        return (
          <button key={id} type="button" style={st.row} onClick={() => onPick({ id, name })} data-testid={`on-the-way-place-${id}`}>
            {name}
            <span style={st.note}> {[r.city, r.state].filter(Boolean).join(", ")}</span>
          </button>
        );
      })}
      {typed.length >= 2 ? (
        // Not on Menuply: use my words. Nothing is added to Menuply.
        <button type="button" style={st.row} onClick={() => onPick({ id: null, name: typed.slice(0, 120) })} data-testid="on-the-way-place-typed">
          Use “{typed}”
          <span style={st.note}> Not on Menuply yet</span>
        </button>
      ) : null}
    </div>
  );
}

/** Optional: a dish from that restaurant's menu. */
function DishPicker({ place, dish, onPick }) {
  const [q, setQ] = useState("");
  const rows = useTypedSearch(q, { type: "menu_item", restaurant_id: place.id });
  if (dish) {
    return (
      <button type="button" style={st.link} onClick={() => onPick(null)} data-testid="on-the-way-dish-remove">
        Remove the dish ›
      </button>
    );
  }
  return (
    <div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add a dish (optional)" aria-label="Add a dish (optional)" autoComplete="off" style={st.input} data-testid="on-the-way-dish-search" />
      {rows.map((r) => {
        const id = Number(r.menu_item_id ?? r.id);
        const name = String(r.item_name || r.name || "").trim();
        if (!(id > 0) || !name) return null;
        return (
          <button key={id} type="button" style={st.row} onClick={() => onPick({ id, name })} data-testid={`on-the-way-dish-${id}`}>
            {name}
          </button>
        );
      })}
    </div>
  );
}

/** props: restaurant {id,name} | null (pick here; id null = typed in), dish {id|null,name} | null, onClose, onChanged(availability body). */
export default function OnTheWayModal({ restaurant = null, dish = null, onClose, onChanged }) {
  const [picked, setPicked] = useState(restaurant ? { place: restaurant, dish } : null);
  const [body, setBody] = useState(null);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let alive = true;
    getAvailability()
      .then((b) => alive && setBody(b))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const state = parseAvailability(body);
  const vibe = state?.activeVibe || null;
  const run = vibe?.kind === "on_the_way" ? vibe.onTheWay : null;
  // Already on the way there (and not switching to another dish): show it, with Cancel.
  const samePlace = Boolean(run && picked && (picked.place.id ? run.restaurantId === picked.place.id : !run.restaurantId && run.restaurantName === picked.place.name));
  const here = samePlace && (!picked?.dish || run.itemName === picked.dish.name);
  const replacing = here ? null : vibe?.label || (state?.hungry ? "Hungry now" : null);
  const audience = discoverLabelOf(body?.availability?.audience || "") || "your vibe setting";

  async function change(next) {
    if (!picked || busy) return;
    setBusy(true);
    setError("");
    try {
      const placeId = picked.place.id;
      const saved = await setRightNowVibe(
        next !== "start"
          ? { kind: null }
          : placeId
            ? { kind: "on_the_way", restaurant_id: placeId, ...(picked.dish?.id ? { menu_item_id: picked.dish.id } : {}) }
            : { kind: "on_the_way", place_name: picked.place.name, ...(address.trim() ? { place_address: address.trim() } : {}) },
      );
      if (next === "start" && placeId) trackSocialAction(picked.place.id, picked.dish?.id, "on_the_way");
      setBody(saved);
      onChanged?.(saved);
      if (next === "cancel") onClose?.();
    } catch (err) {
      setError(err?.message || "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div role="presentation" style={st.backdrop} onClick={(e) => { e.stopPropagation(); onClose?.(); }}>
      <div role="dialog" aria-modal="true" aria-label="On the Way" style={st.panel} onClick={(e) => e.stopPropagation()} data-testid="on-the-way-sheet">
        <h2 style={st.title}>🚶 On the Way</h2>
        {!picked ? (
          <PlacePicker onPick={(place) => setPicked({ place, dish: null })} />
        ) : (
          <>
            <div>
              <p style={st.strong} data-testid="on-the-way-place">{picked.place.name}</p>
              {picked.dish ? <p style={st.body} data-testid="on-the-way-dish">{picked.dish.name}</p> : null}
              {here && run?.address ? <p style={st.note}>{run.address}</p> : null}
              {restaurant ? null : (
                <button type="button" style={st.link} onClick={() => setPicked(null)} data-testid="on-the-way-change">Change restaurant ›</button>
              )}
            </div>
            {!restaurant && !here && picked.place.id ? <DishPicker place={picked.place} dish={picked.dish} onPick={(d) => setPicked({ place: picked.place, dish: d })} /> : null}
            {!here && !picked.place.id ? (
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address (optional)" aria-label="Address (optional)" maxLength={200} autoComplete="off" style={st.input} data-testid="on-the-way-address" />
            ) : null}
            {here ? (
              <p style={st.on} data-testid="on-the-way-on">{`You're on the way ${untilLabel(vibe?.until, now) || "for 1 hour"}. Connects can ask to join.`}</p>
            ) : (
              <>
                <p style={st.note}>Lasts 1 hour, then ends by itself. Cancel anytime.</p>
                <p style={st.note} data-testid="on-the-way-who">{`Who sees it: ${audience}. Change it in My Vibe → Who can find you. Only Connects can ask to join.`}</p>
                <p style={st.note}>Your location isn’t shared, and nothing is ordered.</p>
                {replacing ? <p style={st.note} data-testid="on-the-way-replaces">{`Replaces “${replacing}”.`}</p> : null}
              </>
            )}
          </>
        )}
        {error ? <p role="alert" style={st.error} data-testid="on-the-way-error">{error}</p> : null}
        <div style={st.actions}>
          <button type="button" style={st.quiet} disabled={busy} onClick={() => (here ? change("cancel") : onClose?.())} data-testid={here ? "on-the-way-cancel" : "on-the-way-close"}>
            {here ? "Cancel On the Way" : "Not now"}
          </button>
          {here ? (
            <button type="button" style={st.go} onClick={() => onClose?.()} data-testid="on-the-way-done">Done</button>
          ) : picked ? (
            <button type="button" style={st.go} disabled={busy} onClick={() => change("start")} data-testid="on-the-way-start">Start ›</button>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
