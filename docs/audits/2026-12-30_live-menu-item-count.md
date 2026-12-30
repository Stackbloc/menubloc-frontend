# Summary
Restaurant menu screen said "12 items"; the live page shows 8.
# Problem Statement
Azay (2195) published three menus; diners see one.
# Root Cause
The screen summed every published menu. Without a paid plan the public page offers only one menu (`publicMenuCatalogService.getRestaurantMenuCatalog`).
# Evidence Collected
Main 8, Breakfast 1, Drinks 3, all published.
# Files Examined
publicMenu.js, publicMenuCatalogService.js, ownerMenuConsole.js, OwnerRestaurantMenu.jsx, menuRetryService.js.
# Database Queries Executed
Read-only (BEGIN READ ONLY) on Azay's menus and menu items.
# Changes Made
Website count follows the public page (see handoff). No data changed.
# Commits
None yet.
# Deployment Status
Not deployed.
# Verification Results
Tests 313/313.
# Remaining Risks
Upload Retry hard-deletes that upload's dishes.
# Follow-Up Work
Andre's decision on Retry.
# Final Verdict
Count fix built, awaiting release.
