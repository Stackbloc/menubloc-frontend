# Objective
Andre, 2026-12-30 (Amino Ave #79613): "Show only new": say 63 are already live, list the 3 new, ask only about those.

# Current Status
Built on `feature/menu-new-only` in `_worktrees/menu-new-only-be` and `-fe`. Not committed or released.

# Files Changed
Server: `src/services/knowledgeBot/knowledgeBotAdditions.js` (new, read only, same functions Publish uses), `src/routes/ownerKnowledgeBot.js` (GET /jobs/:jobId/menu-additions), `test/menuAdditionsPreview.test.js`, `package.json`.
Website: `ownerApi.js`, `MenuAddChoices.jsx`, `OwnerRestaurantMenu.jsx`, `OwnerKnowledgeBot.jsx`, `MenuAddAndRestore.test.jsx`.

# Database Changes
None.

# Decisions Made
- "Replace the menu" is kept, worded as using every dish read.
- If the check can't be read, nothing claims how many are new.

# Remaining Work
Release on Andre's word: server first (all server tests with the project environment), then website (`npm test`).

# Risks / Known Issues
- "Already live" includes dishes on a menu diners don't see (the screen's top card names them).
- The job stays marked failed ("wrote 0 items", 2026-10-19); not changed.

# Verification Status
Website owner and component tests 315/315; Chrome check with made-up data. Server: new test 2/2, write guard and related 34/34. NOT run: `routeContractManifest` and `uxActionCatalogue` (refuse a placeholder database address), the rest of `test:routes` after them, signed-in check.

# Resume Instructions
Run the unrun tests, commit both, `scripts/cpd-be.sh`, then `scripts/cpd-fe.sh`.

# Git Status
Uncommitted in both worktrees.

## Pre-commit check (release)
Before: the add choices said every dish read would be added. Now: already-live count, the new dishes, and choices about those; Replace kept. No database change. npm test and menu experience contract pass. Server 17d210f3 released first (cpd-be RESULT=PASS). Not checked signed in on production.
