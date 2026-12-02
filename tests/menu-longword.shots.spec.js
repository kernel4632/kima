/* 菜单长词截图（Issue #19）：四档组合条目的弹层外观。
 * 用法：pnpm exec playwright test tests/menu-longword.shots.spec.js --config playwright.shots.config.js */
import { expect, test } from "@playwright/test";

const icon = [["path", { d: "M4 12h16", stroke: "currentColor", strokeLinecap: "round", strokeWidth: 1.5, key: "0" }]];
const LONG_ID = "open_this_really_long_identifier_without_spaces_value_here";
const LONG_URL = `https://example.com/${"segment".repeat(24)}/file.json`;

const items = [
  { value: "plain", label: "无图标条目" },
  { value: "full", label: "上传文件", icon, description: "从本地选择", shortcut: "⌘U" },
  { value: "id", label: LONG_ID },
  { value: "mix", label: LONG_ID, icon, description: "带描述的长标识符条目", shortcut: "⌘⇧K" },
  { value: "url", label: LONG_URL, shortcut: "⌘⇧K" },
  { value: "notify", label: "通知", type: "checkbox", icon, checked: true },
  { value: "sub", label: "更多操作", icon, children: [{ value: "deep", label: LONG_URL, shortcut: "⌘C" }, { value: "about", label: "关于" }] },
];

async function mount(page, list) {
  await page.goto("/tests/fixture.html", { waitUntil: "networkidle" });
  await page.evaluate(({ list }) => window.fixture.mount('<kima-menu id="m" label="文件操作"></kima-menu>', { m: { items: list, checked: { notify: true } } }), { list });
  await page.locator("#m .kima-menu__trigger").click();
  await page.waitForTimeout(500);
}

test("菜单长词：四件共存与子菜单外观", async ({ page }) => {
  for (const [name, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, tablet: { width: 768, height: 1024 }, phone: { width: 390, height: 844 } })) {
    await page.setViewportSize(viewport);
    await mount(page, items);
    await page.locator(".kima-menu__popup").screenshot({ path: `shots/menu-longword-${name}.png` });
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, items);
  await page.locator("#m .kima-menu__popup .kima-shell-menu__item").last().hover();
  await page.waitForTimeout(600);
  await expect(page.locator(".kima-shell-menu__popup:not(.kima-menu__popup)")).toHaveCount(1);
  await page.screenshot({ path: "shots/menu-longword-submenu.png", scale: "css" });
});

test("菜单长词：20 项长菜单滚动到底", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const long = Array.from({ length: 20 }, (_, index) => ({ value: `item${index}`, label: `长菜单第 ${index + 1} 项`, description: "滚动测试" }));
  await mount(page, long);
  await page.evaluate(() => {
    const popup = document.querySelector(".kima-menu__popup");
    popup.scrollTop = popup.scrollHeight;
  });
  await page.waitForTimeout(200);
  await page.locator(".kima-menu__popup").screenshot({ path: "shots/menu-longword-scroll-bottom.png" });
});
