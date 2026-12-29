# Schema & Anchor Specification (`MerchantForge Live` — ClawHunt #16751)

## 1. Version Anchors (Real Git Annotated Tags)
Every review session (`reviews/playtest_sessions.jsonl`), issue record (`reviews/issues_and_bugs.json`), and matrix row (`reviews/version_diff_matrix.json`) binds directly to one of three real Git Annotated Tags and its exact dereferenced commit SHA (`git rev-parse '<tag>^{commit}'`):

- `v1.0.0-launch`: Initial LiveOps commercial launch build containing `BUG-001` through `BUG-004`.
- `v1.0.2-hotfix`: Flash-sale, catch-up check-in, and vault update build introducing `BUG-005` through `BUG-008` while retaining `BUG-001`–`BUG-004`.
- `v1.1.0-season2`: Stabilized Season 2 release resolving all `8/8` automated commercial LiveOps bugs (`BUG-001`–`BUG-008`).

## 2. Canonical Commercial Scene Enumeration (`scene_id`)
1. `forge_counter` — Main crafting bench, stamina regen bar, active craft queue, and cancel/refund controls.
2. `shop_bundles` — Sandbox gem top-up packs, first-purchase 2x bonus flags, VIP + flash-sale stacked checkout, and flash countdown timer.
3. `season_pass` — Dual-track Free & Premium season milestones with lock enforcement.
4. `daily_checkin` — 7-day calendar, streak tracker, and missed-day catch-up claim flow.
5. `inventory_vault` — Crafted gear vault, total net-worth readout, and legacy save JSON import/migration tool.

## 3. Draft 2020-12 JSON Schemas (`reviews/schema/`)
- `playtest_session.schema.json`: Validates all 16 JSONL lines (`session_id`, `persona`, `git_tag`, `commit_sha`, `scene_focus`, `ratings` 1–5 across `overall`, `economy_fairness`, `liveops_clarity`, `ui_responsiveness`, `retention_loop`, `session_completed`, `observed_issues`, `summary_zh`).
- `issue_bug.schema.json`: Validates all 20 issue entries (`issue_id`, `kind` `"bug"|"ux"`, `severity`, `introduced_in_tag`, `introduced_commit_sha`, `fixed_in_tag`, `fixed_commit_sha`, `scene_id`, `ui_selector`, `repro_steps`, `expected_behavior`, `actual_behavior`, `repro_evidence`, `linked_sessions`).
- `version_diff.schema.json`: Validates `reviews/version_diff_matrix.json` version metrics, commit anchors, and mathematically verified rating averages.
