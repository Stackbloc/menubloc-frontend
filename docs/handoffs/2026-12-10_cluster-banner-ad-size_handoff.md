# Cluster banner ad size (2026-12-10, Claude Sonnet 5.5)

# Objective
Andre: make the single Menuply banner on the cluster page longer horizontally; delete the small ad that stacks on the large one.

# Current Status
Released 2026-12-10: commit 8e018cd5, bundle index-DJOaRj3g.js, cpd-fe RESULT=PASS.

# Files Changed
- `src/components/cluster/ClusterAdSlot.jsx`: new `banner` size (full width, 1200x280 art).
- `src/pages/ClusterPage.jsx`: `LandingFooterAd` (house small art -> slim art, full width; other art keeps the small card);
  `SoldOnlyClusterAd` for `cluster_events_top` (no house filler; a booked or slot-house ad still shows).

# Database Changes
None.

# Decisions Made
Website only. `cluster_events_top` stays sellable.

# Remaining Work
None.

# Risks / Known Issues
The wide art swap matches the file name `ad-menuply-eating-is-social-small-v3.jpg`; a new version of the house art needs the line updated.

# Verification Status
Local preview against production API, desktop and phone width. Build passes. Cluster + ad contract tests: 163/168; the 5 failures also fail on origin/main.

# Resume Instructions
Nothing to resume. Rollback: vercel rollback dpl_9FQ6hBrUmboQPq8UAbNnsqqLKg75 --scope menuply

# Git Status
On main.
