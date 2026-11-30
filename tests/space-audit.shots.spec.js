// 自动化只验证目视发现的问题不再回归；视觉是否协调仍查看截图。
// 首页重组后：原 playground 场景删除，空间图审改跑首页六分类。
import { test, expect } from '@playwright/test';

// Grok 主题深浅跟随系统（colorScheme 驱动，零 JS 切换）：light 用浏览器级 colorScheme 模拟。
for (const theme of ['dark', 'light']) {
  test(`空间图审回归与局部截图 · ${theme}`, async ({ browser }) => {
    const page = await browser.newPage({ colorScheme: theme, viewport: { width: 1440, height: 900 } });
    await page.goto('/');
    await expect(page.locator('.kima-lab')).toBeVisible();
    await page.mouse.move(0, 0);
    await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
    await page.waitForTimeout(350);

    // 01：六分类齐全且顺序正确。
    const order = await page.evaluate(() => [...document.querySelectorAll('[id^="section-"]')].map((el) => el.id));
    expect(order).toEqual(['section-actions', 'section-navigation', 'section-containment', 'section-inputs', 'section-content', 'section-progress']);

    // 02：滑块官方几何（M3E SliderElement :host 档）——extra-small 总高 44。
    const sliderBox = await page.locator('.kima-slider').first().boundingBox();
    expect(sliderBox.height).toBe(44);

    // 03：FAB 官方几何——medium 档 56×56。
    const fab = await page.locator('.kima-fab').nth(1).boundingBox();
    expect(Math.round(fab.height)).toBe(56);

    // 默认态截图。
    await page.reload();
    await expect(page.locator('.kima-lab')).toBeVisible();
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(350);
    for (const section of ['actions', 'navigation', 'containment', 'inputs', 'content', 'progress']) {
      await page.locator(`#section-${section}`).screenshot({ path: `shots/space-audit/verified-${section}-${theme}.png` });
    }
    await page.screenshot({ path: `shots/space-audit/verified-${theme}.png` });
    await page.close();
  });
}
