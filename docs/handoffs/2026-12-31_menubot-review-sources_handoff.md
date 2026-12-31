# Objective
Andre 2026-12-31, "All three": show sources, allow corrections on price reviews, remove the refused 14-store option.

# Current Status
Sources and option removal built. Corrections held for Andre: the server refuses every price update (see the audit).

# Files Changed
- src/pages/owner/MenubotSavedSources.jsx (new)
- src/pages/owner/OwnerKnowledgeBot.jsx
- src/pages/owner/__tests__/MenubotPriceReviewSources.test.jsx (new)

# Database Changes
None.

# Decisions Made
Website always sends price_scope "store". Server market code and its tests left as they are.

# Remaining Work
Andre's decision on the price path; release if approved.

# Risks / Known Issues
Files without a saved copy must be added again to be viewable.

# Verification Status
vitest src/pages/owner 88/88; vite build ok. `npm test`: steps before verify:geo-routes passed; verify:geo-routes NOT run (needs local backend and frontend servers); verify:discovery-state-and-chip-rails passed. Not checked in a signed-in browser. Home page impact: none.

# Resume Instructions
Commit, then release by docs release reference (all mandatory tests first).

# Git Status
Uncommitted on feature/menubot-review-sources (from origin/main a7d250b4).

# Update 2026-12-31 (later)
Andre approved price proposals to CK. Line corrections, "Send to CK" and CK's per-price answer built (MenubotPriceLines.jsx); owner vitest 90/90, build ok. Needs the server branch feature/menubot-price-proposals released first. Server detail: that branch's 2026-12-31_menubot-price-proposals handoff.
