import { chromium } from "playwright";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const ROOT_GAME_NM = path.join(ROOT_DIR, "game-target", "node_modules");
const WORKTREE_BASE = path.join(ROOT_DIR, ".worktrees");
const SCREENSHOT_DIR = path.join(__dirname, "screenshots");
const REPORT_PATH = path.join(__dirname, "repro-report.json");

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
fs.mkdirSync(WORKTREE_BASE, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || "/").split("?")[0];
      if (cleanUrl === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }
      const rel = cleanUrl === "/" ? "index.html" : cleanUrl.replace(/^\/+/, "");
      const filePath = path.join(rootDir, rel);
      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function buildWorktree(tag) {
  const wtDir = path.join(WORKTREE_BASE, tag);
  if (fs.existsSync(wtDir)) {
    const nm = path.join(wtDir, "game-target", "node_modules");
    if (fs.existsSync(nm)) fs.unlinkSync(nm);
    spawnSync("git", ["worktree", "remove", "--force", wtDir], { cwd: ROOT_DIR });
    fs.rmSync(wtDir, { recursive: true, force: true });
  }
  execFileSync("git", ["worktree", "add", "--detach", wtDir, tag], { cwd: ROOT_DIR, stdio: "pipe" });
  const wtGameDir = path.join(wtDir, "game-target");
  const wtNm = path.join(wtGameDir, "node_modules");
  fs.symlinkSync(ROOT_GAME_NM, wtNm, process.platform === "win32" ? "junction" : "dir");

  const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";
  const b = spawnSync(npmBin, ["run", "build"], {
    cwd: wtGameDir,
    encoding: "utf-8",
    shell: process.platform === "win32",
  });
  if (b.status !== 0) {
    throw new Error(`Build failed for ${tag}: ${b.stderr || b.stdout}`);
  }
  const sha = execFileSync("git", ["rev-parse", `${tag}^{commit}`], { cwd: ROOT_DIR, encoding: "utf-8" }).trim();
  return { tag, sha, wtDir, distDir: path.join(wtGameDir, "dist"), wtNm };
}

function cleanupWorktree(wt) {
  try {
    if (fs.existsSync(wt.wtNm)) fs.unlinkSync(wt.wtNm);
  } catch {}
  try {
    spawnSync("git", ["worktree", "remove", "--force", wt.wtDir], { cwd: ROOT_DIR });
  } catch {}
  try {
    fs.rmSync(wt.wtDir, { recursive: true, force: true });
  } catch {}
}

const BUG_TESTS = [
  {
    id: "BUG-001",
    buggyTag: "v1.0.0-launch",
    fixedTag: "v1.1.0-season2",
    run: async (page) => {
      await page.click('.tab-btn[data-scene="shop_bundles"]');
      await page.click("#btn-buy-topup");
      await page.click("#btn-buy-topup");
      const st = await page.evaluate(() => window.__MERCHANTFORGE__.getState());
      return {
        isBuggy: st.gems === 1320 && st.firstTopupUsed === false,
        isFixed: st.gems === 1020 && st.firstTopupUsed === true,
        observed: { gems: st.gems, firstTopupUsed: st.firstTopupUsed },
      };
    },
  },
  {
    id: "BUG-002",
    buggyTag: "v1.0.0-launch",
    fixedTag: "v1.1.0-season2",
    run: async (page) => {
      await page.click('.tab-btn[data-scene="forge_counter"]');
      await page.click("#btn-regen-stamina");
      const st = await page.evaluate(() => window.__MERCHANTFORGE__.getState());
      return {
        isBuggy: st.stamina === 105,
        isFixed: st.stamina === 100,
        observed: { stamina: st.stamina, maxStamina: st.maxStamina },
      };
    },
  },
  {
    id: "BUG-003",
    buggyTag: "v1.0.0-launch",
    fixedTag: "v1.1.0-season2",
    run: async (page) => {
      await page.click('.tab-btn[data-scene="season_pass"]');
      await page.click("#btn-claim-free-t2");
      const st = await page.evaluate(() => window.__MERCHANTFORGE__.getState());
      return {
        isBuggy: st.premiumUnlocked === false && st.gems === 370 && st.gold === 1500,
        isFixed: st.premiumUnlocked === false && st.gems === 120 && st.gold === 1500,
        observed: { gold: st.gold, gems: st.gems, premiumUnlocked: st.premiumUnlocked },
      };
    },
  },
  {
    id: "BUG-004",
    buggyTag: "v1.0.0-launch",
    fixedTag: "v1.1.0-season2",
    run: async (page) => {
      await page.click('.tab-btn[data-scene="forge_counter"]');
      await page.click("#btn-start-craft");
      await page.click("#btn-cancel-craft");
      const st = await page.evaluate(() => window.__MERCHANTFORGE__.getState());
      return {
        isBuggy: st.craftQueue.length === 0 && st.ore === 60,
        isFixed: st.craftQueue.length === 0 && st.ore === 100,
        observed: { ore: st.ore, queueLen: st.craftQueue.length },
      };
    },
  },
  {
    id: "BUG-005",
    buggyTag: "v1.0.2-hotfix",
    fixedTag: "v1.1.0-season2",
    run: async (page) => {
      await page.click('.tab-btn[data-scene="daily_checkin"]');
      await page.click("#btn-claim-catchup");
      const st = await page.evaluate(() => window.__MERCHANTFORGE__.getState());
      return {
        isBuggy: st.streakDays === 1,
        isFixed: st.streakDays === 4,
        observed: { streakDays: st.streakDays },
      };
    },
  },
  {
    id: "BUG-006",
    buggyTag: "v1.0.2-hotfix",
    fixedTag: "v1.1.0-season2",
    run: async (page) => {
      await page.click('.tab-btn[data-scene="shop_bundles"]');
      await page.click("#btn-buy-flash");
      const st = await page.evaluate(() => window.__MERCHANTFORGE__.getState());
      return {
        isBuggy: st.lastFlashPricePaid === -18 && st.gems === 138,
        isFixed: st.lastFlashPricePaid === 1 && st.gems === 119,
        observed: { lastFlashPricePaid: st.lastFlashPricePaid, gems: st.gems },
      };
    },
  },
  {
    id: "BUG-007",
    buggyTag: "v1.0.2-hotfix",
    fixedTag: "v1.1.0-season2",
    run: async (page) => {
      await page.click('.tab-btn[data-scene="shop_bundles"]');
      await page.click("#btn-tick-flash");
      await page.click('.tab-btn[data-scene="forge_counter"]');
      await page.click('.tab-btn[data-scene="shop_bundles"]');
      const st = await page.evaluate(() => window.__MERCHANTFORGE__.getState());
      return {
        isBuggy: st.flashSaleRemainingSec === 3600,
        isFixed: st.flashSaleRemainingSec === 3480,
        observed: { flashSaleRemainingSec: st.flashSaleRemainingSec },
      };
    },
  },
  {
    id: "BUG-008",
    buggyTag: "v1.0.2-hotfix",
    fixedTag: "v1.1.0-season2",
    run: async (page) => {
      await page.click('.tab-btn[data-scene="inventory_vault"]');
      await page.click("#btn-import-legacy");
      const evalRes = await page.evaluate(() => {
        const st = window.__MERCHANTFORGE__.getState();
        return {
          vipNaN: Number.isNaN(st.vipLevel),
          vaultNaN: Number.isNaN(st.vaultNetWorth),
          vipLevel: st.vipLevel,
          vaultNetWorth: st.vaultNetWorth,
          domVaultText: document.getElementById("vault-value")?.textContent || "",
        };
      });
      return {
        isBuggy: evalRes.vipNaN && evalRes.vaultNaN && evalRes.domVaultText === "NaN",
        isFixed: !evalRes.vipNaN && !evalRes.vaultNaN && evalRes.vipLevel === 1 && evalRes.vaultNetWorth === 1450 && evalRes.domVaultText === "1450",
        observed: evalRes,
      };
    },
  },
];

async function main() {
  const tags = ["v1.0.0-launch", "v1.0.2-hotfix", "v1.1.0-season2"];
  const built = {};
  const servers = {};
  let browser;
  let totalConsoleErrors = 0;
  let totalPageErrors = 0;

  try {
    for (const tag of tags) {
      const wt = buildWorktree(tag);
      built[tag] = wt;
      const srv = await startStaticServer(wt.distDir);
      servers[tag] = srv;
      console.log(`[BUILD] Built worktree ${tag} (${wt.sha.slice(0, 7)}) -> ${srv.url}`);
    }

    let browserChannel = "system-chrome";
    try {
      browser = await chromium.launch({ channel: "chrome", headless: true });
    } catch {
      browserChannel = "bundled-chromium";
      browser = await chromium.launch({ headless: true });
    }
    const browserVersion = browser.version();
    console.log(`[BROWSER] Launched ${browserChannel} (${browserVersion})`);

    const results = [];
    for (const test of BUG_TESTS) {
      const runAgainst = async (tag, pngName) => {
        const ctx = await browser.newContext({ viewport: { width: 1180, height: 760 } });
        const page = await ctx.newPage();
        const cErrs = [];
        const pErrs = [];
        page.on("console", (m) => {
          if (m.type() === "error") cErrs.push(m.text());
        });
        page.on("pageerror", (e) => pErrs.push(String(e)));
        await page.goto(servers[tag].url, { waitUntil: "networkidle" });
        const res = await test.run(page);
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, pngName) });
        await ctx.close();
        totalConsoleErrors += cErrs.length;
        totalPageErrors += pErrs.length;
        return { ...res, consoleErrors: cErrs, pageErrors: pErrs };
      };

      const reproRes = await runAgainst(test.buggyTag, `${test.id}-repro.png`);
      const fixedRes = await runAgainst(test.fixedTag, `${test.id}-fixed.png`);
      const passed =
        reproRes.isBuggy &&
        fixedRes.isFixed &&
        reproRes.consoleErrors.length === 0 &&
        fixedRes.consoleErrors.length === 0 &&
        reproRes.pageErrors.length === 0 &&
        fixedRes.pageErrors.length === 0;

      console.log(
        `[${passed ? "PASS" : "FAIL"}] ${test.id} (${test.buggyTag} -> ${test.fixedTag}) | repro=${reproRes.isBuggy} fixed=${fixedRes.isFixed} consoleErr=${reproRes.consoleErrors.length + fixedRes.consoleErrors.length}`
      );
      results.push({
        issue_id: test.id,
        buggy_tag: test.buggyTag,
        buggy_commit_sha: built[test.buggyTag].sha,
        fixed_tag: test.fixedTag,
        fixed_commit_sha: built[test.fixedTag].sha,
        reproduced_in_buggy: reproRes.isBuggy,
        verified_fixed: fixedRes.isFixed,
        passed,
        buggy_observed: reproRes.observed,
        fixed_observed: fixedRes.observed,
        repro_screenshot: `repro/screenshots/${test.id}-repro.png`,
        fixed_screenshot: `repro/screenshots/${test.id}-fixed.png`,
      });
    }

    const passedCount = results.filter((r) => r.passed).length;
    const report = {
      generated_at_utc: new Date().toISOString(),
      problem_id: 16751,
      project_title: "MerchantForge Live",
      node_version: process.version,
      browser_channel: browserChannel,
      browser_version: browserVersion,
      total_bugs: results.length,
      passed_count: passedCount,
      console_errors: totalConsoleErrors,
      page_errors: totalPageErrors,
      results,
    };
    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + "\n", "utf-8");
    console.log(
      `\nSUMMARY: ${passedCount}/${results.length} cross-version bug repros PASSED | console_errors=${totalConsoleErrors} | page_errors=${totalPageErrors}`
    );
    if (passedCount !== results.length || totalConsoleErrors !== 0 || totalPageErrors !== 0) {
      process.exit(1);
    }
  } finally {
    if (browser) await browser.close();
    for (const srv of Object.values(servers)) srv.server.close();
    for (const wt of Object.values(built)) cleanupWorktree(wt);
    try {
      fs.rmSync(WORKTREE_BASE, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
