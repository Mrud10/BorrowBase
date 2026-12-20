import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", console.error);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const visit = () => page.goto("http://127.0.0.1:3000");
  await visit();
  await click("Admin demo");
  await page.getByText("Inventory status").waitFor();
  await page.screenshot({ path: "docs/dashboard.png" });
  await click("Review");
  await page.getByText("Approve", { exact: true }).waitFor();
  await click("Close");
  await click("Add equipment");
  await page.getByLabel("Equipment name").fill("Demo microphone");
  const id = "TEST-" + Date.now();
  await page.getByLabel("Asset ID").fill(id);
  await page.getByLabel("Category").fill("Audio");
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
  await row().getByTitle("Archive").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Archive" })
    .click();
  await row().waitFor({ state: "hidden" });
  await click("Overview");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("status").waitFor({ state: "hidden" });
  await page.screenshot({ path: "docs/mobile.png", fullPage: true });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Menu");
  await click("History");
  await row().waitFor();
  console.log("Desktop loan lifecycle and mobile navigation passed.");
} finally {
  await browser.close();
}
