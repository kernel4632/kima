/* user-select 的继承与 opt-in 语义核对：
 *  - 行上 none 能继承给标签/图标/描述；
 *  - 行内子元素写 user-select: text 能反选回来（"弹层里嵌可复制内容"的逃生口）；
 *  - 三处空态 / 状态文案保持可选（解释性文本，不被误伤）。
 *
 * 用法：node tests/noselect-optin.mjs [out.json]
 */
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import http from "node:http";
import { readFile, writeFile } from "node:fs/promises";

const PORT = Number(process.env.KIMA_NOSELECT_PORT || 5403);
const OUT = process.argv[2] || "";

const vite = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
const server = http.createServer(async (req, res) => {
  if (req.url === "/tests/noselect-fixture.html" || req.url === "/tests/fixture.html") {
    res.setHeader("content-type", "text/html");
    res.end(await readFile(`tests/${req.url === "/tests/fixture.html" ? "fixture" : "noselect-fixture"}.html`, "utf8"));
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

const out = {};

/* 一、继承链：行 none → 标签 / 描述 / 图标 none */
await page.locator("#mn .kima-menu__trigger").click();
await page.waitForTimeout(520);
out.menuInheritance = await page.evaluate(() => {
  /* 取带描述的那一行（第 2 条），验证描述也随行继承。 */
  const row = [...document.querySelectorAll("#mn .kima-shell-menu__item")].find((node) => node.querySelector("small"));
  const label = row.querySelector(".kima-shell-menu__copy > span");
  const desc = row.querySelector("small");
  return {
    row: getComputedStyle(row).userSelect,
    label: getComputedStyle(label).userSelect,
    description: desc ? getComputedStyle(desc).userSelect : null,
    popup: getComputedStyle(document.querySelector("#mn .kima-menu__popup")).userSelect,
    rowText: row.textContent.trim().slice(0, 10),
  };
});

/* 二、opt-in：行里插一个可复制块，同一串手势必须能选中它 */
await page.evaluate(() => {
  const row = [...document.querySelectorAll("#mn .kima-shell-menu__item")].find((node) => node.querySelector("small"));
  const node = document.createElement("span");
  node.className = "opt-in-probe";
  node.textContent = "可复制说明";
  node.style.userSelect = "text";
  row.append(node);
});
await page.waitForTimeout(80);
out.optIn = await page.evaluate(() => {
  const node = document.querySelector("#mn .opt-in-probe");
  return { text: node.textContent, userSelect: getComputedStyle(node).userSelect, parent: getComputedStyle(node.parentElement).userSelect };
});
const optInPoint = await page.evaluate(() => {
  const range = document.createRange();
  const node = document.querySelector("#mn .opt-in-probe").firstChild;
  range.setStart(node, 0);
  range.setEnd(node, 1);
  const rect = range.getClientRects()[0];
  return { x: Math.round(rect.left + 2), y: Math.round(rect.top + rect.height / 2) };
});
await page.evaluate(() => window.clearSel());
await page.mouse.dblclick(optInPoint.x, optInPoint.y, { delay: 60 });
out.optInDblclick = await page.evaluate(() => {
  const sel = document.getSelection();
  return { text: sel.toString(), anchor: sel.anchorNode?.nodeType === 3 ? `#text:${sel.anchorNode.data.slice(0, 8)}` : sel.anchorNode?.nodeName ?? null };
});
await page.evaluate(() => window.clearSel());
await page.mouse.move(optInPoint.x, optInPoint.y);
await page.mouse.down();
/* 只拖 6px、且不越出探针本身：证明拖选手势也能把那块字选出来。 */
await page.mouse.move(optInPoint.x + 6, optInPoint.y, { steps: 2 });
out.optInDrag = await page.evaluate(() => {
  const sel = document.getSelection();
  return { text: sel.toString(), anchor: sel.anchorNode?.nodeType === 3 ? `#text:${sel.anchorNode.data.slice(0, 8)}` : sel.anchorNode?.nodeName ?? null };
});
await page.mouse.up();
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

/* 三、空态 / 状态文案：保持可选（解释性文本） */
await page.locator("#mn .kima-menu__trigger").click();
await page.waitForTimeout(520);
await page.locator(".kima-menu__search").fill("zzz");
await page.waitForTimeout(200);
out.menuEmpty = await page.evaluate(() => {
  const node = document.querySelector("#mn .kima-menu__popup [role='status']");
  return node ? { text: node.textContent.trim(), userSelect: getComputedStyle(node).userSelect } : null;
});
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

await page.locator("#sl .kima-select__trigger").click();
await page.waitForTimeout(520);
await page.locator(".kima-select__search").fill("zzz");
await page.waitForTimeout(200);
out.selectEmpty = await page.evaluate(() => {
  const node = document.querySelector(".kima-select__empty");
  return { text: node.textContent.trim(), userSelect: getComputedStyle(node).userSelect };
});
await page.locator(".kima-select__search").fill("");
await page.waitForTimeout(150);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

await page.locator("#cb .kima-combobox__input").click();
await page.waitForTimeout(520);
await page.locator("#cb .kima-combobox__input").fill("zzz");
await page.waitForTimeout(220);
out.comboboxEmpty = await page.evaluate(() => {
  const node = document.querySelector(".kima-combobox__empty");
  return { text: node.textContent.trim(), userSelect: getComputedStyle(node).userSelect };
});
await page.keyboard.press("Escape");

/* 四、表格行：明确不碰，仍是可选（数据表需要复制）——用真实表格组件核对 */
await page.goto(`http://127.0.0.1:${PORT}/tests/fixture.html`, { waitUntil: "domcontentloaded", timeout: 20000 });
await page.waitForFunction(() => document.documentElement.dataset.ready === "true", null, { timeout: 15000 });
await page.evaluate(async () => {
  await window.fixture.mount(`
    <kima-table id="tb" selectable>
      <div slot="empty">空</div>
    </kima-table>
  `, {
    tb: {
      rows: [{ id: "a", name: "Alice", city: "Shanghai" }],
      columns: [{ key: "name", label: "Name" }, { key: "city", label: "City" }],
    },
  });
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
});
await page.waitForTimeout(300);
out.tableRow = await page.evaluate(() => {
  const row = document.querySelector("#tb tbody tr");
  const cell = row?.querySelector("td");
  return row ? { rowSelect: getComputedStyle(row).userSelect, cellSelect: cell ? getComputedStyle(cell).userSelect : null, text: row.textContent.trim().slice(0, 20) } : null;
});

const json = JSON.stringify(out, null, 2);
console.log(json);
if (OUT) await writeFile(OUT, `${json}\n`);

await browser.close();
server.close();
await vite.close();
