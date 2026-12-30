# Objective
Andre, 2026-12-30: see the menu source (or the menu in a browser) in the empty space on the right while modifying items. Chose "All three": panel, PDFs inside it, web page window beside.

# Current Status
Built on `feature/menu-source-panel` (from origin/main 216f0710). Not committed or released.

# Files Changed
- `src/pages/owner/MenuSourcePanel.jsx` (new): panel, tabs, pinned column, "Open web page beside".
- `src/pages/owner/useWideScreen.js` (new): the 1200px check.
- `src/pages/owner/MenubotVerification.jsx`: `panelSlot`; shows the first source by itself; button wording "publish".
- `src/pages/owner/OwnerRestaurantMenu.jsx`: two columns when a menu is waiting and the window is wide.
- `vercel.json`: `frame-src` gains `blob:` (our own saved PDF copies). `connect-src` unchanged.
- `src/pages/owner/__tests__/OwnerRestaurantMenu.test.jsx`: 2 tests.

# Database Changes
None. No server change.

# Decisions Made
- The panel only shows, and so only records as opened, the first source; others need their tab pressed. A hidden browser tab waits.
- Restaurant websites are not embedded (CSP and most sites refuse): a second window over the right side.

# Remaining Work
Commit and release on Andre's word (website only). Run the full `npm test` first.

# Risks / Known Issues
- Restaurant menu screen only. Menubot and Check new menus are unchanged.
- Shown only while a menu is waiting to be published, not for "Edit live menu".

# Verification Status
Owner and component tests pass. Chrome check with the built site, vercel.json headers and made-up data at 1440px: PDF renders, panel stays while scrolling, editor fits, web window opens, no security errors, no panel at 1000px. Not run: full `npm test`, a signed-in check on production.

# Resume Instructions
Browser check script was in the session scratchpad; rebuild with `npx vite build` and check the screen signed in.

# Git Status
Uncommitted.

## Pre-commit check (release)
Before: the source opened below or in a tab. Now: a panel beside the dishes on wide windows; narrow windows unchanged. vercel.json frame-src allows blob:. No API or database change. npm test and menu experience contract pass. Not checked signed in on production before release.
