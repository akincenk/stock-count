import { expect, test } from "@playwright/test";

test("a counted camera scan buzzes and beeps, a refused one does not, and it can be turned off (#9)", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.log = [];
    w.seen = [];
    navigator.vibrate = () => (w.log.push("buzz"), true);
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      w.log.push("beep");
      return start.apply(this, args);
    };
    w.BarcodeDetector = class {
      static getSupportedFormats = async () => ["code_128"];
      detect = async () => w.seen.splice(0, 1).map((rawValue: string) => ({ rawValue }));
    };
    navigator.mediaDevices.getUserMedia = async () => document.createElement("canvas").captureStream();
    HTMLVideoElement.prototype.play = async () => {};
  });
  await page.goto("/");
  const scan = (code: string) => page.evaluate((c) => (window as any).seen.push(c), code);
  const log = () => page.evaluate(() => (window as any).log as string[]);

  await expect(page.getByLabel("Sound and vibration on scan")).toBeChecked();
  await page.getByRole("button", { name: "Start camera" }).click();
  await scan("A12-001");
  await expect(page.getByLabel("Quantity for A12-001")).toHaveValue("1");
  expect(await log()).toEqual(["buzz", "beep"]);
  await scan("X".repeat(65));
  await expect(page.locator("#scan-status")).toContainText("not counted");
  expect(await log()).toHaveLength(2);

  await page.getByLabel("Sound and vibration on scan").uncheck();
  await scan("A12-005");
  await expect(page.getByLabel("Quantity for A12-005")).toHaveValue("1");
  expect(await log()).toHaveLength(2);
  await page.reload();
  await expect(page.getByLabel("Sound and vibration on scan")).not.toBeChecked();
});
