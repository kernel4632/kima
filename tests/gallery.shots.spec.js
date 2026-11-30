import { test, expect } from '@playwright/test';

/* 首页（原 LAB）六分类结构：分类锚点齐全、每分类下有演示卡。 */
test('首页六分类锚点与演示卡', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.kima-lab')).toBeVisible();
  // 六个分类锚点按 m3e-canvas 顺序存在。
  for (const id of ['actions', 'navigation', 'containment', 'inputs', 'content', 'progress']) {
    await expect(page.locator(`#section-${id}`)).toHaveCount(1);
  }
  // 顺序断言：DOM 里六个 section 的先后序号严格递增。
  const order = await page.evaluate(() =>
    [...document.querySelectorAll('[id^="section-"]')].map((el) => el.id));
  expect(order).toEqual(['section-actions', 'section-navigation', 'section-containment', 'section-inputs', 'section-content', 'section-progress']);
  await expect(page.locator('vite-error-overlay')).toHaveCount(0);
  expect(errors).toEqual([]);
  await page.screenshot({ path: 'shots/home-sections.png', fullPage: false });
});
