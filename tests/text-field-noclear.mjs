/* text-field 删除清除钮的实测：清除钮数=0、输入后仍为 0、左右内距对称、双主题截图。
 * 组件是 light DOM（shadowRoot: false），内部节点直接在宿主元素里查。
 * 用法：先 `pnpm dev --port 5201`，再 `node tests/text-field-noclear.mjs 5201`。
 */
import { chromium } from "@playwright/test";

const port = process.argv[2] || "5201";
const origin = `http://localhost:${port}`;
const browser = await chromium.launch({ channel: "msedge", headless: true });
const report = { fixture: {}, gallery: {} };

const CLEAR_LABEL = "清除内容";

for (const scheme of ["light", "dark"]) {
  const page = await browser.newPage({ viewport: { width: 900, height: 620 }, deviceScaleFactor: 2 });
  await page.emulateMedia({ colorScheme: scheme });
  await page.goto(`${origin}/tests/text-field-noclear.html`, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForFunction(() => document.querySelector("kima-text-field")?.querySelector("input"));
  await page.waitForTimeout(400);

  report.fixture[scheme] = await page.evaluate(async (label) => {
    const hosts = [...document.querySelectorAll("kima-text-field")];
    const countClear = () =>
      hosts.reduce(
        (n, host) =>
          n +
          // 旧的清除钮类名一个都不许剩，aria-label 也不许剩。
          host.querySelectorAll('[class*="clear"], button[aria-label="' + label + '"]').length,
        0,
      );

    const clearBeforeInput = countClear();

    // 逐个输入文字（走真实 input 事件），再数一次。
    for (const host of hosts) {
      const input = host.querySelector("input");
      if (!input) continue;
      input.focus();
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.value = "输入的文字";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const probe = (host) => {
      const control = host.querySelector(".kima-text-field__control");
      const input = host.querySelector("input");
      const c = control.getBoundingClientRect();
      const i = input.getBoundingClientRect();
      const style = getComputedStyle(input);
      // input 铺满 control：左右收边 = 输入框相对 control 的偏移 + 自身内距，两边应相等。
      const left = i.left - c.left + parseFloat(style.paddingLeft);
      const right = c.right - i.right + parseFloat(style.paddingRight);
      return {
        id: host.id,
        type: input.getAttribute("type"),
        buttons: host.querySelectorAll("button").length,
        paddingLeft: style.paddingLeft,
        paddingRight: style.paddingRight,
        leftInset: Math.round(left * 100) / 100,
        rightInset: Math.round(right * 100) / 100,
        symmetric: Math.abs(left - right) < 0.5,
      };
    };

    return {
      clearBeforeInput,
      clearAfterInput: countClear(),
      fields: hosts.map(probe),
    };
  }, CLEAR_LABEL);

  await page.screenshot({ path: `shots/text-field-noclear-${scheme}.png`, fullPage: true });
  await page.close();
}

// 文档站演示卡：演示不再声明可清除，卡里没有清除钮、普通文本框左右对称。
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${origin}/`, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForFunction(() => document.querySelector("#section-inputs .kima-text-field input"));
  await page.waitForTimeout(500);

  report.gallery = await page.evaluate((label) => {
    const card = [...document.querySelectorAll("article.kima-gallery__demo")].find((a) =>
      a.querySelector(".kima-gallery__name")?.textContent.includes("TextField"),
    );
    if (!card) return { card: false };
    const fields = [...card.querySelectorAll(".kima-text-field")].map((host) => {
      const control = host.querySelector(".kima-text-field__control");
      const input = host.querySelector("input");
      const c = control.getBoundingClientRect();
      const i = input.getBoundingClientRect();
      const style = getComputedStyle(input);
      const left = i.left - c.left + parseFloat(style.paddingLeft);
      const right = c.right - i.right + parseFloat(style.paddingRight);
      return {
        type: input.getAttribute("type"),
        clearButtons: [...host.querySelectorAll("button")].filter((b) => b.getAttribute("aria-label") === label).length,
        buttons: host.querySelectorAll("button").length,
        leftInset: Math.round(left * 100) / 100,
        rightInset: Math.round(right * 100) / 100,
        symmetric: Math.abs(left - right) < 0.5,
      };
    });
    return {
      card: true,
      totalClearNodes:
        card.querySelectorAll(`button[aria-label="${label}"], [class*="clear"]`).length,
      fields,
    };
  }, CLEAR_LABEL);
  report.gallery.errors = errors;

  await page.evaluate(() => {
    const card = [...document.querySelectorAll("article.kima-gallery__demo")].find((a) =>
      a.querySelector(".kima-gallery__name")?.textContent.includes("TextField"),
    );
    card?.scrollIntoView({ block: "center" });
  });
  await page.waitForTimeout(400);
  const cardShot = await page.$("article.kima-gallery__demo:has-text('TextField')");
  await cardShot?.screenshot({ path: "shots/text-field-noclear-gallery.png" });
  await page.close();
}

console.log(JSON.stringify(report, null, 2));
await browser.close();
