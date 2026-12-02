/* 按下不丢命中区（Issue #14）。
 *
 * 用户实测：矮视口里弹层触发钮与另一个可点元素垂直紧邻，点触发钮下缘 4/4 不开弹层。
 * 根因是 kima-press 的按下缩放在缩小视觉的同时也缩小了命中区（40px 高 × 0.97 →
 * 上下各少 0.6px），指针压在边缘带时 pointerup 的命中测试落到垫底元素，
 * 浏览器随即把 click 重定向到两者的公共祖先。
 *
 * 这条用例锁两件事：
 *   1. 按在边缘带里，pointerup / click 仍然归按钮，弹层打开；
 *   2. 修复没有改变原生拖拽语义——按下后拖出去再松开，不产生 click。 */
import { test, expect } from "@playwright/test";

const FIXTURE = `
  <div id="hit-wrap" style="position:fixed;left:0;right:0;bottom:0;display:flex;flex-direction:column">
    <kima-popover id="hit-pop" label="打开弹层"><p id="hit-body">弹层内容</p></kima-popover>
    <kima-button id="hit-under" variant="tonal">垫底折叠行</kima-button>
  </div>`;

test.use({ viewport: { width: 360, height: 480 } });

async function mount(page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((html) => window.fixture.mount(html), FIXTURE);
  await page.addStyleTag({ content: "#hit-pop .kima-popover { display: block; } #hit-pop .kima-button { width: 100%; }" });
  await expect(page.locator("#hit-pop .kima-button")).toBeVisible();
  // 记录三类事件的归属，判定标准是「谁收到了事件」，不是坐标推算。
  await page.evaluate(() => {
    window.hitLog = [];
    for (const type of ["pointerdown", "pointerup", "click"]) {
      window.addEventListener(type, (event) => {
        const trigger = document.querySelector("#hit-pop .kima-button");
        window.hitLog.push({ type, target: event.target?.id || event.target?.className || event.target?.tagName, inTrigger: Boolean(trigger?.contains(event.target)) });
      }, true);
    }
  });
  return page.evaluate(() => {
    const rect = document.querySelector("#hit-pop .kima-button").getBoundingClientRect();
    const under = document.querySelector("#hit-under .kima-button").getBoundingClientRect();
    return { trigger: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }, under: { top: under.top, bottom: under.bottom } };
  });
}

test("button hit: 下缘按下后 pointerup 仍归属本按钮", async ({ page }) => {
  const geometry = await mount(page);
  // 两个元素必须严格相接：中间有缝的话底下的命中测试本来就打不到垫底元素。
  expect(Math.abs(geometry.trigger.bottom - geometry.under.top)).toBeLessThanOrEqual(0.5);

  const x = (geometry.trigger.left + geometry.trigger.right) / 2;
  const y = geometry.trigger.bottom - 0.5;

  for (let round = 0; round < 5; round += 1) {
    await page.evaluate(() => {
      window.hitLog.length = 0;
      document.getElementById("hit-pop").removeAttribute("open");
    });
    await page.mouse.move(x, y);
    await page.mouse.down();
    // 按压缩放 60ms 内到 0.97：等它缩完，命中最坏的那一刻再松手。
    await page.waitForTimeout(120);
    await page.mouse.up();
    await page.waitForTimeout(150);

    const log = await page.evaluate(() => window.hitLog);
    const up = log.find((entry) => entry.type === "pointerup");
    const click = log.find((entry) => entry.type === "click");
    const down = log.find((entry) => entry.type === "pointerdown");

    expect(down?.inTrigger, `round ${round} pointerdown`).toBe(true);
    expect(up?.inTrigger, `round ${round} pointerup 落在 ${up?.target}`).toBe(true);
    expect(click?.inTrigger, `round ${round} click 落在 ${click?.target}`).toBe(true);
    await expect(page.locator("#hit-pop")).toHaveAttribute("open", "", { timeout: 1000 });
  }
});

test("button hit: 拖出按钮后松开不触发按钮自身", async ({ page }) => {
  const geometry = await mount(page);
  const x = (geometry.trigger.left + geometry.trigger.right) / 2;

  await page.mouse.move(x, geometry.trigger.bottom - 6);
  await page.mouse.down();
  await page.waitForTimeout(80);
  await page.mouse.move(x, geometry.trigger.top - 120, { steps: 8 });
  await page.waitForTimeout(60);
  await page.mouse.up();
  await page.waitForTimeout(150);

  /* 原生按钮拖出后松开也会在公共祖先上派发一个 click（无 kima 的对照实验同样如此），
   * 关键是不能算到按钮头上：按钮自己的 click 不能出现，弹层不能打开。 */
  const log = await page.evaluate(() => window.hitLog);
  expect(log.filter((entry) => entry.type === "click" && entry.inTrigger)).toHaveLength(0);
  await expect(page.locator("#hit-pop")).not.toHaveAttribute("open", "");
});
