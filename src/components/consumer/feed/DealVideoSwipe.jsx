/**
 * TikTok-style swipe reel for restaurant deal videos (Feed Deals).
 * Sound on by default (same as Feed home); muted fallback if autoplay blocked. Tap/click toggles mute.
 * Meta dock: desktop shell lifts captions so meal-time badges do not clip; mobile caption layout unchanged.
 * Mobile right rail: +Wish List · Invite · Like · Menu (Share inside Invite). Desktop: Share & Invite + Menu Browser dock.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import InviteToEatModal from "../../InviteToEatModal.jsx";
import FeedMenuBrowserPipOverlay from "./FeedMenuBrowserPipOverlay.jsx";
import FeedPipExpandButton from "./FeedPipExpandButton.jsx";
import FeedVideoActionRail from "./FeedVideoActionRail.jsx";
import FeedVideoWatchLink from "./FeedVideoWatchLink.jsx";
import FeedVideoPlayPauseButton, { PIP_PAUSE_TITLE } from "./FeedVideoPlayPauseButton.jsx";
import {
  clearStuckMediaChrome,
  restoreDocumentScroll,
} from "../../../pages/consumer/myMenuply/pendingHighlightMedia.js";
import { stripMediaUrlFragment } from "../../../lib/menuplyLiveFeedControl.js";
import { OPEN_FEED_MENU_BROWSER_EVENT } from "../../../lib/feedMenuBrowserNav.js";
import {
  recordFeedMenuOpen,
  restaurantRefFromDealItem,
} from "../../../lib/feedMenuLibrary.js";
import {
  buildBrowseMenuTrail,
  clampBrowseTrailIndex,
} from "../../../lib/feedMenuBrowserTrail.js";
import { buildFeedDealShareData, feedDealShareUrl } from "../../../lib/feedShare.js";
import {
  attemptFeedVideoAutoplay,
  defaultFeedVideoMuted,
  feedVideoElementStyle,
  isManagerForcedMute,
  tearDownFeedVideoElement,
} from "../../../lib/feedVideoPresentation.js";
import { useFeedShellDesktop } from "../../../lib/useFeedShellDesktop.js";
import {
  formatVerticalReelCue,
  formatVerticalReelNavHint,
} from "../../../lib/feedVerticalReelNavigationCopy.js";
import { wrapEndlessFeedNext } from "../../../lib/shuffleProfileVideos.js";
import DealIcon from "../../icons/DealIcon.jsx";
import DealReportBox from "./DealReportBox.jsx";
import ReportDealButton from "./ReportDealButton.jsx";
import FeedCommentsSheet from "./FeedCommentsSheet.jsx";
import { dealItemCommentPost } from "../../../lib/feedDealVideos.js";
import { useConsumer } from "../../../context/ConsumerContext.jsx";

const SWIPE_MIN_PX = 56;

export default function DealVideoSwipe({
  items = [],
  startIndex = 0,
  bottomInset = 0,
  headerSlot = null,
  containInShell = false,
  /** Optional reorder used when the reel loops (keeps meal-time sort across passes). */
  reshuffle = null,
  /** { post, commentId } from a comment notification link: open those comments first. */
  linkedComments = null,
  onLinkedCommentsClosed = null,
}) {
  const [index, setIndex] = useState(startIndex);
  // Endless reel: plays the (shuffled) items once each, then reshuffles — no repeats
  // until every deal video has played.
  const [playlist, setPlaylist] = useState(items);
  const [videoMuted, setVideoMuted] = useState(() => defaultFeedVideoMuted("feedHome"));
  const [inviteOpen, setInviteOpen] = useState(false);
  const [railShareOpen, setRailShareOpen] = useState(false);
  // Viewer pause + hold while Invite/Share is open (no advancing to another deal mid-share).
  const [userPaused, setUserPaused] = useState(false);
  // Comments on the clip (backend mig 0509, flag deal_comments): the clip holds while they're open.
  const { isAuthenticated } = useConsumer();
  const [openComments, setOpenComments] = useState(linkedComments);
  const [commentCounts, setCommentCounts] = useState({});
  const [commentInvite, setCommentInvite] = useState(null);
  const commentsOpenRef = useRef(false);
  commentsOpenRef.current = Boolean(openComments);
  const holdPlayback = userPaused || inviteOpen || railShareOpen || Boolean(openComments) || Boolean(commentInvite);
  const holdPlaybackRef = useRef(holdPlayback);
  holdPlaybackRef.current = holdPlayback;
  const [browseSession, setBrowseSession] = useState(null);
  const isDesktopViewport = useFeedShellDesktop();
  const videoRef = useRef(null);
  const touchStartY = useRef(null);
  const pipSwipeStartY = useRef(null);
  const ignoreVideoClickRef = useRef(false);
  const item = playlist[index] || null;
  const restaurantRef = restaurantRefFromDealItem(item);
  const menuBrowserOpen = Boolean(browseSession);
  const browseTrail = useMemo(() => {
    if (!browseSession) return [];
    return buildBrowseMenuTrail(
      playlist,
      browseSession.openIndex,
      index,
      restaurantRefFromDealItem
    );
  }, [browseSession, playlist, index]);
  const browseTrailIndex = clampBrowseTrailIndex(
    browseSession?.trailIndex ?? 0,
    browseTrail.length
  );
  const browseRestaurantRef = browseTrail[browseTrailIndex] || null;
  // Plan 78 (2026-11-27): a diner deal report has no deal page, so no deal share link.
  const isDealReport = item?.is_deal_report === true;
  const inviteVideoShareUrl = useMemo(
    () => (isDealReport ? "" : feedDealShareUrl(item?.deal_id || item?.id)),
    [isDealReport, item?.deal_id, item?.id]
  );
  const dealShareData = useMemo(
    () => (item && !isDealReport ? buildFeedDealShareData(item) : null),
    [item, isDealReport]
  );
  const showInvite = Boolean(restaurantRef?.restaurant_id);
  const inviteMenuItemId =
    item?.menu_item_id != null && String(item.menu_item_id).trim() !== ""
      ? item.menu_item_id
      : null;
  const inviteMenuItemName = String(item?.menu_item_name || "").trim() || null;

  useEffect(() => {
    setPlaylist(items);
  }, [items]);

  useEffect(() => {
    setIndex(Math.min(Math.max(0, startIndex), Math.max(0, items.length - 1)));
  }, [startIndex, items.length]);

  useEffect(() => {
    setVideoMuted(isManagerForcedMute(item) || defaultFeedVideoMuted("feedHome"));
    setInviteOpen(false);
    // Keep browseSession locked across Feed index changes.
  }, [index, item?.id, item?.play_muted]);

  useEffect(() => {
    if (!browseSession) return;
    const clamped = clampBrowseTrailIndex(browseSession.trailIndex, browseTrail.length);
    if (clamped === browseSession.trailIndex) return;
    setBrowseSession((prev) => (prev ? { ...prev, trailIndex: clamped } : null));
  }, [browseSession, browseTrail.length]);

  // Video advance while Menu Browser is open → menu follows the playing restaurant.
  useEffect(() => {
    if (!browseSession) return;
    const ref = restaurantRefFromDealItem(item);
    if (!ref?.restaurant_id) return;
    recordFeedMenuOpen(ref);
    setBrowseSession((prev) => {
      if (!prev) return null;
      const trail = buildBrowseMenuTrail(
        playlist,
        prev.openIndex,
        index,
        restaurantRefFromDealItem
      );
      const playingId = String(ref.restaurant_id);
      let trailIdx = trail.findIndex((row) => String(row.restaurant_id) === playingId);
      if (trailIdx < 0) trailIdx = Math.max(0, trail.length - 1);
      if (trailIdx === prev.trailIndex) return prev;
      return { ...prev, trailIndex: trailIdx };
    });
  }, [browseSession, index, item?.id, playlist]);

  // Modal / body-portaled reel: lock scroll. In-shell Feed Deals must NOT touch body —
  // restoring a prior touchAction=none (or racing clearStuck) leaves primary nav dead
  // after Deals → Profile while Share My QR still opens a sheet.
  useEffect(() => {
    if (containInShell) return undefined;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    return () => {
      restoreDocumentScroll();
    };
  }, [containInShell]);

  // Playing Deals reel → Profile/Home: same video compositor leftover class as Feed home.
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
      const preferSound = !isManagerForcedMute(item);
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
  }, [index, item?.id, item?.play_muted]);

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

  useEffect(() => {
    setUserPaused(false);
  }, [index, item?.id]);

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
      // Typing a comment (j / k / arrows) must never move the reel; the sheet handles its own Escape.
      if (commentsOpenRef.current) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (menuBrowserOpen) setBrowseSession(null);
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "j") {
        e.preventDefault();
        goNext();
      }
      if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "k") {
        e.preventDefault();
        goPrev();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlist, index, menuBrowserOpen]);

  function goNext() {
    if (playlist.length <= 1) return;
    const { items: nextItems, index: nextIndex } = wrapEndlessFeedNext(playlist, index, reshuffle);
    setPlaylist(nextItems);
    setIndex(nextIndex);
  }

  function goPrev() {
    setIndex((i) => (i > 0 ? i - 1 : i));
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
    if (dy < 0) goNext();
    else goPrev();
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
    else goPrev();
  }

  function openMenuBrowser(e) {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    const ref = restaurantRefFromDealItem(item);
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
    function onRequestOpen() {
      openMenuBrowser();
    }
    window.addEventListener(OPEN_FEED_MENU_BROWSER_EVENT, onRequestOpen);
    return () => window.removeEventListener(OPEN_FEED_MENU_BROWSER_EVENT, onRequestOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open against current clip
  }, [index, item?.id, playlist.length]);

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
        playlist,
        prev.openIndex,
        index,
        restaurantRefFromDealItem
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

  if (typeof document === "undefined") return null;

  const safeBottomInset = Math.max(0, Number(bottomInset) || 0);
  // Mobile captions unchanged. Desktop shell (incl. laptop widths): lift meta so meal badges do not clip.
  const metaBottomPad = isDesktopViewport
    ? `calc(${safeBottomInset}px + max(28px, env(safe-area-inset-bottom)) + 12px)`
    : `calc(${safeBottomInset}px + max(12px, env(safe-area-inset-bottom)))`;

  const overlayStyle = {
    ...styles.overlay,
    ...(containInShell ? styles.overlayContained : null),
    paddingBottom: safeBottomInset,
  };

  const commentPost = dealItemCommentPost(item);
  const closeComments = () => {
    setOpenComments(null);
    onLinkedCommentsClosed?.();
  };
  const commentsLayer = (
    <>
      {openComments ? (
        <FeedCommentsSheet
          open
          postId={openComments.post}
          focusCommentId={openComments.commentId}
          initialTotal={commentCounts[openComments.post] ?? (openComments.post === commentPost ? item.comment_count : 0)}
          onClose={closeComments}
          onCountChange={(n) => setCommentCounts((m) => (m[openComments.post] === n ? m : { ...m, [openComments.post]: n }))}
          onInvite={isAuthenticated ? (to, restaurant) => setCommentInvite({ to, restaurant }) : null}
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

  if (!item) {
    const empty = (
      <div
        style={overlayStyle}
        data-testid="feed-deals-video-swipe"
        data-variant="empty"
        role="region"
        aria-label="Deal clips"
      >
        {headerSlot}
        <p style={styles.empty}>No deal clips yet. Restaurants can post clips here soon.</p>
        <ReportDealButton />
      </div>
    );
    return (
      <>
        {containInShell ? empty : createPortal(empty, document.body)}
        {commentsLayer}
      </>
    );
  }

  // Endless: only a single-video reel has an end.
  const atEnd = playlist.length <= 1;
  const atStart = index <= 0;
  // Same right-side action rail on mobile and desktop (Andre, 2026-10-11).
  const useMobileActionRail = true;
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

  const ui = (
    <div
      style={overlayStyle}
      data-testid="feed-deals-video-swipe"
      data-variant="reel"
      role="region"
      aria-label="Deal clips"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {headerSlot}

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
          bottomInset={safeBottomInset}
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
          ...feedVideoElementStyle({
            desktopFeedShell: containInShell && isDesktopViewport && !menuBrowserOpen,
          }),
          ...(menuBrowserOpen
            ? {
                ...styles.videoPip,
                bottom: `calc(${safeBottomInset}px + max(16px, env(safe-area-inset-bottom)) + 12px)`,
                width: isDesktopViewport ? 200 : 140,
                height: isDesktopViewport ? 356 : 248,
              }
            : null),
        }}
        playsInline
        muted={videoMuted}
        loop
        autoPlay
        controls={false}
        preload="auto"
        data-testid="feed-deals-video"
        aria-label={menuBrowserOpen ? "Return to Feed" : undefined}
        onClick={onVideoClick}
        onPointerUp={onVideoPointerUp}
        onTouchStart={onPipTouchStart}
        onTouchEnd={onPipTouchEnd}
      />

      {menuBrowserOpen ? (
        <div
          style={{
            ...styles.pipSideArrows,
            bottom: `calc(${safeBottomInset}px + max(16px, env(safe-area-inset-bottom)) + 12px)`,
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
            data-testid="feed-deals-pip-prev-video"
            aria-label="Previous Feed clip"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              goPrev();
            }}
          >
            ‹
          </button>
          <button
            type="button"
            style={{
              ...styles.pipSideArrowBtn,
              ...styles.pipSideArrowRight,
              ...(atEnd ? styles.pipVideoNavBtnDisabled : null),
            }}
            disabled={atEnd}
            data-testid="feed-deals-pip-next-video"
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
            data-testid="feed-deals-pip-sound-toggle"
            aria-label={videoMuted ? "Unmute clip" : "Mute clip"}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleVideoSound(e);
            }}
          >
            {videoMuted ? "🔇" : "🔊"}
          </button>
        </div>
      ) : null}

      {showDesktopSoundLayer && !menuBrowserOpen ? (
        <button
          type="button"
          style={styles.videoTapLayer}
          aria-label={videoMuted ? soundToggleLabel : "Mute clip"}
          data-testid="feed-deals-video-sound-layer"
          onClick={onToggleVideoSound}
        />
      ) : null}

      {!menuBrowserOpen ? (
        <button
          type="button"
          style={{
            ...styles.soundToggle,
            top: "max(16px, env(safe-area-inset-top))",
            left: "auto",
            right: "max(12px, env(safe-area-inset-right))",
          }}
          aria-label={videoMuted ? soundPromptLabel : "Mute clip"}
          data-testid="feed-deals-sound-toggle"
          onClick={onToggleVideoSound}
        >
          {soundToggleLabel}
        </button>
      ) : null}


      {!menuBrowserOpen ? (
      <div
        style={{
          ...styles.meta,
          ...(isDesktopViewport ? styles.metaDesktop : null),
          ...(useMobileActionRail ? styles.metaWithRail : null),
          bottom: metaBottomPad,
        }}
        data-testid="feed-deals-meta-dock"
      >
        {item.feed_promoted && !isDealReport ? (
          <span style={styles.sponsored} data-testid="feed-deals-sponsored">
            Sponsored
          </span>
        ) : null}
        {item.restaurant_href ? (
          <Link
            to={item.restaurant_href}
            style={styles.restaurantLink}
            data-testid="feed-deals-restaurant"
            onClick={(e) => {
              // Restaurant name → profile (Andre 2026-10-21); the rail's menu button opens the menu.
              e.stopPropagation();
            }}
          >
            {item.restaurant_name}
          </Link>
        ) : (
          <span style={styles.restaurantPlain}>{item.restaurant_name}</span>
        )}
        {isDealReport ? (
          <>
            {/* Plan 78: informational use only; never a deal link, discount or Sponsored. */}
            <span style={styles.titleLink} data-testid="feed-deals-title">
              {item.headline || item.title}
            </span>
            <DealReportBox item={item} />
          </>
        ) : (
          <>
            <Link to={item.deal_href} style={styles.titleLink} data-testid="feed-deals-title">
              {item.headline || item.title}
            </Link>
            <FeedVideoWatchLink kind="deal" id={item.deal_id} label={item.title} />
          </>
        )}
        {item.meal_time_caption &&
        item.title &&
        item.title !== item.meal_time_caption ? (
          <span style={styles.dealTitleSub} data-testid="feed-deals-deal-title">
            {item.title}
          </span>
        ) : null}
        {item.discount_label && !isDealReport ? (
          <span style={{ ...styles.discount, display: "inline-flex", alignItems: "center", gap: 6 }} data-testid="feed-deals-discount">
            <DealIcon size={22} ring />
            {item.discount_label}
          </span>
        ) : null}
        {(Array.isArray(item.meal_period_labels) && item.meal_period_labels.length) || item.schedule_label ? (
          <div style={styles.mealRow} data-testid="feed-deals-meal-labels">
            {(item.meal_period_labels || []).map((label) => (
              <span key={label} style={styles.mealBadge}>
                {label}
              </span>
            ))}
            {item.schedule_label ? (
              <span style={styles.mealBadge} data-testid="feed-deals-schedule">
                {item.schedule_label}
              </span>
            ) : null}
          </div>
        ) : null}
        {isDealReport ? null : item.eligible_item_names?.length > 1 ? (
          <span style={styles.menuItem} data-testid="feed-deals-eligible-items">
            {item.eligible_item_names.join(" · ")}
          </span>
        ) : item.menu_item_name ? (
          <span style={styles.menuItem}>{item.menu_item_name}</span>
        ) : null}
        {item.description ? <p style={styles.description}>{item.description}</p> : null}
        {/* 2026-11-28 (Andre): "+ Report a Deal" at the bottom, under the deal text. */}
        <ReportDealButton />
        <p style={styles.hint}>
          {formatVerticalReelNavHint({
            index,
            total: playlist.length,
            atStart,
            atEnd,
            isDesktopViewport,
            showPosition: false,
          })}
        </p>
      </div>
      ) : null}

      {useMobileActionRail && item && !menuBrowserOpen ? (
        <FeedVideoActionRail
          bottomInset={Number(bottomInset) || 0}
          showConnect={false}
          restaurantRef={restaurantRef}
          menuItemId={inviteMenuItemId}
          menuItemName={inviteMenuItemName}
          showInvite={showInvite}
          onInvite={() => setInviteOpen(true)}
          showMenu={showInvite}
          onMenu={openMenuBrowser}
          commentCount={commentPost ? (commentCounts[commentPost] ?? item.comment_count) : null}
          onComments={commentPost ? () => setOpenComments({ post: commentPost, commentId: null }) : undefined}
          shareData={dealShareData}
          shareAnalyticsContext={{ surface: "feed_deals_video", deal_id: item?.deal_id || item?.id }}
          onShareOpenChange={setRailShareOpen}
          followSource="feed_deals_video"
        />
      ) : null}

      {showInvite && !useMobileActionRail && !menuBrowserOpen ? (
        <div
          style={{
            ...styles.feedActionDock,
            bottom: metaBottomPad,
          }}
        >
          <button
            type="button"
            style={styles.dockOrderBtn}
            data-testid="feed-deals-yellow-browser"
            onClick={openMenuBrowser}
          >
            {inviteMenuItemId ? "Order this" : "See menu"}
          </button>
          <button
            type="button"
            style={styles.inviteShareBtn}
            data-testid="feed-deals-share-invite"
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

      {!atEnd && !menuBrowserOpen ? (
        <div
          style={{
            ...styles.swipeCue,
            ...(isDesktopViewport ? styles.swipeCueDesktop : null),
          }}
          aria-hidden="true"
        >
          {formatVerticalReelCue({ isDesktopViewport })}
        </div>
      ) : null}

      {item && !menuBrowserOpen ? (
        // Play/pause circle centered directly under the swipe pill.
        <FeedVideoPlayPauseButton
          paused={userPaused}
          onToggle={() => setUserPaused((prev) => !prev)}
          style={{
            left: "50%",
            transform: "translateX(-50%)",
            bottom: isDesktopViewport
              ? "calc(36% + env(safe-area-inset-bottom) - 44px)"
              : "calc(28% + env(safe-area-inset-bottom) - 44px)",
          }}
        />
      ) : null}
    </div>
  );

  const inviteModal = showInvite ? (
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
      quickShareData={dealShareData}
      quickShareTitle="Share clip"
      quickShareAnalyticsContext={{ surface: "feed_deals_video", deal_id: item?.deal_id || item?.id }}
    />
  ) : null;

  if (containInShell) {
    return (
      <>
        {ui}
        {inviteModal}
        {commentsLayer}
      </>
    );
  }
  return (
    <>
      {createPortal(ui, document.body)}
      {inviteModal}
      {commentsLayer}
    </>
  );
}

const styles = {
  overlay: {
    position: "fixed",
    inset: 0,
    width: "100vw",
    height: "100dvh",
    zIndex: 40,
    background: "#000",
    overflow: "hidden",
    overscrollBehavior: "none",
  },
  overlayContained: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    minHeight: "100dvh",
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
  soundToggle: {
    position: "absolute",
    zIndex: 55,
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
  metaWithRail: {
    paddingRight: "max(84px, calc(env(safe-area-inset-right) + 72px))",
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
    background: "rgba(0,0,0,0.55)",
    color: "#fff",
    fontSize: 13,
    fontWeight: 800,
    whiteSpace: "nowrap",
    cursor: "pointer",
    fontFamily: "inherit",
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
  // Mobile meta matches prior working caption layout (no maxHeight clamp).
  meta: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 3,
    padding: "0 16px 8px",
    background: "linear-gradient(to top, rgba(0,0,0,0.75) 0%, transparent 100%)",
    color: "#fff",
    pointerEvents: "none",
  },
  metaDesktop: {
    maxHeight: "38%",
    overflowY: "auto",
    paddingLeft: "max(20px, env(safe-area-inset-left))",
    paddingRight: "max(20px, env(safe-area-inset-right))",
    paddingBottom: 16,
    background:
      "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.55) 28%, rgba(0,0,0,0.9) 100%)",
  },
  sponsored: {
    display: "inline-block",
    marginBottom: 8,
    padding: "3px 8px",
    borderRadius: 999,
    background: "rgba(253,230,138,0.2)",
    color: "#fde68a",
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  restaurantLink: {
    display: "block",
    fontSize: 13,
    fontWeight: 700,
    color: "#8fd4a8",
    textDecoration: "none",
    pointerEvents: "auto",
    marginBottom: 4,
  },
  restaurantPlain: {
    display: "block",
    fontSize: 13,
    fontWeight: 700,
    color: "#8fd4a8",
    marginBottom: 4,
  },
  titleLink: {
    display: "block",
    fontSize: 18,
    fontWeight: 800,
    color: "#fff",
    textDecoration: "none",
    lineHeight: 1.25,
    pointerEvents: "auto",
    marginBottom: 6,
  },
  dealTitleSub: {
    display: "block",
    fontSize: 14,
    fontWeight: 600,
    color: "rgba(255,255,255,0.88)",
    marginBottom: 6,
    lineHeight: 1.3,
  },
  discount: {
    display: "inline-block",
    fontSize: 14,
    fontWeight: 700,
    color: "#fff",
    marginBottom: 4,
  },
  mealRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 6,
    pointerEvents: "none",
  },
  mealBadge: {
    display: "inline-block",
    padding: "3px 8px",
    borderRadius: 999,
    background: "rgba(255,255,255,0.14)",
    border: "1px solid rgba(255,255,255,0.28)",
    color: "#fff",
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  menuItem: {
    display: "block",
    fontSize: 12,
    color: "rgba(255,255,255,0.85)",
    marginBottom: 4,
  },
  description: {
    margin: "6px 0 0",
    fontSize: 13,
    lineHeight: 1.35,
    color: "rgba(255,255,255,0.88)",
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
  },
  hint: {
    margin: "10px 0 0",
    fontSize: 11,
    color: "rgba(255,255,255,0.55)",
  },
  swipeCue: {
    position: "absolute",
    bottom: "calc(28% + env(safe-area-inset-bottom))",
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 2,
    color: "rgba(255,255,255,0.45)",
    fontSize: 12,
    fontWeight: 600,
    pointerEvents: "none",
  },
  swipeCueDesktop: {
    bottom: "calc(36% + env(safe-area-inset-bottom))",
  },
  empty: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    textAlign: "center",
    color: "rgba(255,255,255,0.75)",
    fontSize: 15,
    lineHeight: 1.45,
  },
};
