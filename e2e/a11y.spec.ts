import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { MOCK_API_PORT } from "../playwright.config";
import { API_KEY, startMockApi } from "./mock-api";

let close: () => void;
test.beforeAll(async () => {
  const mock = await startMockApi(MOCK_API_PORT);
  close = () => mock.server.close();
});
test.afterAll(() => close());

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).options({ resultTypes: ["violations"] }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  // Gloves and a phone in one hand: every control is at least 44 x 44 CSS pixels.
  const small = await page.locator("button:visible, input:visible, summary:visible").evaluateAll((els) =>
    els
      .map((e) => ({ name: e.getAttribute("aria-label") || e.textContent || e.getAttribute("name"), box: (e.matches("[type=checkbox]") ? e.closest("label")! : e).getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ name, box }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`),
  );
  expect(small).toEqual([]);
}

async function count(page: Page, ...codes: string[]) {
  const code = page.getByLabel("SKU code");
  for (const c of codes) {
    await code.fill(c);
    await code.press("Enter");
  }
}

test("axe finds nothing and every control is big enough", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await page.goto("/");
  await expectAccessible(page);
  await page.getByLabel("API key").fill(API_KEY);
  await page.getByRole("button", { name: "Save" }).click();
  await count(page, "A12-001", "A12-013", "NOT-THERE");
  await expect(page.getByRole("cell", { name: "not in catalog" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Finish count" }).click();
  await expect(page.locator("#queue .warn")).toHaveCount(2);
  await expectAccessible(page);
});

test("buttons say which code they act on, and the focus is not lost when a row goes away", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await page.goto("/");
  await page.getByLabel("API key").fill(API_KEY);
  await page.getByRole("button", { name: "Save" }).click();
  await count(page, "A12-001", "A12-013", "NOT-THERE");

  await page.getByRole("button", { name: "Remove A12-001" }).press("Enter");
  await expect(page.locator("#scan-status")).toHaveText("A12-001 removed from the count.");
  await expect(page.getByRole("heading", { name: "Current count" })).toBeFocused();

  await page.getByRole("button", { name: "Finish count" }).press("Enter");
  await page.getByRole("button", { name: "Retry A12-013" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Waiting to sync" })).toBeFocused();
  await expect(page.locator("#sync-status")).toHaveText("A12-013 will be sent with the next sync.");
  await page.getByRole("button", { name: "Drop NOT-THERE" }).press("Enter");
  await expect(page.locator("#sync-status")).toHaveText("NOT-THERE dropped.");
  await expect(page.getByRole("heading", { name: "Waiting to sync" })).toBeFocused();
});

test("a button or field that refuses says why", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Finish count" }).click();
  await expect(page.locator("#sync-status")).toHaveText("Nothing counted yet.");
  await count(page, "A12-001");
  await page.getByLabel("Quantity for A12-001").fill("");
  await page.getByLabel("Quantity for A12-001").press("Tab");
  await expect(page.locator("#scan-status")).toHaveText("Quantity for A12-001 must be a whole number, still 1.");
});
