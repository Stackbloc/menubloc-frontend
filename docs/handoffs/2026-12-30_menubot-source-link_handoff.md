# Menubot source is a clickable link (2026-12-30)

Request (Andre): "the source should be a link to the actual source (clickable)".

- Worktree `_worktrees/menubot-source-link-fe`, branch `feature/menubot-source-link`, from origin/main `c5d0cc04`.
- `src/pages/owner/MenubotVerification.jsx`: in "Check this menu against its sources", a web-page source is now a link (new tab) that also records the source as opened. File sources are unchanged.
- One test added in `__tests__/MenubotVerification.test.jsx`; no existing test changed.
- Tests: Menubot* and OwnerRestaurantMenu, 15 passed. `vite build` ok. Full `npm test` not run. Not checked in a signed-in browser.
- Not committed, not deployed.

## Open, awaiting Andre
CK asks for a second check after Send: the Menubot submission (`menubotCkSubmission.js`) does not carry the job's verification, so `ckMenuDecider` marks it `awaiting_verification`. The Clusters list shows only "Sent to CK".

## 2026-12-30 addition: publish flow
Same branch: "Send to CK" is now "Publish"; MenuSendResult shows the outcome; rejected menus show the CK reason; "Rejected by CK" group; cluster statuses link; "Add a menu" opens the Restaurant menu screen. Details: backend docs/handoffs/2026-12-30_menu-publish-flow-fixes_handoff.md.

Pre-commit check: before, Send to CK with no visible result; now Publish with the result shown. API additions only. Tests: npm test, menu experience contract pass; vitest tests 631/631. Not walked in a signed-in browser.
