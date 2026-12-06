import { test, expect } from "@playwright/test";

/* 简写别名 + text 遮罩通道的契约验证（独立 fixture，与 morph-primitive 同路径）：
 * data-morph-text 在引擎启动时展开成 when="expanded" + hidden="text"，
 * 收起时高度归 0 且底部渐隐（--kima-morph-text-fade = 12px），展开时遮罩归零。 */

async function settle(page) {
  await page.goto("/tests/morph-shorthand.html");
  await page.waitForTimeout(600);
}

test("简写 data-morph-text 展开成标准属性并驱动遮罩", async ({ page }) => {
  await settle(page);
  const state = await page.evaluate(() => {
    const box = document.querySelector("#box-text");
    return {
      when: box.getAttribute("data-morph-when"),
      hidden: box.getAttribute("data-morph-hidden"),
      shorthandGone: !box.hasAttribute("data-morph-text"),
      visible: box.getAttribute("data-morph-visible"),
      fade: getComputedStyle(box).getPropertyValue("--kima-morph-text-fade").trim(),
      mask: getComputedStyle(box).maskImage,
      height: Math.round(box.getBoundingClientRect().height),
    };
  });
  expect(state.when).toBe("expanded");
  expect(state.hidden).toBe("text");
  expect(state.shorthandGone).toBe(true);
  expect(state.visible).toBe("false");
  expect(state.fade).toBe("12px");
  /* 高度窗口由宿主两态声明（fixture 里收起态 height:0），遮罩由契约驱动。 */
  expect(state.height).toBeLessThan(4);
  expect(state.mask).toContain("linear-gradient");

  await page.click("[aria-label='切换 text']");
  await page.waitForTimeout(800);
  const open = await page.evaluate(() => {
    const box = document.querySelector("#box-text");
    return {
      visible: box.getAttribute("data-morph-visible"),
      fade: getComputedStyle(box).getPropertyValue("--kima-morph-text-fade").trim(),
      height: Math.round(box.getBoundingClientRect().height),
    };
  });
  expect(open.visible).toBe("true");
  expect(open.fade).toBe("0px");
  /* 展开态 min-height 120 由 fixture 声明；0 ↔ auto 的插值走 interpolate-size。 */
  expect(open.height).toBeGreaterThanOrEqual(116);
});

test("标准写法 when+hidden=text 照常工作（别名不破坏旧契约）", async ({ page }) => {
  await settle(page);
  const state = await page.evaluate(() => ({
    when: document.querySelector("#box-std").getAttribute("data-morph-when"),
    hidden: document.querySelector("#box-std").getAttribute("data-morph-hidden"),
    visible: document.querySelector("#box-std").getAttribute("data-morph-visible"),
    fade: getComputedStyle(document.querySelector("#box-std")).getPropertyValue("--kima-morph-text-fade").trim(),
  }));
  expect(state.when).toBe("expanded");
  expect(state.hidden).toBe("text");
  expect(state.visible).toBe("false");
  expect(state.fade).toBe("12px");

  await page.click("[aria-label='切换标准']");
  await page.waitForTimeout(700);
  const open = await page.evaluate(() => document.querySelector("#box-std").getAttribute("data-morph-visible"));
  expect(open).toBe("true");
});

test("block / fade 简写同样展开", async ({ page }) => {
  await settle(page);
  const state = await page.evaluate(() => ({
    block: {
      when: document.querySelector("#box-block").getAttribute("data-morph-when"),
      hidden: document.querySelector("#box-block").getAttribute("data-morph-hidden"),
    },
    fade: {
      when: document.querySelector("#box-fade").getAttribute("data-morph-when"),
      hidden: document.querySelector("#box-fade").getAttribute("data-morph-hidden"),
    },
  }));
  expect(state.block.when).toBe("expanded");
  expect(state.block.hidden).toBe("block");
  expect(state.fade.when).toBe("expanded");
  expect(state.fade.hidden).toBe("fade");
});
