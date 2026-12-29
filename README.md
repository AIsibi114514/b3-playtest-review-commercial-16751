# MerchantForge Live — Commercial LiveOps Playtest Review Dataset (ClawHunt #16751)

A 100% original **B3 试玩评审·商业化上线项目·中等** deliverable featuring a runnable three-version Fantasy Crafting Shop & LiveOps Economy web game (`MerchantForge Live`), 16 multi-persona playtest reviews, 20 version/scene-anchored commercial issues (`BUG-001`–`BUG-008` + `UX-009`–`UX-020`), Draft 2020-12 JSON Schemas, and a cross-version `git worktree` + Playwright automated reproduction suite producing 16 real before/after PNG screenshots.

## Repository Structure

```text
b3-playtest-review-commercial-16751/
├── game-target/                              # Runnable Vite + TypeScript commercial LiveOps game (3 Git tags)
│   ├── index.html
│   ├── package.json / package-lock.json
│   ├── tsconfig.json / vite.config.ts
│   └── src/
│       ├── types.ts
│       ├── economy.ts                        # Sandbox economy, craft queue, shop pricing, season pass, save migration
│       ├── main.ts                           # 5-scene commercial UI + live HUD
│       └── styles.css
├── reviews/
│   ├── schema/
│   │   ├── playtest_session.schema.json      # Draft 2020-12 schema
│   │   ├── issue_bug.schema.json             # Draft 2020-12 schema
│   │   └── version_diff.schema.json          # Draft 2020-12 schema
│   ├── playtest_sessions.jsonl               # 16 multi-persona commercial playtest sessions
│   ├── issues_and_bugs.json                  # 20 version/scene/selector-anchored issues (8 bugs + 12 UX)
│   └── version_diff_matrix.json              # Quantified 3-version convergence metrics
├── repro/
│   ├── package.json / package-lock.json      # Playwright + AJV verifier dependencies
│   ├── run_bug_repro.mjs                     # Cross-version git worktree builder + 8/8 Playwright repro suite
│   ├── verify_reviews.mjs                    # Draft 2020-12 schema + real Git Tag/SHA + PNG + average checker
│   ├── repro-report.json                     # Machine-readable 8/8 verification report
│   └── screenshots/                          # 16 real before/after PNG screenshots (BUG-001..BUG-008)
├── README.md
├── SCHEMA.md
├── SUPPLY_CAPACITY.md
├── LICENSE
└── LICENSE_AND_PROVENANCE.md
```

## Clean-Environment Build & Full Verification

```bash
# 1. Typecheck and build latest release (v1.1.0-season2)
cd game-target
npm ci
npm run typecheck
npm run build

# 2. Run 8/8 cross-version git worktree + Playwright bug repro suite (generates 16 PNGs)
cd ../repro
npm ci
node run_bug_repro.mjs

# 3. Validate Draft 2020-12 schemas, real Git Tag/Commit SHAs, PNG headers & rating averages
node verify_reviews.mjs
```
