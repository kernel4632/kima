/* 菜单子菜单（Reka SubContent）与几何零回归核对：
 *  - 子菜单项是否也吃到行级 user-select（子菜单在弹层内，选择器走 :deep）；
 *  - 四处改动前后的几何（行高/行宽/盒尺寸/字号/内距）逐值比对。
 *
 * 用法：node tests/noselect-geometry.mjs [out.json]
 */
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import http from "node:http";
import { readFile, writeFile } from "node:fs/promises";

const PORT = Number(process.env.KIMA_NOSELECT_PORT || 5402);
const OUT = process.argv[2] || "";

const vite = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
const server = http.createServer(async (req, res) => {
  if (req.url === "/tests/noselect-fixture.html") {
    res.setHeader("content-type", "text/html");
    res.end(await readFile("tests/noselect-fixture.html", "utf8"));
    return;
  }
  vite.middlewares(req, res);
});
await new Promise((resolve) => server.listen(PORT, resolve));

const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
await page.goto(`http://127.0.0.1:${PORT}/tests/noselect-fixture.html`, { waitUntil: "domcontentloaded", timeout: 20000 });
await page.waitForFunction(() => document.documentElement.dataset.ready === "true", null, { timeout: 15000 });
await page.waitForTimeout(700);

const box = (selector) => page.evaluate((sel) => {
  const node = document.querySelector(sel);
  if (!node) return null;
  const rect = node.getBoundingClientRect();
  const style = getComputedStyle(node);
  return {
    w: Math.round(rect.width * 100) / 100,
    h: Math.round(rect.height * 100) / 100,
    padding: style.padding,
    gap: style.columnGap,
    font: `${style.fontSize}/${style.fontWeight}/${style.lineHeight}`,
    radius: style.borderRadius,
    select: style.userSelect,
  };
}, selector);

const out = {};

/* 面包屑：三段（含 current 末项）逐项几何 */
await page.evaluate(() => window.clearSel());
out.breadcrumb = await page.evaluate(() => [...document.querySelectorAll("#bc kima-breadcrumb-item")].map((item) => {
  const btn = item.querySelector(".kima-breadcrumb-item-button");
  const base = item.querySelector(".kima-breadcrumb-item-button__base");
  const overflow = item.querySelector(".kima-breadcrumb-item-button__overflow");
  const r = (node) => {
    const rect = node.getBoundingClientRect();
    return { w: Math.round(rect.width * 100) / 100, h: Math.round(rect.height * 100) / 100 };
  };
  return {
    text: item.textContent.trim(),
    current: item.getAttribute("data-current"),
    role: btn.getAttribute("role"),
    base: r(base),
    overflow: r(overflow),
    padding: getComputedStyle(base).padding,
    font: `${getComputedStyle(base).fontSize}/${getComputedStyle(base).fontWeight}/${getComputedStyle(base).lineHeight}`,
    radius: getComputedStyle(base).borderRadius,
    color: getComputedStyle(base).color,
    baseSelect: getComputedStyle(base).userSelect,
    overflowSelect: getComputedStyle(overflow).userSelect,
  };
}));
out.breadcrumbWidths = await page.evaluate(() => {
  const list = document.querySelector("#bc .kima-breadcrumb__list");
  return { list: Math.round(list.getBoundingClientRect().width * 100) / 100, doc: Math.round(document.documentElement.scrollWidth) };
});

/* 菜单：主项 + 子菜单项 */
await page.evaluate(() => {
  document.getElementById("mn").items = [
    { value: "file", label: "文件", children: [{ value: "save", label: "保存草稿" }, { value: "export", label: "导出为 PDF" }] },
    { value: "new", label: "新建文件" },
  ];
});
await page.waitForTimeout(200);
await page.locator("#mn .kima-menu__trigger").click();
await page.waitForTimeout(520);
out.menu = await page.evaluate(() => [...document.querySelectorAll("#mn .kima-shell-menu__item")].map((node) => {
  const rect = node.getBoundingClientRect();
  const style = getComputedStyle(node);
  return {
    text: node.textContent.trim().slice(0, 6),
    w: Math.round(rect.width * 100) / 100,
    h: Math.round(rect.height * 100) / 100,
    padding: style.padding,
    radius: style.borderRadius,
    font: `${style.fontSize}/${style.fontWeight}`,
    select: style.userSelect,
  };
}));
out.menuPopup = await box("#mn .kima-menu__popup");

await page.locator("#mn .kima-shell-menu__item").first().hover();
await page.waitForTimeout(600);
out.submenu = await page.evaluate(() => {
  const sub = document.querySelector("[data-kima-submenu]");
  if (!sub) return { present: false };
  const insideRoot = document.getElementById("mn").contains(sub);
  return {
    present: true,
    insideRoot,
    inBody: sub.parentElement === document.body || !insideRoot,
    items: [...sub.querySelectorAll(".kima-shell-menu__item")].map((node) => {
      const rect = node.getBoundingClientRect();
      return {
        text: node.textContent.trim(),
        w: Math.round(rect.width * 100) / 100,
        h: Math.round(rect.height * 100) / 100,
        select: getComputedStyle(node).userSelect,
        labelSelect: getComputedStyle(node.firstElementChild || node).userSelect,
      };
    }),
  };
});
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

/* 选择器 / 组合框：选项行几何 */
await page.locator("#sl .kima-select__trigger").click();
await page.waitForTimeout(520);
out.select = await page.evaluate(() => [...document.querySelectorAll(".kima-select__option")].map((node) => {
  const rect = node.getBoundingClientRect();
  const style = getComputedStyle(node);
  return {
    text: node.textContent.trim().slice(0, 6),
    w: Math.round(rect.width * 100) / 100,
    h: Math.round(rect.height * 100) / 100,
    padding: style.padding,
    font: `${style.fontSize}/${style.lineHeight}`,
    select: style.userSelect,
    label: node.querySelector(".kima-select__option-label")?.getBoundingClientRect().height,
    desc: node.querySelector(".kima-select__option-description")?.getBoundingClientRect().height,
  };
}));
/* 空态行：保留可选 */
await page.locator(".kima-select__search").fill("不存在");
await page.waitForTimeout(200);
out.selectEmpty = await box(".kima-select__empty");
await page.locator(".kima-select__search").fill("");
await page.waitForTimeout(150);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

await page.locator("#cb .kima-combobox__input").click();
await page.waitForTimeout(520);
out.combobox = await page.evaluate(() => [...document.querySelectorAll(".kima-combobox__option")].map((node) => {
  const rect = node.getBoundingClientRect();
  const style = getComputedStyle(node);
  return {
    text: node.textContent.trim().slice(0, 6),
    w: Math.round(rect.width * 100) / 100,
    h: Math.round(rect.height * 100) / 100,
    padding: style.padding,
    font: `${style.fontSize}/${style.lineHeight}`,
    select: style.userSelect,
  };
}));
await page.keyboard.press("Escape");

/* 表格行：明确不碰，验证仍是可选（数据表需要复制） */
const json = JSON.stringify(out, null, 2);
console.log(json);
if (OUT) await writeFile(OUT, `${json}\n`);

await browser.close();
server.close();
await vite.close();
