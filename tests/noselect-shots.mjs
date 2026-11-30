/* 独立 dev（5218）上的实拍：四处禁选现场 + 一张选中后无选区的画面。
 * 用法：node tests/noselect-shots.mjs [port]
 */
import { chromium } from "@playwright/test";

const PORT = Number(process.argv[2] || 5218);
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1180, height: 900 }, deviceScaleFactor: 2 });
page.on("pageerror", (error) => console.log("[pageerror]", error.message.slice(0, 160)));

const base = `http://localhost:${PORT}/tests/noselect-fixture.html`;
async function reload() {
  await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForFunction(() => document.documentElement.dataset.ready === "true", null, { timeout: 20000 });
  await page.waitForTimeout(600);
}
await reload();

const results = {};

/* 面包屑：双击当前项后拍图，选区必须为空 */
await page.evaluate(() => window.clearSel());
const crumbCurrent = await page.evaluate(() => {
  const row = document.querySelector("#bc .kima-breadcrumb-item--current .kima-breadcrumb-item-button__base");
  const rect = row.getBoundingClientRect();
  return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
});
await page.mouse.dblclick(crumbCurrent.x, crumbCurrent.y, { delay: 60 });
await page.mouse.move(crumbCurrent.x, crumbCurrent.y);
await page.waitForTimeout(180);
results.breadcrumbAfterDblclick = await page.evaluate(() => document.getSelection().toString());
await page.screenshot({ path: "shots/noselect-breadcrumb.png", clip: { x: 0, y: 0, width: 620, height: 130 } });

/* 菜单：打开 → 冻结弹层 → 双击选项 → 拍图（行必须还在，才谈得上"没选中"） */
await reload();
await page.locator("#mn .kima-menu__trigger").click();
await page.waitForTimeout(520);
const menuRow = await page.evaluate(() => {
  const row = document.querySelector("#mn .kima-shell-menu__item");
  const rect = row.getBoundingClientRect();
  return { x: Math.round(rect.left + 60), y: Math.round(rect.top + rect.height / 2), box: { x: Math.round(rect.left), y: Math.round(rect.top) } };
});
await page.evaluate(() => {
  window.__hold = (event) => { if (event.target.closest?.("#mn .kima-menu__popup")) event.stopPropagation(); };
  for (const type of ["pointerdown", "mousedown", "mouseup", "click", "dblclick"]) document.addEventListener(type, window.__hold, true);
});
await page.mouse.dblclick(menuRow.x, menuRow.y, { delay: 60 });
await page.mouse.move(menuRow.x, menuRow.y);
await page.waitForTimeout(160);
results.menuAfterDblclick = await page.evaluate(() => document.getSelection().toString());
await page.screenshot({ path: "shots/noselect-menu.png", clip: { x: 0, y: Math.max(0, menuRow.box.y - 150), width: 520, height: 330 } });
await page.evaluate(() => {
  for (const type of ["pointerdown", "mousedown", "mouseup", "click", "dblclick"]) document.removeEventListener(type, window.__hold, true);
  delete window.__hold;
});
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

/* 选择器：打开 → 双击选项 → 拍图（冻结弹层不关，才能拍到行还在的画面） */
await reload();
await page.locator("#sl .kima-select__trigger").click();
await page.waitForTimeout(520);
const selRow = await page.evaluate(() => {
  const row = document.querySelector(".kima-select__option");
  const rect = row.getBoundingClientRect();
  return { x: Math.round(rect.left + 40), y: Math.round(rect.top + rect.height / 2), box: { x: Math.round(rect.left), y: Math.round(rect.top) } };
});
await page.evaluate(() => {
  window.__hold = (event) => { if (event.target.closest?.(".kima-select__popup")) event.stopPropagation(); };
  for (const type of ["pointerdown", "mousedown", "mouseup", "click", "dblclick"]) document.addEventListener(type, window.__hold, true);
});
await page.mouse.dblclick(selRow.x, selRow.y, { delay: 60 });
await page.mouse.move(selRow.x, selRow.y);
await page.waitForTimeout(160);
results.selectAfterDblclick = await page.evaluate(() => document.getSelection().toString());
await page.screenshot({ path: "shots/noselect-select.png", clip: { x: 0, y: Math.max(0, selRow.box.y - 120), width: 620, height: 340 } });
await page.evaluate(() => {
  for (const type of ["pointerdown", "mousedown", "mouseup", "click", "dblclick"]) document.removeEventListener(type, window.__hold, true);
  delete window.__hold;
});
await page.keyboard.press("Escape");
await page.waitForTimeout(320);

/* 组合框：同上 */
await reload();
await page.locator("#cb .kima-combobox__input").click();
await page.waitForTimeout(520);
const comboRow = await page.evaluate(() => {
  const row = document.querySelector(".kima-combobox__option");
  const rect = row.getBoundingClientRect();
  return { x: Math.round(rect.left + 30), y: Math.round(rect.top + rect.height / 2), box: { x: Math.round(rect.left), y: Math.round(rect.top) } };
});
await page.evaluate(() => {
  window.__hold = (event) => { if (event.target.closest?.(".kima-combobox__popup")) event.stopPropagation(); };
  for (const type of ["pointerdown", "mousedown", "mouseup", "click", "dblclick"]) document.addEventListener(type, window.__hold, true);
});
await page.mouse.dblclick(comboRow.x, comboRow.y, { delay: 60 });
await page.mouse.move(comboRow.x, comboRow.y);
await page.waitForTimeout(160);
results.comboboxAfterDblclick = await page.evaluate(() => document.getSelection().toString());
await page.screenshot({ path: "shots/noselect-combobox.png", clip: { x: 0, y: Math.max(0, comboRow.box.y - 120), width: 620, height: 330 } });
await page.evaluate(() => {
  for (const type of ["pointerdown", "mousedown", "mouseup", "click", "dblclick"]) document.removeEventListener(type, window.__hold, true);
  delete window.__hold;
});

/* 阳性对照：正文选中一张，证明截图工具与选区机制都在工作 */
await reload();
await page.evaluate(() => window.clearSel());
const prose = await page.evaluate(() => {
  const rect = document.querySelector("#prose").getBoundingClientRect();
  return { x: Math.round(rect.left + 20), y: Math.round(rect.top + rect.height / 2) };
});
await page.mouse.dblclick(prose.x, prose.y, { delay: 60 });
await page.waitForTimeout(140);
results.proseSelection = await page.evaluate(() => document.getSelection().toString());
await page.screenshot({ path: "shots/noselect-prose-control.png", clip: { x: 0, y: Math.max(0, prose.y - 120), width: 700, height: 250 } });

console.log(JSON.stringify(results, null, 2));
await browser.close();

