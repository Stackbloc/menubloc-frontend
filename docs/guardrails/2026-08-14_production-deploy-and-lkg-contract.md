# Production Deploy + Last Known Good (LKG) Contract

> ⚠️ **SUPERSEDED IN PART 2026-12-05 — deploy mechanism.** Any step below that uses `vercel --prod`, `vercel alias set` or `vercel deploy` to release the frontend is **OBSOLETE** (it cannot reach menuply.com since the staged release of 2026-11-09, and skips the checks and rollback). The ONLY frontend release entry point is `bash /Users/andrebarber/Desktop/menubloc/scripts/cpd-fe.sh "note"` (clean throwaway worktree → `release-fe.sh`). See the playbook `docs/guardrails/2026-08-20_cpd-agent-playbook.md` and `menubloc-frontend-main/docs/guardrails/2026-11-09_staged-release.md`. The path, quarantine, tip-lock and verification rules below still apply.

**Established:** 2026-08-14  
**Type:** Contract (required procedure) + LKG registry  
**Cursor rule:** `.cursor/rules/production-deploy-and-lkg-contract.mdc` (`alwaysApply`)  
**Related:**  
- [CPD agent playbook (start here)](./2026-08-20_cpd-agent-playbook.md)  
- [Frontend deploy path](./2026-07-24_frontend-production-deploy-path-contract.md)  
- [Backend deploy path](./2026-07-28_backend-production-deploy-path-contract.md)  
**Tip gate:** `scripts/assert-menuply-production-tip.sh`  
**BE path gate:** `scripts/assert-backend-deploy-path.sh`  
**Priority:** Production safety — overrides convenience

---

## Purpose

Give every new agent a single place to find:

1. **Where** to deploy from  
2. **What** is currently live (LAST KNOWN GOOD)  
3. **Which prior tips** are restore targets (and what rolling back would undo)  
4. **How** to update LKG after a successful CPD  

Do **not** deploy from memory or from quarantined checkouts.

---

## CURRENT LAST KNOWN GOOD (live production — 2027-01-02)

Update this section **only** after tip-gate `RESULT=PASS` on apex + www. Railway `/health` is recorded separately; it may lag `origin/main`.  
**Tip lock procedure:** [2026-08-24_production-tip-lock-atomic-contract.md](./2026-08-24_production-tip-lock-atomic-contract.md)

### Frontend (menuply.com)

| Field | Value |
|-------|-------|
| Authorized path | `/Users/andrebarber/Desktop/menubloc/menubloc-frontend-main` @ clean `main` |
| Git commit | `12c6541d` — Dairy free filter removed — Remove Circle chat — Nut free hides every spelling of peanut and tree nut — Circles: permanent types, privacy and governance — ☰ Connects: Who can find you — Connects More follows the picked day — .edu Verified Users Only under Who can find you (shown only when the server offers it) — Android password saving: site and app share logins — Forgot password in menu; password-manager support — Menubot: saved sources, line corrections, prices to CK — Invite answers: no Maybe; no oval buttons — My Month in Food: shared dining — Invite page: shorter guest note — search: send each search once — show only new dishes on the publish question — live menu count matches what diners see — menu source panel beside dishes on Restaurant menu screen — menu publish: one Publish button with visible results, source links — Ask requests: Dismiss replaces Decline; CPD as exception — Store safety, child safety standards, 18+ — Menu List step 1 and restaurant history link (CPD as exception) — Cluster table menu links open Restaurant Menu (CPD 2026-12-28) — Restaurant menu screen and failed-menu screen (CPD 2026-12-28) — Empty menu reads are not waiting (CPD as exception) — Menubot one Send button — Cluster table menu status (CPD as exception) — Menubot: numbered send list (CPD as exception) — Menubot: verify beside Send — Restaurant Menus page: link a waiting menu (CPD as exception) — Menubot progress bar and source view while correcting lines — Owner: clickable cluster restaurants and Get menu — Owner: find menu online from a restaurant's Menus page — Owner: run review by restaurant; CPD as exception — Owner: Rest Acquisition and ScoutBot for new restaurants — Owner: three-section sidebar; drop Platform Menus page — Owner Clusters dashboard (CPD as exception) — Owner: no restaurant bar on Platform pages — Owner: platform and restaurant pages; drop Homepage Controls — Owner: one way to search, one Change restaurant button — Owner: one door for restaurants and menus — Owner: one door for restaurants and menus — Release checks match the approved product — Owner side menu simplified (CPD as exception, Andre 2026-12-26) — Owner bot pages simplified (CPD as exception, Andre 2026-12-26) — Owner menu screen simplified (CPD as exception, Andre 2026-12-26) — Quick Invite: invite by text message (CPD as exception, Andre 2026-12-26) — Craving simple choices (CPD as exception) — ScoutBot published status + Sent to CK banner (CPD as exception) — craving: food type wording (CPD as exception) — cluster picker on cluster page (CPD as exception) — can't go + minutes away (CPD as exception, Andre 2026-12-26) — Cravings near you (restaurant view, hidden while Craving is off), CPD as exception — plan invites from Who's Available (CPD as exception, Andre 2026-12-26) — Who's Available rows offer Invite — Who's Available matches the eating page design — Who's Available: whole day, color coded — Diner pictures open diner profile; menu icon (CPD as exception, Andre 2026-12-26) — Meal sharing choice explicit (CPD as exception, Andre 2026-12-25) — scoutbot asks Use Google first (CPD as exception) — Connects eating More page title and avatars (CPD as exception) — R-043 activation: Food Information flag on, Menu Worksheet link (CPD as exception) — Menu design standard: category notes once, no repeated headings (CPD as exception) — R-043 Food Information page, flag off (CPD as exception) — Owner Menus screen; test fixes (CPD as exception) — package B follow-up: paste-text message — package B: held-menu verification opens Menubot originals — Retire restaurant paid subscriptions (CPD as exception) — R-049 Connects Live diner activity and vibe counts (CPD as exception) — R-049 website: Diner Activity, Connects Live, operator photo import, restaurant context, billing path, Owner Menu Items — Customize Today Try again button (CPD as exception) — Customize Today Try again button (CPD as exception) — R-039: brand-name menu direct navigation — Owner Food Ontology: By food form from governed facets (CPD as exception, Andre 2026-12-23) — Mealtime cards: Searching indicator, 20 per page, required-preferences note (CPD as exception, Andre 2026-12-23) — Circles website follows the app design (Andre 2026-12-21, CPD as exception for the unchanged known failures) — Today: Connect's plan labeled after meal, Plan expired — Contact page: Stackbloc Corporation company details (CPD as exception, Andre 2026-12-21) — People You May Know Phase 2, CPD as exception (Andre 2026-12-21) — People You May Know Phase 1, CPD as exception (Andre 2026-12-21) — Buttons read Ask, CPD as exception — Customize Today Prefer/Require and mealtime cards, CPD as exception — Primary Protein persistence (CPD as exception) — R-031 Consumer Terms version correction — Owner Menu Items: Meal times Save button (CPD as exception) — Connects: More page itemized by meal, colour, picked meal first (CPD as exception, detectedLocation test R-031) — Connects: Socialize tile icon + count, tiles aligned, matches app (CPD as exception, detectedLocation test R-031) — Connects: Eating count next to title (CPD as exception, detectedLocation test R-031) — Connects: My Connects tile shows Connect count (CPD as exception, detectedLocation test R-031) — clip comments: edit + deal clip comments (CPD as exception) — Any Connect can join + meal vibe timers (founder exception 2026-12-14) — Today: no join offer once the meal is over (Andre exception) — Connects eating count badge (founder override of failing tests) — Connects tile: Socialize / Meet & Eat (07d9bc5a) — Connects eating posts: day labels; a post opens its day — Socialize / Meet & Connect tile — Connects eating posts — Owner Held menus screen — Customize Today larger matrix — Customize Today matrix fits one screen — R-020 Customize Today matrix — Meal tabs set order + restaurant type wording — plain red Expired note instead of stamp — EXPIRED stamp on invite page and notifications — R-027 short rows, Ask/Join aligned — universal menu upload: multiple photos on every screen — R-027 Up for wording — R-027 Meet Someone New any meal time — R-027 More link, no 0 badge — R-027 first six + View all — R-027 swipe pager, More, Late night — R-027 larger cards, Late night, meal colors — R-027 cards, wording, Down for — R-027 Connects dashboard + Meet Someone New — Create a Post parity and bottom X — Protect SimpleMaps data credit on About page — Create a Post for everyone — Create a Post on web behind unified_post — Customize Today: two sections, price choices, Fav switches — Stripe.js loads only for payment forms — R-026 Phase 2: bots, Menubot, Mini Hours and upload use the active restaurant — R-026: one restaurant card; header keeps Menuply ID — Cluster page banner ad size; remove duplicate small ad — R-026 Phase 1: persistent restaurant context (owner) — R-024 Phase 2: website capture, Owner technical health screen — Customize Today: one matrix, several restaurant types — Today: no type tabs; dish price rounded up — R-020 Today parity (web) — Today: Customize Today link to Mealtime preferences — Mealtime Preferences: pinned mealtime header (R-020) — Mealtime Preferences v2 website (R-020) — Today Responsiveness Contract R-021 — Mealtime Preferences R-020 (cuisines + diet) — split hours web (3a077246) — Today availability phase 1 (web 91efec9a, BE fe83b393) — Owner Backend multi-file picker — Menubot add choices + restore a previous menu (BE 8ec6e9bc live) — Owner Menu cleanup page 634311f7 — HoursBot reports and retries on owner bots page — Menu Item Manager: Previous / Next under the list — On the Way: OTW to try <dish> at <restaurant>, restaurant a link — Review reads Endorse (thumbs-up); My Vibe shows on the tap — 2026-12-04 plan 81 grouped ontology review — On the Way wording/typed place/vibe option; profile: no Order button, vitals first, social icons last — 2026-12-04 Report a Deal clips keep their sound + new instructions — 2026-12-04 plan 85 follow-up 2: one Social button on every menu dish row — 2026-12-04 plan 85 follow-up: social icons replace old ones; Menu first on profile; OTW — 2026-12-04 plan 85 social strip + On the Way — Wall emojis type at the cursor — 2026-11-30 Find Connects live vibes — 2026-11-30 Join asks: Respond then Accept/Decline — 2026-11-30 Hungry vibe style on Connects — 2026-11-30 Connect Summary vibe bubbles — 2026-11-29 design variety + Social icon — 2026-11-29 dish links + machine data server-side — 2026-11-29 plan 83 menu view setting — 2026-11-29 plan 83 apply status — 2026-11-29 plan 83 apply confirm — 2026-11-29 plan 83 menu designs — 2026-11-29 plan 83 P2 composed menus — 2026-11-29 plan 83 D2 menu layouts v18-v23 — Deal reports on profile + restaurant edit/remove (2026-11-28) — Report a Deal own sheet (2026-11-28) — release — plan 81 concept-first Food Ontology page — Deals + Report a Deal on the website (2026-11-28) — Plan 79 Treat me / My treat + Plan 72 ontology review page — Plan 72: Food Ontology → Proposals review page (2026-11-28) — plan 78 diner deal reports (2026-11-27) — Menu address one format + Google Maps pin + Share under address (2026-11-27) — Plan 77: plans say when the place is closed or about to close — Menu address + Google Maps link; Franchise HQ: City, ST (2026-11-27) — Plan 76 A2: Menubot page follows a background publish — Feed location change shows on same screen (2026-11-23) — Feed ☰ location: city table + suggestions (2026-11-23) — Feed ☰ location dropdown (2026-11-23) — Events page: public = discoverable on Menuply — Plan 73 PM1b: Ask for review + Owner Reports appeals — plan 74 event bricks open the event page — Owner menu uploads say received, held for CK (2026-11-22) — Add a menu sign-in redirect once (2026-11-22) — Search camera opens Add a menu + Feed rail fits under the speaker (2026-11-22) — Web Feed: Wall + Clusters circles, no cluster chip, Search back in the bar (2026-11-22) — Search + cluster: Events under Social, no Events radio, Rest. beside Social (2026-11-22) — Owner nav: one Restaurant Manager section (plan 70), d1ea780d — Restaurant Management Metro default Los Angeles — Restaurant Management Undo single edits (plan 68 step 4) — No Clusters notice + Clusters tab California rule — Restaurant Management restaurant panel (plan 68 step 3) — 2026-11-20 plan 68 step 2: Restaurant Management Coverage — 2026-11-20 plan 68 step 1: Restaurant Management Metro/Chain/#ID + row links — Menu Pipeline Report under the diagram (plan 67) — Menu Items <-> Restaurant Manager links (2026-11-20) — MIMS Restaurants view (2026-11-20) — MIMS Restaurant A-Z default + restaurant count (2026-11-20) — MIMS search label: restaurants too (2026-11-20) — MIMS dish panel crash fix (2026-11-20) — Menu Pipeline 3 pages + phase colors — MIMS Course filter + Meal times box (2026-11-20) — MIMS Chain filter Any/No chain (BE a4a27413 fast default list) — MIMS Metro filter, LA default — MIMS-2b chain collapse (plan 65) — MIMS-2 edit + undo (plan 65) — Outdated-app gate: Android standalone only (2026-11-19) — Outdated-app gate: Android standalone only (2026-11-19) — MIMS v1 Menu Items catalog — release — release — release — Cluster clips back above Food by type (load order kept) — Web Feed follows the app: ☰ accordion rail + Clips | Deals on every Feed — Owner Deals overview default view — Nutribot Recompute all button — ☰ menu order + Events wording (web follows app) — plan 58 web: custom vibes, I'm up for radio, People/Vibes search, minors note — Clusters tab + USC cluster food first — HealthDeptBot Used before picker + city — Onboarding invite: This is the most important step — Agent 000 Talk polls for answers — Agent 000 Talk: Send in message box, Write a lesson in Lessons — Agent 000 workspace (plan 55) + ScoutBot rename — Reservations finish: Takes reservations on restaurant page — Owner Knowledge Library, Training Lab, Teach + Agent 000 lesson approval view (plan 50, G-02/G-04) — Owner Knowledge Library, Training Lab, Teach + Agent 000 lesson approval view (plan 50, G-02/G-04) — Reservations Phase 4: restaurant Reservations screen — Menubot Edit in menu console link fix — Mini Hours: per-location hours for franchise stores + MLE kitchens — Owner FI: Contains editor + Filters page (plan 48 Phase 2) — Invite pending (Today + Connect profile) — Events: event clip on invitation, organizer page, cluster cards — Mini Hours window (/owner/hours-mini) — Owner Menu Pipeline explorer — Events restore: Restaurant Manager Events, invite links for anyone — Right now meals Rules: plan 44/45 limits — Check meal search: shown first at other meal — Menu info claim colors — Right now meals page: Places shown setting (plan 44) — Today: Quick Invite · Create a plan one line — Plan 44: Right now Lunch/Dinner send meal word; meals page links Mealtimes — Today: Create a plan in Your Connects — Feed clip rail icons match the app — Plan 43: Owner Right now meals page — Right now card ignores leftover card words — Post: Restaurant label one line — Post: Restaurant + Dish together — Today: Connects back in the box, icon actions, no Connects chip — Post redesign web + Where first — Search: × in the web search box — Diner Intelligence Stage 7: Network Builder — Today day tabs + Up for Happy Hour — Hungry now for? + Today meal re-tap fix — Plan 42 step 6: Cluster Check page + restaurant ID beside the name — Today Connects: Hungry now box, Connects chip, no friend banner — Plan 42 step 5: Kind of place on Today in Restaurant Management Edit — Food Ontology key context — plan 42 step 4: bulk edits + undo — plan 42 step 3: Restaurant Management Edit panel — plan 42 step 2: Check Today panel — Owner Restaurant Management page (plan 42) — You pick the place: Let them pick + Sounds good / Suggest another — Quick Invite: Invite someone who isn't a Connect? box + web sticky Today top — Web Quick Invite checklist + Profile My Vibe (TODAY-011) — Web Today: 8 ideas, For you/Newly added/Sponsored, sticky meals, Search link — Diner Intelligence Stage 6: Social Network Health + USC launch + drill-downs — Web Feed follows the app + web Today (WEB-001) — Diner Intelligence Stage 5: Growth and activity sections + CSV — Diner Intelligence Stage 4: diner profile numbers (period vs lifetime, custom range) — Diner Intelligence Stage 3: Live Activity + Online now on /owner/diners — Diner Intelligence Stage 2: web presence heartbeat; diner profile names — Comment notifications: unread badge, restaurant Comments page (plan 40) — Post sheet keeps a typed restaurant — Restaurant profile comments — Diner Intelligence Stage 1 — Feed comments follow-ups: Invite, comments_open — General deal clips + blue deal clip boxes + Clip Manager deal dates — Feed comments (mig 0423) — Terms/Privacy: Dining Crews → Circles — plan 37: no Google subscribe on phone browsers — plan 38 circles: Crew→Circle + invite link page — plan 37 meal-start for untimed plans — plan 37 calendar sync — Late night blended: calendar shows 12–4 AM plans on both days — release — release — Network Value & Rewards owner tab + invite code — Plan not found fix: Open Invites open own page, one Who can come group — Release fix: exact staged bundle — Staged release workflow — Demo slides PNG->WebP (Vercel storage) — Owner Analytics dashboard (promoted gqpt1git6, a161c79f) — Open Invite web (78edc6ba) — Release History shows real production releases — Address Bot review keep current — PHMS one-click ticket close — PHMS Authentication Health — Restaurant Connect rows + Others on Menuply — wall/usc redirect to cluster with full-screen Wall — Clips: record 90 s, upload 10 min — Menu Price Integrity box + page — Regular menu price disclosure + terms — Dependency security upgrades — Security headers: frame-ancestors, COOP, no bare wss — USC cluster: Wall strip waits for picked food type — Send Feedback in ☰ More/sheet + Report menus (fe 06bc518d) — User Feedback: Send Feedback + Owner → Feedback (fe ae624c9b, be 7dfa1566) — Owner Food Intelligence Stage B mealtime Live use switches — QR sign-up confirm connect (fe b44c9a75, index-CrxrPmw1.js) — Owner Food Intelligence Phase 2 Stage A mealtimes (fe faff92c6, be fc6a8857) — Owner Food Intelligence Phase 1 — SEO new page types auto (cac696a1) — SEO page catalog + clip fixes (a21e4f56) — SEO fixes + SEO Bot page — footer: Advertise link — join: claims survive sign-in, sign-up and closed tab — join/usc-launch owner sales page — Featured Clips (4509cf86) — ad marketplace auto-renew: renewal page + owner switch — cluster page follows the app (f8d949ff) — ad marketplace phase 4: /advertise + Owner Ads Marketplace — Owner Ads no slot cap (ad marketplace phase 1) — Clip Manager 1 GB uploads (Andre 2026-11-04) — Profile clip tiles + Clip Manager diner names (Andre 2026-11-04) — Owner/operator clips 3 dishes + Feed tags (Andre 2026-11-04) — Feed clips in profile clips (Andre 2026-11-04) — Clip Manager sortable columns + links kept on save (Andre 2026-11-04) — deal days + hours in deal forms, auto terms copy — Remove Similar Items + Compare from the web — Deals: regular price under deal price, search card deals, basket at deal price — Deal icon + deal price; deploy y7tvz0yny — Retire /deals list -> Deals feed; deploy 4pxriugst — Menu lines + label pulse — Edit My QR message + photo — Feed rail higher + further in — Feed Menu rename + pulse, Report flag — play store safety web: delete account, report/block, Owner Reports — Lock FE tip 2396cd94 / index-DKSwZXvE.js (Agent Take down selected; BE 60db0789) — Who sees your vibe link on web profile — Who sees your vibe link on web profile — Who sees your vibe link on web profile — Who sees your vibe link on web profile — Lock FE tip 6d8537f0 / index-Da7TMl2r.js (Menubot edit menu; BE a769bad5) — HealthDeptBot page (BE 9d01d1e5, mig 0381 applied by Andre) — Agent county/state runs (BE 5e1dcb23) — Post sheet two-step + restaurant dish + Cooking @home — Agent page: Published by the agent + Take down (Andre OK 2026-11-02) — Agent run rows Pause/Resume/Cancel/Run again; BE 46305ee7 — Owner → Errors page + API error display helper (BE 5c8259d1) — Agent cluster picker + Cancel on run rows; BE 639dc6e6 — Agent page Add info + Recheck; BE af2770e0 — Agent page: Start card city (Andre OK 2026-11-01) — Agent page: runs publish on their own (Andre OK 2026-11-01) — Agent page: Publish all, Create profile, stop reason, Other radius + progress (Andre OK 2026-11-01) — Translation off: language boxes + Language Bot removed (Andre 2026-11-01) — Catch Me trip lines in search — Owner Bots Agent page — setup steps 4-5 + Founding Foodie reward (e9c4a42a) — intelligence table headings wrap — post-push rebuild of lock commit 71b3c501 (same code as 36820dd5) — menu ⓘ = About this menu (36820dd5); alias hit Cloudflare cert 400 — Feed Sponsored label + 30 s sponsored limit (FE c7eae52f) — Photo Bot: Toast or Popmenu bookmark — Photo Bot: Toast or Popmenu bookmark — Photo Bot: Upload photos mode — Photo Bot: ChowNow, Clover, Chowbus POS sources — Post: logo + what's your clip about tiles — Post: What food is your clip about? + examples — Menu i button red ring — Post: what food, typed chip, keyboard-safe, Cancel (e03cc059) — Post sheet centered (c6f9c7a2) — Post sheet: quick post, not a form (bb393225) — Cluster: Sponsored Clips label — Lock after pushing lock commit 46909b28 (same code) — Cluster phones: billboard-only removal + app food boxes — Cluster phones food-first + result-sized search ad cards — Profile Edit/View switch, Connects page, Share My Profile — Empty profile placeholder + starter card — iPhone Safari sign-in: API on api.menuply.com — Ask to Join label — Find Connects pages — Website profile follows the app — Wish List and dish invite wording — Connect View = app Connect screen (6003cbc9) — Connect profile follows app; pending requests always shown (960a0817) — Connect requests: QR asks first; Profile Accept/Decline (3d92cbe7) — Post missing-clip hint louder — Immutable cache for hashed /assets (29efbf24) — post-push rebuild of 78749846 (app parity) — app parity: search, feed tabs, profile, menu header — Onboarding: Invite friends and family step — cluster hero clips play in place + sticky under search — Quick Invite who-first (web) 6864d777 — share notes + search/cluster Share — Simpler Social Calendar — Food by type + one-screen Post (8f304c06) — My Social Calendar — Vibes docs/16 — Social Plans: day/time picker + color tags — Social Plans Phase B — Social Plans Phase C — Social Plans Phase A — bottom nav My Profile label — deal price tag + whole-dollar prices — motion profile photos on small avatars — assetlinks.json for Android App Links (menuply.com/invite) — one Fav + House Favorites + nutrition icon + info→profile (b2448577) — LACC display name -> LA Convention Center — diner email verification UI (af6a7aa2) — Nutribot unprocessed items + templates (with item order sheet 4928b651); alias step blocked by Cloudflare-proxied DNS, live via Vercel production promotion — item order sheet + modifier scope (Andre approved) — brand colors 109 chains (FE 6a6a4c62) — search: slim payload + deferred similar — dish rows 3 icons + …; menu clip PiP — search: stable location for repeat searches — W4 compact menu header — menubot LA-area store prices — menubot price update + 1-file uploads — menu tabs + section order — brand profile themes 46e1aa3e — college clusters: non-alcoholic drinks first (git deploy esc2dnc57) — C2 play + card — dish video comments C2 — dish video comment camera + icon last — dish video comments C1 web — W2 unified basket (alias cert 400; apex serving) — phone clip player + search clip captions (78c018cb) — D2 video deal terms (alias cert 400; apex serving) — profile phase 2 + franchise/clips/feed (863cc365) — profile simplify phase 1 (7d5f7224) — restore Nutrition button on restaurant menus — tap a dish to add it on restaurant menus — owner brand store search mentions store # — menu JSON-LD for crawlers (alias cert 400) — cluster cards favs (alias cert 400) — feed rail position + hover hints + cluster badge; cluster rows Wish List (FE 71782003; alias cert 400; auto-assigned domains) — remove instagram from restaurant profiles — hours: bulk days + Open 24 hrs — MLE nearest kitchen + cluster kitchen link (recheck) — MLE nearest kitchen + cluster kitchen link — restaurant manager hub + MLE locations — unify action icons + cluster full list (FE 592cf615; alias cert 400; auto-assigned domains) — cluster rows open ordering menu (FE c087dbae; BE d851a278; alias cert 400) — cluster row dish actions + USC hall Live clips (FE 906b8d3f; BE d851a278; alias cert 400) — owner brand record locations panel (alias cert 400; auto-assigned domains) — cluster: videos -> clips wording — cafes Coffee & Bakery (FE 4227cd05) — brand auto-pick fix (FE b547243d) — menubot paste menu text (FE 34d07f5f) — owner business type (FE 389c7423) — Explore clusters pill retries failed cluster fetch — finish cpd: Uber Direct delivery (alias cert 400; auto-assigned domains) — cluster video hero + row play icons — Address Bot owner page (alias cert 400; auto-assigned domains) — feed random menu chrome (FE 056eb4ad) — feed no batch replay 4b838f99 — shared-slug canonical: middleware passes route state/city (vercel auto-assigned domains; manual alias hit Cloudflare http-01) — finish cpd: vercel usage + canonical links (alias step hit cert 400) — feed video poster + watch-page links (GSC video indexing) — Feed: integrated play/pause, caption links, Basket nav, up to 3 dishes (FE 230998d0) — PiP play circle when paused (FE 92c3ab09) — Play/pause under swipe pill (FE 22ec2153) — Order icon only in viewer's market (FE 247d4df0) — Order icon unavailable state more visible (FE 99e10d11) — Feed play/pause in rail + hold during Invite/Share (FE 70ad74ea) — Desktop feed rail + Menu Browser links (FE 70a7f004) — Feed Menu Browser Order icon (FE 4ece8b00) — Cluster price low-high default; Connect off video; Connect Search (FE 52e38139) — Menu Browser chips + Search default + house icon (FE b7ed6c9d) — Feed nav house icon (FE 95c16837) — Feed nav even spacing (FE d6a9c9ee) — Menu Browser opens straight to Food (FE f1f2cc5a) — More panel: Log out + Find People (FE 7259c9b7) — Expand icon on Menu Browser mini player (FE ec6815a3) — Waiter + Share My QR signed-in only (FE b7806889) — Waiter removed from Feed nav (FE e8e49fb1) — +Wish List button; What I Wanna Eat -> Wish List (FE 826c903c) — Menu Browser mode: ordering bottom nav on mobile (FE 68f55089) — Menu Browser prev/next arrows restored to mid-screen (FE 49ca09e1) — Search & Shop toggle over the search bar in all views (FE 2910f6ca) — Menu Browser mode: toggle above labeled Menu Search box (FE 48407c42) — Feed rail Wanna Eat!/Wanna Go!, pinned video dish, Search & Shop toggle, Menu Browser tab retired, menu refetch (FE 7f050bd1) — Photo Bot alphabetized dropdown (alias cert pending; apex already serving) — Menubot cluster run page (alias cert http-01 error; apex already serving) — Photo Bot owner page (alias cert http-01 error; apex already serving) — finish after alias cert error: play_muted watch + menu video — finish after alias cert error: owner pickers full menu; deal videos 3 items — finish after alias cert error: Feed Deals mute + meal sort — finish after alias cert error: deals 3 items; Feed no count + shuffle; required deal dates; engagement analytics — cluster category share — link preview cards — share actual search results — page visits: attribute to diner's known city — full-bleed small ad card (finish after alias cert error) — full-bleed Menuply banners (finish after alias cert error) — Owner Ads banner size badge (finish after alias cert error) — Owner Ads default banners (finish after alias cert error) — Owner Ads panel (finish after alias cert error) — menubot rename + 3-step flow (finish after alias cert error) — brand page: hide franchise HQ address — menu manager multi-photo OCR rail + add dish — owner menu manager cluster picker (alias http-01 cert error; apex already on new bundle) — Little Tokyo Place SEO (finish after alias cert error) — brand profile location picker (finish after alias cert error) — franchise brand card + brand header (finish after alias cert error) — franchise brand card + location preselect (finish after alias cert error) — search cards social line + small video strip — vibe catalog update (alias cert error; alias live) — social search phase 4 vibe toggle (alias cert error; alias live) — social search phase 2 (alias cert http-01 error; alias live) — search video full-screen + all thumbnails — search-page Explore clusters pill + grouped /clusters + Exit Cluster (d279e842) — USC campus live text-only — finish header/collapse CPD after alias cert error — finish mobile sheet CPD after alias cert error — finish sheet fix CPD after alias cert error — finish Phase 2 CPD after alias cert error — fix feed video pagination — USC On campus dining-hall status copy — USC Coffee & Bakery name match + exclude Yogurtland — standard marketplace commission 6% — video manager SEO Cluster dropdown — cluster Food search price sort parity — Menu Manager multi-file continue-on-error — replace-media clears thumb + recapture nudge — video manager replace-file + sitemap lastmod harden — video search metadata admin v1 PR2/PR3 sitemap + profile VideoObject — profile diary text-only + Videos B9/B11 sizing — restaurant profile Videos tile grid + sheet player — SEARCH-001 contextual Connect/Events sections; global price+who-has — diner venue-claim copy + Month in Food freshness — Month in Food editorial redesign — Month in Food Moments-only + overflow + spend UX; empty-menu places — Whats cookin @home: prefix + customer-facing @home copy — Current vibe Open for suggestions default + Catch Me + VM food-type tree — Current vibe Open for suggestions default + Catch Me + VM food-type tree — Current vibe Open for suggestions default + Catch Me + VM food-type tree — FE tip sync same bundle (Invite CTA is BE); vibe prominence — Current vibe under Favorite foods + events count filter — Current Vibe avatar badge + picker on profile — prior-day What I'm Eating journal Add — menu-item video review + Connect search strip — Video Manager cuisine picker + Asian food types — Video Manager food-type picker + canonical-menu place pickers — Search video hide empty shell; VM thumbnail + Part 2/3 — unified search-result card Video→Connect→Deal stack — search result video strip from payload videos — edit extras one meal + dish name persists — mobile dialogs + eating full edit — Catch Me editor card + cluster billboards — diner Catch Me + Waiter LDL — franchise brand location for banner and menu — What's cookin' long-press Edit — waiter structural personalization — Happy Hour Who's Eating + long-press Edit + unclaimed profile copy — Multiplier camera Record video viewport — Join Me brand green + cravings header placement — JoinMeButton Connect; Edit Join Me status per occasion — quiet Join Me status line no green pills — per-event Turn on Join Me edit — per-instance Join Me plans+events — profile SectionHeader eight sections — live tip includes Edit View max-update-depth cc363ff1 — live tip after social-events; includes Edit View max-update-depth cc363ff1 — Edit View max-update-depth — Edit View max-update-depth: stable social-preset empties so nav remounts content — Feed first video: stop clearStuck killing live reel; header z1300 — Feed Edit-view + Deals/modal nav harden (tearDown + overflow restore races + CLEAR_STUCK) — mobile Feed playing → Profile nav (body portal + reel teardown) — Feed-as-home single shell: / redirects to /feed — Feed nav + Multiplier dismiss (lock after minify content-probe miss) — Feed home reel no body portal — Profile bottom nav — Happy Hour compose + chronological What I'm Eating order — Happy Hour shared Multiplier/Edit compose — Edit/Connect multi-toggle state fix — Edit/Connect label + Waiter Hello comma — restore Edit/Connect header; finish incomplete content-probe CPD — Edit/Connect + MMIF chrome above stuck media overlays — Highlights Save + endless Feed wrap — unified multi-item meals — Video Manager preview mute syncs to Feed play_muted — finish section Edit View presets CPD — VM Stop Feed tip lock — quiet Edit View audience presets + All Connects — Video Manager modal ink + Stop showing in Feed — Edit View presets + unified meal + Month in Food — Video Manager modal ink + Stop showing in Feed — Edit View presets + unified meal + Month in Food — CSP connect-src allow Supabase signed PUTs — campus Venue profile video billboard /venues/:slug — Video Manager signed direct Supabase upload — My Highlights IG grid photo+video; See all page — Cause 2 signed Supabase direct diner video upload — My Highlights diner-owned photos; Edit View + for Events/Crews/Highlights — Edit/Connect View names + Wanna Eat Join Me + follow card parity — diner video async normalize + upload progress/errors — Who's Eating menu-item not restaurant dish — Who's Eating continuous line + affiliation — detail/search city-state geo for cmi (Dothan fix) — feed video playback: geo then shuffle, not upload chrono — diner video: 5m timeout, no length-blame, soft too-long; Connect Join Me gone — Video Manager mute/run/inactive + drop Today kicker on What I'm Eating — timezone-safe journal calendar days What I'm Eating — eatingFoodName src/lib all compose/media paths — eatingFoodName in src/lib for all Wanna Eat/media compose paths — Wanna Eat eatingFoodName import fix — Month in Food profile Wanna Eat / Join Me / My Events sync — desktop glasses view toggle next to settings — Connect View Join Me/Take Me Out + glasses view toggle — MMT inbox + confirmed booking UX; missing-request copy — feed: no Remove from Public Feed on own clips; delete via profile long-press — feed: no Remove from Public Feed on own clips; delete via profile long-press — restore Join Me/Take Me Out under Wanna Eat; TikTok video duration policy — Make Me This opt-in offer schedule — Join Me Take Me Out + Top Highlights — honor billboard Image Fit contain for full building — What I'm Eating Meal n line format — splash default restaurant name; custom splash text — profile Edit last; empty about hide; smaller highlights — What's Cooking @home; @home photo +; Connect content-only; Wanna Eat names; drop Connects strip — venue photo top-anchor + suppress Entrance billboard splash — Connect-view prose + Wanna Eat Actions + crew affiliation/organizer — profile modernization: compact Add + connect preview — activity logo/billboard + clickable dish/place — category status-line compose + prose activity — fix /feed/profile blank: socialBtn.primary — quick food status + derived emoji scan; 4 meal periods — quick food status + derived emoji scan; 4 meal periods — CK What I'm Eating emoji compose; video same scan rows — activity-first scan rows + sticky text composer — drop Today from profile hours heading — Waiter info-only activity + 3 meal options — profile activity-selection layer — New on Menuply cuisine + expense — Wanna Go! copy rename — unified business signup + More drawer Clusters — Restaurant signup free invite + Terms; no commission — Waiter contrast + remove Optional Paid Upgrades — Waiter briefing rebuild + Cravings Invite sheet — feed: profile auth return; Wanna Go plate; Share My QR; Added — feed: remove Save menu; Share QR nav; Menu Browser on rail — feed rail mobile-only; nav Waiter; Connect first — feed video action rail + Waiter — invite funnel A-D: pricing claim FT dashboard — restaurant invite signup + Terms v2026_09_07 — profile Videos: initial 3, 9:16 cover grid, shuffle on load — Online Ordering Available chip invert — Multiplier/Post rail + sheet label — lock live tip after STALE_LOCK; includes owner upload clearer-photo UX — Multiplier rename + persistent top menu highlight — menu highlight expiry scroll to restaurant top — restaurant menu contextual video PiP — menu-upload OCR NDJSON heartbeats — Feed Menu Browser nav → PiP like yellow icon — Menu Browser PiP polish + Feed tab Yellow Browse — Menu Browser trail swipe + PiP video advance — Menu Browser PiP frozen browse + mini-player — Menu Browser PiP frozen browse + mini-player — Feed Yellow Browser icon → restaurant menu — Bookmarked Menus CPD; live tip after concurrent menu-scan 100MB ship — menu-scan upload limit 100 MB — Bookmarked Menus + Yellow Browse search/explore CPD — Bookmarked Menus + Yellow Browse search/explore — Wanna Go restaurants under What I Wanna Eat — Join Me RSVP path + hub copy + crew member chips — discoverable diner profile Connect/Block/Report + plan SEO exclusion — Platform video caption once (no duplicate under poster) — Find Diners member discoverability — no member # — Northern Cafe: hide Add Menu when menu has items — Connect peer blank + DOB favorites + @home camera inline — profile hub Who's Eating camera MMT picker — video watch SEO + JSON-LD + destination venue parity — Menu Manager Photos library multi-select (split PDF) — diner food intent Phases 1-8 Meal Intel Intent-Based Offers — restore Menu Manager upload picker to pre-Aug 5 (single multiple input) — View Menu displays menu for guests; upload signed-in only — placeholder menus flip to View Menu when items are added — profile Videos player ~half size — owner Menu Manager upload Failed-to-fetch hardening (timeout + JPEG/PNG/WebP) — owner Menu Manager phone photo multi-select (split PDF picker + contract) — View Menu for unclaimed restaurants with published items (Bacari West Adams) — @home camera hover: take photo or media under X — Flash Video on My Menuply About Me + @home camera icon — What I'm Cooking Feed X last Post to Feed — @home meal photo grid on My Menuply profile — @home dish grid + Flash Video on /diners/:userId — Share & Invite on feed and deals videos — deal video audio + desktop caption dock — Owner video upload Failed-to-fetch hardening — Knowledge Bot URL parse + form hydrate (re-certify) — Knowledge Bot URL menu parse + form hydrate — growth details LA TZ — Knowledge Bot agent-install OCR/MLE UI — visitor analytics Unattributed reconcile — feed restaurant name tap opens profile page — Platform video Feed poster labels + owner Video Manager creator column — owner deal video upload panel + platform video creator label — Feed desktop arrow-key navigation copy — My Menu Stack liked-restaurant tier + diner instructions — Owner Knowledge Bot in Control Center — Feed default audio on; Video Manager modal metadata editor — Desktop Feed click-for-sound unmute — Feed video desktop framing, tap-for-sound, mic capture, place caption — Owner video catalog CK pickers + date filters (Easy Street BE seed already live) — Owner video catalog CK name search + created date range — Diner search + Make Me This profile display — owner video catalog CK pickers — diner hobbies collapsed personal details — collapse personal context editor behind toggle — inline personal context editor on profile — profile settings links discoverability — diner personal context profile header lines — owner Video Catalog console + asset numbers for all Feed videos — LGD Let's Get Drinks quick invite with optional menu attachment — Make Me This private I Wanna Eat requests — guest Post to Feed video Terms gate + signup invite — Billboard unauthorized asset removal — tip lock sync — Remove unauthorized scraped billboard assets — Billboard durable assets Tom's Emmy + systemic repair — Merge Home into Dishes on profile + Month in Food — Fixins billboard asset + tip sync — Indio Festival Grounds directory card name fix — Indio H1 SEO overlay pre-migration 0303 — Indio Festival Grounds tradename de-risk; BE 69b70d3b — Indio Festival Grounds tradename de-risk Option C — Indio Festival Grounds tradename de-risk Option C — Stats bar 5-col one line; Month in Food Home; Include DIY recipes search — billboard Tom's crop splash dedupe optional promo headline — operator billboard preview URL resolution — Menu Manager OCR source rail restore — My Menuply Home tab; remove profile homemade share CTA — Homemade Dishes: compose, detail, search Include Homemade, Show Me How — dining-crew reader vs member detail page split — My Menuply hybrid section polish + join-only profile cards — crew invite Connections picker + Find Diners UX — billboard FK media URLs + Klaudette mobile crop — sample menu stack + QR-first Share My Menuply — restaurant profile refinement + My Menuply /feed/profile hub — restaurant dining intent CPD finish — restaurant People who want to go dining intent — feed shareable videos+profiles; account invite on receive; quick invites — billboard 10 MB upload limit copy — owner Profile Manager billboard Windows photo upload — Feed X Upload media category picker E2E — Feed menu upload camera rail tooltip mobile icon — desktop Feed Log in Menuply green — Feed footer trim, My Menu Stack, X coach, desktop Home order — Feed Reviews + Food Review X + Share My Menuply rail + Shop footer polish — Feed desktop blank hotfix + full HomeNext Shop tab restore — Feed Shop HomeNext + shell basket alignment — Feed Shop tab, deals desktop fix, More menu, green login — Feed discovery rail, More menu, signup screen name — Feed default home at /; existing FeedPrimaryNav unchanged — Connect presumed name: First L. coalesce + signup names — Connect display names: First L. instead of Member # — Feed Search hero vertical spacing — Feed Share My Menuply → Diner QR page — Feed Search no menu windows + in-shell results — Feed Profile: profile-only, no hero/TV — Feed TikTok nav + slim X sheet — Feed Menus replaces Eating + mobile-first empty coach — Feed first-visit empty coach + counsel Terms/Privacy tip lock — Counsel-approved Terms+Privacy UGC Aug 27 2026 — Owner Feed Invite QR image credentialed fetch fix — Feed deal video swipe: meal-time filters + Lunch Deal caption + restaurant feed compose — Feed deal video swipe reel; text search on /deals — Feed X categorized menu: My Menuply, Share, Account — Owner Feed Invite QR editable poster copy — Feed Deals Live meal periods + media — feed eating tab real compose actions — eating restaurant + menu item fields for ate/want — feed deals chrome + me clusters/menu upload — feed video-only hybrid ConsumerCameraSheet recorder — feed center X video create + plan video attach — video-first parallel `/feed` shell (FEED\|EATING\|EVENTS\|ME); HomeNext remains `/` |
| Vercel deployment | `menubloc-frontend-p8cjy1ljb-menuply.vercel.app` |
| Live bundle | `index-DlkAHuvZ.js` |
| Aliases | `menuply.com`, `www.menuply.com`, `crm.menuply.com`, `venues.menuply.com` |
| Tip-gate | **PASS** (apex + www) verified 2026-08-26 |
| Feature | Parallel video-first Feed at `/feed`; drawer “Feed (preview)”; `VITE_FEED_AS_HOME` cutover off |

### Backend (Railway)

| Field | Value |
|-------|-------|
| Authorized path | `/Users/andrebarber/Desktop/menubloc/menubloc-backend-main` @ clean `main` |
| Git on origin | `10af00aa` — campus live Phase 2 posts (mig 0341) |
| Live health SHA | `10af00aafd6fcd4512ae94f39f7cdb3438a3c51f` |
| Health URL | `https://menubloc-backend-production.up.railway.app/health` |
| `commit_hash` | `10af00aa…` |
| DB | migrations through `0341` (`cluster_live_posts`) |
| Smoke | Campus live Phase 2 CPD 2026-10-05 (`cpd-be.sh` RESULT=PASS, smoke 32, health `10af00aa`) — [CPD note](../deployments/2026-10-05_campus-live-phase2-cpd.md) |

### Restore current tip (if tip-gate fails mid-change)

```bash
cd /Users/andrebarber/Desktop/menubloc/menubloc-frontend-main
npx vercel alias set menubloc-frontend-p8cjy1ljb-menuply.vercel.app menuply.com
npx vercel alias set menubloc-frontend-p8cjy1ljb-menuply.vercel.app www.menuply.com
npx vercel alias set menubloc-frontend-p8cjy1ljb-menuply.vercel.app crm.menuply.com
npx vercel alias set menubloc-frontend-p8cjy1ljb-menuply.vercel.app venues.menuply.com
bash ../../scripts/assert-menuply-production-tip.sh https://menuply.com
bash ../../scripts/assert-menuply-production-tip.sh https://www.menuply.com
```

### Prior tip — Restaurant/Dish live feed content labels (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-o1kyfjm3z-menuply.vercel.app` |
| Live bundle | `index-DhwMWW3i.js` |
| FE commit | `4810f03` / tip-lock docs `89a336e` |
| BE health | `14a98b5c` |
| Notes | Pre–video-first `/feed` shell; also tagged `menuply-pre-video-first-consumer-2026-08-26` |

### Prior tip — eating-plan video parity (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-81g8chsz7-menuply.vercel.app` |
| Live bundle | `index-Da0GLFZ7.js` |
| FE commit | `5e61477` |
| BE health | `a93a1fdc` |
| Notes | Pre–Live Feed category-below-@name layout |

### Prior tip — sticky title+feed / TikTok / posters (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-1r469iprr-menuply.vercel.app` |
| Live bundle | `index-CaMT7O9s.js` |
| FE commit | `1502c00` |
| BE health | `bbba2655` |
| Notes | Pre–centered title in green band |

### Prior tip — playback UI + live-feed pause (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-g0i59i1u8-menuply.vercel.app` |
| Live bundle | `index-Ckdz5Gru.js` |
| FE commit | `1f850ff` |
| BE health | `bbba2655` |
| Notes | Clean play URLs; pause sticky feed on meal play; pre–sticky title / TikTok reel |

### Prior tip — Video-first camera + diner-media (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-p15q2zbam-menuply.vercel.app` |
| Live bundle | `index-BvGoNScn.js` |
| FE commit | `a53280c` |
| BE health | `d3449e93` / later `bbba2655` |
| Notes | Video\|Photo default; label→capture; pre–playback UI / live-feed pause |

### Prior tip — See Who’s Eating sticky HUD (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-80fy979wl-menuply.vercel.app` |
| Live bundle | `index-BfPQn7JE.js` |
| FE commit | `b6d894d` |
| BE health | `bacd8051` |
| Notes | Sticky HUD; Photo-first camera; pre–Video-first / diner-media fix |

### Prior tip — camera idle verbiage removed (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-3mxbigczz-menuply.vercel.app` |
| Live bundle | `index-DgFyE8U0.js` |
| FE commit | `d8969f7` |
| BE health | `b0781d7a` |
| Notes | Blank video idle panel; pre–See Who’s Eating tip |

### Prior tip — Record video copy restore (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-2cgb8v0pn-menuply.vercel.app` |
| Live bundle | `index-DP4hQTxR.js` |
| FE commit | `01ddc2d` |
| BE health | `b0781d7a` |
| Notes | Idle panel still showed Record video (up to 10 minutes) |

### Prior tip — X sheet Eating order (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-pu6h2i0ob-menuply.vercel.app` |
| Live bundle | `index-DON2o8Iy.js` |
| FE commit | `ecde436` |
| BE health | `b0781d7a` |

### Prior tip — ShareModal mobile lift (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-2pxw8wkr2-menuply.vercel.app` |
| Live bundle | `index-BTEvldYm.js` |
| FE commit | `1ef546c` |
| BE health | `b0781d7a` |
| Notes | Upload media was incorrectly 2nd in Eating section |

### Prior tip — cluster hero ad branding hotfix (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-fntkuipor-menuply.vercel.app` |
| Live bundle | `index-BTEvldYm.js` |
| FE commit | `9b602dd` |
| BE health | `b0781d7a` |

### Prior tip — Android video soft-accept (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-azxhntx1m-menuply.vercel.app` |
| Live bundle | `index-DTFzIdfb.js` |
| FE commit | `5d6e26a` |
| BE health | `e36d2489` |

### Prior tip — Menuply Eating-is-Social ads-only (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-m67fxdy8z-menuply.vercel.app` |
| Live bundle | `index-ClE3rSAk.js` |
| FE commit | `56e0e7d` |
| BE health | `e36d2489` |

### Prior tip — owner diner capability wrap-up (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-bhsmmn3j5-menuply.vercel.app` |
| Live bundle | `index-COswfWJg.js` |
| FE commit | `f6f663e` |
| BE health | `dadb5bf9` |

### Prior tip — plan windows + events chrono (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-2q95zr9z7-menuply.vercel.app` |
| Live bundle | `index-Bc6lB1Ap.js` |
| FE commit | `e25acc5` |
| BE health | `c368ab73` |

### Prior tip — Invite Me Out (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-5qoxa42t4-menuply.vercel.app` |
| Bundle | `index-B45apyHC.js` |
| FE commit | `2ca855a` |
| BE health | `19e27bb3` |

### Prior tip — diner video record Stop blob URL fix (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-89jj1mz2b-menuply.vercel.app` |
| Bundle | `index-6lPa6XN2.js` |
| FE commit | `ef4420d` |
| BE health | `d15c9260` |

### Prior tip — eating video + compose menu item (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-5hahxk6st-menuply.vercel.app` |
| Bundle | `index-CYtSPDxP.js` |
| FE commit | `ec2dbca` |
| BE health | `d15c9260` |

### Prior tip — video upload Failed-to-fetch (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-626p0j6hy-menuply.vercel.app` |
| Bundle | `index-D_Nc-5PD.js` |
| FE commit | `bc104af` |
| BE health | `9174dbc9` |

### Prior tip — video upload Failed-to-fetch size/MIME (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-rh505od55-menuply.vercel.app` |
| Bundle | `index-B1mo46YC.js` |
| Commit | `29b1eef` / tip-lock `7a40166` |
| Notes | Pre–video upload Failed-to-fetch size/MIME CPD |

### Prior tip — grouped X / Search profiles / Join Me (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-cey0mwaa7-menuply.vercel.app` |
| Bundle | `index-BXhQToJa.js` |
| Commit | `dce082a` |
| Notes | Pre–eating camera flip / durable diner media CPD |

### Prior tip — meal photos + long-press Delete (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-fli5934kq-menuply.vercel.app` |
| Bundle | `index-D_zxLTdZ.js` |
| Commit | `b46d3ed` / `23b260e` |
| Notes | Pre–grouped X / Search profiles / Join Me CPD |

### Prior tip — billboard fallback (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-a304s1jgd-menuply.vercel.app` |
| Bundle | `index-CvkADiUB.js` |
| Commit | `9bd7574` |
| Notes | Pre–compact photos / menu-item prefer / long-press Delete CPD |

### Prior tip — My Menuply dish heroes + X gallery (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-7jj41b2cs-menuply.vercel.app` |
| Bundle | `index-Dy18r6lv.js` |
| Commit | `c21b76a` |
| Notes | Pre–billboard fallback CPD |

### Prior tip — important-action email Connect (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-b8kmlp3k2-menuply.vercel.app` |
| Bundle | `index-DcJ2rrvn.js` |
| Commit | `981db24` |
| Notes | Pre–My Menuply dish-hero / X profile gallery CPD |

### Prior tip — My Menuply five-section + X label polish (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-6sm7u9cwb-menuply.vercel.app` |
| Bundle | `index-GXbrWt3V.js` |
| Commit | `8bd0892` |
| Notes | Pre–important-action email CPD |

### Prior tip — My Menuply five-section first tip (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-g8uuar69o-menuply.vercel.app` |
| Bundle | `index-BpozLIHf.js` |
| Commit | `3056680` |
| Notes | Pre–X label polish (My Eating Plans / My Crews) CPD follow-up |

### Prior tip — YB empty + hub calendar/parity (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-9acktyci6-menuply.vercel.app` |
| Bundle | `index-lG7D8UuY.js` |
| Commit | `a37baf0` |
| Notes | Pre–My Menuply five-section / My Events CPD |

### Prior tip — Month in Food platform share (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-6nzh7hvv5-menuply.vercel.app` |
| Bundle | `index-RmW9q_Gr.js` |
| Commit | `cbc7728` |
| Notes | Pre–YB empty / hub calendar-parity CPD |

### Prior tip — My Menuply hub access (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-k2hpeyh3s-menuply.vercel.app` |
| Bundle | `index-DygwUgB7.js` |
| Commit | `5c82ea4` |
| Notes | Pre–Month in Food platform shareUtils CPD |

### Prior tip — connection food activity + YB scope (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-hzqhp15u6-menuply.vercel.app` |
| Bundle | `index-DZq-yI_T.js` |
| Commit | `d3eb1d2` |
| Notes | Pre–My Menuply hub access CPD |

### Prior tip — live getUserMedia camera (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-bm2jkijow-menuply.vercel.app` |
| Bundle | `index-BkJqmepa.js` |
| Commit | `7eaf78a` |
| Notes | Pre–connection-food / YB scope CPD |

### Prior tip — camera meal slots + time-aware rows (rollback target)

| Field | Value |
|-------|-------|
| Git commit | `7555de4` — desktop MediaRecorder restore; phones keep OS capture |
| Vercel deployment | `menubloc-frontend-l7pg7dpir-menuply.vercel.app` |
| Live bundle | `index-C18CZMc2.js` |

### Prior tip — meal board + Upcoming Plans (rollback target)

| Field | Value |
|-------|-------|
| Git commit | `ff5f3ea` |
| Vercel deployment | `menubloc-frontend-7ljmgxgm2-menuply.vercel.app` |
| Live bundle | `index-CdB7Wbvg.js` |

### Prior tip — Want video + Month in Food (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-ip7mqupae-menuply.vercel.app` |
| Bundle | `index-rdsNgKEW.js` |
| FE commit | `2e67796` |
| BE health | `f729764d` / later `00fe4885` |

### Prior tip — My Menuply Connects + Post about (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-gp1hon3it-menuply.vercel.app` |
| Bundle | `index-BshpJpXB.js` |
| FE commit | `9196bfc` |
| BE health | `8c4b9391` |

### Prior tip — owner diner roster column overlap (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-i5s4ory3h-menuply.vercel.app` |
| Bundle | `index-9GkHkqdL.js` |
| FE commit | `c090693` |
| BE health | `8c4b9391` |

### Prior tip — owner diner referral source (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-86va47zyv-menuply.vercel.app` |
| Bundle | `index-iiZW0hGa.js` |
| FE commit | `903f50e` |
| BE health | `49be028d` / later `8c4b9391` |

### Prior tip — My Menuply presentation + exhibit palette (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-9yjbhvqe2-menuply.vercel.app` |
| Bundle | `index-B4EE7_sD.js` |
| FE commit | `2108f37` |
| BE health | `ad3d097a` |

### Prior tip — 90-day eating look-back + Food Distributors footer (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-8zfz8l0px-menuply.vercel.app` |
| Bundle | `index-B855g_K3.js` |
| FE commit | `56c5d44` |
| BE health | `ad3d097a` |

### Prior tip — Ate post follow-up + diner visual cards (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-fuigm2qkl-menuply.vercel.app` |
| Bundle | `index-Dv-4gviG.js` |
| FE commit | `109e6fc` |
| BE health | `57e08927` / `f593a846` |

### Prior tip — Food social MVP Stages 1–2 (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-ns16qypm7-menuply.vercel.app` |
| Bundle | `index-BcsalcQZ.js` |
| FE commit | `fba813a` |
| BE health | `492dd058` |

---

## PREVIOUS LAST KNOWN GOOD (2026-08-19 — Food social MVP Stages 1–2)

### Frontend (menuply.com)

| Field | Value |
|-------|-------|
| Git commit | `fba813a` — Food social MVP Stages 1–2: Post sheet wiring, Events browse, I'm Eating At photos |
| Vercel deployment | `menubloc-frontend-ns16qypm7-menuply.vercel.app` |
| Live bundle | `index-BcsalcQZ.js` |

### Backend (Railway)

| Field | Value |
|-------|-------|
| Git on origin | `492dd058` |
| Live health SHA | `12dfbf71562b86f3283c58f4be242f9e977e4eec` |

### Prior tip — Future plans calendar events (rollback target)

| Field | Value |
|-------|-------|
| Deployment | `menubloc-frontend-4iy54g5qc-menuply.vercel.app` |
| Bundle | `index-6H0iynJH.js` |
| Commit | `1e18d55` |

---

## PREVIOUS LAST KNOWN GOOD (2026-08-18 — Future plans calendar events)

### Frontend (menuply.com)

| Field | Value |
|-------|-------|
| Authorized path | `/Users/andrebarber/Desktop/menubloc/menubloc-frontend-main` @ clean `main` |
| Git commit | `1e18d55` — Future plans calendar month view; clickable events; Restaurant [date] list |
| Vercel deployment | `menubloc-frontend-4iy54g5qc-menuply.vercel.app` |
| Live bundle | `index-6H0iynJH.js` |
| Aliases | `menuply.com`, `www.menuply.com`, `crm.menuply.com`, `venues.menuply.com` |
| Tip-gate | **PASS** (apex + www) verified 2026-08-18 after Future plans calendar events CPD |
| Feature | Calendar icon beside Future plans; month grid with clickable Restaurant [date] events; no Plans Scheduled toggle |

### Backend (Railway)

| Field | Value |
|-------|-------|
| Authorized path | `/Users/andrebarber/Desktop/menubloc/menubloc-backend-main` @ clean `main` |
| Git on origin | `06b8ff3f` — diner visible crews + Future Plans collapse LKG lock (`GET /dining-crews/for-diner/:dinerId`) |
| Live health SHA | `12dfbf71562b86f3283c58f4be242f9e977e4eec` |
| Health URL | `https://menubloc-backend-production.up.railway.app/health` |
| `commit_hash` | `12dfbf71…` |
| Migrations | `0250`–`0272` applied; `0273` is in git (Join Me allow-list, since `a1b751c3`) — apply status not independently verified this CPD |
| Smoke | Health `06b8ff3f`; tip-gate PASS `4iy54g5qc` / `index-6H0iynJH.js` |

### Restore prior tip (Future plans only)

```bash
cd /Users/andrebarber/Desktop/menubloc/menubloc-frontend-main
npx vercel alias set menubloc-frontend-4iy54g5qc-menuply.vercel.app menuply.com
npx vercel alias set menubloc-frontend-4iy54g5qc-menuply.vercel.app www.menuply.com
npx vercel alias set menubloc-frontend-4iy54g5qc-menuply.vercel.app crm.menuply.com
npx vercel alias set menubloc-frontend-4iy54g5qc-menuply.vercel.app venues.menuply.com
bash ../../scripts/assert-menuply-production-tip.sh https://menuply.com
bash ../../scripts/assert-menuply-production-tip.sh https://www.menuply.com
```

---

## Correct deployment routes (ONLY defaults)

### Frontend

1. Directory: `menubloc-frontend-main`  
2. Branch: `main`  
3. Working tree: **clean**  
4. `npx vercel --prod --yes`  
5. Alias apex + www (+ crm / venues as needed)  
6. Tip gate PASS on apex + www  
7. Update **this contract**, tip-gate script locks, and `.cursor/rules/frontend-production-deploy-path-guardrail.mdc` together  

**Forbidden:** `menubloc-frontend/` (dirty mds), `_quarantine/frontend-deploy-forbidden/**`

### Backend

1. Path gate PASS on `menubloc-backend-main`  
2. Branch: `main`, tree **clean**  
3. Push `origin/main` (Railway auto-deploy) **or** `railway up` **only** from that directory  
4. `/health` `commit_hash` matches shipped SHA  
5. Apply scoped migrations/seeds only with `CONFIRM_PRODUCTION_TARGET=true` + `--allow-production`  

**Forbidden:** `menubloc-backend/` on `feature/billboard-multi-slot`, any dirty billboard checkout

### CPD meaning (“cpd”)

When Andre says **cpd**, agents must:

1. Commit on authorized clean `main` checkouts  
2. Push / deploy FE + BE as required by the feature  
3. Run tip-gate + health verify  
4. Update LKG locks in: tip-gate script · FE deploy guardrail · **this contract**  
5. Write `docs/deployments/YYYY-MM-DD_<topic>-cpd.md`  
6. Certify FE + BE deploy paths in the task response  

---

## Git checkpoint tags (code LKG — not tip aliases)

| Tag | Repo | SHA (at tag) | Meaning |
|-----|------|--------------|---------|
| `menuply-pre-video-first-consumer-2026-08-26` | FE + BE authorized mains | FE `89a336e` · BE `14a98b5c` | **Pre–video-first consumer shell** (`/feed`); tip `j2n2mx1ka` / `index-67tDDIer.js`; tags local until Andre push |
| `menuply-last-known-good-2026-08-18` | FE + BE authorized mains | FE `0450a53` · BE `fb54f0b4` | **Pre–My Menuply IA** (dining-hall human copy tip live; tags pushed) |
| `menuply-last-known-good-2026-08-14` | FE + BE authorized mains | FE `5c06c787` · BE `856d70dd` | Pre–Social Engine code checkpoint |
| `menuply-social-engine-known-good-2026-08-14` | FE + BE | FE `a89e0d6` · BE `b001e41e` | Pre–Social Onboarding |

These are **git** rollbacks. Live **Vercel tip** restore uses the deployment/bundle table below — not `git checkout` alone.

---

## Prior production tip restore points (do not restore unless Andre names them)

Newest superseded first. Restoring drops everything shipped after that tip.

| Deployment id | Bundle | Approx feature / CPD |
|---------------|--------|----------------------|
| `l7pg7dpir` | `index-C18CZMc2.js` | Camera slots + time-aware rows (`990fc76`) — superseded by getUserMedia camera `bm2jkijow` |
| `7ljmgxgm2` | `index-CdB7Wbvg.js` | Meal board + Upcoming Plans (`ff5f3ea`) — superseded by camera slots / time-aware rows `l7pg7dpir` |
| `ip7mqupae` | `index-rdsNgKEW.js` | Want video + Month in Food (`2e67796`) — superseded by meal board / Upcoming Plans `7ljmgxgm2` |
| `gp1hon3it` | `index-BshpJpXB.js` | Connects + Post about (`9196bfc`) — superseded by Want video / Month in Food `ip7mqupae` |
| `o8xa604sx` | `index-DZR4cTvb.js` | Future Plans collapse + crews (`ef9bb7a`) — superseded by calendar events `4iy54g5qc` |
| `89eyeudh1` | `index-DjXskZ76.js` | Join Me allow-list (`063ffd7`) — superseded by Future Plans collapse `o8xa604sx` |
| `3vk7ie3cf` | `index-He0r-RTw.js` | Post X bottom-nav align (`9cd7303`) — superseded by Join Me allow-list `89eyeudh1` |
| `bzddqa61v` | `index-DF-s_Lo_.js` | Diner-hub same-layout casual photos (`a7eb57d`) — never LKG-locked; superseded by `89eyeudh1` |
| `683cf6yk3` | `index-CZS4phIY.js` | My Menuply hub photos-first / want-to-eat / crew join (`e7c319b`) — superseded by Post X align `3vk7ie3cf` |
| `5vl6kfuh6` | `index-BZBfCuwA.js` | Owner diner accounts roster (`12945f5`) — superseded by My Menuply hub `683cf6yk3` |
| `psmauf4vh` | `index-WZh2e4sk.js` | Dish prefill + Post about (`8a1a961`) — superseded by owner diner accounts `5vl6kfuh6` |
| `n7gxy1luu` | `index-DbN-zhDW.js` | Eating-plans calendar + restaurant next-week count (`0d126d9`) — superseded by dish-prefill `psmauf4vh` |
| `lsmdx3d9x` | `index-C7QEDuzy.js` | Post-align Creators footer (`ea7eb4e`) — superseded by eating-plans `n7gxy1luu` |
| `1vjhrbfcc` | `index-DUbMTrel.js` | Nav restore without Post align / Creators (`a9b7365`) — superseded by `lsmdx3d9x` |
| `83npukyp6` | `index-KbRqQ3I0.js` | My Menuply hub (`c550dfd`) — superseded by bottom-nav restore |
| `2fw9x27jj` | `index-fjLns99U.js` | Dining-hall human copy (`98687fd`) — superseded by My Menuply `83npukyp6` |
| `ohxjeg0sj` | `index-DFFHQ6JS.js` | Diner sign-in invariant (`fc7e0f1`) — superseded by `74hi7bc73` |
| `3vre2srp8` | `index-DQKfgzho.js` | Add Menu contribution (`074a217`) — superseded |
| `30qbi67vq` | `index-CMXfgjwr.js` | Cluster landing consumer dashboard (`11e792e`) — superseded by `3vre2srp8` |
| `9ijik4t7p` | `index-HPBXNwnC.js` | Dining-hall status+comments lock (`a1ccafe`) — superseded by `30qbi67vq` |
| `37tsmprgc` | `index-HPBXNwnC.js` | Guest open reporting (`81b9bdd`) — superseded by `9ijik4t7p` |
| `1urgwayz1` | `index-FsvPkVHt.js` | Profile diner QR + Share My Menuply (`da0bb15`) — superseded by `37tsmprgc` |
| `nax94uq0u` | `index-DAjZPkYd.js` | Diner phone-verification token (`b8404e9`) — superseded by `1urgwayz1` |
| `kgtgek3l4` | `index-Br9O-thi.js` | Account dashboard four tabs (`2b0b024`) — superseded by `nax94uq0u` |
| `iyxv62rs6` | `index-6JpzKw-R.js` | Diner QR invitee connect copy (`7d5c7df`) — superseded by `kgtgek3l4` |
| `8pl3zm05l` | `index-DxsHvAHk.js` | What We Doing? Phase 1 (`4aff138`) — superseded by `iyxv62rs6` |
| `aj3cufw78` | `index-B2nAFBvm.js` | Diner QR invite connect + card (`d9d58fa`) — superseded by `8pl3zm05l` |
| `pvekgpaay` | `index-DOGT2NT-.js` | Diner Card promo + `/d` SPA scan (`0ed0a8a`) — superseded by `aj3cufw78` |
| `c07vv7d3s` | `index-BUPZP4ci.js` | About + diner signup copy (`f9b0535`) — superseded by `pvekgpaay` |
| `fnn23dmbl` | `index-UMv0E4Zu.js` | Phase 7 Meet Me Here (`9dec266`) — superseded by `c07vv7d3s` |
| `ro8l1scif` | `index-BVISDgrs.js` | Phase 5 Event Groups + diner-qr ShareModal null blank fix — superseded by `fnn23dmbl` |
| `hzs2u21r1` | `index-DfVlLYXq.js` | Venue Event Objects Phase 4 — superseded |
| `o3qnf739i` | `index-CxIJlzl-.js` | Venue Capability Phase 3 — superseded |
| `e2toazdpi` | `index-Cx2bTWAc.js` | diner-qr CORP blank + Invite align (`42c415b`) — superseded |
| `nzkm72fy0` | `index-DyvhJLLC.js` | Dining Crew invite ShareModal tip lock (`4ec654f`) — superseded by `e2toazdpi` |
| `aae62r0rr` | `index-CEl-scxL.js` | Waiter additive cluster updates (`2736d0c`) |
| `p1q70m1e8` | `index-xVp-udQI.js` | Diner onboarding guided introduction (`2eb3c23`) |
| `dkyh8n497` | `index-UoLq1e4f.js` | UCLA Place Westwood courtyard (`bd2e0a7`) |
| `8siyrjdn2` | `index-CTBCiaj0.js` | hide dead Google/Apple SSO |
| `8u2p5tci4` | `index-b_Ovc7EK.js` | USC/UCLA campus Place themes |
| `3ejgczu00` | `index-BrTJV97-.js` | Campus Dining |
| `a38ku52a4` | `index-BLw4kaBB.js` | All-profile readable white cards |
| `e9kop4og8` | `index-Di87A4Tc.js` | Social Onboarding text-invite |
| `1hqxwet9z` | `index-B0JBd4cG.js` | Pre text-invite onboarding |
| `6sk4due4f` | `index-D-I_Y4hm.js` | Social Onboarding (pre text-invite) |
| `4ru4hekmg` | `index-LSnxUvLR.js` | Profile readable surfaces |
| `5cd91e4s5` | `index-Cs95NUwq.js` | In-N-Out mobile splash-only |
| `gbli18jhr` | `index-BYCUQwwR.js` | In-N-Out splash logo centering |
| `ermw9wrlu` | `index-V7CvAska.js` | Dish photo clamps |
| `n0cvd9sri` | `index-CFRkrIiH.js` | Detail icons / Klaudette menu photos |
| `5crseazko` | `index-BJMGH4Bz.js` | Larger detail photo / hours |
| `1ac66vdd5` | `index-C9tZU1bB.js` | Compact sticky-hero dish photo |
| `p8hcw06bz` | `index-BcI_7aKO.js` | Dish photos desktop detail + search |
| `o7cgkvl22` | `index-D5A5vKki.js` | Dated Today hours all profiles |
| `hbxnqj1t3` | `index-CW_1SxW1.js` | Menu share menuply.com lock |
| `9jexq5xmv` | `index-DiSf7Eg5.js` | Public menu photo slot wrap |
| `99vcsavcl` | `index-BG0vkREZ.js` | Windows photo orientation |
| `ey3zs9v0a` | `index-COCr3wlP.js` | Owner+operator menu item photos |
| `om3o4bid8` | `index-DPIOa7vR.js` | ShareModal Copy Link primary |
| `dnpfzz326` | `index-DDTfE6hN.js` | Invite to Eat |
| `5bgthc6ie` | `index-BTCcz1Bv.js` | Food discussions MVP |
| `cmj2flhb5` | `index-CJWgOLqD.js` | Full SiteFooter hide (forbidden restore without confirmation) |
| `gltqad07l` | `index-shszZZc5.js` | Marketplace morning tip — NONSUBSCRIBER risk |
| `l0vcijcnl` | `index-CT17TZbQ.js` | Fine-only — drops Marketplace + Subscription Designer |

Full historical “do not restore” list also lives in `.cursor/rules/frontend-production-deploy-path-guardrail.mdc`.

---

## After every successful tip-gate PASS — update together

1. `scripts/assert-menuply-production-tip.sh` — `LOCKED_DEPLOY` + `LOCKED_BUNDLE`  
2. `.cursor/rules/frontend-production-deploy-path-guardrail.mdc` — Current production tip  
3. `docs/guardrails/2026-07-24_frontend-production-deploy-path-contract.md` — Locked live tip table  
4. **This file** — CURRENT LAST KNOWN GOOD section + prepend new row to prior tips  
5. **Mirrors:** copy this file to `menubloc-frontend-main/docs/guardrails/` and `menubloc-backend-main/docs/guardrails/` (stale mirrors have caused wrong restore targets)  
6. CPD under `docs/deployments/`  

If any of these disagree, treat tip-gate script + live `menuply.com` bundle as source of truth, then reconcile docs.

---

## Quick verify commands

```bash
# FE tip
bash scripts/assert-menuply-production-tip.sh https://menuply.com
bash scripts/assert-menuply-production-tip.sh https://www.menuply.com

# BE path + health
bash scripts/assert-backend-deploy-path.sh /Users/andrebarber/Desktop/menubloc/menubloc-backend-main
curl -sS https://menubloc-backend-production.up.railway.app/health

# Campus Dining smoke
curl -sS https://menubloc-backend-production.up.railway.app/public/clusters/usc/campus-dining
```

---

## Mandatory certifications (every task)

> ☐ FE DEPLOY PATH CERTIFICATION: …  
> ☐ BE DEPLOY PATH CERTIFICATION: …  

Full wording remains in the FE/BE path guardrail rules.
