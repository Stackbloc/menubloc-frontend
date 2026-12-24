/**
 * Feed shell contract — TikTok-style nav, X Multiplier (ate/want/Recommend/Review a Dish + share).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("Feed shell: Home|Waiter|Share My QR|X|Deals|Shop|Profile + slim X sheet", () => {
  const app = read("src/App.jsx");
  assert.match(app, /path="\/feed"/);
  assert.match(app, /FeedShellPage/);
  assert.match(app, /FeedHomePage/);
  assert.match(app, /FeedMenusPage/);
  assert.match(app, /FeedConnectsPage/);
  assert.match(app, /FeedSearchPage/);
  assert.match(app, /FeedProfilePage/);
  assert.match(app, /Navigate to="\/feed\/profile"/);
  assert.match(app, /Navigate to="\/feed\/menus"/);
  assert.doesNotMatch(app, /FeedMePage/);
  assert.doesNotMatch(app, /FeedEventsPage/);

  const nav = read("src/components/consumer/feed/FeedPrimaryNav.jsx");
  assert.match(nav, /feed-primary-nav/);
  assert.match(nav, /feed-nav-create-x/);
  assert.match(nav, /aria-label="Post"/);
  assert.match(nav, /visibleFeedTabs\(tabs\.left,/);
  assert.match(nav, /visibleFeedTabs\(tabs\.right,/);
  assert.match(nav, /openShareQr/);
  assert.match(nav, /onShareQr/);
  assert.doesNotMatch(nav, /feed-nav-me"/);
  assert.doesNotMatch(nav, /feed-nav-events/);
  assert.doesNotMatch(nav, /feed-nav-feed/);
  assert.doesNotMatch(nav, /\/feed\/eating/);
  assert.doesNotMatch(nav, /Open post menu/);

  const feedTabLinks = read("src/lib/feedShellLinks.js");
  assert.match(feedTabLinks, /feed-nav-home/);
  // App's tabs (Andre 2026-10-29, "the app wins"): no Waiter or Share My QR tab; Search is in the bar (Andre 2026-11-21).
  assert.doesNotMatch(feedTabLinks, /testId: "feed-nav-waiter"/);
  assert.doesNotMatch(feedTabLinks, /feed-nav-connects/);
  assert.doesNotMatch(feedTabLinks, /label: "Connects"/);
  assert.doesNotMatch(feedTabLinks, /testId: "feed-nav-share-qr"/);
  assert.doesNotMatch(feedTabLinks, /feed-nav-menus/);
  assert.doesNotMatch(feedTabLinks, /openFeedMenuBrowser/);
  assert.doesNotMatch(feedTabLinks, /My Menu Stack/);
  assert.match(feedTabLinks, /feed-nav-deals/);
  assert.match(feedTabLinks, /feed-nav-shop/);
  assert.match(feedTabLinks, /label: "Search"/);
  assert.match(feedTabLinks, /feed-nav-profile/);
  assert.match(feedTabLinks, /MENU_BROWSER_PATH/);

  const menuBrowserNav = read("src/lib/feedMenuBrowserNav.js");
  assert.match(menuBrowserNav, /OPEN_FEED_MENU_BROWSER_EVENT/);
  assert.match(menuBrowserNav, /requestOpenFeedMenuBrowser/);
  assert.match(menuBrowserNav, /isFeedMenuBrowserVideoRoute/);

  const homeReel = read("src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx");
  assert.match(homeReel, /OPEN_FEED_MENU_BROWSER_EVENT/);
  assert.match(homeReel, /openMenuBrowser/);
  assert.match(homeReel, /openMenuBrowser:\s*true|state\?\.openMenuBrowser/);

  const rail = read("src/components/consumer/feed/FeedDesktopRail.jsx");
  assert.match(rail, /openShareQr/);
  assert.match(rail, /onShareQr/);
  // Desktop rail = the app's tabs (Andre 2026-11-19, 78d4b8bc).
  assert.match(rail, /resolveFeedTabs/);
  assert.match(rail, /aria-label="Post"/);

  const shell = read("src/pages/consumer/feed/FeedShellPage.jsx");
  assert.match(shell, /FeedVideoCreateSheet/);
  assert.match(shell, /FeedShareMyMenuplySheet/);
  assert.match(shell, /FeedVideoComposeOverlay/);
  assert.match(shell, /onPickUploadCategory/);
  assert.match(shell, /onShareMyMenuply/);
  assert.match(shell, /composeOpenLibrary/);
  assert.doesNotMatch(shell, /FeedDiaryComposeHost/);

  const createSheet = read("src/components/consumer/feed/FeedVideoCreateSheet.jsx");
  assert.match(createSheet, /FEED_X_ITEMS/);
  assert.match(createSheet, /feed-video-create-\$\{ch\.id\}/);
  assert.match(createSheet, /FEED_VIDEO_CATEGORY_IDS/);
  assert.match(createSheet, /FEED_CONTENT_KINDS\.COOKING/);
  assert.match(createSheet, /LIVE_FEED_FULL_CATEGORY_LABELS\.cooking/);
  assert.match(createSheet, /FEED_CONTENT_KINDS\.REVIEWS/);
  assert.match(createSheet, /Recommend\/Review a Dish/);
  assert.match(createSheet, /"Multiplier\/Post"/);
  assert.doesNotMatch(createSheet, /title = uploadStep \? "Upload media" : "Create"/);
  assert.doesNotMatch(createSheet, /title = uploadStep \? "Upload media" : "Multiplier"/);
  assert.doesNotMatch(createSheet, /"Food Review"/);
  assert.match(createSheet, /FEED_HAPPY_HOUR_ITEM/);
  assert.match(createSheet, /feed-video-create-happy-hour/);
  const cookingIdx = createSheet.indexOf("FEED_CONTENT_KINDS.COOKING");
  const reviewsIdx = createSheet.indexOf("FEED_CONTENT_KINDS.REVIEWS");
  const happyHourIdx = createSheet.indexOf("FEED_HAPPY_HOUR_ITEM");
  assert.ok(reviewsIdx > 0 && cookingIdx > reviewsIdx);
  assert.ok(happyHourIdx > 0);
  const labels = read("src/lib/liveFeedCategory.js");
  assert.match(labels, /cooking:\s*"What's Cooking @home"/);
  assert.doesNotMatch(createSheet, /Post Food Review/);
  assert.doesNotMatch(createSheet, /Food Review/);
  assert.match(createSheet, /FEED_UPLOAD_MEDIA_ITEM/);
  assert.match(createSheet, /feed-x-upload-media/);
  assert.match(createSheet, /feed-upload-media-\$\{item\.id\}/);
  assert.match(createSheet, /FEED_QUICK_INVITE_ITEMS/);
  assert.match(createSheet, /feed-x-section-post-to-feed/);
  assert.match(createSheet, /feed-x-section-quick-invites/);
  assert.match(createSheet, /Post to Feed/);
  assert.match(createSheet, /Quick Invites/);
  assert.match(createSheet, /feed-quick-invite-\$\{code\.toLowerCase\(\)\}/);
  assert.match(createSheet, /onPickQuickInvite/);
  assert.match(shell, /onPickQuickInvite/);
  assert.match(shell, /seed_code/);
  assert.match(shell, /quick_invite/);
  assert.match(shell, /\/account\/invite-to-eat/);
  assert.match(createSheet, /RSVP without a Menuply account/);
  assert.match(createSheet, /feed-x-share-my-menuply/);
  assert.match(createSheet, /feed-x-section-share-menuply/);
  assert.match(createSheet, /Share My Menuply/);
  assert.doesNotMatch(createSheet, /feed-x-diary/);
  assert.doesNotMatch(createSheet, /feed-x-my-menuply/);
  assert.doesNotMatch(createSheet, /feed-x-create-account/);
  assert.doesNotMatch(createSheet, /feed-x-sign-in/);
  assert.doesNotMatch(createSheet, /feed-x-account/);

  const home = read("src/pages/consumer/feed/FeedHomePage.jsx");
  assert.match(home, /listSeeWhosEating/);
  assert.match(home, /shuffleFeedVideos/);
  assert.match(home, /variant="feedHome"/);
  const feedFullscreen = read("src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx");
  assert.match(feedFullscreen, /wrapEndlessFeedNext/);
  assert.match(feedFullscreen, /onEnded/);
  assert.match(read("src/lib/shuffleProfileVideos.js"), /wrapEndlessFeedNext/);
  // The first-visit X coach is gone, as in the app (Andre 2026-10-29, 354090aa).
  assert.doesNotMatch(home, /feed-home-x-coach/);
  assert.doesNotMatch(home, /feed-home-chrome/);
  assert.doesNotMatch(home, /feed-search/);
  assert.doesNotMatch(home, /feed-deals/);

  const searchPage = read("src/pages/consumer/feed/FeedSearchPage.jsx");
  // Search home is the app's (Andre 2026-10-29, 354090aa).
  assert.doesNotMatch(searchPage, /HomeNext/);
  assert.match(searchPage, /GrubbidSearchResults embedInFeedShell/);
  assert.match(searchPage, /isFeedShellSearchResultsView/);
  assert.match(searchPage, /feed-shop-page/);
  assert.match(searchPage, /minHeight: "100dvh"/);

  const siteFooter = read("src/components/SiteFooter.jsx");
  assert.match(siteFooter, /isFeedExperiencePath/);

  const searchResults = read("src/pages/GrubbidSearchResults.jsx");
  assert.doesNotMatch(searchResults, /FeedShopBasketButton/);
  assert.match(searchResults, /FEED_MOBILE_HEADER_OFFSET/);

  const shopBasket = read("src/components/consumer/feed/FeedShopBasketButton.jsx");
  assert.match(shopBasket, /feed-shop-basket/);

  const desktopRail = read("src/components/consumer/feed/FeedDesktopRail.jsx");
  assert.match(desktopRail, /feed-desktop-rail/);
  // 2026-11-19: the rail is the app's tabs + the app's ☰ accordion inline (no Log in / Add menu / More).
  assert.match(desktopRail, /FeedMenuContent/);
  assert.match(desktopRail, /feed-desktop-menu/);
  assert.doesNotMatch(desktopRail, /feed-more-open-desktop|feed-desktop-login|feed-desktop-add-menu/);
  assert.match(desktopRail, /resolveFeedTabs/);
  assert.match(desktopRail, /feed-nav-share-qr-desktop|openShareQr/);
  assert.match(desktopRail, /Share My QR/);
  assert.doesNotMatch(desktopRail, /feed-desktop-share-my-menuply/);
  // Cart by the logo when the basket has items, as the app's CartButton.
  assert.doesNotMatch(desktopRail, /showShopBasket/);
  assert.match(desktopRail, /feed-desktop-shop-basket/);
  const feedLinksBasket = read("src/lib/feedShellLinks.js");
  // Phone: the basket is the button beside ☰; the desktop rail keeps its own (Andre 2026-10-29).
  assert.match(feedLinksBasket, /testId: "feed-nav-basket", openCart: true/);
  assert.match(desktopRail, /resetSearch/);

  const mobileHeader = read("src/components/consumer/feed/FeedMobileHeader.jsx");
  assert.match(mobileHeader, /feed-more-open-mobile/);
  assert.match(mobileHeader, /showShopBasket/);
  assert.match(mobileHeader, /FeedShopBasketButton/);

  const homeNext = read("src/pages/HomeNext.jsx");
  assert.match(homeNext, /FEED_MENU_CAPTURE_HINT/);
  assert.doesNotMatch(homeNext, /FeedShopBasketButton/);
  assert.match(homeNext, /feed-shop-hero/);
  assert.match(homeNext, /FEED_MOBILE_HEADER_OFFSET/);
  assert.match(homeNext, /Help me decide/);
  assert.match(homeNext, /!embedInFeedShell \?/);
  assert.doesNotMatch(homeNext, /loadMenus: !embedInFeedShell/);
  assert.match(homeNext, /rewriteSearchPathForFeedShell/);

  const feedNavLib = read("src/lib/feedShellNavigation.js");
  assert.match(feedNavLib, /rewriteSearchPathForFeedShell/);
  assert.match(feedNavLib, /isFeedShellSearchResultsView/);
  assert.match(feedNavLib, /isFeedShopRoute/);

  const feedLinks = read("src/lib/feedShellLinks.js");
  assert.match(feedLinks, /resetSearch: true/);
  assert.match(feedLinks, /FEED_PRIMARY_TABS/);
  assert.match(feedLinks, /FEED_MORE_SECTIONS/);
  // ☰ order = the app's (Andre 2026-11-18): Profile + Events pinned, Connects · Account & Settings · Help · Menuply.
  assert.match(feedLinks, /FEED_MORE_PINNED/);
  assert.match(feedLinks, /testId: "feed-more-events"/);
  assert.match(feedLinks, /id: "connects"[\s\S]*id: "account"[\s\S]*id: "help"[\s\S]*id: "menuply"/);
  assert.match(feedLinks, /title: "Account & Settings"/);
  assert.match(feedLinks, /FEED_MORE_LEGAL/);
  assert.match(feedLinks, /feed-more-signup/);
  assert.doesNotMatch(feedLinks, /Discover food/);
  assert.doesNotMatch(feedLinks, /feed-more-login/);
  assert.match(feedLinks, /\/clusters/);
  assert.match(feedLinks, /feed-more-clusters/);
  assert.match(feedLinks, /restaurant\/onboarding/);
  assert.match(feedLinks, /feed-nav-home/);
  assert.match(feedLinks, /feed-more-account/);
  assert.match(feedLinks, /to: "\/account\/find-diners", label: "Find Connects"/);
  const moreLogoutPanel = read("src/components/consumer/feed/FeedMorePanel.jsx");
  assert.match(moreLogoutPanel, /data-testid="feed-more-logout"/);
  // Sign out is the last row of Account & Settings.
  assert.match(moreLogoutPanel, /section\.signOut && isAuthenticated \? \(/);
  assert.match(moreLogoutPanel, /feed-more-profile|FEED_MORE_PINNED\.profile/);
  assert.match(feedLinks, /feed-more-add-menu/);
  assert.doesNotMatch(feedLinks, /feed-more-my-menuply/);
  assert.doesNotMatch(feedLinks, /feed-more-dining-crews/);
  assert.doesNotMatch(feedLinks, /feed-more-eating-plans/);
  assert.doesNotMatch(feedLinks, /feed-more-activity/);
  assert.doesNotMatch(feedLinks, /label: "My Menuply"/);
  assert.doesNotMatch(feedLinks, /label: "Dining Crews"/);
  assert.doesNotMatch(feedLinks, /label: "Eating Plans"/);
  assert.doesNotMatch(feedLinks, /label: "Activity"/);

  const shellPage = read("src/pages/consumer/feed/FeedShellPage.jsx");
  assert.match(shellPage, /FeedPrimaryNav/);
  assert.match(shellPage, /showShopBasket/);
  assert.match(shellPage, /FeedDesktopRail/);
  assert.match(shellPage, /FeedMobileHeader/);
  assert.match(shellPage, /FeedMorePanel/);
  assert.match(shellPage, /useFeedShellDesktop/);
  assert.match(shellPage, /clearStuckMediaChrome/);
  assert.match(shellPage, /CLEAR_STUCK_MEDIA_CHROME_EVENT/);
  assert.match(shellPage, /closeShellOverlays/);
  assert.match(shellPage, /\[location\.pathname\]/);
  assert.match(shellPage, /setCreateSheetOpen\(false\)/);
  assert.match(shellPage, /setShareMenuplyOpen\(false\)/);
  assert.doesNotMatch(shellPage, /profileViewToggle/);
  assert.match(shellPage, /toggleProfileView/);
  assert.match(shellPage, /navigate\(/);
  assert.doesNotMatch(shellPage, /ProfileViewChrome/);
  // Shell-owned Edit/Connect uses setSearchParams (replace) — do not trust location.search alone.
  assert.match(shellPage, /setSearchParams/);
  assert.match(shellPage, /buildProfileViewSearchParams/);
  assert.doesNotMatch(mobileHeader, /ProfileViewModeToggle/);
  assert.match(mobileHeader, /zIndex:\s*1300/);
  assert.match(mobileHeader, /clearStuckMediaChrome/);
  // Nav above ShareModal (1200) and stuck compose (~350–360); camera (13000) still clears on route change.
  assert.match(read("src/components/consumer/feed/FeedPrimaryNav.jsx"), /zIndex:\s*1300/);
  assert.match(read("src/components/consumer/feed/FeedPrimaryNav.jsx"), /createPortal\(nav,\s*document\.body\)/);
  assert.match(read("src/components/consumer/feed/FeedPrimaryNav.jsx"), /clearStuckMediaChrome/);
  // Same click path as Share My QR — navigate via button, not raw <a> NavLink.
  assert.match(read("src/components/consumer/feed/FeedPrimaryNav.jsx"), /navigate\(resolveFeedTabTarget\(tab\)/);
  assert.doesNotMatch(
    read("src/components/consumer/feed/FeedPrimaryNav.jsx"),
    /import \{[^}]*NavLink/
  );
  assert.match(
    read("src/pages/consumer/myMenuply/pendingHighlightMedia.js"),
    /touchAction/
  );
  assert.doesNotMatch(desktopRail, /ProfileViewModeToggle/);
  assert.match(desktopRail, /zIndex:\s*1300/);
  assert.match(shellPage, /isAuthenticated/);
  assert.match(shellPage, /pageshow/);
  assert.match(read("src/components/consumer/feed/DealVideoSwipe.jsx"), /if \(containInShell\) return undefined/);
  assert.match(read("src/components/consumer/feed/DealVideoSwipe.jsx"), /restoreDocumentScroll/);
  assert.match(read("src/components/consumer/feed/DealVideoSwipe.jsx"), /tearDownFeedVideoElement/);
  assert.match(read("src/components/consumer/feed/DealVideoSwipe.jsx"), /useLayoutEffect/);
  assert.match(read("src/components/share/ShareModal.jsx"), /CLEAR_STUCK_MEDIA_CHROME_EVENT/);
  assert.match(read("src/components/share/ShareModal.jsx"), /restoreDocumentScroll/);
  assert.doesNotMatch(read("src/components/share/ShareModal.jsx"), /const previousOverflow/);
  assert.match(read("src/components/InviteToEatModal.jsx"), /CLEAR_STUCK_MEDIA_CHROME_EVENT/);
  assert.match(read("src/components/MenuplyActionSheet.jsx"), /restoreDocumentScroll/);
  assert.match(read("src/components/MenuplyActionSheet.jsx"), /CLEAR_STUCK_MEDIA_CHROME_EVENT/);
  assert.match(read("src/pages/consumer/myMenuply/DinerCalendarSheet.jsx"), /restoreDocumentScroll/);
  assert.match(read("src/pages/consumer/myMenuply/EatingComposeSheet.jsx"), /CLEAR_STUCK_MEDIA_CHROME_EVENT/);
  assert.match(read("src/pages/consumer/myMenuply/EventComposeSheet.jsx"), /CLEAR_STUCK_MEDIA_CHROME_EVENT/);
  assert.match(
    read("src/pages/consumer/myMenuply/pendingHighlightMedia.js"),
    /Do NOT tear down Feed\/Deals/
  );
  assert.doesNotMatch(
    read("src/pages/consumer/myMenuply/pendingHighlightMedia.js"),
    /querySelectorAll\([\s\S]*see-whos-eating-fullscreen/
  );
  assert.match(read("src/components/consumer/feed/FeedMobileHeader.jsx"), /zIndex:\s*1300/);
  assert.match(
    read("src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx"),
    /useLayoutEffect/
  );
  assert.match(
    read("src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx"),
    /tearDownFeedVideoElement/
  );
  assert.match(
    read("src/lib/feedVideoPresentation.js"),
    /tearDownFeedVideoElement/
  );
  assert.match(
    read("src/components/consumer/feed/FeedShareMyMenuplySheet.jsx"),
    /restoreDocumentScroll/
  );
  assert.match(
    read("src/components/consumer/feed/FeedVideoCreateSheet.jsx"),
    /restoreDocumentScroll/
  );
  assert.match(
    read("src/components/consumer/feed/FeedMorePanel.jsx"),
    /restoreDocumentScroll/
  );
  assert.match(read("src/pages/consumer/myMenuply/AppProfileCards.jsx"), /<CompactSwitch left="Edit profile" right="View profile"/); // glasses toggle replaced (Andre 2026-10-30)
  assert.match(
    read("src/pages/consumer/myMenuply/pendingHighlightMedia.js"),
    /CLEAR_STUCK_MEDIA_CHROME_EVENT/
  );
  assert.match(
    read("src/components/consumer/ConsumerCameraSheet.jsx"),
    /CLEAR_STUCK_MEDIA_CHROME_EVENT/
  );
  assert.match(read("src/components/consumer/ConsumerCameraSheet.jsx"), /zIndex:\s*13000/);
  assert.match(
    read("src/components/social/MenuplyMediaPicker.jsx"),
    /queueMicrotask/
  );

  const guestLanding = read("src/components/consumer/feed/FeedGuestProfileLanding.jsx");
  assert.match(guestLanding, /FEED_GUEST_PROFILE_CARDS/);
  assert.match(guestLanding, /feed-guest-profile-landing/);
  assert.match(guestLanding, /FEED_SHELL_PROFILE_LOGIN_PATH/);
  assert.doesNotMatch(guestLanding, /FEED_SHELL_LOGIN_PATH/);
  assert.match(feedLinks, /FEED_SHELL_PROFILE_LOGIN_PATH/);
  assert.match(feedLinks, /FEED_SHELL_PROFILE_NEXT = "\/feed\/profile"/);
  assert.match(feedLinks, /FEED_SHELL_PROFILE_SIGNUP_PATH/);
  assert.match(feedLinks, /feed-guest-join-card/);
  assert.match(feedLinks, /feed-more-add-menu/);

  const myMenuply = read("src/pages/consumer/MyMenuplyPage.jsx");
  assert.doesNotMatch(myMenuply, /ProfileViewModeToggle/);
  assert.match(myMenuply, /toggleProfileViewMode/);
  assert.match(myMenuply, /clearStuckMediaChrome/);
  // Signed-out Profile follows the app (Andre 2026-10-29, 354090aa).
  assert.doesNotMatch(myMenuply, /FeedGuestProfileLanding/);
  assert.doesNotMatch(myMenuply, /SeeWhosEatingSurface/);
  assert.doesNotMatch(myMenuply, /my-menuply-sticky-head/);
  assert.doesNotMatch(myMenuply, /<BottomNav/);
  assert.match(read("src/lib/myMenuplyRoutes.js"), /MY_MENUPLY_PROFILE_PATH = "\/feed\/profile"/);
  assert.match(app, /MyMenuplyProfileRedirect/);

  const menusPage = read("src/pages/consumer/feed/FeedMenusPage.jsx");
  assert.match(menusPage, /My Menu Stack/);
  assert.match(menusPage, /feed-menus-sample-hint/);
  assert.match(menusPage, /buildFeedMenuSampleDeck/);
  assert.doesNotMatch(menusPage, /feed-menus-add-menu/);
  assert.doesNotMatch(menusPage, /FEED_MENU_CAPTURE_PATH/);

  const morePanel = read("src/components/consumer/feed/FeedMorePanel.jsx");
  assert.match(morePanel, /feed-more-add-menu/);
  assert.match(morePanel, /FeedMenuCaptureCameraIcon/);

  const reel = read("src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx");
  assert.doesNotMatch(reel, /see-whos-eating-menu-bookmark/);
  assert.match(reel, /wrapEndlessFeedNext/);

  const eatingHub = read("src/pages/consumer/myMenuply/eatingHubUtils.js");
  assert.match(eatingHub, /id: "reviews"/);
  assert.match(eatingHub, /label: "Reviews"/);

  const compose = read("src/lib/feedVideoCompose.js");
  assert.match(compose, /postFeedReviewVideo/);
  assert.match(compose, /postFeedWantVideo/);
  assert.match(compose, /from\s*["']\.\/eatingPlaceLink\.js["']/);
});

test("Feed as home: / redirects to /feed; FeedPrimaryNav paths unchanged", () => {
  const flags = read("src/lib/featureFlags.js");
  assert.match(flags, /export function isFeedAsHomeEnabled/);
  assert.match(flags, /isExplicitlyFalse\(import\.meta\.env\.VITE_FEED_AS_HOME\)/);

  const homeRoot = read("src/pages/HomeRoot.jsx");
  assert.match(homeRoot, /isFeedAsHomeEnabled\(\)/);
  // Single shell: do not mount a second FeedShell via children on `/`.
  assert.match(homeRoot, /Navigate to="\/feed"/);
  assert.doesNotMatch(homeRoot, /import FeedShellPage/);
  assert.doesNotMatch(homeRoot, /import FeedHomePage/);
  assert.doesNotMatch(homeRoot, /BottomNav/);
  // Device-agnostic: no mobile-only branch around the redirect.
  assert.doesNotMatch(homeRoot, /isDesktop|useFeedShellDesktop|matchMedia/);

  const nav = read("src/components/consumer/feed/FeedPrimaryNav.jsx");
  assert.match(nav, /visibleFeedTabs\(tabs\.left,/);
  assert.match(nav, /visibleFeedTabs\(tabs\.right,/);
  const desktopRail = read("src/components/consumer/feed/FeedDesktopRail.jsx");
  assert.match(desktopRail, /feed-desktop-rail/);
  assert.match(desktopRail, /navigate\(resolveFeedTabTarget\(tab\)/);
  assert.match(desktopRail, /clearStuckMediaChrome/);

  const feedLinks = read("src/lib/feedShellLinks.js");
  assert.match(feedLinks, /to: "\/feed"/);
  // App's tabs (Andre 2026-10-29): Home · Post · Deals · Search · Profile; no Waiter tab.
  assert.doesNotMatch(feedLinks, /to: "\/waiter"/);
  assert.doesNotMatch(feedLinks, /label: "Share My QR"/);
  assert.match(feedLinks, /label: "Post"|FEED_LEFT_TABS = \[FEED_HOME_TAB\]/);
  assert.doesNotMatch(feedLinks, /to: "\/feed\/menus"/);
  assert.doesNotMatch(feedLinks, /openFeedMenuBrowser/);
  assert.match(feedLinks, /to: "\/feed\/deals"/);
  assert.match(feedLinks, /to: "\/feed\/search"/);
  assert.match(feedLinks, /to: "\/feed\/profile"/);
  assert.match(feedLinks, /FEED_MENU_CAPTURE_PATH/);
  assert.match(feedLinks, /FEED_MENU_CAPTURE_HINT/);
  assert.match(feedLinks, /MENU_BROWSER_PATH/);
  assert.doesNotMatch(feedLinks, /to: "\/"/);

  const app = read("src/App.jsx");
  assert.match(app, /path="\/home-next"/);
  assert.match(app, /HomeNext/);
});
