import { expect, test } from "@playwright/test";
import { PREVIEW_PORT } from "../playwright.config";

const app = `http://127.0.0.1:${PREVIEW_PORT}/`;

test("the built app opens and counts without signal after one visit (#4)", async ({ page, context }) => {
  await page.goto(app);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  // Chromium's own install check: manifest, icons and service worker are all in order.
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  expect(installabilityErrors).toEqual([]);

  await page.getByLabel("SKU code").fill("A12-001");
  await page.getByLabel("SKU code").press("Enter");

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Stock count" })).toBeVisible();
  await expect(page.getByLabel("Quantity for A12-001")).toHaveValue("1");
  await page.getByLabel("SKU code").fill("A12-001");
  await page.getByLabel("SKU code").press("Enter");
  await expect(page.getByLabel("Quantity for A12-001")).toHaveValue("2");

  // API answers carry stock levels and need the key; they must never come from the cache.
  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      for (const req of await (await caches.open(name)).keys()) urls.push(new URL(req.url).pathname);
    }
    return urls;
  });
  expect(cached).toContain("/");
  expect(cached.filter((u) => u.startsWith("/api"))).toEqual([]);
  await context.setOffline(false);
});
