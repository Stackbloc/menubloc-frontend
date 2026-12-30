# Objective
Andre, 2026-12-30: "show 8 menu items on live menu, 4 hidden menu items not published"; hidden items are deleted only when the owner/operator deletes them.

# Current Status
Built on `feature/live-menu-count` (from origin/main e2ce8115). Not committed or released.

# Files Changed
- `src/lib/ownerApi.js`: `getPublicMenuShown` counts from the public menu endpoints.
- `src/pages/owner/OwnerRestaurantMenu.jsx`: live count is what diners see; a line names the hidden, unpublished items. No number if the live menu can't be read.
- `src/pages/owner/__tests__/OwnerRestaurantMenu.test.jsx`: added mock and 2 tests; existing expectations unchanged.

# Database Changes
None.

# Decisions Made
- Count comes from the public page's own responses, not a second copy of the plan rule.

# Remaining Work
Release on Andre's word (website only); run full `npm test` first.

# Risks / Known Issues
- Upload "Retry" (server `menuRetryService.js`) hard-deletes the dishes that upload created. Not changed.
- Clusters run list still shows the all-menus count.

# Verification Status
Owner and component tests 313/313; Chrome check with made-up data; the new reader returned 8 for live restaurant 2195. Full `npm test` not run.

# Resume Instructions
Run `npm test`, then commit and `scripts/cpd-fe.sh`.

# Git Status
Uncommitted.

## Pre-commit check (release)
Before: count summed every published menu. Now: the count diners see, plus a line naming hidden unpublished items. No API contract or database change. npm test and menu experience contract pass. Not checked signed in on production.
