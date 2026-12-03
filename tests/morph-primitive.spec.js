/* 形变原语（Issue #21）：一个节点树在两种布局之间连续过渡的通用能力。
 *
 * 验收五件事：
 *   1. 通用性：工具栏 / 卡片 / 搜索三个真实场景用同一套 API，且都是多中间帧。
 *   2. 通道：位移、宽度、高度、显隐各自都在过渡，不是一帧到位。
 *   3. 节点同一性：展开/收起前后同一个 DOM 节点，输入焦点与选区不断。
 *   4. 受控 / 非受控：外部 prop 唯一权威；auto 回调只在非受控时生效。
 *   5. 中断：展开中途反向从当前帧接上；reduced-motion 直接到位。
 */
import { test, expect } from "@playwright/test";

async function boot(page) {
  await page.goto("/tests/morph-primitive.html");
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".kima-morph")].every((node) => node.hasAttribute("data-morph-ready")),
  );
  await page.waitForTimeout(80);
}

/* 中间帧统计：去掉首尾，统计与两端都不同的采样数（>2 就是多帧过渡）。 */
function moving(frames, pick) {
  const values = frames.map(pick);
  const first = values[0];
  const last = values[values.length - 1];
  const middle = values
    .slice(1, -1)
    .filter((value) => Math.abs(value - first) > 0.5 && Math.abs(value - last) > 0.5);
  return { distinct: new Set(values.map((value) => Math.round(value * 10) / 10)).size, middle: middle.length };
}

test("morph 原语: 工具栏紧凑 ↔ 宽松——宽度、高度、显隐三通道同时过渡", async ({ page }) => {
  await boot(page);
  const expand = await page.evaluate(() => window.harness.sample("toolbar", { from: false }));
  const collapse = await page.evaluate(() => window.harness.sample("toolbar", { from: true }));
  console.log("toolbar expand frames", JSON.stringify(expand.map((frame) => ({
    t: frame.t,
    h: frame.root.height,
    label: frame.whenWidth,
    opacity: frame.whenOpacity,
  }))));

  const first = expand[0];
  const last = expand[expand.length - 1];
  // 高度：44 → 56，中间必须有帧。
  expect(last.root.height).toBeGreaterThan(first.root.height + 6);
  expect(moving(expand, (frame) => frame.root.height).middle).toBeGreaterThan(2);
  // 显隐：文字标签宽度从 0 长到实际宽度，中间有帧（不是一帧出现）。
  expect(Number.parseFloat(first.whenWidth)).toBeLessThan(2);
  expect(Number.parseFloat(last.whenWidth)).toBeGreaterThan(20);
  expect(moving(expand, (frame) => Number.parseFloat(frame.whenWidth)).middle).toBeGreaterThan(2);
  // 透明度同样渐变。
  expect(Number.parseFloat(first.whenOpacity)).toBeLessThan(0.5);
  expect(Number.parseFloat(last.whenOpacity)).toBeGreaterThan(0.9);
  expect(moving(expand, (frame) => Number.parseFloat(frame.whenOpacity)).distinct).toBeGreaterThan(3);
  // 收起方向同样不是一帧。
  expect(moving(collapse, (frame) => Number.parseFloat(frame.whenWidth)).middle).toBeGreaterThan(2);
  expect(moving(collapse, (frame) => frame.root.height).middle).toBeGreaterThan(2);
});

test("morph 原语: 卡片摘要 ↔ 详情——正文高度补间、页脚出现", async ({ page }) => {
  await boot(page);
  const expand = await page.evaluate(() => window.harness.sample("card", { from: false }));
  const collapse = await page.evaluate(() => window.harness.sample("card", { from: true }));
  console.log("card expand frames", JSON.stringify(expand.map((frame) => ({
    t: frame.t,
    h: frame.root.height,
    part: frame.part.height,
    foot: frame.when.height,
  }))));

  const first = expand[0];
  const last = expand[expand.length - 1];
  expect(last.root.height).toBeGreaterThan(first.root.height + 20);
  // 高度通道：正文长出来（外壳高度多帧）。
  expect(moving(expand, (frame) => frame.root.height).middle).toBeGreaterThan(2);
  // 显隐通道：页脚从 0 高长出来。
  expect(first.when.height).toBeLessThan(2);
  expect(last.when.height).toBeGreaterThan(8);
  expect(moving(expand, (frame) => frame.when.height).middle).toBeGreaterThan(1);
  // 位移：头部部件不被内容变化带着走。
  expect(Math.abs(last.part.top - first.part.top)).toBeLessThan(1);
  // 收起方向：正文高度补间，不是一帧塌。
  expect(moving(collapse, (frame) => frame.root.height).middle).toBeGreaterThan(2);
  expect(moving(collapse, (frame) => frame.when.height).middle).toBeGreaterThan(1);

  // 位移通道：同一个展开按钮从右上滑到右下，逐帧都在移动。
  const toggleMove = await page.evaluate(async () => {
    const card = document.querySelector("#card .kima-morph");
    const toggle = card.querySelector("[data-morph-toggle]");
    const tops = [toggle.getBoundingClientRect().top];
    window.harness.setCard(false);
    await new Promise((resolve) => setTimeout(resolve, 500));
    tops.push(toggle.getBoundingClientRect().top);
    window.harness.setCard(true);
    for (let index = 0; index < 10; index += 1) {
      await new Promise((resolve) => requestAnimationFrame(() => resolve()));
      tops.push(toggle.getBoundingClientRect().top);
    }
    return tops;
  });
  console.log("card toggle tops", JSON.stringify(toggleMove.map((value) => +value.toFixed(1))));
  const toggleMiddle = toggleMove
    .slice(1, -1)
    .filter((value) => Math.abs(value - toggleMove[0]) > 1 && Math.abs(value - toggleMove[toggleMove.length - 1]) > 1);
  expect(toggleMiddle.length).toBeGreaterThan(1);
  expect(Math.abs(toggleMove[toggleMove.length - 1] - toggleMove[0])).toBeGreaterThan(10);
});

test("morph 原语: 搜索框 ↔ 筛选面板——容器宽度与筛选栏高度同时过渡", async ({ page }) => {
  await boot(page);
  const expand = await page.evaluate(() => window.harness.sample("search", { from: false }));
  const collapse = await page.evaluate(() => window.harness.sample("search", { from: true }));
  console.log("search expand frames", JSON.stringify(expand.map((frame) => ({
    t: frame.t,
    w: frame.part.width,
    h: frame.root.height,
    filters: frame.when.height,
  }))));

  const first = expand[0];
  const last = expand[expand.length - 1];
  // 宽度：320 → 整行。
  expect(last.part.width).toBeGreaterThan(first.part.width + 200);
  expect(moving(expand, (frame) => frame.part.width).middle).toBeGreaterThan(3);
  // 高度：筛选栏长出来。
  expect(first.when.height).toBeLessThan(2);
  expect(last.when.height).toBeGreaterThan(24);
  expect(moving(expand, (frame) => frame.when.height).middle).toBeGreaterThan(1);
  expect(last.root.height).toBeGreaterThan(first.root.height + 24);
  // 收起方向：宽度和筛选栏都多帧回收。
  expect(moving(collapse, (frame) => frame.part.width).middle).toBeGreaterThan(3);
  expect(moving(collapse, (frame) => frame.when.height).middle).toBeGreaterThan(1);
});

test("morph 原语: 节点同一性——输入框焦点、选区、输入法全程不断", async ({ page }) => {
  await boot(page);
  const result = await page.evaluate(async () => {
    const input = document.querySelector("#search .search__input");
    input.focus();
    input.value = "布局过渡";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.setSelectionRange(1, 3);
    window.__morphNode = input;
    const before = { active: document.activeElement === input, selection: [input.selectionStart, input.selectionEnd] };

    window.harness.setSearch(true);
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    const during = {
      same: window.__morphNode === document.querySelector("#search .search__input"),
      active: document.activeElement === input,
      selection: [input.selectionStart, input.selectionEnd],
      value: input.value,
    };
    await new Promise((resolve) => setTimeout(resolve, 460));
    const after = {
      same: window.__morphNode === document.querySelector("#search .search__input"),
      active: document.activeElement === input,
      selection: [input.selectionStart, input.selectionEnd],
      value: input.value,
    };
    return { before, during, after };
  });

  expect(result.before.active).toBe(true);
  expect(result.before.selection).toEqual([1, 3]);
  expect(result.during.same).toBe(true);
  expect(result.during.active).toBe(true);
  expect(result.during.selection).toEqual([1, 3]);
  expect(result.during.value).toBe("布局过渡");
  expect(result.after.same).toBe(true);
  expect(result.after.active).toBe(true);
  expect(result.after.selection).toEqual([1, 3]);
});

test("morph 原语: 受控 / 非受控——外部 prop 唯一权威，auto 只在非受控生效", async ({ page }) => {
  await boot(page);
  const controlled = await page.evaluate(async () => {
    const root = document.querySelector("#toolbar .kima-morph");
    // 受控时点内部 data-morph-toggle 只发 update:expanded，父级不改值就不变。
    root.querySelector("[data-morph-toggle]").click();
    await new Promise((resolve) => setTimeout(resolve, 460));
    return { expanded: root.getAttribute("data-morph-expanded") === "true" };
  });
  expect(controlled.expanded).toBe(false);

  const auto = await page.evaluate(async () => {
    const short = await window.harness.settleAuto("短");
    const long = await window.harness.settleAuto("这一行超过六个字符");
    const empty = await window.harness.settleAuto("");
    return {
      short: short.expanded,
      long: long.expanded,
      empty: empty.expanded,
      longHeight: long.root.height,
    };
  });
  expect(auto.short).toBe(false);
  expect(auto.long).toBe(true);
  expect(auto.empty).toBe(false);
  expect(auto.longHeight).toBeGreaterThan(60);
});

test("morph 原语: 中断——展开中途反向从当前帧接上", async ({ page }) => {
  await boot(page);
  const reverse = await page.evaluate(() => window.harness.sample("card", { from: false, reverseAt: 60 }));
  console.log("card reverse frames", JSON.stringify(reverse.map((frame) => ({
    t: frame.t,
    h: frame.root.height,
  }))));

  const pivot = reverse.findIndex((frame) => !frame.expanded);
  expect(pivot).toBeGreaterThan(2);
  const outgoing = reverse.slice(0, pivot);
  const returning = reverse.slice(pivot);
  // 反向之前向展开方向走，之后回收；不沿原终点跑完。
  expect(outgoing[outgoing.length - 1].root.height).toBeGreaterThan(outgoing[0].root.height + 4);
  expect(returning[returning.length - 1].root.height).toBeLessThan(outgoing[outgoing.length - 1].root.height - 4);
  // 反向处没有回到起点：从当前可见帧接上。
  expect(returning[0].root.height).toBeGreaterThan(reverse[0].root.height + 4);
  expect(moving(returning, (frame) => frame.root.height).middle).toBeGreaterThan(1);
});

test("morph 原语: prefers-reduced-motion 直接到位", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await boot(page);
  const frames = await page.evaluate(() => window.harness.sample("toolbar", { from: false, duration: 140 }));
  const first = frames[0];
  const last = frames[frames.length - 1];
  expect(Math.abs(first.root.height - last.root.height)).toBeLessThan(1);
  expect(Math.abs(Number.parseFloat(first.whenWidth) - Number.parseFloat(last.whenWidth))).toBeLessThan(1);
});

test("morph 原语: 自定义元素形态同样可切换", async ({ page }) => {
  await boot(page);
  const before = await page.evaluate(() => window.harness.readCe());
  const after = await page.evaluate(() => window.harness.clickCeToggle());
  expect(before.expanded).toBe(false);
  expect(after.expanded).toBe(true);
  await page.waitForTimeout(500);
  const settled = await page.evaluate(() => window.harness.readCe());
  expect(settled.whenVisible).toBe("true");
  expect(settled.width).toBeGreaterThan(10);
});
