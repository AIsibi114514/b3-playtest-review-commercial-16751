import Ajv2020 from "ajv/dist/2020.js";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const ajv = new Ajv2020({ allErrors: true, strict: false });

function loadJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, rel), "utf-8"));
}

function assertPng(rel) {
  const abs = path.join(ROOT_DIR, rel);
  if (!fs.existsSync(abs)) throw new Error(`Missing PNG: ${rel}`);
  const buf = fs.readFileSync(abs);
  if (buf.length < 4000) throw new Error(`PNG too small (${buf.length}B): ${rel}`);
  const sig = buf.subarray(0, 4).toString("hex").toUpperCase();
  if (sig !== "89504E47") throw new Error(`Invalid PNG header (${sig}): ${rel}`);
}

// 1. Verify 3 real Git Annotated Tags
const expectedTags = ["v1.0.0-launch", "v1.0.2-hotfix", "v1.1.0-season2"];
const tagShas = {};
for (const tag of expectedTags) {
  const type = execFileSync("git", ["cat-file", "-t", tag], { cwd: ROOT_DIR, encoding: "utf-8" }).trim();
  if (type !== "tag") throw new Error(`${tag} is not an annotated tag (type=${type})`);
  tagShas[tag] = execFileSync("git", ["rev-parse", `${tag}^{commit}`], { cwd: ROOT_DIR, encoding: "utf-8" }).trim();
}
console.log("[OK] Verified 3 real Git Annotated Tags:", tagShas);

// 2. Validate 16 playtest_sessions.jsonl entries
const sessionSchema = loadJson("reviews/schema/playtest_session.schema.json");
const validateSession = ajv.compile(sessionSchema);
const sessionLines = fs
  .readFileSync(path.join(ROOT_DIR, "reviews/playtest_sessions.jsonl"), "utf-8")
  .trim()
  .split(/\r?\n/);
if (sessionLines.length !== 16) throw new Error(`Expected 16 sessions, found ${sessionLines.length}`);

const sessions = [];
const sessionIdSet = new Set();
for (const line of sessionLines) {
  const obj = JSON.parse(line);
  if (!validateSession(obj)) {
    throw new Error(`Session schema error (${obj.session_id}): ${JSON.stringify(validateSession.errors)}`);
  }
  if (tagShas[obj.git_tag] !== obj.commit_sha) {
    throw new Error(`Session ${obj.session_id} commit_sha mismatch for ${obj.git_tag}`);
  }
  sessionIdSet.add(obj.session_id);
  sessions.push(obj);
}
console.log(`[OK] Validated ${sessions.length}/${sessions.length} playtest_sessions.jsonl entries against Draft 2020-12 schema + real Git SHAs.`);

// 3. Validate 20 issues_and_bugs.json entries + 16 PNGs + cross-links
const issueSchema = loadJson("reviews/schema/issue_bug.schema.json");
const validateIssue = ajv.compile(issueSchema);
const issues = loadJson("reviews/issues_and_bugs.json");
if (issues.length !== 20) throw new Error(`Expected 20 issues, found ${issues.length}`);

let pngCount = 0;
const issueIdSet = new Set();
for (const item of issues) {
  if (!validateIssue(item)) {
    throw new Error(`Issue schema error (${item.issue_id}): ${JSON.stringify(validateIssue.errors)}`);
  }
  if (tagShas[item.introduced_in_tag] !== item.introduced_commit_sha) {
    throw new Error(`Issue ${item.issue_id} introduced_commit_sha mismatch`);
  }
  if (item.fixed_in_tag && tagShas[item.fixed_in_tag] !== item.fixed_commit_sha) {
    throw new Error(`Issue ${item.issue_id} fixed_commit_sha mismatch`);
  }
  for (const sid of item.linked_sessions) {
    if (!sessionIdSet.has(sid)) throw new Error(`Issue ${item.issue_id} links unknown session ${sid}`);
  }
  if (item.automated_repro) {
    assertPng(item.repro_evidence.repro_screenshot);
    assertPng(item.repro_evidence.fixed_screenshot);
    pngCount += 2;
  }
  issueIdSet.add(item.issue_id);
}
for (const s of sessions) {
  for (const iid of s.observed_issues) {
    if (!issueIdSet.has(iid)) throw new Error(`Session ${s.session_id} references unknown issue ${iid}`);
  }
}
if (pngCount !== 16) throw new Error(`Expected 16 PNG screenshots, verified ${pngCount}`);
console.log(`[OK] Validated ${issues.length}/${issues.length} issues_and_bugs.json entries, ${pngCount} real PNG screenshots, and all session cross-links.`);

// 4. Validate version_diff_matrix.json schema + exact arithmetic rating averages
const diffSchema = loadJson("reviews/schema/version_diff.schema.json");
const validateDiff = ajv.compile(diffSchema);
const diffMatrix = loadJson("reviews/version_diff_matrix.json");
if (!validateDiff(diffMatrix)) {
  throw new Error(`version_diff_matrix schema error: ${JSON.stringify(validateDiff.errors)}`);
}
const ratingKeys = ["overall", "economy_fairness", "liveops_clarity", "ui_responsiveness", "retention_loop"];
for (const v of diffMatrix.versions) {
  if (tagShas[v.git_tag] !== v.commit_sha) throw new Error(`Diff matrix SHA mismatch for ${v.git_tag}`);
  const group = sessions.filter((s) => s.git_tag === v.git_tag);
  if (group.length !== v.session_count) throw new Error(`Session count mismatch for ${v.git_tag}`);
  const compRate = Number((group.filter((s) => s.session_completed).length / group.length).toFixed(2));
  if (Math.abs(compRate - v.completion_rate) > 0.01) {
    throw new Error(`Completion rate mismatch for ${v.git_tag}: expected ${compRate}, got ${v.completion_rate}`);
  }
  for (const rk of ratingKeys) {
    const avg = Number((group.reduce((acc, s) => acc + s.ratings[rk], 0) / group.length).toFixed(2));
    if (Math.abs(avg - v.avg_ratings[rk]) > 0.01) {
      throw new Error(`Average rating mismatch for ${v.git_tag}.${rk}: expected ${avg}, got ${v.avg_ratings[rk]}`);
    }
  }
}
console.log("[OK] Validated version_diff_matrix.json schema, Git SHAs, and computed rating averages.");

// 5. Cross-check repro/repro-report.json
const reproReport = loadJson("repro/repro-report.json");
if (reproReport.passed_count !== 8 || reproReport.total_bugs !== 8 || reproReport.console_errors !== 0 || reproReport.page_errors !== 0) {
  throw new Error(`repro-report.json failed checks: ${JSON.stringify(reproReport)}`);
}
console.log("[OK] Cross-checked repro/repro-report.json (8/8 reproduced & fixed, 0 console/page errors).");

// 6. Verify required documentation & license files
for (const doc of ["README.md", "SCHEMA.md", "SUPPLY_CAPACITY.md", "LICENSE", "LICENSE_AND_PROVENANCE.md"]) {
  const txt = fs.readFileSync(path.join(ROOT_DIR, doc), "utf-8");
  if (txt.trim().length < 150) throw new Error(`Documentation file too short: ${doc}`);
}
console.log("[OK] Verified README.md, SCHEMA.md, SUPPLY_CAPACITY.md, LICENSE, and LICENSE_AND_PROVENANCE.md.");
console.log("\nALL REVIEW SCHEMA, GIT-TAG ANCHOR, SCREENSHOT, AND REPRO CHECKS PASSED!");
