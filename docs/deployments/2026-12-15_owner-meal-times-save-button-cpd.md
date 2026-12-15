# Owner Menu Items: Meal times Save button (CPD as exception)

**Date:** 2026-12-15 · **Branch:** `feature/meal-times-save-button` (worktree `_worktrees/meal-times-save-fe`) · **Commit:** `3a8d1a5df6ec0ff392a1ae36b9c8debfe5637a73`

# Purpose
Andre: "i would prefer a save button when meal time changes." In Owner → Menu Items → dish → Meal times, each Default/Pin/Hide click saved immediately, so the "Save N changes" counter never moved and there was no explicit save.

# Files Inspected
`src/pages/owner/OwnerMenuItems.jsx` (`EditForm`, `MealTimes`, `Inspector`); `src/lib/ownerApi.js` (meal-time override calls); backend `src/routes/ownerMims.js`, `src/services/mims/mimsMealTimes.js` (read only). Menu editors (`SharedMenuEditor`, `MenuWorksheet`) have no meal-time field.

# Files Changed
- `src/pages/owner/OwnerMenuItems.jsx` — `MealTimes` now keeps a draft; clicks change only the draft. A "No changes" / "Save N changes" button writes every changed meal through the same existing endpoints (`addOwnerMealTimeOverride`, `removeOwnerMealTimeOverride`); Cancel discards the draft. On a failed save it shows the error and reloads, so the box shows what is stored. No backend change, no new writer, no migration.

# Decisions Made
No new data path: same pins/hides (`public.meal_search_overrides`) as before, so CK sole-authority state is unchanged. Edit-log entries for pins/hides were not added (not asked).

# Tests Run
- `npx vitest run src/pages/owner/__tests__` → 5 files, 27 tests passed. `esbuild` parse of the changed file OK.
- **Not run:** full `npm run build`, `npm test`, `test:menu-experience-contract`. **No new test** covers the Save button. Live click-through not done by the agent.

# Production / Deployment Status
- Released under Andre's **"CPD as exception"** (2026-12-15) for this release only; the mandatory suites and a new test were not run. Failure/absence is recorded under R-031 as: no new test for the Meal times Save button; full suite not run.
- Pushed `df2e41a0..3a8d1a5d` to `main`; `scripts/cpd-fe.sh` → `RESULT=PASS`, deployment `menubloc-frontend-18frziun1-menuply.vercel.app` (`dpl_GX4j4JrXJzWdDmpoVmnfEBMFdjBq`), bundle `index-C1L4LCHL.js`, `be_commit=bd3c93b2`.
- **Rollback:** `vercel rollback dpl_ECgjmAg72CnF2Cg8Nv2wazewNzC4 --scope menuply` (previous bundle `index-DbeVrLr0.js`). Shipped after the rollback point: only this commit (plus the release tip-lock commit `9d9e2b00`).
- Human verification on menuply.com: pending (Andre).

# Known Remaining Issues
- `mims-fe` (do-not-disturb, `feature/mims`) also edits `OwnerMenuItems.jsx`; merging it may conflict.
- Any problem is for the next agent to fix, per Andre.

# Next-Agent Instructions
Add a vitest for `MealTimes` (export it; mock `ownerApi.js`): click Pin → button reads "Save 1 change", no API call; Save → one `addOwnerMealTimeOverride`; Cancel → back to "No changes". Run `npm run build` and the owner tests. Then check the live box on a dish.
