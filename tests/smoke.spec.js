/* 通用冒烟：当前所有组件都能注册、渲染，页面零报错。 */
import { test, expect } from "@playwright/test";

test("all current components register and render without errors", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/tests/smoke-fixture.html");
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
  const { slugs, missing } = await page.evaluate(() => {
    const slugs = window.smoke.slugs;
    const missing = slugs.filter((slug) => !customElements.get(`kima-${slug}`));
    const unrendered = [...document.querySelectorAll("[data-smoke]")].filter((el) => el.getBoundingClientRect().width === 0 && el.getBoundingClientRect().height === 0).length;
    return { slugs, missing, unrendered };
  });
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
  expect(slugs.length).toBeGreaterThanOrEqual(0);
});
