const { test, expect } = require("@playwright/test");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const ready = async (page) => {
  await expect(page.locator("#loader")).toBeHidden();
  await expect(page.locator("#stat")).toContainText("frames heard");
};
const errors = [];
test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

test("fresh scenarios, capacity, input release and timing", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.focus("#screen");
  await page.keyboard.down("Space");
  await page.keyboard.press("Tab");
  await page.keyboard.up("Space");
  expect(await page.evaluate(() => keyDown.size)).toBe(0);
  await expect(page.locator("#k0")).not.toHaveClass(/down/);
  await page.click("#run");
  for (const [key, count] of Object.entries({
    empty: 0,
    fpv: 2,
    night: 1,
    bt: 3,
    spoof: 1,
    park: 2,
    approach: 3,
  })) {
    await page.selectOption("#preset", key);
    await ready(page);
    await expect(page.locator("#preset")).toHaveValue(key);
    await expect(page.locator("#capacity")).toContainText(count + "/8");
    expect(await page.evaluate(() => simMs())).toBe(0);
  }
  await page.click("#add");
  for (let i = 0; i < 5; i++) await page.click("[data-add='1']");
  await expect(page.locator("[data-add='2']")).toBeDisabled();
  await page.click("#remove");
  await expect(page.locator("[data-add='2']")).toBeEnabled();
  await page.click("#reset");
  await ready(page);
  await expect(page.locator("#capacity")).toHaveText("3/8");
  await page.click("#run");
  await expect.poll(() => page.evaluate(() => simMs())).toBeGreaterThan(100);
});

test("save, reload and share a custom configuration", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.click("#run");
  await page.selectOption("#preset", "fpv");
  await ready(page);
  await page.click("#advanced summary");
  await page.check("#e-ac");
  await page.click("[data-panel=library]");
  await page.fill("#name", "Test setup");
  await page.click("#save");
  await expect(page.locator("#saved")).toContainText("Test setup");
  await page.reload();
  await ready(page);
  await page.click("[data-panel=library]");
  await page.click("#saved button:text('Load')");
  await ready(page);
  await expect(page.locator("#e-ac")).toBeChecked();
  await expect(page.locator("#capacity")).toHaveText("2/8");
  await page.click("#share");
  const link = await page.locator("#link").inputValue();
  expect(link).toContain("#setup=");
  const other = await page.context().newPage();
  await other.goto(link);
  await ready(other);
  await expect(other.locator("#capacity")).toHaveText("2/8");
  await expect(other.locator("#e-ac")).toBeChecked();
  await other.goto("/#setup=invalid");
  await expect(other.locator("#capacity")).toHaveText("3/8");
});

test("record, replay and export", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.click("#record");
  await expect(page.locator("#duration")).toContainText("1.0 /");
  await page.click("#record");
  await expect(page.locator("#toast")).toContainText("Recording saved");
  await page.reload();
  await ready(page);
  await page.click("#replays");
  await page.click("#saved button:text('Replay')");
  await expect(page.locator("#player")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.getElementById("still").naturalWidth)).toBe(1152);
  await page.locator("#seek").press("Home");
  await page.click("#player [data-close]");
  const file = page.waitForEvent("download");
  await page.click("#shot");
  expect((await file).suggestedFilename()).toMatch(/\.png$/);
});

test("install cache supports disconnected reload", async ({ page, context }) => {
  await page.goto("/");
  await ready(page);
  await expect(page.locator("#offline")).toHaveText("Ready offline");
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await ready(page);
  await expect.poll(() => page.evaluate(() => simMs())).toBeGreaterThan(0);
});

test("standalone starts without a server", async ({ page, context }) => {
  await context.setOffline(true);
  await page.goto(pathToFileURL(path.resolve("dist/drone-watch-v2.0.0.html")).href);
  await ready(page);
  await expect.poll(() => page.evaluate(() => simMs())).toBeGreaterThan(0);
  await page.click("#hardware");
  expect(await page.locator("#parts img").evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
});

test("retry after failed firmware download", async ({ page }) => {
  await page.route("**/simulator.wasm", (route) => route.abort(), { times: 1 });
  await page.goto("/");
  await expect(page.locator("#retry")).toBeVisible();
  await page.click("#retry");
  await ready(page);
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("navigation, tour, settings, presentation and width", async ({ page }) => {
    await page.goto("/");
    await ready(page);
    await page.tap("#guide");
    for (const id of ["preview", "map", "advanced", "console"]) {
      await expect(page.locator("#" + id)).toBeVisible();
      await expect(page.locator("#tour")).toBeVisible();
      await page.tap("#next");
    }
    await page.tap("#hardware");
    await page.tap("[data-part='5']");
    await expect(page.locator("#description")).toContainText("Bluetooth");
    await page.tap("#parts [data-close]");
    await page.tap("#present");
    await page.tap("button[data-pane=field]");
    await expect(page.locator("#field")).toBeVisible();
    await page.tap("#present");
    for (const width of [320, 390, 768, 820, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const pane of ["device", "field", "settings", "console"]) {
        await page.evaluate((n) => pane(n), pane);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          pane + " " + width,
        ).toBeLessThanOrEqual(width);
      }
    }
  });
});
test("help, fullscreen and serial navigation", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.click("#help");
  await page.click("#introClose");
  await page.click("#full");
  await expect(page.locator("#full")).toHaveText("Collapse");
  await page.click("#full");
  await expect(page.locator("#full")).toHaveText("Expand ⤢");
  await page.click("[data-panel=serial]");
  for (const port of await page.locator("[data-t]").all()) {
    await port.click();
    await expect(port).toHaveAttribute("aria-pressed", "true");
  }
  await page.click("#reboot");
  await ready(page);
  await expect(page.locator("#capacity")).toHaveText("3/8");
});

test("fractional milliseconds accumulate and a hidden tab does not advance", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  const result = await page.evaluate(() => {
    const schedule = window.requestAnimationFrame;
    window.requestAnimationFrame = () => 0;
    try {
      const before = simMs();
      last = 1000;
      carry = 0;
      for (let i = 1; i <= 6; i++) frame(1000 + 16.5 * i);
      const elapsed = simMs() - before;
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      frame(1200);
      delete document.hidden;
      return [elapsed, simMs() - before];
    } finally {
      window.requestAnimationFrame = schedule;
    }
  });
  expect(result).toEqual([99, 99]);
});
