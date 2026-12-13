// Run against the production build served by pnpm start. See project-pages.yml.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const matrix = JSON.parse(readFileSync("src/app/work/ai-generated-actor-compliance/scope-matrix.json", "utf8"));
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ baseURL: "http://127.0.0.1:3000" });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  assert.equal(new Set(matrix.rows.map((row) => row.id)).size, 8);
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/work/ai-generated-actor-compliance", { waitUntil: "networkidle" });
    const lab = page.getByRole("region", { name: "Can this ad go ahead?" });
    await lab.getByText("Inspect this record").click();
    for (const row of matrix.rows) {
      const [, ad, voice, motion] = row.id.split("-");
      await lab.getByLabel("Commercial use").selectOption(ad);
      await lab.getByLabel("Voice").selectOption(voice);
      await lab.getByLabel("Motion capture").selectOption(motion);
      await lab.locator("pre").filter({ hasText: row.id }).waitFor();
      assert.deepEqual(JSON.parse(await lab.locator("pre").innerText()), row);
      const expected = ad === "no" ? "Reject" :
        voice === "expired" || motion === "unknown" ? "Manual review" : "Approve";
      assert.equal(await lab.locator("strong").innerText(), expected);
      assert.equal(await lab.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true);
    }
    await page.goto("/research/china-aigc-legal-clause-to-control");
    const sources = page.locator('tbody a[href*="boundary-diagnostics.yml#L"]');
    assert.equal(await sources.count(), 5);
    await page.getByText("What still falls outside the test?").click();
    await page.getByText("See the unchanged case").waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    console.log(width, "px: eight decisions, five source links and scope note checked");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
