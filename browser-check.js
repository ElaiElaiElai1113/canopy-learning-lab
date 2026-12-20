import { verifyStudio, verifyEvidence } from "./studio-browser.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { start } from "./server.js";

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1440]) {
    const app = await start(0);
    try {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.setDefaultTimeout(4500);
      const errors = [];
      page.on("pageerror", (err) => errors.push(err.message));
      const el = (s) => page.locator(s);
      const click = (s) => el(s).click();
      await page.goto(app.url);
      await page.getByText("1 accessible source", { exact: true }).waitFor();
      await click('[data-name="reed"]');
      await click('[data-id="1"]');
      await el("#note").fill("Track low tides");
      await click('[data-name="fern"]');
      assert.equal(await el("#note").inputValue(), "");
      await el("input[type=search]").fill("shorebirds");
      await click("#search button");
      await page
        .getByRole("button", { name: /Identifying shorebirds/ })
        .waitFor();
      await click('[data-name="reed"]');
      await el("#submit:enabled").waitFor();
      assert.equal(await el("#note").inputValue(), "Track low tides");
      assert.equal(await el("input[type=search]").inputValue(), "mangrove");
      assert.match(await el("#citation").innerText(), /Life between tides/);
      await el("#drop").check();
      await click("#submit");
      await page.getByText(/No confirmation/).waitFor();
      assert.equal(await el("#note").inputValue(), "Track low tides");
      await click("#submit");
      await page.getByText(/Already saved/).waitFor();
      await page.getByText("Saved notes · 1").waitFor();
      await click('[data-name="fern"]');
      await page.getByText("Saved notes · 0").waitFor();
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      assert.deepEqual(errors, []);
      console.log("Verified learner switch and retry at " + width + "px");
      await verifyStudio(page, app.url);
      await verifyEvidence(page, app.url);
      assert.deepEqual(errors, []);
      await page.close();
    } finally {
      await app.close();
    }
  }
} finally {
  await browser.close();
}
