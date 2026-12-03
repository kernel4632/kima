/* 高度钉帧回归（Issue：内容增删时 data-morph-height 首帧先落到新高度）。
 *
 * 复现页 tests/morph-pin.html 不手动调用 measure()，完全交给原语的观察链：
 *   - add/remove：内容在原位增删，data-morph-height 的首帧必须是旧高度；
 *   - instant：显式 grow="instant" 仍是一帧到位；
 *   - block：展开态内容增删、0 ↔ auto 显隐都不能跳帧。
 * 演示页 tests/morph-demos.html 直接挂载真实演示件，不改它们一行源码。
 */
import { test, expect } from "@playwright/test";

async function boot(page, path) {
  await page.goto(path);
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".kima-morph")].every((node) => node.hasAttribute("data-morph-ready")),
  );
  await page.waitForTimeout(120);
}

function middleFrames(values) {
  const first = values[0];
  const last = values[values.length - 1];
  return values
    .slice(1, -1)
    .filter((value) => Math.abs(value - first) > 0.5 && Math.abs(value - last) > 0.5);
}

test("morph 高度钉帧: data-morph-height 内容增删——首帧旧高、连续补间", async ({ page }) => {
  await boot(page, "/tests/morph-pin.html");
  const add = await page.evaluate(() => window.harness.sampleHeight(3, 6));
  console.log("height add frames", JSON.stringify(add.slice(0, 10).map(({ phase, h, root, anim }) => ({ phase, h, root, anim }))));
  const addValues = add.map((frame) => frame.h);
  // 3 行 → 6 行：首帧仍是旧的 72，不是新的 144。
  expect(addValues[0]).toBeLessThan(80);
  expect(addValues[addValues.length - 1]).toBeGreaterThan(136);
  expect(middleFrames(addValues).length).toBeGreaterThan(3);

  const remove = await page.evaluate(() => window.harness.sampleHeight(6, 3));
  console.log("height remove frames", JSON.stringify(remove.slice(0, 10).map(({ phase, h, root, anim }) => ({ phase, h, root, anim }))));
  const removeValues = remove.map((frame) => frame.h);
  // 6 行 → 3 行：首帧仍是旧的 144，不是新的 72。
  expect(removeValues[0]).toBeGreaterThan(136);
  expect(removeValues[removeValues.length - 1]).toBeLessThan(80);
  expect(middleFrames(removeValues).length).toBeGreaterThan(3);
});

test("morph 高度钉帧: grow=instant 仍然一帧到位", async ({ page }) => {
  await boot(page, "/tests/morph-pin.html");
  const frames = await page.evaluate(() => window.harness.sampleInstant(3, 6));
  const values = frames.map((frame) => frame.h);
  expect(values[0]).toBeGreaterThan(136);
  expect(Math.max(...values) - Math.min(...values)).toBeLessThan(1);
  expect(frames.every((frame) => frame.anim === 0)).toBe(true);
});

test("morph 高度钉帧: block 通道——可见内容增删也连续", async ({ page }) => {
  await boot(page, "/tests/morph-pin.html");
  const frames = await page.evaluate(() => window.harness.sampleBlock(2, 5));
  console.log("block content frames", JSON.stringify(frames.slice(0, 10).map(({ phase, h, anim }) => ({ phase, h, anim }))));
  const values = frames.map((frame) => frame.h);
  expect(values[0]).toBeLessThan(56);
  expect(values[values.length - 1]).toBeGreaterThan(112);
  expect(middleFrames(values).length).toBeGreaterThan(3);

  // 0 ↔ auto 本身也还是连续过渡，首帧不会直接是新高度。
  const expand = await page.evaluate(() => window.harness.sampleBlockToggle(true));
  const expandValues = expand.map((frame) => frame.h);
  expect(expandValues[0]).toBeLessThan(2);
  expect(expandValues[expandValues.length - 1]).toBeGreaterThan(112);
  expect(middleFrames(expandValues).length).toBeGreaterThan(3);

  const collapse = await page.evaluate(() => window.harness.sampleBlockToggle(false));
  const collapseValues = collapse.map((frame) => frame.h);
  expect(collapseValues[0]).toBeGreaterThan(112);
  expect(collapseValues[collapseValues.length - 1]).toBeLessThan(2);
  expect(middleFrames(collapseValues).length).toBeGreaterThan(3);
});

test("morph 高度钉帧: prefers-reduced-motion 仍然直接到位", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await boot(page, "/tests/morph-pin.html");
  const frames = await page.evaluate(() => window.harness.sampleHeight(3, 6));
  const values = frames.map((frame) => frame.h);
  expect(values[0]).toBeGreaterThan(136);
  expect(Math.max(...values) - Math.min(...values)).toBeLessThan(1);
  expect(frames.every((frame) => frame.anim === 0)).toBe(true);
});

test("morph 高度钉帧: 演示件不改源码——settings / tablerow / attachments", async ({ page }) => {
  await boot(page, "/tests/morph-demos.html");

  const settings = await page.evaluate(() => window.harness.sampleSettingsExpand());
  const tablerow = await page.evaluate(() => window.harness.sampleTablerowExpand());
  const attachExpand = await page.evaluate(() => window.harness.sampleAttachmentsExpand());
  console.log("demo expand first/last", JSON.stringify({
    settings: [settings[0], settings[settings.length - 1]],
    tablerow: [tablerow[0], tablerow[tablerow.length - 1]],
    attachments: [attachExpand[0], attachExpand[attachExpand.length - 1]],
  }));

  for (const frames of [settings, tablerow, attachExpand]) {
    expect(frames[0]).toBeLessThan(2);
    expect(frames[frames.length - 1]).toBeGreaterThan(150);
    expect(middleFrames(frames).length).toBeGreaterThan(3);
  }

  await page.evaluate(() => window.harness.settleAttachmentsExpanded());
  const add = await page.evaluate(() => window.harness.sampleAttachmentsAdd());
  console.log("attachments add frames", JSON.stringify(add.slice(0, 10).map((value) => +value.toFixed(1))));
  expect(add[0]).toBeLessThan(216);
  expect(add[add.length - 1]).toBeGreaterThan(252);
  expect(middleFrames(add).length).toBeGreaterThan(2);

  const remove = await page.evaluate(() => window.harness.sampleAttachmentsRemove());
  console.log("attachments remove frames", JSON.stringify(remove.slice(0, 10).map((value) => +value.toFixed(1))));
  expect(remove[0]).toBeGreaterThan(252);
  expect(remove[remove.length - 1]).toBeLessThan(216);
  expect(middleFrames(remove).length).toBeGreaterThan(2);
});
