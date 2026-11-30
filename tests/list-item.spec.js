/* List Item 文字层级回归：主标题与副文本必须在字号、字重、颜色三处同时分档。
 * 用户报告过副文本与主标题同号——这条用例盯的就是它再也不会塌回去。 */
import { test, expect } from "@playwright/test";

test("list-item: 副文本与主标题分档", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() => {
    window.fixture.mount('<kima-list-item id="li" label="通知" supporting="新消息到达时在右下角弹出横幅" />');
  });

  const levels = await page.evaluate(() => {
    const read = (node) => {
      const s = getComputedStyle(node);
      return { size: parseFloat(s.fontSize), weight: parseFloat(s.fontWeight), color: s.color, lineHeight: parseFloat(s.lineHeight) };
    };
    const root = document.querySelector("#li");
    return {
      rootHeight: root.getBoundingClientRect().height,
      headline: read(root.querySelector(".kima-list-item__headline")),
      supporting: read(root.querySelector(".kima-list-item__supporting")),
    };
  });

  // 字号差 ≥ 1px：12 vs 14 是 Grok 官方 hint / chrome 两档。
  expect(levels.headline.size - levels.supporting.size).toBeGreaterThanOrEqual(1);
  // 字重分档：主标题 650、副文本 425。
  expect(levels.headline.weight).toBeGreaterThan(levels.supporting.weight);
  // 颜色分档：副文本不能再是主文字色。
  expect(levels.supporting.color).not.toBe(levels.headline.color);
  // 行高跟字号一起收：副文本 ≤ 主标题。
  expect(levels.supporting.lineHeight).toBeLessThan(levels.headline.lineHeight);
  // 两行结构仍保持官方 72 高（触摸与几何不因文字重排而变）。
  expect(levels.rootHeight).toBeCloseTo(72, 0);
});
