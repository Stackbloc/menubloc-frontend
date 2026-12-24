/**
 * TikTok-style See Who's Eating fullscreen reel.
 * Feed home: sound on by default (muted fallback if autoplay blocked). Tap/click toggles mute.
 * Screen name → poster profile (anyone, signed in or not — Connect lives on the profile).
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useOrderCart } from "../../../context/OrderCartContext.jsx";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ShareButton from "../../../components/share/ShareButton.jsx";
import InviteToEatModal from "../../../components/InviteToEatModal.jsx";
import FeedMenuBrowserPipOverlay from "../../../components/consumer/feed/FeedMenuBrowserPipOverlay.jsx";
import FeedPipExpandButton from "../../../components/consumer/feed/FeedPipExpandButton.jsx";
import FeedVideoActionRail from "../../../components/consumer/feed/FeedVideoActionRail.jsx";
// 2026-11-22: no "USC Cluster" chip on clips (app dd4b302); the rail's Wall + Clusters circles instead.
import useFeedRailClusterLinks from "../../../hooks/useFeedRailClusterLinks.js";
import {
  MENUPY_CLOSE_LIVE_FEED_FULLSCREEN,
  stripMediaUrlFragment,
} from "../../../lib/menuplyLiveFeedControl.js";
import { OPEN_FEED_MENU_BROWSER_EVENT } from "../../../lib/feedMenuBrowserNav.js";
import { MY_MENUPLY_PROFILE_PATH } from "../../../lib/myMenuplyRoutes.js";
import {
  liveFeedPosterDisplayName,
  liveFeedCreatorProfilePath,
  isLiveFeedRestaurantCreator,
  isLiveFeedGuestCreator,
  liveFeedSponsoredBadge,
} from "../../../lib/liveFeedCategory.js";
import FeedPlaceCaption from "../../../components/consumer/feed/FeedPlaceCaption.jsx";
import FeedVideoWatchLink from "../../../components/consumer/feed/FeedVideoWatchLink.jsx";
import { FEED_EMPTY_FIRST_VISIT_PROMPT_COPY } from "../../../lib/feedEmptyFirstVisitPrompt.js";
import {
  recordFeedMenuOpen,
  restaurantRefFromFeedItem,
} from "../../../lib/feedMenuLibrary.js";
import {
  buildBrowseMenuTrail,
  queueNextRestaurantClip,
  clampBrowseTrailIndex,
} from "../../../lib/feedMenuBrowserTrail.js";
import { buildFeedVideoShareData, feedClipSharePath, feedClipShareUrl } from "../../../lib/feedShare.js";
import {
  attemptFeedVideoAutoplay,
  defaultFeedVideoMuted,
  isManagerForcedMute,
  feedVideoElementStyle,
  tearDownFeedVideoElement,
} from "../../../lib/feedVideoPresentation.js";
import { useFeedShellDesktop } from "../../../lib/useFeedShellDesktop.js";
import {
  formatVerticalReelCue,
  formatVerticalReelNavHint,
} from "../../../lib/feedVerticalReelNavigationCopy.js";
import MenuplyAccountInviteCard from "../../../components/consumer/MenuplyAccountInviteCard.jsx";
import { feedListKeepsPosition, wrapEndlessFeedNext } from "../../../lib/shuffleProfileVideos.js";
import { clearStuckMediaChrome, restoreDocumentScroll } from "./pendingHighlightMedia.js";
import FeedVideoPlayPauseButton, { PIP_PAUSE_TITLE } from "../../../components/consumer/feed/FeedVideoPlayPauseButton.jsx";
import ClipSafetyMenu from "../../../components/safety/ClipSafetyMenu.jsx";
import AppIcon from "../../../components/icons/AppIcon.jsx";
import FeedPeopleStrip from "../../../components/consumer/feed/FeedPeopleStrip.jsx";
import FeedCommentsSheet from "../../../components/consumer/feed/FeedCommentsSheet.jsx";
import FeedMenuSpaceKey, { FEED_CAPTION_ABOVE_MENU_KEY } from "../../../components/consumer/feed/FeedMenuSpaceKey.jsx";
import { feedItemCommentsOn } from "../../../lib/feedComments.js";

const SWIPE_MIN_PX = 56;

/**
 * @param {"modal"|"feedHome"} variant
 *   modal — My Menuply overlay (exit closes).
 *   feedHome — primary Feed shell (no exit; swipe down on first stays; bottom padding for shell nav).
 */
// Clip kinds the backend accepts a report for (sponsored cards are not diner clips).
const REPORTABLE_KINDS = new Set(["ate", "want", "plan", "event", "managed", "cooking"]);

export default function SeeWhosEatingFullscreen({
  items = [],
  startIndex = 0,
  isAuthenticated = false,
  viewerUserId = null,
  onClose,
  variant = "modal",
  bottomInset = 0,
  desktopFeedShell = false,
  headerSlot = null,
  showEmptyFirstVisitPrompt = false,
  sharedClipId = "",
  /** Feed comments (mig 0423): ?comment= from a notification opens the comments of the shared clip. */
  sharedCommentId = null,
  showSharedAccountInvite = false,
  onLoadMore = null,
  hasMore = false,
  loadingMore = false,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const isDesktopViewport = useFeedShellDesktop();
  const isFeedHome = variant === "feedHome";
  /** Feed home keeps a local playlist so wrap can reshuffle without ending the reel. */
  const [playlist, setPlaylist] = useState(() => (Array.isArray(items) ? items : []));
  const [index, setIndex] = useState(startIndex);
  const [videoMuted, setVideoMuted] = useState(() => defaultFeedVideoMuted(variant));
  const [inviteOpen, setInviteOpen] = useState(false);
  // Invite to eat from a Connect's comment: { to: { userId, name }, restaurant: { id, name } }.
  const [commentInvite, setCommentInvite] = useState(null);
  const [railShareOpen, setRailShareOpen] = useState(false);
  // Viewer pause (play/pause circle). Invite/Share also holds the clip so the reel cannot
  // advance to a different video while someone is sharing it.
  const [userPaused, setUserPaused] = useState(false);
  // Feed comments sheet (mig 0423): the clip holds its place and pauses while comments are open.
  const [commentsOpen, setCommentsOpen] = useState(false);
  const commentsOpenRef = useRef(false);
  commentsOpenRef.current = commentsOpen;
  // Counts changed by this viewer (posted / deleted) since the Feed page loaded: { "ate:12": 4 }.
  const [commentCounts, setCommentCounts] = useState({});
  const autoOpenedCommentsRef = useRef(false);
  const holdPlayback = userPaused || inviteOpen || railShareOpen || commentsOpen || Boolean(commentInvite);
  const holdPlaybackRef = useRef(holdPlayback);
  holdPlaybackRef.current = holdPlayback;
  /** Menu Browser session: open Feed index + which discussed-menu trail slot is showing. */
  const [browseSession, setBrowseSession] = useState(null);
  const videoRef = useRef(null);
  const touchStartY = useRef(null);
  const pipSwipeStartY = useRef(null);
  const ignoreVideoClickRef = useRef(false);
  const pendingAdvanceAfterLoadRef = useRef(null);
  const activeItems = isFeedHome ? playlist : items;
  const item = activeItems[index] || null;
  const feedShareData = useMemo(() => (item ? buildFeedVideoShareData(item) : null), [item]);
  const itemCommentCount = feedItemCommentsOn(item)
    ? (Object.prototype.hasOwnProperty.call(commentCounts, item.id) ? commentCounts[item.id] : item.comment_count)
    : null;
  const inviteVideoShareUrl = useMemo(
    () => (item?.id ? feedClipShareUrl(item.id) : ""),
    [item?.id]
  );
  const sharedClipNextPath = feedClipSharePath(sharedClipId) || "/feed";

  useEffect(() => {
    setPlaylist(Array.isArray(items) ? items : []);
  }, [items]);

  // A notification link (/feed?clip=ate:12&comment=34) opens that clip's comments once.
  useEffect(() => {
    if (autoOpenedCommentsRef.current || !sharedCommentId || !item || !feedItemCommentsOn(item)) return;
    if (String(item.id) !== String(sharedClipId)) return;
    autoOpenedCommentsRef.current = true;
    setCommentsOpen(true);
  }, [item, sharedClipId, sharedCommentId]);

  // Comments belong to one clip: moving to another closes the sheet (not on first render, so the
  // notification auto-open above survives).
  const commentsClipIdRef = useRef(item?.id);
  useEffect(() => {
    if (commentsClipIdRef.current === item?.id) return;
    commentsClipIdRef.current = item?.id;
    setCommentsOpen(false);
  }, [item?.id]);

  useEffect(() => {
    const pendingIndex = pendingAdvanceAfterLoadRef.current;
    if (pendingIndex == null) return;
    if (playlist.length > pendingIndex) {
      pendingAdvanceAfterLoadRef.current = null;
      setIndex(pendingIndex);
    } else if (!hasMore && !loadingMore) {
      pendingAdvanceAfterLoadRef.current = null;
    }
  }, [playlist.length, hasMore, loadingMore]);

  // Restart at startIndex only for a fresh list. A Load More page (or a removed clip) keeps the
  // viewer's place — resetting on length used to jump back to clip 0 and replay the first batch.
  const prevItemsRef = useRef(items);
  useEffect(() => {
    const prevItems = prevItemsRef.current;
    prevItemsRef.current = items;
    const last = Math.max(0, (Array.isArray(items) ? items.length : 0) - 1);
    if (prevItems !== items && feedListKeepsPosition(prevItems, items)) {
      setIndex((i) => Math.min(i, last));
      return;
    }
    setIndex(Math.min(Math.max(0, startIndex), last));
  }, [startIndex, items]);

  useEffect(() => {
    setVideoMuted(isManagerForcedMute(item) || defaultFeedVideoMuted(variant));
    setInviteOpen(false);
    // Do not clear browseSession — Browse trail stays independent of Feed navigation.
  }, [index, item?.id, item?.play_muted, variant]);

  const restaurantRef = restaurantRefFromFeedItem(item);
  // 2026-11-22: Wall + Clusters circles under Share, only where the diner's city has them (app dd4b302).
  const { wallHref: railWallHref, clustersHref: railClustersHref } = useFeedRailClusterLinks();
  const menuBrowserOpen = Boolean(browseSession);
  // Ordering from the Feed menu (Andre, 2026-10-12): once something is in the basket the clip
  // loops instead of auto-advancing, so the menu never switches restaurants mid-order. Arrows /
  // swipes still move on; auto-advance resumes after checkout clears the basket.
  const { itemCount: basketItemCount = 0 } = useOrderCart();
  const holdForOrder = menuBrowserOpen && basketItemCount > 0;
  // Item id whose sponsored play limit already moved the Feed on (fires once per clip).
  const sponsoredCapRef = useRef(null);
  const browseTrail = useMemo(() => {
    if (!browseSession) return [];
    return buildBrowseMenuTrail(
      activeItems,
      browseSession.openIndex,
      index,
      restaurantRefFromFeedItem
    );
  }, [browseSession, activeItems, index]);
  const browseTrailIndex = clampBrowseTrailIndex(
    browseSession?.trailIndex ?? 0,
    browseTrail.length
  );
  const browseRestaurantRef = browseTrail[browseTrailIndex] || null;

  useEffect(() => {
    if (!browseSession) return;
    const clamped = clampBrowseTrailIndex(browseSession.trailIndex, browseTrail.length);
    if (clamped === browseSession.trailIndex) return;
    setBrowseSession((prev) => (prev ? { ...prev, trailIndex: clamped } : null));
  }, [browseSession, browseTrail.length]);

  // Video advance while Menu Browser is open → menu follows the playing restaurant.
  useEffect(() => {
    if (!browseSession) return;
    const ref = restaurantRefFromFeedItem(item);
    if (!ref?.restaurant_id) return;
    recordFeedMenuOpen(ref);
    setBrowseSession((prev) => {
      if (!prev) return null;
      const trail = buildBrowseMenuTrail(
        activeItems,
        prev.openIndex,
        index,
        restaurantRefFromFeedItem
      );
      const playingId = String(ref.restaurant_id);
      let trailIdx = trail.findIndex((row) => String(row.restaurant_id) === playingId);
      if (trailIdx < 0) trailIdx = Math.max(0, trail.length - 1);
      if (trailIdx === prev.trailIndex) return prev;
      return { ...prev, trailIndex: trailIdx };
    });
  }, [browseSession, index, item?.id, activeItems]);

  const inviteMenuItemId =
    item?.menu_item_id != null && String(item.menu_item_id).trim() !== ""
      ? item.menu_item_id
      : null;
  const inviteMenuItemName = String(item?.item_name || item?.food_name || "").trim() || null;

  useEffect(() => {
    if (!item && activeItems.length === 0) {
      if (variant === "modal") onClose?.();
      return;
    }
    if (!item && activeItems.length > 0) {
      setIndex((i) => Math.min(i, activeItems.length - 1));
    }
  }, [item, activeItems.length, onClose, variant]);

  useEffect(() => {
    function onForcedClose() {
      onClose?.();
    }
    window.addEventListener(MENUPY_CLOSE_LIVE_FEED_FULLSCREEN, onForcedClose);
    return () => window.removeEventListener(MENUPY_CLOSE_LIVE_FEED_FULLSCREEN, onForcedClose);
  }, [onClose]);

  // Modal reel portals over the page — lock body scroll/touch.
  // Feed home is in-shell (absolute); do NOT touch body — leftovers make primary
  // tabs look dead after Feed → Profile while Share My QR still opens a sheet.
  // Always clear locks on unmount (do not restore a prior touchAction=none).
  useEffect(() => {
    if (isFeedHome) return undefined;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    return () => {
      restoreDocumentScroll();
    };
  }, [isFeedHome]);

  // Playing reel → leave route: tear down <video> + body locks before next paint.
  // Covers Feed home and modal See Who's Eating (body portal zIndex 200000).
  useLayoutEffect(() => {
    return () => {
      tearDownFeedVideoElement(videoRef.current);
      restoreDocumentScroll();
      clearStuckMediaChrome();
    };
  }, []);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return undefined;
    el.currentTime = 0;
    let cancelled = false;

    const onReady = () => {
      if (cancelled || holdPlaybackRef.current) return;
      const preferSound = variant === "feedHome" && !isManagerForcedMute(item);
      attemptFeedVideoAutoplay(el, { preferSound }).then(({ muted }) => {
        if (!cancelled) setVideoMuted(isManagerForcedMute(item) ? true : muted);
      });
    };

    if (el.readyState >= 2) onReady();
    else {
      el.addEventListener("loadeddata", onReady);
      el.addEventListener("canplay", onReady);
    }
    return () => {
      cancelled = true;
      el.removeEventListener("loadeddata", onReady);
      el.removeEventListener("canplay", onReady);
    };
  }, [index, item?.id, item?.play_muted, variant]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = videoMuted;
    if (!videoMuted && !holdPlaybackRef.current) {
      el.volume = 1;
      const p = el.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }
  }, [videoMuted, item?.id]);

  // New clip → plays again (a pause applies to the clip it was set on).
  useEffect(() => {
    setUserPaused(false);
  }, [index, item?.id]);

  // Hold / release playback for the viewer pause and while Invite/Share is open.
  // Any async play (autoplay retries when the Menu Browser opens, sound toggles) must not
  // override a pause — re-pause immediately while playback is held.
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return undefined;
    const onPlay = () => {
      if (holdPlaybackRef.current) el.pause();
    };
    el.addEventListener("play", onPlay);
    return () => el.removeEventListener("play", onPlay);
  }, [item?.id]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (holdPlayback) {
      el.pause();
      return;
    }
    if (el.paused) {
      const p = el.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }
  }, [holdPlayback, item?.id]);

  useEffect(() => {
    function onKey(e) {
      // Typing a comment (j / k / arrows) must never move the Feed; the sheet handles its own Escape.
      if (commentsOpenRef.current) return;
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (menuBrowserOpen) {
          setBrowseSession(null);
          return;
        }
        if (variant === "modal") onClose?.();
        return;
      }
      // Feed may advance while Browse is open — mini-player follows index; menu syncs to playing restaurant.
      if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "j") {
        e.preventDefault();
        goNext();
      }
      if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "k") {
        e.preventDefault();
        goPrevOrClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- goNext/goPrev close over latest index
  }, [activeItems.length, index, onClose, variant, menuBrowserOpen]);

  async function goNext() {
    if (isFeedHome) {
      if (index + 1 >= playlist.length && hasMore && typeof onLoadMore === "function") {
        if (loadingMore) return;
        pendingAdvanceAfterLoadRef.current = playlist.length;
        const added = await onLoadMore();
        if (!added) pendingAdvanceAfterLoadRef.current = null;
        return;
      }
      const { items: nextItems, index: nextIndex } = wrapEndlessFeedNext(playlist, index);
      setPlaylist(nextItems);
      setIndex(nextIndex);
      return;
    }
    setIndex((i) => (i + 1 < activeItems.length ? i + 1 : i));
  }

  // Menu browsing (Andre 2026-10-21): the mini player keeps playing this restaurant's clips;
  // with only one clip it replays. Not browsing → the Feed advances as normal (onEnded above).
  function playNextRestaurantClip() {
    const queued = queueNextRestaurantClip(playlist, index, restaurantRefFromFeedItem);
    if (!queued) {
      const el = videoRef.current;
      if (el) {
        el.currentTime = 0;
        const p = el.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
      return;
    }
    if (queued.items !== playlist) setPlaylist(queued.items);
    setIndex(queued.index);
  }

  function goPrevOrClose() {
    if (index <= 0) {
      if (menuBrowserOpen) return;
      if (variant === "modal") onClose?.();
      return;
    }
    setIndex((i) => i - 1);
  }

  function onTouchStart(e) {
    if (menuBrowserOpen) return;
    const t = e.changedTouches?.[0];
    if (!t) return;
    touchStartY.current = t.clientY;
  }

  function onTouchEnd(e) {
    if (menuBrowserOpen) return;
    const start = touchStartY.current;
    touchStartY.current = null;
    const t = e.changedTouches?.[0];
    if (start == null || !t) return;
    const dy = t.clientY - start;
    if (Math.abs(dy) < SWIPE_MIN_PX) return;
    // Finger moves up → content flips up → next video (TikTok).
    if (dy < 0) goNext();
    else goPrevOrClose();
  }

  function onPipTouchStart(e) {
    if (!menuBrowserOpen) return;
    const t = e.changedTouches?.[0];
    if (!t) return;
    pipSwipeStartY.current = t.clientY;
  }

  function onPipTouchEnd(e) {
    if (!menuBrowserOpen) return;
    const start = pipSwipeStartY.current;
    pipSwipeStartY.current = null;
    const t = e.changedTouches?.[0];
    if (start == null || !t) return;
    const dy = t.clientY - start;
    if (Math.abs(dy) < SWIPE_MIN_PX) return;
    ignoreVideoClickRef.current = true;
    if (dy < 0) goNext();
    else goPrevOrClose();
  }

  function openMenuBrowser(e) {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    const ref = restaurantRefFromFeedItem(item);
    if (!ref?.restaurant_id) return;
    recordFeedMenuOpen(ref);
    setBrowseSession({ openIndex: index, trailIndex: 0 });
    const el = videoRef.current;
    if (el && holdPlaybackRef.current) {
      // Paused to read the menu — keep it paused in the mini player.
    } else if (el) {
      const preferSound = !isManagerForcedMute(item);
      attemptFeedVideoAutoplay(el, { preferSound }).then(({ muted }) => {
        setVideoMuted(isManagerForcedMute(item) ? true : muted);
      });
    } else {
      setVideoMuted(isManagerForcedMute(item) ? true : false);
    }
  }

  useEffect(() => {
    if (variant !== "feedHome") return undefined;
    function onRequestOpen() {
      openMenuBrowser();
    }
    window.addEventListener(OPEN_FEED_MENU_BROWSER_EVENT, onRequestOpen);
    return () => window.removeEventListener(OPEN_FEED_MENU_BROWSER_EVENT, onRequestOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open against current clip
  }, [variant, index, item?.id, activeItems.length]);

  useEffect(() => {
    if (variant !== "feedHome") return;
    if (!location.state?.openMenuBrowser) return;
    const ref = restaurantRefFromFeedItem(item);
    if (!ref?.restaurant_id) return;
    openMenuBrowser();
    navigate(`${location.pathname}${location.search || ""}`, { replace: true, state: {} });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, location.state?.openMenuBrowser, item?.id, index]);

  function closeMenuBrowser() {
    setBrowseSession(null);
  }

  function onBrowseTrailPrev() {
    setBrowseSession((prev) => {
      if (!prev) return null;
      return { ...prev, trailIndex: Math.max(0, (prev.trailIndex || 0) - 1) };
    });
  }

  function onBrowseTrailNext() {
    setBrowseSession((prev) => {
      if (!prev) return null;
      const trail = buildBrowseMenuTrail(
        activeItems,
        prev.openIndex,
        index,
        restaurantRefFromFeedItem
      );
      const next = Math.min(Math.max(0, trail.length - 1), (prev.trailIndex || 0) + 1);
      return { ...prev, trailIndex: next };
    });
  }

  function applyVideoSoundState(nextMuted) {
    const el = videoRef.current;
    if (!el) return;
    el.muted = nextMuted;
    el.defaultMuted = nextMuted;
    if (!nextMuted && !holdPlaybackRef.current) {
      el.volume = 1;
      const p = el.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }
  }

  function onToggleVideoSound(e) {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    if (isManagerForcedMute(item)) {
      setVideoMuted(true);
      applyVideoSoundState(true);
      return;
    }
    setVideoMuted((prev) => {
      const next = !prev;
      applyVideoSoundState(next);
      return next;
    });
  }

  function onVideoPointerUp(e) {
    if (menuBrowserOpen) {
      ignoreVideoClickRef.current = true;
      closeMenuBrowser();
      return;
    }
    if (e.pointerType !== "touch") return;
    ignoreVideoClickRef.current = true;
    onToggleVideoSound(e);
  }

  function onVideoClick(e) {
    if (menuBrowserOpen) {
      e?.preventDefault?.();
      e?.stopPropagation?.();
      closeMenuBrowser();
      return;
    }
    if (ignoreVideoClickRef.current) {
      ignoreVideoClickRef.current = false;
      return;
    }
    onToggleVideoSound(e);
  }

  /** Poster name → their profile, like TikTok; anyone can open it, signed in or not (Andre 2026-11-05). */
  function openPosterProfile(e) {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    const path = liveFeedCreatorProfilePath(item);
    if (!path) return;
    onClose?.();
    navigate(path.startsWith("/account/diners/") ? `${path}?from=feed` : path);
  }

  function onScreenNameClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (isLiveFeedGuestCreator(item)) return;
    const peerId = item?.diner?.id != null ? Number(item.diner.id) : null;
    if (peerId && viewerUserId != null && Number(viewerUserId) === peerId) {
      onClose?.();
      navigate(MY_MENUPLY_PROFILE_PATH);
      return;
    }
    openPosterProfile(e);
  }

  function onFeedMenuLinkClick() {
    const ref = restaurantRefFromFeedItem(item);
    if (ref) recordFeedMenuOpen(ref);
  }

  if ((!item && variant === "modal") || typeof document === "undefined") return null;

  const screenName = item ? liveFeedPosterDisplayName(item) : "";
  const showRestaurantBadge = item ? isLiveFeedRestaurantCreator(item) : false;
  const sponsoredBadge = item ? liveFeedSponsoredBadge(item) : null;
  const sponsoredMaxSeconds = sponsoredBadge ? Number(item?.max_play_seconds) || null : null;
  const onClipFinished =
    isFeedHome && activeItems.length > 1
      ? () => {
          if (menuBrowserOpen) {
            playNextRestaurantClip();
            return;
          }
          if (holdForOrder) return;
          goNext();
        }
      : undefined;
  /** Feed home never ends — wrap + reshuffle; modal reel still stops at the last clip. */
  const atEnd = isFeedHome ? false : index >= activeItems.length - 1;
  const atStart = index <= 0;
  const showInvite = Boolean(isFeedHome && restaurantRef?.restaurant_id);
  /** Menu = the centered space-bar key on Feed clips that have a restaurant (app FeedClip). */
  const showMenuKey = Boolean(showInvite && item && !menuBrowserOpen);
  /** Mobile-only TikTok-style icon rail; desktop keeps Share & Invite dock. */
  // Same right-side action rail on mobile and desktop (Andre, 2026-10-11) — replaces the old
  // desktop-only Share & Invite dock and top Share button.
  const useMobileActionRail = Boolean(isFeedHome);
  const soundPromptLabel = isDesktopViewport ? "Click for sound" : "Tap for sound";
  const managerForcedMute = isManagerForcedMute(item);
  const soundToggleLabel = managerForcedMute
    ? "No sound."
    : videoMuted
      ? soundPromptLabel
      : "Mute";
  const showDesktopSoundLayer = Boolean(
    isDesktopViewport && item?.video_url && videoMuted && !managerForcedMute
  );
  const navInset = isFeedHome ? Math.max(0, Number(bottomInset) || 0) : 0;
  // Feed home: do NOT spread styles.overlay (fixed + inset:0 + 100dvh + zIndex 200000).
  // Those leftovers fight bottom inset and can cover the mobile primary nav while video plays.
  const overlayStyle = isFeedHome
    ? {
        position: "absolute",
        zIndex: 1,
        top: 0,
        left: 0,
        right: 0,
        // Match FeedPrimaryNav height (56 + safe-area); plain px under-covers on iPhone.
        bottom:
          navInset > 0
            ? `calc(${navInset}px + env(safe-area-inset-bottom, 0px))`
            : 0,
        boxSizing: "border-box",
        background: "#000",
        overflow: "hidden",
        overscrollBehavior: "none",
        pointerEvents: "auto",
      }
    : { ...styles.overlay };

  if (!item && isFeedHome) {
    const empty = (
      <div
        style={overlayStyle}
        data-testid="see-whos-eating-fullscreen"
        data-variant="feedHome"
        role="region"
        aria-label="Feed"
      >
        {headerSlot}
        {showEmptyFirstVisitPrompt ? (
          <p style={styles.emptyFeed} data-testid="feed-empty-first-visit-prompt">
            {FEED_EMPTY_FIRST_VISIT_PROMPT_COPY}
          </p>
        ) : null}
      </div>
    );
    // Feed home stays in the shell tree (no body portal) so Profile/Deals unmount it cleanly.
    return empty;
  }

  const ui = (
    <div
      style={overlayStyle}
      data-testid="see-whos-eating-fullscreen"
      data-variant={variant}
      role={isFeedHome ? "region" : "dialog"}
      aria-modal={isFeedHome ? undefined : "true"}
      aria-label={isFeedHome ? "Feed" : "See who's eating"}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {headerSlot}
      {item && !menuBrowserOpen && REPORTABLE_KINDS.has(item.kind) && item.source_id != null ? (
        // Report / Block (Play Store safety, 2026-11-02). Moves on to the next clip once done.
        // Support, not a rail action (Andre 2026-11-04, as the app): small flag + "Report", no
        // circle, right side, low under the rail.
        <ClipSafetyMenu
          kind={item.kind}
          contentId={item.source_id}
          dinerId={item.diner?.id ?? null}
          dinerName={item.diner?.display_name || ""}
          onHidden={() => goNext()}
          buttonStyle={{ ...styles.safetyMenuBtn, bottom: `calc(${navInset}px + max(52px, env(safe-area-inset-bottom) + 36px))` }}
          label="Report or block"
        >
          <AppIcon name="flag" size={14} color="rgba(255,255,255,0.75)" />
          <span>Report</span>
        </ClipSafetyMenu>
      ) : null}
      {isFeedHome && isAuthenticated ? (
        <FeedPeopleStrip
          clipId={item.id}
          sponsored={item.kind === "sponsored" || Boolean(item.sponsored)}
          hidden={menuBrowserOpen || commentsOpen || inviteOpen || railShareOpen || Boolean(commentInvite)}
        />
      ) : null}
      {!isFeedHome && !menuBrowserOpen ? (
        <>
          <button
            type="button"
            style={styles.close}
            onClick={onClose}
            aria-label="Close fullscreen"
            data-testid="see-whos-eating-fullscreen-close"
          >
            ×
          </button>

          <button
            type="button"
            style={styles.exitChip}
            onClick={onClose}
            data-testid="see-whos-eating-fullscreen-exit"
          >
            Exit
          </button>
        </>
      ) : null}

      {item && isFeedHome && !useMobileActionRail && feedShareData && !menuBrowserOpen ? (
        <div
          style={{
            ...styles.shareBtnWrap,
            top: "max(16px, env(safe-area-inset-top))",
          }}
          data-testid="see-whos-eating-share-wrap"
        >
          <ShareButton
            shareData={feedShareData}
            variant="menu"
            label="Share"
            modalTitle="Share clip"
            iconOnly
            tone="ghost"
            size="compact"
            stopPropagation
            analyticsContext={{ surface: "feed_home_video", clip_id: item.id }}
          />
        </div>
      ) : null}

      {showSharedAccountInvite && isFeedHome && !isAuthenticated && !menuBrowserOpen ? (
        <div style={styles.sharedInviteWrap}>
          <MenuplyAccountInviteCard
            variant="dark"
            nextPath={sharedClipNextPath}
            testId="feed-shared-clip-account-invite"
          />
        </div>
      ) : null}

      {menuBrowserOpen && browseRestaurantRef ? (
        <FeedMenuBrowserPipOverlay
          restaurantRef={browseRestaurantRef}
          trail={browseTrail}
          trailIndex={browseTrailIndex}
          highlightMenuItemId={
            restaurantRef?.restaurant_id &&
            browseRestaurantRef?.restaurant_id &&
            String(restaurantRef.restaurant_id) === String(browseRestaurantRef.restaurant_id)
              ? inviteMenuItemId
              : null
          }
          highlightMenuItemName={
            restaurantRef?.restaurant_id &&
            browseRestaurantRef?.restaurant_id &&
            String(restaurantRef.restaurant_id) === String(browseRestaurantRef.restaurant_id)
              ? inviteMenuItemName
              : null
          }
          highlightMenuItems={
            restaurantRef?.restaurant_id &&
            browseRestaurantRef?.restaurant_id &&
            String(restaurantRef.restaurant_id) === String(browseRestaurantRef.restaurant_id) &&
            Array.isArray(item?.menu_items) &&
            item.menu_items.length
              ? item.menu_items.slice(0, 3)
              : null
          }
          bottomInset={navInset}
          onClose={closeMenuBrowser}
          onTrailPrev={onBrowseTrailPrev}
          onTrailNext={onBrowseTrailNext}
        />
      ) : null}

      <video
        key={item.id}
        ref={videoRef}
        src={stripMediaUrlFragment(item.video_url)}
        poster={item.photo_url || undefined}
        style={{
          ...styles.video,
          ...feedVideoElementStyle({ desktopFeedShell: isFeedHome && desktopFeedShell && !menuBrowserOpen }),
          ...(menuBrowserOpen
            ? {
                ...styles.videoPip,
                bottom: `calc(${navInset}px + max(16px, env(safe-area-inset-bottom)) + 12px)`,
                width: isDesktopViewport ? 200 : 140,
                height: isDesktopViewport ? 356 : 248,
              }
            : null),
        }}
        playsInline
        muted={videoMuted}
        loop={holdForOrder || !(isFeedHome && activeItems.length > 1)}
        autoPlay
        controls={false}
        preload="auto"
        data-testid="see-whos-eating-video-tap"
        aria-label={menuBrowserOpen ? "Return to Feed" : undefined}
        onClick={onVideoClick}
        onPointerUp={onVideoPointerUp}
        onTouchStart={onPipTouchStart}
        onTouchEnd={onPipTouchEnd}
        onEnded={onClipFinished}
        onTimeUpdate={
          onClipFinished && sponsoredMaxSeconds
            ? (e) => {
                // Sponsored clips play at most max_play_seconds (30 s), then the Feed moves on.
                if (sponsoredCapRef.current === item.id) return;
                if (e.currentTarget.currentTime >= sponsoredMaxSeconds) {
                  sponsoredCapRef.current = item.id;
                  onClipFinished();
                }
              }
            : undefined
        }
      />

      {menuBrowserOpen ? (
        <div
          style={{
            ...styles.pipSideArrows,
            bottom: `calc(${navInset}px + max(16px, env(safe-area-inset-bottom)) + 12px)`,
            right: "max(12px, env(safe-area-inset-right))",
            width: isDesktopViewport ? 200 : 140,
            height: isDesktopViewport ? 356 : 248,
          }}
          data-testid="feed-menu-browser-pip-video-nav"
        >
          <FeedPipExpandButton onExpand={closeMenuBrowser} />
          {/* Same play/pause as the full-screen feed (shared state): pause or resume while reading the menu. */}
          <FeedVideoPlayPauseButton
            paused={userPaused}
            onToggle={() => setUserPaused((prev) => !prev)}
            // Beside the mini player's sound button (bottom center).
            style={{ left: "calc(50% + 24px)", bottom: 9 }}
            pauseTitle={PIP_PAUSE_TITLE}
          />
          <button
            type="button"
            style={{
              ...styles.pipSideArrowBtn,
              ...styles.pipSideArrowLeft,
              ...(index <= 0 ? styles.pipVideoNavBtnDisabled : null),
            }}
            disabled={index <= 0}
            data-testid="feed-menu-browser-pip-prev-video"
            aria-label="Previous Feed clip"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              goPrevOrClose();
            }}
          >
            ‹
          </button>
          <button
            type="button"
            style={{
              ...styles.pipSideArrowBtn,
              ...styles.pipSideArrowRight,
              ...(!isFeedHome && index >= activeItems.length - 1
                ? styles.pipVideoNavBtnDisabled
                : null),
            }}
            disabled={!isFeedHome && index >= activeItems.length - 1}
            data-testid="feed-menu-browser-pip-next-video"
            aria-label="Next Feed clip"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              goNext();
            }}
          >
            ›
          </button>
          <button
            type="button"
            style={styles.pipMuteBtn}
            data-testid="see-whos-eating-pip-sound-toggle"
            aria-label={managerForcedMute ? "No sound." : videoMuted ? "Unmute clip" : "Mute clip"}
            disabled={managerForcedMute}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleVideoSound(e);
            }}
          >
            {managerForcedMute ? "No sound." : videoMuted ? "🔇" : "🔊"}
          </button>
        </div>
      ) : null}

      {showDesktopSoundLayer && !menuBrowserOpen ? (
        <button
          type="button"
          style={styles.videoTapLayer}
          aria-label={videoMuted ? soundToggleLabel : "Mute clip"}
          data-testid="see-whos-eating-video-sound-layer"
          onClick={onToggleVideoSound}
        />
      ) : null}


      {!menuBrowserOpen && isFeedHome && !managerForcedMute ? (
        // The app's speaker button (Andre 2026-10-24 / 2026-11-13): round, top right. 2026-11-22: no
        // cluster chip above it any more (app dd4b302). Tapping the clip still turns sound on or off.
        <button
          type="button"
          style={{
            ...styles.soundRound,
            top: "max(12px, env(safe-area-inset-top))",
          }}
          aria-label={videoMuted ? "Turn sound on" : "Turn sound off"}
          data-testid="see-whos-eating-sound-toggle"
          onClick={onToggleVideoSound}
        >
          <AppIcon name={videoMuted ? "soundOff" : "soundOn"} size={20} color="#fff" />
        </button>
      ) : null}
      {!menuBrowserOpen && !isFeedHome ? (
        <button
          type="button"
          style={{
            ...styles.soundToggle,
            ...(isFeedHome
              ? null
              : {
                  left: "auto",
                  right: "max(12px, env(safe-area-inset-right))",
                  top: "calc(max(16px, env(safe-area-inset-top)) + 52px)",
                }),
          }}
          aria-label={managerForcedMute ? "No sound." : videoMuted ? soundPromptLabel : "Mute clip"}
          data-testid="see-whos-eating-sound-toggle"
          disabled={managerForcedMute}
          onClick={onToggleVideoSound}
        >
          {soundToggleLabel}
        </button>
      ) : null}

      {!menuBrowserOpen ? (
      <div
        style={{
          ...styles.metaDock,
          ...(useMobileActionRail ? styles.metaDockWithRail : null),
          // With the Menu key showing, the caption sits just above it (as the app).
          ...(showMenuKey ? { paddingBottom: FEED_CAPTION_ABOVE_MENU_KEY } : null),
        }}
      >
        {sponsoredBadge ? (
          <span style={styles.restaurantBadge} data-testid="see-whos-eating-sponsored-badge">
            {sponsoredBadge}
          </span>
        ) : !isFeedHome && showRestaurantBadge ? (
          <span style={styles.restaurantBadge} data-testid="see-whos-eating-restaurant-badge">
            Restaurant
          </span>
        ) : null}
        {!isFeedHome ? (
          <button
            type="button"
            style={styles.screenNameBtn}
            data-testid="see-whos-eating-screen-name"
            disabled={isLiveFeedGuestCreator(item)}
            onClick={onScreenNameClick}
          >
            {screenName}
          </button>
        ) : null}
        <FeedVideoWatchLink
          kind={item.kind}
          id={item.source_id}
          label={item.item_name || item.food_name}
        />
        <FeedPlaceCaption
          item={item}
          onMenuLinkClick={onFeedMenuLinkClick}
          onOpenMenu={restaurantRef?.restaurant_id ? openMenuBrowser : null}
        />
        {/* Feed: the poster's name comes last and small, as in the app (Andre 2026-11-13). Diners'
            names open their profile; platform / restaurant names are plain text. */}
        {isFeedHome && screenName && screenName !== (item.item_name || item.food_name) ? (
          isLiveFeedGuestCreator(item) || !liveFeedCreatorProfilePath(item) ? (
            <span style={styles.posterSmall} data-testid="see-whos-eating-screen-name">
              {screenName}
            </span>
          ) : (
            <button
              type="button"
              style={{ ...styles.posterSmall, ...styles.posterSmallLink }}
              data-testid="see-whos-eating-screen-name"
              onClick={onScreenNameClick}
            >
              {screenName}
            </button>
          )
        ) : null}
        {item.is_recommend ? <p style={styles.recommend}>Recommend</p> : null}
        {(variant !== "feedHome" || isDesktopViewport) ? (
          <p style={styles.hint}>
            {formatVerticalReelNavHint({
              index,
              total: activeItems.length,
              atStart,
              atEnd,
              isDesktopViewport,
              modalWithExit: variant === "modal",
              showPosition: variant !== "feedHome",
            })}
          </p>
        ) : null}
      </div>
      ) : null}

      {useMobileActionRail && item && !menuBrowserOpen ? (
        <FeedVideoActionRail
          bottomInset={navInset}
          // No Connect on the video screen (Andre, 2026-10-11) — signed-in users use
          // More → Connect Search instead.
          showConnect={false}
          restaurantRef={restaurantRef}
          menuItemId={inviteMenuItemId}
          menuItemName={String(item?.item_name || "").trim() || null}
          showInvite={showInvite}
          onInvite={() => setInviteOpen(true)}
          showMenu={false}
          shareData={feedShareData}
          shareAnalyticsContext={{ surface: "feed_home_video", clip_id: item?.id }}
          onShareOpenChange={setRailShareOpen}
          followSource="feed_home_video"
          commentCount={itemCommentCount}
          onComments={() => setCommentsOpen(true)}
          wallHref={railWallHref}
          clustersHref={railClustersHref}
        />
      ) : null}

      {showInvite && !useMobileActionRail && !menuBrowserOpen ? (
        <div
          style={{
            ...styles.feedActionDock,
            bottom: `calc(${navInset}px + max(28px, env(safe-area-inset-bottom)) + 12px)`,
          }}
        >
          <button
            type="button"
            style={styles.dockOrderBtn}
            data-testid="feed-video-yellow-browser"
            onClick={openMenuBrowser}
          >
            {inviteMenuItemId ? "Order this" : "See menu"}
          </button>
          <button
            type="button"
            style={styles.inviteShareBtn}
            data-testid="feed-video-share-invite"
            aria-label="Share & Invite"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setInviteOpen(true);
            }}
          >
            Share & Invite
          </button>
        </div>
      ) : null}

      {showMenuKey ? (
        <FeedMenuSpaceKey
          onClick={openMenuBrowser}
          hint={inviteMenuItemId ? "Order this dish from the menu" : "See this restaurant's menu"}
          active={!holdPlayback}
        />
      ) : null}

      {/* Phones: no "Swipe up" pill and no pause circle, as the app (Andre 2026-11-13). A computer
          has no swiping, so its up/down hint and pause stay. */}
      {item && !menuBrowserOpen && (isFeedHome || !atEnd) && !(isFeedHome && !isDesktopViewport) ? (
        // Swipe pill with the play/pause circle centered directly under it.
        <div style={{ ...styles.cueStack, ...(showMenuKey ? { bottom: FEED_CAPTION_ABOVE_MENU_KEY } : null) }}>
          {!atEnd ? (
            <div style={{ ...styles.swipeCue, ...styles.swipeCueInStack }} aria-hidden="true">
              {formatVerticalReelCue({ isDesktopViewport })}
            </div>
          ) : null}
          {isFeedHome ? (
            <FeedVideoPlayPauseButton
              paused={userPaused}
              onToggle={() => setUserPaused((prev) => !prev)}
              style={{ position: "relative" }}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      {isFeedHome ? ui : createPortal(ui, document.body)}
      {itemCommentCount != null ? (
        <FeedCommentsSheet
          open={commentsOpen}
          postId={item.id}
          initialTotal={itemCommentCount}
          focusCommentId={String(item.id) === String(sharedClipId) ? sharedCommentId : null}
          onClose={() => setCommentsOpen(false)}
          onCountChange={(n) => setCommentCounts((m) => (m[item.id] === n ? m : { ...m, [item.id]: n }))}
          onInvite={isAuthenticated ? (to, restaurant) => setCommentInvite({ to, restaurant }) : null}
        />
      ) : null}
      {showInvite ? (
        <InviteToEatModal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          restaurantId={restaurantRef.restaurant_id}
          restaurantName={restaurantRef.restaurant_name}
          menuItemId={inviteMenuItemId}
          menuItemName={inviteMenuItemName}
          videoShareUrl={inviteVideoShareUrl || null}
          shareMessageLead="Let's try this out!"
          flowTitle={useMobileActionRail ? "Invite to Eat" : "Share & Invite"}
          quickShareData={feedShareData}
          quickShareTitle="Share clip"
          quickShareAnalyticsContext={{ surface: "feed_home_video", clip_id: item?.id }}
        />
      ) : null}
      {commentInvite ? (
        <InviteToEatModal
          open
          onClose={() => setCommentInvite(null)}
          restaurantId={commentInvite.restaurant.id}
          restaurantName={commentInvite.restaurant.name || ""}
          initialInviteeName={commentInvite.to.name || ""}
          sendInAppTo={commentInvite.to}
          flowTitle="Invite to Eat"
        />
      ) : null}
    </>
  );
}

const styles = {
  overlay: {
    position: "fixed",
    inset: 0,
    width: "100vw",
    height: "100dvh",
    boxSizing: "border-box",
    zIndex: 200000,
    background: "#000",
    overflow: "hidden",
    overscrollBehavior: "none",
  },
  close: {
    position: "absolute",
    top: "max(12px, env(safe-area-inset-top))",
    right: "max(12px, env(safe-area-inset-right))",
    zIndex: 3,
    width: 44,
    height: 44,
    border: "none",
    borderRadius: 22,
    background: "rgba(0,0,0,0.55)",
    color: "#fff",
    fontSize: 30,
    lineHeight: 1,
    cursor: "pointer",
  },
  exitChip: {
    position: "absolute",
    top: "max(16px, env(safe-area-inset-top))",
    left: "max(12px, env(safe-area-inset-left))",
    zIndex: 3,
    border: "1px solid rgba(255,255,255,0.45)",
    borderRadius: 999,
    padding: "8px 14px",
    background: "rgba(0,0,0,0.5)",
    color: "#fff",
    fontSize: 13,
    fontWeight: 700,
    letterSpacing: "0.02em",
    cursor: "pointer",
  },
  shareBtnWrap: {
    position: "absolute",
    right: "max(8px, env(safe-area-inset-right))",
    zIndex: 3,
  },
  feedActionDock: {
    position: "absolute",
    right: "max(12px, env(safe-area-inset-right))",
    zIndex: 5,
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    pointerEvents: "auto",
  },
  /** The cluster clip player's green "Order this" / "See menu" button. */
  dockOrderBtn: {
    height: 36,
    padding: "0 14px",
    borderRadius: 999,
    border: "none",
    background: "transparent",
    color: "#0f7a24",
    fontSize: 13,
    fontWeight: 800,
    whiteSpace: "nowrap",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  safetyMenuBtn: {
    position: "absolute",
    zIndex: 30,
    // Lined up under the rail's circles (rail moved in to 20 px, Andre 2026-11-04).
    right: "max(32px, env(safe-area-inset-right))",
    display: "flex",
    alignItems: "center",
    gap: 4,
    padding: "4px 2px",
    border: "none",
    background: "transparent",
    color: "rgba(255,255,255,0.8)",
    fontSize: 11,
    fontWeight: 600,
    fontFamily: "inherit",
    textShadow: "0 1px 3px rgba(0,0,0,0.75)",
    cursor: "pointer",
  },
  inviteShareBtn: {
    border: "1px solid rgba(255,255,255,0.4)",
    borderRadius: 999,
    padding: "10px 14px",
    background: "rgba(0,0,0,0.55)",
    color: "#fff",
    fontSize: 13,
    fontWeight: 800,
    letterSpacing: "0.01em",
    cursor: "pointer",
    textShadow: "0 1px 3px rgba(0,0,0,0.75)",
    fontFamily: "inherit",
  },
  sharedInviteWrap: {
    position: "absolute",
    left: "max(12px, env(safe-area-inset-left))",
    right: "max(12px, env(safe-area-inset-right))",
    top: "max(12px, env(safe-area-inset-top))",
    zIndex: 4,
    pointerEvents: "auto",
  },
  video: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    background: "#000",
    cursor: "pointer",
    zIndex: 1,
  },
  videoPip: {
    inset: "auto",
    top: "auto",
    left: "auto",
    right: "max(12px, env(safe-area-inset-right))",
    borderRadius: 14,
    zIndex: 30,
    boxShadow: "0 10px 32px rgba(0,0,0,0.55)",
    border: "2px solid rgba(255,255,255,0.4)",
    objectFit: "cover",
    background: "#000",
  },
  pipSoundToggle: {
    top: "auto",
    left: "auto",
    right: "max(12px, env(safe-area-inset-right))",
    zIndex: 31,
  },
  pipSideArrows: {
    position: "absolute",
    zIndex: 32,
    pointerEvents: "none",
  },
  pipSideArrowBtn: {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    pointerEvents: "auto",
    border: "1px solid rgba(255,255,255,0.45)",
    borderRadius: 999,
    width: 32,
    height: 48,
    padding: 0,
    background: "rgba(0,0,0,0.55)",
    color: "#fff",
    fontSize: 28,
    fontWeight: 700,
    lineHeight: 1,
    cursor: "pointer",
    fontFamily: "inherit",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  pipSideArrowLeft: {
    left: 4,
  },
  pipSideArrowRight: {
    right: 4,
  },
  pipMuteBtn: {
    position: "absolute",
    left: "50%",
    bottom: 8,
    transform: "translateX(-50%)",
    pointerEvents: "auto",
    border: "1px solid rgba(255,255,255,0.45)",
    borderRadius: 999,
    width: 36,
    height: 36,
    padding: 0,
    background: "rgba(0,0,0,0.62)",
    color: "#fff",
    fontSize: 16,
    lineHeight: 1,
    cursor: "pointer",
    fontFamily: "inherit",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 33,
  },
  pipVideoNavBtnDisabled: {
    opacity: 0.35,
    cursor: "default",
  },
  videoTapLayer: {
    position: "absolute",
    inset: 0,
    zIndex: 2,
    border: "none",
    padding: 0,
    margin: 0,
    background: "transparent",
    cursor: "pointer",
    pointerEvents: "auto",
  },
  soundRound: {
    position: "absolute",
    zIndex: 5,
    right: "max(16px, env(safe-area-inset-right))",
    width: 36,
    height: 36,
    borderRadius: "50%",
    border: "none",
    background: "rgba(0,0,0,0.45)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    pointerEvents: "auto",
  },
  posterSmall: {
    display: "inline-block",
    marginTop: 2,
    padding: 0,
    border: "none",
    background: "transparent",
    color: "rgba(255,255,255,0.85)",
    fontSize: 13,
    fontWeight: 500,
    fontFamily: "inherit",
    textShadow: "0 1px 4px rgba(0,0,0,0.6)",
  },
  posterSmallLink: {
    cursor: "pointer",
    textDecoration: "underline",
    textUnderlineOffset: 2,
  },
  soundToggle: {
    position: "absolute",
    zIndex: 4,
    border: "1px solid rgba(255,255,255,0.35)",
    borderRadius: 999,
    padding: "8px 12px",
    background: "rgba(0,0,0,0.55)",
    color: "#fff",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
    pointerEvents: "auto",
  },
  metaDock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: "28px max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left))",
    color: "#fff",
    textShadow: "0 1px 4px rgba(0,0,0,0.65)",
    pointerEvents: "auto",
    zIndex: 3,
    background: "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.55) 32%, rgba(0,0,0,0.88) 100%)",
  },
  metaDockWithRail: {
    paddingRight: "max(84px, calc(env(safe-area-inset-right) + 72px))",
  },
  captionMetaRow: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "8px 10px",
    margin: "0 0 8px",
    maxWidth: "100%",
  },
  categoryChip: {
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: "0.02em",
    color: "#5eead4",
    background: "rgba(0,0,0,0.45)",
    border: "1px solid rgba(94, 234, 212, 0.45)",
    borderRadius: 6,
    padding: "4px 10px",
    flexShrink: 0,
    maxWidth: "100%",
    lineHeight: 1.25,
    whiteSpace: "normal",
  },
  contentLink: {
    fontSize: 15,
    fontWeight: 700,
    color: "#fff",
    textDecoration: "underline",
    textUnderlineOffset: 3,
    minHeight: 32,
    display: "inline-flex",
    alignItems: "center",
    touchAction: "manipulation",
  },
  foodPlain: {
    fontSize: 15,
    fontWeight: 600,
    color: "rgba(255,255,255,0.92)",
  },
  captionSep: {
    fontSize: 14,
    fontWeight: 600,
    color: "rgba(255,255,255,0.7)",
  },
  emptyFeed: {
    position: "absolute",
    left: 24,
    right: 24,
    top: "40%",
    textAlign: "center",
    color: "rgba(255,255,255,0.85)",
    fontSize: 16,
    fontWeight: 600,
    lineHeight: 1.45,
    zIndex: 2,
  },
  secondaryLink: {
    display: "block",
    color: "rgba(255,255,255,0.9)",
    fontWeight: 600,
    fontSize: 14,
    margin: "0 0 8px",
    textDecoration: "underline",
    textUnderlineOffset: 2,
    touchAction: "manipulation",
  },
  screenNameBtn: {
    display: "inline-block",
    margin: "0 0 2px",
    padding: 0,
    border: "none",
    background: "transparent",
    color: "#fff",
    fontSize: 17,
    fontWeight: 800,
    cursor: "pointer",
    textDecoration: "underline",
    textUnderlineOffset: 3,
  },
  restaurantBadge: {
    display: "inline-block",
    margin: "0 0 8px",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: "#fde68a",
    background: "rgba(0,0,0,0.45)",
    border: "1px solid rgba(253, 230, 138, 0.45)",
    borderRadius: 6,
    padding: "3px 8px",
  },
  notice: { margin: "0 0 6px", fontSize: 13, color: "#bbf7d0", fontWeight: 600 },
  error: { margin: "0 0 6px", fontSize: 13, color: "#fecaca", fontWeight: 600 },
  recommend: {
    margin: "0 0 6px",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: "#bbf7d0",
  },
  hint: { margin: 0, fontSize: 12, opacity: 0.8 },
  cueStack: {
    position: "absolute",
    left: "50%",
    bottom: "max(88px, calc(env(safe-area-inset-bottom) + 72px))",
    transform: "translateX(-50%)",
    zIndex: 6,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    pointerEvents: "none",
  },
  swipeCueInStack: {
    position: "static",
    transform: "none",
  },
  swipeCue: {
    position: "absolute",
    left: "50%",
    bottom: "max(88px, calc(env(safe-area-inset-bottom) + 72px))",
    transform: "translateX(-50%)",
    zIndex: 2,
    padding: "6px 12px",
    borderRadius: 999,
    background: "rgba(0,0,0,0.4)",
    color: "rgba(255,255,255,0.85)",
    fontSize: 12,
    fontWeight: 600,
    pointerEvents: "none",
  },
};
