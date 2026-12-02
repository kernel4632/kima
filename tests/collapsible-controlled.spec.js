/* 受控模式回归（Issue #20）：外部 open 是唯一权威。
 *
 * 报告场景：宿主「关闭 / 预览 / 全文」三态，后两种都要求 open=true。点击预览后
 * 父级只是换内容、open 不变，组件却把内部缓存写成 false，而 watch 只认 prop
 * 变化——prop 一直是 true，缓存永久错位，表现为「点一次收起、再点一次才出来」。
 *
 * 这里锁四件事：
 *   1. :open="true" 点击触发钮：aria-expanded / 内容可见性 / 组件内部状态全部不动；
 *   2. :open="false" 点击：不得展开；
 *   3. 没传 open（非受控）点击：正常开合（回归保护）；
 *   4. 受控 + 父级真的改 prop：跟随变化。
 * 另有 popover / menu / split-button / morph-field 的受控实测，以及
 * 自定义元素（light DOM）的受控与非受控两条路径。 */
import { test, expect } from "@playwright/test";

async function open(page) {
  await page.goto("/tests/controlled-fixture.html");
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
  await page.evaluate(() => window.controlled.ready());
}

/* 受控 diagnose：读组件真实渲染态 + 接收到的 update:open 序列。 */
const state = (page, id) =>
  page.evaluate((caseId) => {
    const host = document.getElementById(caseId);
    const trigger = host.querySelector(".kima-collapsible button[aria-expanded]");
    const panel = host.querySelector(".kima-collapsible__content")?.parentElement ?? null;
    const box = panel?.getBoundingClientRect();
    return {
      expanded: trigger?.getAttribute("aria-expanded") ?? null,
      display: panel ? getComputedStyle(panel).display : null,
      height: box ? Math.round(box.height) : null,
      updates: window.vueCase.updates.filter((entry) => entry.id === caseId).map((entry) => entry.value),
    };
  }, id);

/* 按住触发钮、原位释放：报告里的复现手势（按钮有指针捕获，hold 也要走到 click）。 */
async function holdClick(page, selector) {
  const box = await page.locator(selector).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(180);
  await page.mouse.up();
  await page.waitForTimeout(420);
}

test("collapsible 受控 open=true：点击 N 次都不收起", async ({ page }) => {
  await open(page);
  const trigger = "#case-ctl-true .kima-collapsible .kima-button";

  const before = await state(page, "case-ctl-true");
  expect(before.expanded).toBe("true");
  expect(before.display).not.toBe("none");
  expect(before.height).toBeGreaterThan(0);

  for (let round = 1; round <= 3; round += 1) {
    await holdClick(page, trigger);
    const after = await state(page, "case-ctl-true");
    expect(after.expanded, `第 ${round} 次点击后 aria-expanded`).toBe("true");
    expect(after.display, `第 ${round} 次点击后内容 display`).not.toBe("none");
    expect(after.height, `第 ${round} 次点击后内容高度`).toBeGreaterThan(0);
  }

  // 每次点击都只发出「请求关闭」事件，父级 open 不变，内部视觉也不得跟事件走。
  const after = await state(page, "case-ctl-true");
  expect(after.updates).toEqual([false, false, false]);
});

test("collapsible 受控 open=false：点击不得展开", async ({ page }) => {
  await open(page);
  const trigger = "#case-ctl-false .kima-collapsible .kima-button";

  const before = await state(page, "case-ctl-false");
  expect(before.expanded).toBe("false");
  expect(before.display).toBe("none");

  await holdClick(page, trigger);
  const after = await state(page, "case-ctl-false");
  expect(after.expanded).toBe("false");
  expect(after.display).toBe("none");
  expect(after.updates).toEqual([true]);
});

test("collapsible 非受控：键盘与点击照常开合", async ({ page }) => {
  await open(page);
  const trigger = "#case-free .kima-collapsible .kima-button";

  for (let round = 1; round <= 5; round += 1) {
    await page.locator(trigger).focus();
    await page.keyboard.press(round % 2 === 1 ? "Enter" : " ");
    await page.waitForTimeout(420);
    const wanted = round % 2 === 1 ? "true" : "false";
    const after = await state(page, "case-free");
    expect(after.expanded, `第 ${round} 次键盘开合`).toBe(wanted);
    expect(after.display === "none", `第 ${round} 次内容可见性`).toBe(wanted === "false");
  }
});

test("collapsible 受控：父级改 prop 立即跟随", async ({ page }) => {
  await open(page);

  await page.evaluate(() => window.controlled.setVue("ctlTrue", false));
  await page.waitForTimeout(420);
  let current = await state(page, "case-ctl-true");
  expect(current.expanded).toBe("false");
  expect(current.display).toBe("none");

  await page.evaluate(() => window.controlled.setVue("ctlTrue", true));
  await page.waitForTimeout(420);
  current = await state(page, "case-ctl-true");
  expect(current.expanded).toBe("true");
  expect(current.display).not.toBe("none");
});

test("popover 受控：点击只发请求，外部 open 权威", async ({ page }) => {
  await open(page);
  const trigger = "#case-ctl-pop .kima-button";

  await page.locator(trigger).click();
  await page.waitForTimeout(320);
  expect(await page.locator("#case-ctl-pop .kima-popover__popup").count()).toBe(0);

  await page.evaluate(() => window.controlled.setVue("popover", true));
  await page.waitForTimeout(320);
  expect(await page.locator("#case-ctl-pop .kima-popover__popup").count()).toBe(1);

  await page.locator(trigger).click();
  await page.waitForTimeout(320);
  expect(await page.locator("#case-ctl-pop .kima-popover__popup").count()).toBe(1);

  await page.evaluate(() => window.controlled.setVue("popover", false));
  await page.waitForTimeout(420);
  expect(await page.locator("#case-ctl-pop .kima-popover__popup").count()).toBe(0);
});

test("popover 非受控：点击照常开合", async ({ page }) => {
  await open(page);
  const trigger = "#case-free-pop .kima-button";
  for (let round = 1; round <= 3; round += 1) {
    await page.locator(trigger).click();
    await page.waitForTimeout(420);
    expect(await page.locator("#case-free-pop .kima-popover__popup").count(), `第 ${round} 次点击`).toBe(round % 2 === 1 ? 1 : 0);
  }
});

test("menu 受控：点击不篡改外部打开状态", async ({ page }) => {
  await open(page);
  const trigger = "#case-ctl-menu .kima-menu__trigger";

  await page.locator(trigger).click();
  await page.waitForTimeout(320);
  expect(await page.locator("#case-ctl-menu .kima-menu__popup").count()).toBe(0);

  await page.evaluate(() => window.controlled.setVue("menu", true));
  await page.waitForTimeout(420);
  expect(await page.locator("#case-ctl-menu .kima-menu__popup").count()).toBe(1);

  await page.locator(trigger).click();
  await page.waitForTimeout(420);
  expect(await page.locator("#case-ctl-menu .kima-menu__popup").count()).toBe(1);

  await page.evaluate(() => window.controlled.setVue("menu", false));
  await page.waitForTimeout(420);
  expect(await page.locator("#case-ctl-menu .kima-menu__popup").count()).toBe(0);
});

test("split-button 受控：只给 open 也以外部为准", async ({ page }) => {
  await open(page);
  const trigger = "#case-ctl-split .kima-split-button__trail";

  await page.locator(trigger).click();
  await page.waitForTimeout(320);
  expect(await page.locator("#case-ctl-split .kima-split-button__menu").count()).toBe(0);

  await page.evaluate(() => window.controlled.setVue("split", true));
  await page.waitForTimeout(420);
  expect(await page.locator("#case-ctl-split .kima-split-button__menu").count()).toBe(1);

  await page.locator(trigger).click();
  await page.waitForTimeout(320);
  expect(await page.locator("#case-ctl-split .kima-split-button__menu").count()).toBe(1);
});

test("split-button 非受控：点击照常开合", async ({ page }) => {
  await open(page);
  const trigger = "#case-free-split .kima-split-button__trail";
  for (let round = 1; round <= 3; round += 1) {
    await page.locator(trigger).click();
    await page.waitForTimeout(420);
    expect(await page.locator("#case-free-split .kima-split-button__menu").count(), `第 ${round} 次点击`).toBe(round % 2 === 1 ? 1 : 0);
  }
});

test("fab-menu 受控：点击不篡改外部打开状态", async ({ page }) => {
  await open(page);
  const trigger = "#case-ctl-fab .kima-fab-menu__trigger";

  await page.locator(trigger).click();
  await page.waitForTimeout(420);
  expect(await page.locator("#case-ctl-fab .kima-fab-menu__item").count()).toBe(0);
  expect(await page.locator(trigger).getAttribute("aria-expanded")).toBe("false");

  await page.evaluate(() => window.controlled.setVue("fab", true));
  await page.waitForTimeout(420);
  expect(await page.locator("#case-ctl-fab .kima-fab-menu__item").count()).toBe(2);

  await page.locator(trigger).click();
  await page.waitForTimeout(420);
  expect(await page.locator("#case-ctl-fab .kima-fab-menu__item").count()).toBe(2);
});

test("fab-menu 非受控：点击照常开合", async ({ page }) => {
  await open(page);
  const trigger = "#case-free-fab .kima-fab-menu__trigger";
  for (let round = 1; round <= 3; round += 1) {
    await page.locator(trigger).click();
    await page.waitForTimeout(420);
    expect(await page.locator("#case-free-fab .kima-fab-menu__item").count(), `第 ${round} 次点击`).toBe(round % 2 === 1 ? 2 : 0);
  }
});

test("morph-field 受控：点击不收起，父级改 prop 才跟随", async ({ page }) => {
  await open(page);
  const root = "#case-ctl-morph .kima-morph-field";

  expect(await page.locator(root).getAttribute("aria-expanded")).toBe("true");
  await page.locator(root).click({ position: { x: 8, y: 8 } });
  await page.waitForTimeout(320);
  expect(await page.locator(root).getAttribute("aria-expanded")).toBe("true");
  expect(await page.locator(root).getAttribute("class")).toContain("kima-morph-field--active");

  await page.evaluate(() => window.controlled.setVue("morph", false));
  await page.waitForTimeout(420);
  expect(await page.locator(root).getAttribute("aria-expanded")).toBe("false");
  expect(await page.locator(root).getAttribute("class")).not.toContain("kima-morph-field--active");
});

test("select / combobox / dialog 受控：点击只发请求，外部 open 权威", async ({ page }) => {
  await open(page);
  /* select / combobox 的弹层经 Portal 送到 body：按组件根态与全局弹层数判，
   * 不按宿主子树查（那永远查不到）。 */
  const selectState = () =>
    page.evaluate(() => ({
      expanded: document.querySelector("#case-ctl-select .kima-select__trigger")?.getAttribute("aria-expanded"),
      open: document.querySelector("#case-ctl-select .kima-select")?.classList.contains("kima-select--open"),
      popups: document.querySelectorAll(".kima-select__popup").length,
    }));

  // select：父级 false，点触发钮不展开；父级 true 才出来。
  await page.locator("#case-ctl-select .kima-select__trigger").click();
  await page.waitForTimeout(400);
  expect(await selectState()).toEqual({ expanded: "false", open: false, popups: 0 });
  await page.evaluate(() => window.controlled.setVue("select", true));
  await page.waitForTimeout(500);
  expect(await selectState()).toEqual({ expanded: "true", open: true, popups: 1 });
  await page.evaluate(() => window.controlled.setVue("select", false));
  await page.waitForTimeout(500);
  expect(await selectState()).toEqual({ expanded: "false", open: false, popups: 0 });

  // combobox：同一套语义。
  const comboState = () =>
    page.evaluate(() => ({
      expanded: document.querySelector("#case-ctl-combo .kima-combobox__input")?.getAttribute("aria-expanded"),
      open: document.querySelector("#case-ctl-combo .kima-combobox")?.classList.contains("kima-combobox--open"),
      popups: document.querySelectorAll(".kima-combobox__popup").length,
    }));

  await page.locator("#case-ctl-combo .kima-combobox__input").click();
  await page.waitForTimeout(400);
  expect(await comboState()).toEqual({ expanded: "false", open: false, popups: 0 });
  await page.evaluate(() => window.controlled.setVue("combo", true));
  await page.waitForTimeout(500);
  expect(await comboState()).toEqual({ expanded: "true", open: true, popups: 1 });
  await page.evaluate(() => window.controlled.setVue("combo", false));
  await page.waitForTimeout(500);
  expect(await comboState()).toEqual({ expanded: "false", open: false, popups: 0 });

  // dialog：父级 false 时不可见；父级 true 时打开；点关闭钮只发请求。
  expect(await page.locator(".kima-dialog[open]").count()).toBe(0);
  await page.evaluate(() => window.controlled.setVue("dialog", true));
  await page.waitForTimeout(450);
  expect(await page.locator(".kima-dialog[open]").count()).toBe(1);
  await page.locator("#case-ctl-dialog .kima-dialog__close").click();
  await page.waitForTimeout(450);
  expect(await page.locator(".kima-dialog[open]").count(), "父级 open 未变，弹层不得消失").toBe(1);
  await page.evaluate(() => window.controlled.setVue("dialog", false));
  await page.waitForTimeout(450);
  expect(await page.locator(".kima-dialog[open]").count()).toBe(0);
});

test("自定义元素 collapsible：非受控开合，宿主 property 同步", async ({ page }) => {
  await open(page);
  const trigger = "#ce-free .kima-button";
  const read = () =>
    page.evaluate(() => {
      const element = document.getElementById("ce-free");
      const panel = element.querySelector(".kima-collapsible__content").parentElement;
      return {
        open: element.open,
        expanded: element.querySelector("button[aria-expanded]").getAttribute("aria-expanded"),
        display: getComputedStyle(panel).display,
      };
    });

  for (let round = 1; round <= 3; round += 1) {
    await page.locator(trigger).click();
    await page.waitForTimeout(420);
    const current = await read();
    expect(current.open, `第 ${round} 次点击后宿主 property`).toBe(round % 2 === 1);
    expect(current.expanded).toBe(round % 2 === 1 ? "true" : "false");
    expect(current.display === "none").toBe(round % 2 === 0);
  }
});

test("自定义元素 collapsible：外部写 property 生效，交互后 property 与视觉不分叉", async ({ page }) => {
  await open(page);
  const trigger = "#ce-claimed .kima-button";
  const read = () =>
    page.evaluate(() => {
      const element = document.getElementById("ce-claimed");
      const panel = element.querySelector(".kima-collapsible__content").parentElement;
      return {
        open: element.open,
        expanded: element.querySelector("button[aria-expanded]").getAttribute("aria-expanded"),
        display: getComputedStyle(panel).display,
        events: window.controlled.ceUpdates.filter((entry) => entry.id === "ce-claimed").map((entry) => entry.value),
      };
    });

  /* 原生契约（README：`el.open = true` / 移除 attribute）：外部写入立即生效，
   * 组件自己也能继续开合；关键是两者永不分叉——Issue #20 的症状正是
   * 宿主 property 为 true、aria 与视觉却是 false。 */
  await page.evaluate(() => window.controlled.setCe("ce-claimed", "open", true));
  await page.waitForTimeout(420);
  let current = await read();
  expect(current.expanded).toBe("true");
  expect(current.display).not.toBe("none");

  await page.locator(trigger).click();
  await page.waitForTimeout(420);
  current = await read();
  expect(current.open, "宿主 property 与视觉必须同向").toBe(false);
  expect(current.expanded).toBe("false");
  expect(current.display).toBe("none");
  expect(current.events).toEqual([false]);

  await page.locator(trigger).click();
  await page.waitForTimeout(420);
  current = await read();
  expect(current.open).toBe(true);
  expect(current.expanded).toBe("true");
  expect(current.display).not.toBe("none");

  // 外部再关：跟随。
  await page.evaluate(() => window.controlled.setCe("ce-claimed", "open", false));
  await page.waitForTimeout(420);
  current = await read();
  expect(current.expanded).toBe("false");
  expect(current.display).toBe("none");
});
