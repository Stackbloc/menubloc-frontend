# Public Circles: website (handoff)

# Objective
Website side of Public Circles (Andre 2026-12-20), against the backend contract in `docs/handoffs/2026-12-20_public-circles_handoff.md` (workspace root). Branch `feature/public-circles-fe` from `origin/main` 44ea0dc8.

# Current Status
Built, uncommitted, not pushed, not deployed. Backend is not live, so nothing here has run against a real server.

# Files Changed
- New: `src/components/icons/CirclesIcon.jsx` (SVG, four gray round-capped arcs; exported from `icons/index.js`), `src/pages/consumer/circles/{CirclesPages.jsx, PublicCirclePage.jsx, circlesShared.js, circleStyles.js}`, `src/components/circles/PublicCircleProfile.jsx`, `src/pages/owner/OwnerPublicCircles.jsx`, `src/lib/ownerPublicCirclesApi.js`, `src/pages/consumer/circles/__tests__/Circles.test.jsx` (17 tests).
- Edited: `connectsShared.js` (row `circles` is now "Circles" → `/account/circles`, icon rendered by `FeedMyConnectsPage.jsx`), `consumerApi.js` (cluster_id on discover/create; join, transfer, remove, leave, profile list, visibility), `useConsumerFeatureFlags.js` (`publicCircles`, off for guests), `App.jsx` (routes `/account/circles`, `/my`, `/private`, `/public`, `/:crewId`; `/owner/public-circles`), `OwnerLayout.jsx` (nav), `ownerScopeRegistry.js` (`/owner/public-circles` = global; the registry test requires a declaration), `ConsumerConnectionPeerPage.jsx` (profile line), `ProfileTab.jsx` (profile toggle).
- Existing test edited: `FeedConnectsDashboard.test.jsx` "My Connects" row assertion now expects the Circles tab (`/account/circles`, "Circles", icon). Intentional per the brief; nothing else weakened.

# Decisions Made
- The Connects tab is a row on `/feed/connects/my`; it opens a Circles hub with My / Public / Private. Private Circles still open the existing Dining Crews pages (`/account/dining-crews/...`, untouched); Public Circles use new pages at `/account/circles/:id`.
- Flag `public_circles` gates the Public option, Public pages, discovery calls, profile line and toggle. My Circles and Private Circles do not depend on it.
- Image upload not built (no image moderation).

# Update 2026-12-20 (revised contract, applied)
- Profile display default ON (toggle starts checked; off only if the server says `shown_on_profile:false`).
- Leave uses `DELETE /public-circles/:id/membership` (no `social_plans`).
- Circle events: members see them on the Circle page (link to `/events/groups/:slug`); Administrator can edit, cancel, remove a participant. Creating a Circle event (`POST /events/:id/groups {dining_crew_id}` via existing `createVenueEventGroup`) has NO new UI yet; the event page's group creation was not touched.
- "Circle description" label on forms, cards and the page. Default Circle image = gray Circles icon (`CircleImage.jsx`); no upload control.
- Minors: `minor_not_eligible` shows a plain message. Operator page can archive a Circle event by id.
- Social isolation: Circle pages show identity only (avatar, name, school badge, role); tests fail if availability/Hungry/Vibe/invite/Add text or links appear, or the Circle pages import plan-sharing/Hungry/Vibe/Connects-tile modules. The pickers that use `/circles` and `/dining-crews` were not edited; they rely on the server excluding Public Circles (not verified live).
- Tests now 25 in `Circles.test.jsx`.

# Remaining Work / Not Verified
- No browser check, no run against a live backend or the migrated DB. API shapes follow the handoff and the BE source only.
- Active cluster: the web has no stored "active cluster" id, so browse and create use the server default (USC) or `?cluster_id=` on `/account/circles/public`. Needs a decision on how the diner's active cluster reaches this page.
- Profile toggle: no GET for the setting; state comes from the diner's own memberships (`shown_on_profile`), default on when none.
- Members list shows `display_name`; the operator member rows assume `consumer_user_id`/`display_name` fields from `operatorCircleDetail` (not checked live).
- Test suite: `npm test` equivalents run. Pre-existing failures also present on a clean `origin/main` checkout: 4 in `test:food-social-contract`, `FoodInterestsPage`, `SharedMenuEditor.contract`, `ProfileDealReports`, `cspMediaSrcContract`. Build prints an existing warning about `MyHighlightsPage` `errorText`.
- Not run: privacy suites (backend), `cpd-fe.sh`, mobile layout check.

# Resume Instructions
`cd _worktrees/public-circles-fe && npx vitest run src/pages/consumer/circles src/pages/consumer/feed src/pages/owner && npm run test:menu-experience-contract && npx vite build`

# Git Status
Uncommitted on `feature/public-circles-fe`. `node_modules` was installed locally (ignored).


# Update 2026-12-21: completion pass against the live local backend
Backend: `_worktrees/public-circles-be` @ `b0c87c4d` on 127.0.0.1:3011 (scratch DB, APP_ENV=test, flags public_circles ON, social_plans OFF). Website: `VITE_API_BASE_URL=http://127.0.0.1:3011 npx vite --port 5173 --host 127.0.0.1` (the backend only allows ports 517x/417x/300x; the site must be on 127.0.0.1 for the session cookie to be same-site).

## Changes in this pass
- Circle event creation: Circle page (Administrator) -> "Create Circle event" -> `/events?circle_id=<id>` (existing Events page; cards carry `circle_id`) -> existing event page group form (`EventDetailPage`), which now sends `dining_crew_id` and shows a Circle banner. No new event system. Edited existing files: `EventsBrowsePage.jsx`, `EventDetailPage.jsx` (additive, only when `circle_id` is present).
- Active cluster: `src/lib/publicCirclesCluster.js` = existing Clusters-tab rule (stored/detected market + `pickPrimaryClusterForMarket` over `/public/clusters`), or explicit `?cluster_id=`; nothing is saved; none found => no `cluster_id` sent => server default (USC). My Circles is unscoped (all memberships).
- Profile toggle reads `profile.show_public_circles` from `GET /api/consumer/profile` (null/undefined = ON); never from memberships. Disabled until the read returns.
- Profile line also on `DiscoverableDinerProfilePage` (`/account/diners/:id`, where Circle member names link). Member names link to that existing profile only; the existing Connect button there is the only way to connect. No Connect/Add on Circle pages.
- Isolation tests reworded so voluntary profile links are allowed but availability/Hungry/Vibe/invite/calendar text and Connects/plan modules are not.

## Verified against the live backend in the browser (desktop; mobile 375x812 for Circle page and My Connects)
Hub; Public Circles browse; create (UI, server-default cluster); non-member sees info + count only; join; member sees list and events; leave with social_plans OFF; Administrator leave -> `transfer_required` message; delete with members -> "ask Menuply" message; transfer with confirmation dialog; remove member; sole-member delete; event create via Events flow (linked to Circle), member attempt -> server message "Only the Circle's Administrator can create Circle events"; event edit and cancel from the Circle page; profile line shown by default; toggle off persists across reload; known minor: Join refused with "Public Circles are not available for your account."; stored market "Austin, TX" selects another cluster (earlier harness run); voluntary Connect from the profile created exactly one pending request, and zero connections existed between Circle members beforehand; operator page: list, seed, "needs Administrator" filter, edit, assign Administrator, suspend, restore (event archive reached the server; bogus id shown as a plain error).
Icon: compared with the approved image at 240 px and 16-40 px: same geometry (two concentric split arcs, gray #727780, round ends, nothing inside). 16/20 px strokes are thin (design is thin); navigation sizes 24+ are clear. Connects icon unchanged.

## Tests (website worktree)
- Pass: `src/pages/consumer` + `src/pages/owner` (159 tests incl. 27 in `circles/__tests__/Circles.test.jsx`), `test:menu-experience-contract` 3/3, `test:data-attribution-contract` 4/4, `siteFooterNavigationContract`, build.
- Baseline failures (identical on a clean `origin/main` checkout; not caused here): `SharedMenuEditor.contract` (1), `ProfileDealReports` (1), `FoodInterestsPage` (1), `test/cspMediaSrcContract.test.js` (suite), 4 in `test:food-social-contract`. Build warning `MyHighlightsPage` `errorText` also pre-existing.
- New failures introduced: none. One existing assertion edited on purpose (My Connects Circles row in `FeedConnectsDashboard.test.jsx`). Skipped: none added.

## Not verified / open
- Operator event archive was verified later (Circle event removed from the active list after archiving from the operator page). NOT verified: restaurant-role operator refusal (password not provided). Note: the owner auth limiter (20 per 15 min) is exhausted by repeated website page loads (every page load calls the owner `/auth/me`); this slowed testing and may be worth a look on the backend.
- (DONE 2026-12-21, see below) Isolation screens with `social_plans`/`nav_v2` ON (Who's Available, Hungry, Vibes, calendar, plan sharing, Connects circle tiles): flags are OFF locally and I have no DB role to flip them; requested from the backend session. With them OFF those screens do not render, so only code/tests (not screens) prove isolation so far.
- Flag-off behaviour in the browser (`public_circles` OFF): covered by unit tests only so far.
- Existing event group page (`EventGroupDetailPage`) shows "Invite others" and "Linked Dining Crew #<id>" for a Circle event. These are existing, unchanged; the brief says Circle events are not meal invitations, so this needs a decision (not changed here).
- Events browse is location-bound: the seeded event is not "nearby", so the Administrator reaches the picker only by the event page URL locally. A Circle-scoped event picker is not built.
- A known minor still sees Public Circles in browse (only Join is refused): backend decision.
- Privacy regression suites are backend suites (not run here). Not committed, pushed or deployed.


# Update 2026-12-21 (later): isolation with flags ON, minor discovery
Backend `08244dc2`, flags public_circles + social_plans + nav_v2 ON. Two diners in the same Public Circle (Birnkrant Hall) with no Connect: probe-a set Hungry (tacos, 8 h) and available; probe-other's Connects home showed Who's Available 0, free now/later 0, vibes 0, eating 0, plans 0, no circle tiles; `/connects/whos-available`, `/connections/eating`, `/connections/planning` empty. probe-a's own `/circles` and Connects circle tiles list only the Private circle (Public ones excluded); `POST /hungry` with `circle_ids:[<public>]` returns `circle_ids: []`; `PUT /circles/<public>/hungry` -> 403 `not_member`. Connects dashboard, My Connects, Connect Summary, What Connects Are Eating and Profile pages (browser, probe-a) showed no Public Circle name and no circle tiles. Not driven: the plan-sharing audience picker UI (no audience route exists to probe; server excludes Public Circles per the backend session) and the Calendar view.
Minor (`probe-minor`, backend 08244dc2): discover `crews: []`, Circle detail 404, for-diner `[]`, create 403 `minor_not_eligible` -> the page shows "Public Circles are not available for your account." and the list says "No Public Circles found." No UI change was needed; no minor-visible-list test existed to change.
Still open: flag-off browser check (public_circles FALSE), restaurant-role operator refusal.

# Update 2026-12-21 (last): flag-off and operator authorization
- Flag off (`public_circles` FALSE, social_plans/nav_v2 FALSE, confirmed by API): Circles hub shows only My Circles and Private Circles; Public Circles page, Circle page show "Public Circles are not available yet." and make no discovery call; profile toggle and profile line are hidden; My Circles and Private Circles and Connects keep working; memberships are kept. DEFECT found and fixed: My Circles linked Public Circles to the unavailable page; now they show as non-links while the flag is off (test added; `Circles.test.jsx` 28 tests).
- Restaurant-role operator (`probe-restaurant`, signed in at `/operator/auth/login`) is refused on `/api/owner/public-circles` GET, POST, detail and status: body `Authentication required` (AUTH_REQUIRED). I first recorded HTTP 400 from a shell loop; the backend session and a rerun (GET, GET with body, POST) all return 401, so the 400 is unexplained and not reproducible (likely my shell loop); the refusal itself is confirmed at 401. `/api/owner/auth/login` for that account answered 429 (limiter), so its direct refusal was not observed.
- Nothing is committed, pushed or deployed.

# Update 2026-12-21 (A-SOCIAL-WEB, reconciliation only)
- The 22 uncommitted files were preserved first (archive `_local/archive/2026-12-21_cleanup/circles-web-preserved/` and `~/Library/Application Support/MenuplyArchive/`), committed unchanged, then rebased onto website `main` `b7f61301`. One conflict, additive: `useConsumerFeatureFlags.js` now carries both `peopleFeedStrip` (People You May Know) and `publicCircles`. `connectsShared.js`, `consumerApi.js` merged without conflict; the Circles row and the People You May Know row coexist (`MY_CONNECTS_ROWS`: summary, circles, eating, invite, discover, know).
- Earlier the same day the implementation was left as built apart from: the Circles icon and the default Circle image use the accent green `#0f7a24` (Andre 2026-12-21: intentional, as in the app); tests follow.
- Server and app were not touched. Endpoints used by the website match the live server routes (`/public-circles/for-diner/:id`, `/profile-visibility`, `/:id/join|membership|transfer|events…`, operator `/owner/public-circles`).
- Verified: Circles tests and `FeedConnectsDashboard` 48/48; full website suite identical to current `main` (same 393 failing-file lines and the same 5 known failing tests: SharedMenuEditor, ProfileDealReports, FoodInterestsPage, eduVerificationDisplay x2; +28 passing Circles tests); `vite build` passes. Protected files (Waiter, operator login, Filters, About credit, Similar/Compare, video upload) untouched.
- **Aligned to the app's final design (Andre 2026-12-21, "follow the app's design and layout")**: one Circles hub with two tabs (Private Circles default, Public Circles when the flag is on), no My Circles (old `/account/circles/my` and `/private` redirect to the hub); lines "Private/Public groups based on shared interests or communities."; Private tab: "Create a Circle" (existing creation page) and the diner's Private Circles; Public tab: "View Public Circles" and the Public Circles the diner is in; View Public Circles page: Create Public Circle and Join, **no search**; compact 36 px outlined buttons; My Connects row "Circles" / "Social groups based on shared interests or communities"; icon and default Circle image in the accent green. No server or app change.
- Not run: signed-in privacy/social-isolation check against the live server (no synthetic account); the isolation assertions in the unit tests pass. Not released; website deployment needs approval (`cpd-fe.sh`, exception for the unchanged known failures).
