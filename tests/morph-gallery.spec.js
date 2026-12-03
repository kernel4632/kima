/* Morph 展示卡：13 种场景必须同处一张卡，旧的四张原语卡不再出现。
 * 验收三件事：
 *   1. 结构：一张卡、13 个演示件、全部有实际尺寸；
 *   2. 交互：抽 5 个代表完成一次切换，形变根真的换了状态与尺寸；
 *   3. 布局：1440 / 768 / 390 三档，卡与页面都没有横向滚动，列数 2 / 1 / 1。
 */
import { test, expect } from "@playwright/test";

async function boot(page) {
  await page.goto("/");
  await expect(page.locator(".kima-lab")).toBeVisible();
  const card = page.locator("#demo-morph");
  await expect(card).toHaveCount(1);
  await expect(card.locator(".morph-demo")).toHaveCount(13);
  // 形变根要等测量完成，宽度/高度才是稳定读数。
  await page.waitForFunction(() =>
    [...document.querySelectorAll("#demo-morph .kima-morph")].every((node) =>
      node.hasAttribute("data-morph-ready"),
    ),
  );
  return card;
}

function box(locator) {
  return locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { width: Math.round(rect.width), height: Math.round(rect.height) };
  });
}

test("Morph 展示卡：一张卡装 13 种场景，旧原语卡已删除", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  const card = await boot(page);

  // 13 个场景按顺序在卡里，每个都有根类名与可见尺寸。
  const scenes = card.locator("[data-morph-scene]");
  await expect(scenes).toHaveCount(13);
  const expected = [
    "toolbar",
    "card",
    "search",
    "composer",
    "nav",
    "tags",
    "steps",
    "tablerow",
    "banner",
    "metric",
    "media",
    "settings",
    "attachments",
  ];
  expect(await scenes.evaluateAll((nodes) => nodes.map((node) => node.dataset.morphScene))).toEqual(expected);

  const roots = await scenes.evaluateAll((nodes) =>
    nodes.map((node) => {
      const root = node.querySelector(".morph-demo");
      const rect = root.getBoundingClientRect();
      return { className: root.className, width: Math.round(rect.width), height: Math.round(rect.height) };
    }),
  );
  for (const [index, root] of roots.entries()) {
    expect(root.className, expected[index]).toContain(`morph-demo--${expected[index]}`);
    expect(root.width, expected[index]).toBeGreaterThan(0);
    expect(root.height, expected[index]).toBeGreaterThan(0);
  }

  // 旧临时展示（四张原语卡、morph demo 宿主样式）全部退场。
  await expect(page.locator("#morph-primitive-gallery")).toHaveCount(0);
  await expect(page.locator("#demo-morph-toolbar, #demo-morph-card, #demo-morph-search, #demo-morph-engine")).toHaveCount(0);
  await expect(page.locator(".kima-morph-demo")).toHaveCount(0);

  await expect(page.locator("vite-error-overlay")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Morph 展示卡：五个代表场景逐个切换，尺寸与状态都变", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const card = await boot(page);

  const cases = [
    { key: "toolbar", toggle: '[data-morph-scene="toolbar"] [data-morph-toggle]', axis: "width" },
    { key: "search", toggle: '[data-morph-scene="search"] [data-morph-toggle]', axis: "height" },
    { key: "tablerow", toggle: '[data-morph-scene="tablerow"] .tablerow__summary', axis: "height" },
    { key: "media", toggle: '[data-morph-scene="media"] [data-morph-toggle]', axis: "height" },
    { key: "attachments", toggle: '[data-morph-scene="attachments"] .attach__summary', axis: "height" },
  ];

  for (const item of cases) {
    const morph = card.locator(`[data-morph-scene="${item.key}"] .kima-morph`).first();
    const before = await box(morph);
    await card.locator(item.toggle).first().click();
    await expect(morph).toHaveAttribute("data-morph-expanded", "true");
    await page.waitForTimeout(700);
    const after = await box(morph);
    console.log(item.key, JSON.stringify({ before, after }));
    expect(after[item.axis], item.key).toBeGreaterThan(before[item.axis] + 4);
  }
});

test("Morph 展示卡：1440 / 768 / 390 三档无横向溢出，列数随卡宽收放", async ({ page }) => {
  await boot(page);

  for (const [width, columns] of [
    [1440, 2],
    [768, 1],
    [390, 1],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(300);
    const metrics = await page.evaluate(() => {
      const card = document.querySelector("#demo-morph");
      const grid = card.querySelector(".kima-morph-gallery");
      return {
        card: [card.scrollWidth, card.clientWidth],
        page: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
        columns: getComputedStyle(grid).gridTemplateColumns.split(" ").length,
        grid: getComputedStyle(grid).gridTemplateColumns,
      };
    });
    console.log(width, JSON.stringify(metrics));
    expect(metrics.card[0], `card ${width}`).toBe(metrics.card[1]);
    expect(metrics.page[0], `page ${width}`).toBe(metrics.page[1]);
    expect(metrics.columns, `columns ${width}`).toBe(columns);
  }
});
