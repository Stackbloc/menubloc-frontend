/**
 * 2026-12-04 · Plan 85 (Andre, app wins): the open social strip. Shown without a tap at the top of a
 * menu — under the picked dish when the menu opened on one (search, clip, deal, a shared link), else
 * for the restaurant. Always these six, in this order. Invite and On the Way stand out: filled plum,
 * white icon. Every action reuses the existing Invite, Share, review, Wish List and Fav pieces.
 * Mirrors the app's components/menu/SocialStrip.tsx.
 */
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useConsumer } from "../../context/ConsumerContext.jsx";
import useMenuItemLike from "../../hooks/useMenuItemLike.js";
import useRestaurantFollow from "../../hooks/useRestaurantFollow.js";
import useWishListEntry from "../../hooks/useWishListEntry.js";
import { trackSocialAction, trackSocialStrip } from "../../lib/engagementTracking.js";
import { FOOD_COMMENTS_HASH } from "../../lib/foodCommentsScroll.js";
import { parseMenuItemRouteId } from "../../lib/menuItemIdentity.js";
import { PLUM } from "../../lib/onTheWay.js";
import { SOCIAL_ACTIONS, STRIP_LOOK, STRIP_QUIET, seenStrips } from "../../lib/socialStrip.js";
import DishVideoCommentSheet from "../comments/DishVideoCommentSheet.jsx";
import AppIcon from "../icons/AppIcon.jsx";
import InviteToEatModal from "../InviteToEatModal.jsx";
import MenuItemReviewChooser from "../menu/MenuItemReviewChooser.jsx";
import ShareModal from "../share/ShareModal.jsx";
import { buildDishShareData, buildMenuShareMetadata } from "../share/shareUtils.js";
import OnTheWayModal from "./OnTheWayModal.jsx";
import RestaurantReviewModal from "./RestaurantReviewModal.jsx";

const NOT_FOR_THIS_DISH = "Not available for this dish yet.";

/**
 * props: restaurant { id, name, slug, city, state, logoUrl }, dish { id, name, ... } | null,
 * source: social_strip subtype (menu | search | clip | deal | wall | feed | link | mealtime | profile | vibe).
 * Restaurant profile (Andre 2026-12-04): lead = the Menu item before the six; omit = keys that don't apply;
 * onReview = a page's own review destination; quiet = the profile's dark banner.
 */
export default function SocialStrip({ restaurant, dish = null, source = "menu", style = null, lead = null, omit = null, onReview = null, followSource = "social_strip", quiet = false }) {
  const { isAuthenticated } = useConsumer();
  const navigate = useNavigate();
  const location = useLocation();
  const rid = Number(restaurant?.id) > 0 ? Number(restaurant.id) : null;
  const restaurantName = String(restaurant?.name || "").trim() || "this restaurant";
  const parsed = dish ? parseMenuItemRouteId(dish.id) : null;
  const dishId = parsed?.kind === "ck" ? parsed.numericId : null;
  const dishName = dish ? String(dish.name || "").trim() || "this dish" : "";
  const subject = dish ? dishName : restaurantName;
  // A dish without a Menuply item number (franchise route id) can't be saved as that dish.
  const unsaveable = Boolean(dish) && !dishId;

  const wish = useWishListEntry({ menuItemId: dishId, menuItemName: dishName, restaurantId: unsaveable ? null : rid, restaurantName });
  const like = useMenuItemLike(dishId);
  const follow = useRestaurantFollow(dish ? null : rid, { source: followSource, restaurantName });
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!rid) return;
    const key = `${rid}:${dishId || ""}:${source}`;
    if (seenStrips.has(key)) return;
    seenStrips.add(key);
    trackSocialStrip(rid, dishId, source);
  }, [rid, dishId, source]);

  if (!rid) return null;

  // Come back to the same dish after signing in (the menu drops ?highlightItem= once it has marked the row).
  const signIn = () => {
    const params = new URLSearchParams(location.search || "");
    if (dish?.id != null && location.pathname.endsWith("/menu")) params.set("highlightItem", String(dish.id));
    const search = params.toString();
    navigate(`/account/login?next=${encodeURIComponent(`${location.pathname}${search ? `?${search}` : ""}`)}`);
  };

  function act(key) {
    setNote("");
    // On the Way is counted when it starts (the window).
    if (key !== "on_the_way") trackSocialAction(rid, dishId, key);
    if (key === "invite" || key === "share") setOpen(key);
    else if (key === "on_the_way") {
      if (!isAuthenticated) signIn();
      else setOpen(key);
    } else if (key === "review" && onReview) onReview();
    else if (key === "review") setOpen(dish ? "review" : "restaurant_review");
    else if (unsaveable) setNote(NOT_FOR_THIS_DISH);
    else if (key === "wish_list") wish.toggle();
    else if (dish) like.toggle();
    else follow.toggleFollow();
  }

  const on = { wish_list: !unsaveable && wish.added, fav: dish ? like.liked : follow.followed };
  const share = dish
    ? buildDishShareData({ restaurant: { ...restaurant, name: restaurantName }, menuItem: { ...dish, id: dish.id, name: dishName } })
    : buildMenuShareMetadata({ restaurantName, restaurantSlug: restaurant?.slug, restaurantId: rid, city: restaurant?.city, state: restaurant?.state, logoUrl: restaurant?.logoUrl });
  const close = () => setOpen(null);
  const message = note || wish.error || follow.error;

  return (
    // The strip and its windows never reach the row, sheet or backdrop behind them.
    <div style={style} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <div role="group" aria-label={`Social actions for ${subject}`} style={quiet ? { ...st.strip, ...STRIP_QUIET.strip } : st.strip} data-quiet={quiet || undefined} data-testid={dish ? "social-strip-dish" : "social-strip-restaurant"}>
        {lead ? (
          <div style={st.action} data-testid="social-lead">
            {lead}
          </div>
        ) : null}
        {SOCIAL_ACTIONS.filter((a) => !omit?.includes(a.key)).map((a) => {
          const active = Boolean(on[a.key]);
          const fillable = a.key === "wish_list" || a.key === "fav";
          return (
            <button
              key={a.key}
              type="button"
              aria-label={`${a.label}: ${subject}`}
              aria-pressed={fillable ? active : undefined}
              onClick={() => act(a.key)}
              style={st.action}
              data-testid={`social-${a.key}`}
            >
              <span style={{ ...st.circle, ...(quiet ? { background: STRIP_QUIET.circle } : a.strong ? st.strong : null) }}>
                {a.emoji ? (
                  <span aria-hidden="true" style={{ fontSize: 18, lineHeight: 1 }}>{a.emoji}</span>
                ) : (
                  <AppIcon name={a.icon} size={15} color={quiet ? STRIP_QUIET.ink : a.strong ? "#ffffff" : PLUM.fill} filled={fillable && active} />
                )}
              </span>
              <span style={{ ...st.label, ...(quiet ? { color: STRIP_QUIET.ink } : null), fontWeight: (a.strong && !quiet) || active ? 700 : 500 }}>{a.label}</span>
            </button>
          );
        })}
      </div>
      {message ? <p role="status" style={st.message}>{message}</p> : null}

      {open === "invite" ? (
        <InviteToEatModal open onClose={close} restaurantId={rid} restaurantName={restaurantName} menuItemId={dishId} menuItemName={dish ? dishName : null} />
      ) : null}
      {open === "share" ? (
        <ShareModal
          open
          onClose={close}
          shareData={share}
          variant={dish ? "dish" : "menu"}
          analyticsContext={{ restaurantId: rid, restaurantSlug: restaurant?.slug || null, menuItemId: dishId, menuItemName: dish ? dishName : null, pageType: "social_strip", shareTarget: dish ? "dish" : "menu" }}
        />
      ) : null}
      {open === "on_the_way" ? (
        <OnTheWayModal restaurant={{ id: rid, name: restaurantName }} dish={dish ? { id: dishId, name: dishName } : null} onClose={close} />
      ) : null}
      {open === "restaurant_review" ? <RestaurantReviewModal restaurant={{ id: rid, name: restaurantName }} onClose={close} /> : null}
      {dish ? (
        <>
          <MenuItemReviewChooser
            open={open === "review"}
            dishName={dishName}
            allowVideo={Boolean(dishId)}
            onWritten={() => {
              close();
              navigate(`/menu-items/${encodeURIComponent(String(dish.id))}?from=menu#${FOOD_COMMENTS_HASH}`);
            }}
            onVideo={() => {
              if (!isAuthenticated) signIn();
              else setOpen("video");
            }}
            onClose={close}
          />
          {/* The existing video comment sheet, unchanged: Review keeps video comments. */}
          <DishVideoCommentSheet open={open === "video"} onClose={close} menuItemId={dishId} menuItemName={dishName} restaurantId={rid} />
        </>
      ) : null}
    </div>
  );
}

const st = {
  // Its own light card, so it reads the same on light and dark menu designs. Six fit one row at 320px.
  strip: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 2, padding: "6px 6px", borderRadius: 12, border: `1px solid ${PLUM.border}`, background: "#fff", maxWidth: 400, width: "100%", boxSizing: "border-box", margin: "0 auto" },
  action: { display: "flex", flexDirection: "column", alignItems: "center", gap: 3, minWidth: 0, minHeight: 44, padding: 0, border: "none", background: "none", cursor: "pointer", fontFamily: "inherit" },
  circle: { ...STRIP_LOOK.circle, background: PLUM.soft },
  strong: { background: PLUM.fill },
  label: { ...STRIP_LOOK.label, color: PLUM.fill },
  message: { margin: "4px 0 0", fontSize: 12, textAlign: "center", color: "#B42318", background: "#fff", borderRadius: 8 },
};
