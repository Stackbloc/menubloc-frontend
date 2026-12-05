import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useConsumer } from "../../context/ConsumerContext.jsx";
import { likeButtonVisualStyle } from "../../lib/likeButtonStyles.js";
import IconHoverLabel from "../IconHoverLabel.jsx";
import ThumbsUpIcon from "../icons/ThumbsUpIcon.jsx";
import DishVideoCommentSheet from "./DishVideoCommentSheet.jsx";

/**
 * Ghost "Comment" control on a dish (Andre, 2026-10-22): opens the video comment sheet with the
 * dish auto-tagged. Signed-out diners go to sign in and come back.
 * 2026-12-05 (Andre): Review reads Endorse, with a thumbs-up.
 */
export default function DishVideoCommentButton({
  menuItemId,
  menuItemName = "",
  restaurantId = null,
  tone = "ghost",
  size = "row",
  dark = false,
  onPosted,
}) {
  const [open, setOpen] = useState(false);
  const { isAuthenticated } = useConsumer();
  const navigate = useNavigate();
  const location = useLocation();
  if (menuItemId == null || String(menuItemId).trim() === "") return null;

  const ghost = tone === "ghost";
  const dim = size === "row" ? 28 : size === "compact" ? 32 : typeof size === "number" ? size : 36;
  const iconSize = size === "row" ? 14 : size === "compact" ? 15 : Math.max(14, Math.round(dim * 0.5));

  function handleClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      const next = `${location.pathname}${location.search}`;
      navigate(`/account/login?next=${encodeURIComponent(next)}`);
      return;
    }
    setOpen(true);
  }

  return (
    <>
      <IconHoverLabel label="Endorse">
        <button
          type="button"
          data-testid="menu-item-video-comment"
          aria-label="Endorse with a video"
          title="Endorse"
          onClick={handleClick}
          style={{
            ...likeButtonVisualStyle({ selected: false, inline: false, ghost, dark, loading: false }),
            width: dim,
            height: dim,
            minWidth: dim,
            minHeight: dim,
          }}
        >
          <ThumbsUpIcon size={iconSize} />
        </button>
      </IconHoverLabel>
      <DishVideoCommentSheet
        open={open}
        onClose={() => setOpen(false)}
        menuItemId={menuItemId}
        menuItemName={menuItemName}
        restaurantId={restaurantId}
        onPosted={onPosted}
      />
    </>
  );
}
