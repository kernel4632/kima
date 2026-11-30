/* 全库圆角覆盖截图 + 结构验证：深浅两主题各一张首页全览。
 * 用法：KIMA_TEST_PORT=5202 pnpm exec playwright test --config playwright.shots.config.js
 * （必须先 pnpm dev --port 5202 --strictPort） */
import { test, expect } from "@playwright/test";

test("radius coverage: full page, both themes, no ad buttons", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1200 });

  for (const [scheme, path] of [["light", "shots/radius-coverage-light.png"], ["dark", "shots/radius-coverage-dark.png"]]) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/");
    await expect(page.locator(".kima-lab")).toBeVisible();
    /* 等字体/首屏布局稳定，避免截图抓到半渲染的圆角。 */
    await page.waitForTimeout(700);
    await page.screenshot({ path, fullPage: true });
  }

  /* Button 卡里不再有「圆角 12 / 圆角 panel」这类专门展示按钮。 */
  const adButtons = page.locator(".kima-button", { hasText: /圆角\s*(12|panel)/ });
  await expect(adButtons).toHaveCount(0);

  /* 首页演示不该再出现为演示而写死的 radius 传参。 */
  const radiusAttrs = await page.evaluate(() =>
    [...document.querySelectorAll("[radius], [data-kima-radius]")].map((el) =>
      `${el.className || el.tagName}: radius=${el.getAttribute("radius")} data=${el.getAttribute("data-kima-radius")}`));
  expect(radiusAttrs).toEqual([]);

  /* 首页演示不该带任何归一数据属性（不传参 = 零变化）。 */
  const strayData = await page.evaluate(() => document.querySelectorAll("[data-kima-radius]").length);
  expect(strayData).toBe(0);

  /* Button 卡照常展示正常按钮（两行，10 个）。 */
  const buttonCard = page.locator("#section-actions article", { has: page.locator('h3:text-is("Button 按钮")') });
  await expect(buttonCard).toHaveCount(1);
  const buttonCount = await buttonCard.evaluate((el) => el.querySelectorAll(".kima-button").length);
  expect(buttonCount).toBe(10);

  await expect(page.locator("vite-error-overlay")).toHaveCount(0);
  expect(errors).toEqual([]);
});
