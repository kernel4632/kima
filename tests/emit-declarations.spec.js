/* 事件声明回归：table 列宽拖拽与 morph-field 开合，Vue 形态 + 自定义元素形态。
 *
 * 盯三件事：
 *   1. 拖拽列宽 / 开合 morph 时不出现「emitted event … but it is neither declared」警告；
 *   2. 列宽真的变了，column-resize 载荷是 { key, width }；
 *   3. morph 的 update:open / change 载荷是布尔值，且双形态都能被宿主收到。
 *
 * 警告只可能在 Vue 形态出现：defineCustomElement 会把 CE 的 emit 接管成
 * CustomEvent 派发，不走 Vue 的 emits 校验。但载荷契约两种形态都要对。
 */
import { test, expect } from "@playwright/test";

test("emit declarations: 列宽与开合事件不再触发 Vue 警告", async ({ page }) => {
  const warnings = [];
  page.on("console", (message) => {
    if (message.type() === "warning") warnings.push(message.text());
  });
  await page.goto("/tests/emit-declarations.html");
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
  await page.evaluate(() => window.harness.ready());

  // --- table：两种形态各拖 3 次，每次都必须真的变宽 ---
  const drags = [];
  for (const side of ["vue", "ce"]) {
    for (let round = 1; round <= 3; round += 1) {
      const delta = 20 + round * 5;
      const widths = await page.evaluate(({ side, delta }) => window.harness.drag(side, 0, delta), { side, delta });
      drags.push({ side, round, delta, ...widths });
    }
  }
  for (const drag of drags) {
    expect(drag.after, `${drag.side} 第 ${drag.round} 次拖拽要改列宽`).toBeGreaterThan(drag.before);
  }

  // --- morph-field：两种形态各开合 3 次 ---
  const morphStates = [];
  for (const side of ["vue", "ce"]) {
    for (let round = 1; round <= 3; round += 1) {
      morphStates.push({ side, round, active: await page.evaluate((side) => window.harness.toggleMorph(side), side) });
    }
  }
  // 初始都是展开（open / 受控 open=true），奇数次点完应收起。
  expect(morphStates.filter((state) => state.side === "vue").map((state) => state.active)).toEqual([false, true, false]);
  expect(morphStates.filter((state) => state.side === "ce").map((state) => state.active)).toEqual([false, true, false]);

  const events = await page.evaluate(() => window.harness.events);
  const resizeEvents = events.filter((event) => event.type === "column-resize");
  expect(resizeEvents).toHaveLength(6);
  for (const event of resizeEvents) {
    expect(Object.keys(event).sort()).toEqual(["form", "key", "type", "width"]);
    expect(event.key).toBe("name");
    expect(Number.isFinite(event.width)).toBe(true);
  }

  const morphEvents = events.filter((event) => event.type === "change");
  expect(morphEvents.length).toBeGreaterThanOrEqual(6);
  for (const event of morphEvents) expect(typeof event.value).toBe("boolean");

  // 修前这里会累积 3 条 column-resize 警告；模板里的字符串检查比 console 监听更可靠。
  const vueWarnings = await page.evaluate(() =>
    window.harness.warnings.filter((line) => line.includes("column-resize") || line.includes('emitted event "change"')),
  );
  expect(vueWarnings).toEqual([]);
  expect(warnings.filter((line) => line.includes("neither declared"))).toEqual([]);
});
