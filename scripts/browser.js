import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
  headless: true,
});
const demo = fork("server/demo.js", ["--temporary"]);
try {
  const [url] = await Promise.race([
    once(demo, "message"),
    once(demo, "exit").then(() => {
      throw Error("Demo failed to start");
    }),
  ]);
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const visit = () => page.goto(url);
  await visit();
  await click("Admin demo");
  await page.getByText("Inventory status").waitFor();
  if (process.env.SCREENSHOTS)
    await page.screenshot({ path: "docs/dashboard.png" });
  await click("Review");
  await page.getByText("Approve", { exact: true }).waitFor();
  await click("Close");
  await click("Add equipment");
  await page.getByLabel("Equipment name").fill("Demo microphone");
  const id = "TEST-" + Date.now();
  await page.getByLabel("Asset ID").fill(id);
  await page.getByLabel("Category").fill("constructor");
  await click("Save equipment");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByTitle("Sign out").click();
  await click("Member demo");
  await click("Browse equipment");
  await page.getByText(id).waitFor();
  const row = () => page.getByRole("row").filter({ hasText: id });
  await row().getByText("Request", { exact: true }).click();
  await page.getByLabel("Purpose").fill("Browser verification");
  await click("Request equipment");
  await row().getByText("Requested").waitFor();
  await page.getByTitle("Sign out").click();
  await click("Admin demo");
  await row().first().getByText("Review").click();
  await click("Approve");
  await row().getByText("Return", { exact: true }).waitFor();
  await row().getByText("Return", { exact: true }).click();
  await click("Record return");
  await row().waitFor({ state: "hidden" });
  await click("Equipment");
  await page.getByLabel("Search").fill(id);
  const downloaded = page.waitForEvent("download");
  await click("Export CSV");
  const csv = await readFile(await (await downloaded).path(), "utf8");
  assert.equal(csv.trim().split("\r\n").length, 2);
  assert.ok(csv.includes(id));
  await row().getByTitle("Archive").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Archive" })
    .click();
  await row().waitFor({ state: "hidden" });
  await click("Overview");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("status").waitFor({ state: "hidden" });
  if (process.env.SCREENSHOTS)
    await page.screenshot({ path: "docs/mobile.png", fullPage: true });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Menu");
  await click("History");
  await row().waitFor();
  assert.deepEqual(errors, []);
  console.log("Desktop loan lifecycle and mobile navigation passed.");
} finally {
  if (demo.connected) demo.send("shutdown");
  await browser.close();
}
