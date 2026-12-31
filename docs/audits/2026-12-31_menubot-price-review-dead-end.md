# Summary
Menubot's price review is a dead end. No price update it offers can be applied.

# Problem Statement
Andre, 2026-12-31, KFC #1121 (job 82d9d1a4-2898-4813-a704-a596de57a40a): no corrections, no sources.

# Root Cause
- `knowledgeBotOrchestrator.applyModeWithoutCkPath` returns "price_update" for every price job, so `runApply` answers `ck_path_required` (since 2026-12-23). Single-store updates too.
- A whole-market update is also refused earlier by `menuPublicationGate` (`chain_price_authority_required`).
- `knowledgeBotMenuEdits.saveMenuEdits` refuses edits on price jobs.
- This job was created and last read 2026-10-28, before saved source copies and the quality report, so the review page rendered no source panel.
- Sources step listed file names only.

# Evidence Collected
Code at server origin/main 9245a09c (= live /health). One read-only production read of this job: 17 files, none with a saved original; 3 have read text, 14 have none; no quality report.

# Files Examined
OwnerKnowledgeBot.jsx, MenubotVerification.jsx, MenuSourcePanel.jsx; knowledgeBotOrchestrator.js, knowledgeBotMenuEdits.js, menuPublicationGate.js, knowledgeBotPriceUpdate.js, ownerKnowledgeBot.js.

# Database Queries Executed
SELECTs on knowledge_bot_jobs, knowledge_bot_evidence, knowledge_bot_audit_events for this job, in a READ ONLY transaction.

# Changes Made
Website only: sources viewable; market-wide option removed. No server change, no data written.

# Commits
None yet.

# Deployment Status
Not released.

# Verification Results
See the handoff.

# Remaining Risks
Single-store price reviews still show an apply button the server refuses.

# Follow-Up Work
Decide on a CK-approved price path; then corrections on price reviews. Why 14 files have no text is not investigated.

# Final Verdict
Sources and the market option addressed in code; price updates remain impossible.
