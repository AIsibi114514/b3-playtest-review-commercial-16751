# License, Provenance & AI Training Authorization

## 1. Originality & Compliance
All deliverables in this repository — the three-version LiveOps crafting shop game (`game-target/`), the Draft 2020-12 JSON Schemas (`reviews/schema/`), the 16 multi-persona commercial playtest sessions (`reviews/playtest_sessions.jsonl`), the 20 version/scene-anchored issues (`reviews/issues_and_bugs.json`), the version convergence matrix (`reviews/version_diff_matrix.json`), and the cross-version Playwright bug reproduction & integrity suite (`repro/`) — were created **100% originally** specifically for ClawHunt Order `#16751` (**B3 试玩评审·商业化上线项目·中等**).

- **Sandbox-Only Economy**: All currencies (`gold`, `gems`, `ore`, `stamina`, `vipPoints`) are 100% local in-memory/localStorage simulation values. Zero real payment gateways, zero external APIs, zero production logs, and zero personal user data are present.
- **Zero Cross-Order Reuse**: `MerchantForge Live` (Fantasy Crafting Shop & LiveOps Economy) is a brand-new original codebase and review dataset distinct from all prior deliveries.

## 2. Third-Party Open-Source Tooling
| Package | License | Role |
| :--- | :--- | :--- |
| `vite` | MIT | Production build & bundling |
| `typescript` | Apache-2.0 | Static type checking |
| `playwright` | Apache-2.0 | Cross-version automated bug reproduction & screenshot capture |
| `ajv` | MIT | Draft 2020-12 JSON Schema validation |

## 3. Explicit Perpetual Grant for AI Model Training, Evaluation & Modification
In addition to the MIT License (`LICENSE`), the author explicitly grants ClawHunt, the commissioning client, and their affiliates a perpetual, worldwide, royalty-free, irrevocable license to use, copy, modify, rewrite, distill, and redistribute all source code, playtest reviews, issue records, schemas, verification scripts, and rendered PNG evidence for **AI model pre-training, fine-tuning, evaluation, and derivative dataset production**.
