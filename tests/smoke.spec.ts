/* 通用冒烟：当前所有组件都能注册、渲染，页面零报错。 */
import { test, expect } from "@playwright/test";

test("all current components register and render without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/tests/smoke-fixture.html");
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
  const missing = await page.evaluate(() => window.smoke.slugs.filter((slug) => !customElements.get(`kima-${slug}`)));
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});
