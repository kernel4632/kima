/* 收起首帧回归：状态翻转后，高度补间不能等 rAF 测量起跑时，
 * 内容已经按新布局排版——那会让首帧直接落到（或越过）最终高度，
 * 再从旧高度补间回来，看起来就是「先塌过头，再弹上来」。
 *
 * 覆盖：
 *   - 最小用例（一个高度宿主 + 一个 fade 子块）
 *   - 三个真实演示件零修改（card / tags / settings）
 *   - 展开方向首帧不超前
 *   - 60ms 中断从当前帧接上
 *   - grow="instant"、宽度变化 reflow、reduced-motion 维持原语义
 */
import { test, expect } from "@playwright/test";

async function boot(page) {
  await page.goto("/tests/morph-collapse.html");
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".kima-morph")].every((node) => node.hasAttribute("data-morph-ready")),
  );
  await page.waitForTimeout(120);
}

/* 只取点击之后的逐 rAF 帧；click 那一拍是同步读数，保留在原始数据里核对起点。 */
function rafFrames(result) {
  return result.frames.filter((frame) => frame.phase.startsWith("raf"));
}

function valuesOf(frames) {
  return frames.map((frame) => frame.h);
}

/* 相邻帧的最大跌幅 / 涨幅：一帧塌到底或一帧弹回旧高都会在这里露馅。 */
function steps(values) {
  let maxDrop = 0;
  let maxRise = 0;
  for (let index = 1; index < values.length; index += 1) {
    const delta = values[index - 1] - values[index];
    if (delta > maxDrop) maxDrop = delta;
    if (-delta > maxRise) maxRise = -delta;
  }
  return { maxDrop, maxRise };
}

function print(name, direction, result) {
  const frames = rafFrames(result);
  console.log(
    `${name} ${direction} frames`,
    JSON.stringify(frames.map((frame) => +frame.h.toFixed(1))),
  );
}

/* 收起：首帧接住点击高度，全程不跌破最终值 5px 以上，单帧不塌到底。
 * 弹簧 token 自身有 3% 左右的过冲，允许 ≤5px 的落位回弹；大跳变不允许。 */
function expectCollapse(result, { label }) {
  const before = result.before.h;
  const frames = rafFrames(result);
  const values = valuesOf(frames);
  const final = values[values.length - 1];
  const span = before - final;
  const { maxDrop, maxRise } = steps(values);

  expect(span, `${label} 收起应有高度差`).toBeGreaterThan(20);
  // 首帧仍是点击瞬间的高度；不是新自然高，更不是最终高。
  expect(before - values[0], `${label} 首帧不得先塌`).toBeLessThan(span * 0.35 + 1);
  expect(values[0], `${label} 首帧不得低于最终值 5px 以上`).toBeGreaterThan(final - 5);
  // 全程不越过最终值 5px；pre-fix 的首帧会直接落到最终值附近。
  expect(Math.min(...values), `${label} 不得塌过头`).toBeGreaterThan(final - 5);
  // 最大单帧跌幅远小于总跌幅：不能一帧完成 84% / 97% 的塌缩。
  expect(maxDrop, `${label} 单帧跌幅`).toBeLessThan(span * 0.4);
  // 不允许从最终值附近再弹回旧高（pre-fix 的第二帧会弹回 70%+）。
  expect(maxRise, `${label} 不得弹回旧高`).toBeLessThan(span * 0.4);
  // 收敛：尾段稳定在最终值附近，没有残留动画把高度拉走。
  expect(Math.abs(values[values.length - 1] - values[values.length - 4]), `${label} 尾段收敛`).toBeLessThan(1.5);
}

/* 展开：首帧不能直接长到新自然高，也不能一帧长完；弹簧过冲有上限。 */
function expectExpand(result, { label }) {
  const before = result.before.h;
  const frames = rafFrames(result);
  const values = valuesOf(frames);
  const final = values[values.length - 1];
  const span = final - before;
  const { maxRise } = steps(values);

  expect(span, `${label} 展开应有高度差`).toBeGreaterThan(20);
  expect(values[0], `${label} 首帧不得超前`).toBeLessThan(before + 5);
  expect(maxRise, `${label} 单帧涨幅`).toBeLessThan(span * 0.4);
  expect(Math.max(...values), `${label} 弹簧过冲`).toBeLessThan(final + 8);
  expect(Math.abs(final - values[values.length - 4]), `${label} 尾段收敛`).toBeLessThan(1.5);
}

const demos = ["mini", "card", "tags", "settings"];

for (const name of demos) {
  test(`morph 收起首帧: ${name}——首帧接住点击高度，不塌过头`, async ({ page }) => {
    await boot(page);
    const result = await page.evaluate((demo) => window.harness.sampleCollapse(demo), name);
    print(name, "collapse", result);
    expectCollapse(result, { label: name });
  });

  test(`morph 展开首帧: ${name}——首帧不超前，连续长回`, async ({ page }) => {
    await boot(page);
    const result = await page.evaluate((demo) => window.harness.sampleExpand(demo), name);
    print(name, "expand", result);
    expectExpand(result, { label: name });
  });
}

test("morph 收起首帧: 三个真实演示件零修改——FADE 子块与高度通道同轨", async ({ page }) => {
  await boot(page);
  const card = await page.evaluate(() => window.harness.sampleCollapse("card"));
  const tags = await page.evaluate(() => window.harness.sampleCollapse("tags"));
  const settings = await page.evaluate(() => window.harness.sampleCollapse("settings"));
  print("card", "collapse", card);
  print("tags", "collapse", tags);
  print("settings", "collapse", settings);

  for (const [name, result] of [["card", card], ["tags", tags], ["settings", settings]]) {
    expectCollapse(result, { label: name });
  }

  // card / tags 的显隐子块在收起帧里和高度宿主同轨：子块高度不是一帧归零。
  const cardFrames = rafFrames(card);
  expect(cardFrames[0].body, "card 高度宿主首帧仍是旧高").toBeGreaterThan(140);
  expect(cardFrames[1].heightAnimations, "card 第二帧已有高度补间").toBeGreaterThan(0);
  const tagsFrames = rafFrames(tags);
  expect(tagsFrames[0].body, "tags 高度宿主首帧仍是旧高").toBeGreaterThan(70);
  expect(tagsFrames[1].heightAnimations, "tags 第二帧已有高度补间").toBeGreaterThan(0);
});

test("morph 收起首帧: 60ms 中断——从当前帧接上，不跳回起点", async ({ page }) => {
  await boot(page);
  const frames = await page.evaluate(() => window.harness.sampleReverse("mini", 60, 40));
  console.log("mini reverse frames", JSON.stringify(frames.map((frame) => ({ p: frame.phase, h: +frame.h.toFixed(1) }))));

  const pivot = frames.findIndex((frame) => frame.phase === "reverse");
  expect(pivot, "反向后应继续采样").toBeGreaterThan(2);
  const initial = frames[0].h;
  const beforeReverse = frames[pivot - 1].h;
  const afterReverse = frames[pivot + 1].h;
  const final = frames[frames.length - 1].h;

  // 反向之前确实在向展开方向走。
  expect(beforeReverse, "反向前应已长高").toBeGreaterThan(initial + 10);
  // 反向后的下一帧从当前帧往下走，不是从终点跑完，也不是瞬间拍回起点。
  expect(afterReverse, "反向帧应开始回落").toBeLessThan(beforeReverse - 0.5);
  expect(afterReverse, "反向帧不得跳回起点").toBeGreaterThan(initial + 4);
  expect(beforeReverse - afterReverse, "反向单帧跌幅").toBeLessThan((beforeReverse - initial) * 0.6);
  // 最终仍落在收起态。
  expect(Math.abs(final - initial)).toBeLessThan(1.5);
});

test("morph 收起首帧: grow=instant 状态翻转仍是一步到位", async ({ page }) => {
  await boot(page);
  const result = await page.evaluate(() => window.harness.sampleExpand("instant", 16));
  const frames = rafFrames(result);
  console.log("instant expand frames", JSON.stringify(frames.map((frame) => ({ h: frame.h, a: frame.heightAnimations, i: frame.inlineHeight }))));

  const before = result.before.h;
  const final = frames[frames.length - 1].h;
  expect(final, "instant 应长到新高度").toBeGreaterThan(before + 10);
  // 没有任何高度补间，也不残留钉高内联样式。
  expect(frames.every((frame) => frame.heightAnimations === 0), "instant 不应起补间").toBe(true);
  expect(frames[frames.length - 1].inlineHeight, "结束时应还原内联高度").toBe("");
  // 变化只发生在一个采样步里（旧高 → 新高），不是逐帧补间。
  const distinct = new Set(frames.map((frame) => Math.round(frame.h)));
  expect(distinct.size, "instant 只有旧高/新高两档").toBeLessThanOrEqual(2);
});

test("morph 收起首帧: 宽度变化时仍放弃高度补间", async ({ page }) => {
  await boot(page);
  const result = await page.evaluate(() => window.harness.sampleExpand("reflow", 24));
  const frames = rafFrames(result);
  console.log("reflow expand frames", JSON.stringify(frames.map((frame) => ({ w: frame.w, h: frame.h, a: frame.heightAnimations }))));

  const before = result.before;
  const final = frames[frames.length - 1];
  expect(final.bodyWidth, "内容容器应换宽").toBeGreaterThan(before.bodyWidth + 100);
  // 高度可以随换行阶跃，但不能走 WAAPI 高度补间。
  expect(frames.every((frame) => frame.heightAnimations === 0), "reflow 不应起高度补间").toBe(true);
  expect(final.inlineHeight, "reflow 结束时应还原内联高度").toBe("");
});

test("morph 收起首帧: prefers-reduced-motion 仍直接到位", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await boot(page);
  const result = await page.evaluate(() => window.harness.sampleCollapse("mini"));
  const frames = rafFrames(result);
  const values = valuesOf(frames);
  const final = values[values.length - 1];
  console.log("reduced collapse frames", JSON.stringify(values.map((value) => +value.toFixed(1))));

  // 状态翻转一拍落位：首个 rAF 就是收起后的高度。
  expect(Math.abs(values[0] - final), "reduced-motion 首个 rAF 应已到位").toBeLessThan(1.5);
  expect(frames.every((frame) => frame.heightAnimations === 0), "reduced-motion 不应起补间").toBe(true);
});
