import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";

const server = spawn(process.execPath, ["scripts/serve.mjs"], {
  stdio: "inherit", env: { ...process.env, PORT: "4173" },
});
let browser;
try {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch("http://127.0.0.1:4173/dist/index.html")).ok) break;
    } catch {}
    if (attempt === 49) throw Error("Preview server did not start");
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  mkdirSync("preview-screenshots", { recursive: true });
  browser = await chromium.launch({ headless: true });
  for (const [name, width, height] of [["desktop",1440,1000],["portrait",900,1300],["mobile",390,844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce", deviceScaleFactor: 1 });
    await page.route("https://gc.zgo.at/**", route => route.abort());
    await page.goto("http://127.0.0.1:4173/dist/index.html#projects", {waitUntil:"load"});
    await page.evaluate(() => document.fonts.ready);
    await page.locator("#projectGroups .case").first().waitFor({state:"visible"});
    assert.equal(await page.locator("#projectGroups .case").count(), 12);
    assert.equal(await page.locator(".case-preview-tags .tag:visible").count(), 36);
    assert.equal(await page.locator(".case-full-tags .tag:visible").count(), 0);
    if (width > 1100) {
      assert.equal(await page.locator(".group").first().evaluate(el => getComputedStyle(el).display), "grid");
      const [first, second] = await page.locator(".group").first().locator(".case").evaluateAll(els => els.slice(0,2).map(el => ({x:el.offsetLeft,y:el.offsetTop})));
      assert.ok(Math.abs(first.x-second.x) < 3 && second.y > first.y, "Project rows must form a single vertical list");
    }
    await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
    await page.screenshot({path:"preview-screenshots/"+name+"-hero.png",animations:"disabled"});
    await page.locator("#projects").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
    await page.screenshot({path:"preview-screenshots/"+name+"-projects.png",animations:"disabled"});
    await page.locator('.case[data-id="sfera"] .open-case').click();
    await page.locator("#caseDialog").waitFor({state:"visible"});
    assert.equal(await page.locator("#caseDialog .case-technology-list .tag").count(),6);
    await page.locator("#closeDialog").click();
    await page.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
console.log("Preview layout checks passed.");
