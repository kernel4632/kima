/* 点选控件「禁选文字」实测：面包屑当前项 / 菜单项 / 下拉选项 / 组合框选项
 * × 四种手势（单点 / 双击 / 拖 5px / 拖 30px）+ 交互与键盘回归。
 *
 * 用法：node tests/noselect-measure.mjs [out.json]
 * 端口 5392（vite middleware，避开 dev 段 5173/518x）。
 *
 * 判据：
 *   - 手势落点由「行内多点扫描」确定：elementFromPoint 必须在行内，
 *     且 caretRangeFromPoint 返回的文本节点也在行内——排除「只选中行间空白」的误报；
 *   - 每种手势后 document.getSelection().toString() 必须为空串；
 *   - 两种模式各跑一遍：
 *     natural = 真实交互（弹层会按正常逻辑关闭），
 *     held    = 捕获阶段掐断鼠标事件（弹层全程不关），证明禁选不是因为行被卸载；
 *   - 交互 / 键盘段落原样打印，供改前改后逐行比对零回归。
 */
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import http from "node:http";
import { readFile, writeFile } from "node:fs/promises";

const PORT = Number(process.env.KIMA_NOSELECT_PORT || 5392);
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
const page = await browser.newPage({ viewport: { width: 960, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));

await page.goto(`http://127.0.0.1:${PORT}/tests/noselect-fixture.html`, { waitUntil: "domcontentloaded", timeout: 20000 });
await page.waitForFunction(() => document.documentElement.dataset.ready === "true", null, { timeout: 15000 });
await page.waitForFunction(() => Boolean(document.querySelector("#mn .kima-menu__trigger")), null, { timeout: 15000 });
await page.evaluate(() => document.fonts?.ready);

const clearSelection = () => page.evaluate(() => window.clearSel());

const popups = {
  menu: "#mn .kima-menu__popup",
  select: ".kima-select__popup",
  combobox: ".kima-combobox__popup",
  plain: null,
};
const openers = {
  menu: "#mn .kima-menu__trigger",
  select: "#sl .kima-select__trigger",
  combobox: "#cb .kima-combobox__input",
};

async function closeAll() {
  await page.evaluate(() => window.clearSel());
  for (let i = 0; i < 4; i += 1) {
    const open = await page.evaluate(() => [...document.querySelectorAll('[aria-expanded="true"]')].filter((node) => node.matches(".kima-menu__trigger, .kima-select__trigger, .kima-combobox__input")).length);
    if (!open) break;
    await page.keyboard.press("Escape");
    await page.waitForTimeout(240);
  }
  /* 退场 100ms + 卸载：等弹层彻底离场，避免下一轮读到残留节点。 */
  for (let i = 0; i < 10; i += 1) {
    const left = await page.evaluate(() => document.querySelectorAll(".kima-menu__popup, .kima-select__popup, .kima-combobox__popup").length);
    if (!left) break;
    await page.waitForTimeout(120);
  }
  await page.mouse.click(4, 4);
  await page.waitForTimeout(120);
}

const triggerExpanded = {
  menu: "#mn .kima-menu__trigger",
  select: "#sl .kima-select__trigger",
  combobox: "#cb .kima-combobox__input",
};

async function openPopup(kind) {
  if (!popups[kind]) return;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    /* 退场中的弹层还挂在 DOM 里（100ms 缩回），存在 ≠ 打开；
     * 真相在触发钮的 aria-expanded 上。 */
    const open = await page.evaluate((sel) => document.querySelector(sel)?.getAttribute("aria-expanded") === "true", triggerExpanded[kind]);
    if (open && (await page.evaluate((sel) => Boolean(document.querySelector(sel)), popups[kind]))) return;
    await page.locator(openers[kind]).click({ timeout: 5000 }).catch(() => {});
    try {
      await page.waitForSelector(popups[kind], { timeout: 2000 });
      /* 进场是 350ms 弹簧，等落定再点，否则命中动画中的移动目标。 */
      await page.waitForTimeout(450);
      return;
    } catch {
      await page.waitForTimeout(250);
    }
  }
  throw new Error(`弹层没打开：${kind}`);
}

/* 行内取点：走文本节点的字形矩形，保证落点压在一个真实字符上——
 * 排除「只选中行间空白」的误报，也让双击有字可选。 */
async function probe(rowSel, labelSel) {
  return page.evaluate(([rSel, lSel]) => {
    const row = document.querySelector(rSel);
    const label = document.querySelector(lSel) || row;
    if (!row || !label) return null;
    const box = row.getBoundingClientRect();

    const glyphs = [];
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const data = node.data;
      if (!data.trim()) continue;
      for (let index = 0; index < data.length; index += 1) {
        if (/\s/.test(data[index])) continue;
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + 1);
        const rect = range.getClientRects()[0];
        if (!rect || rect.width < 1 || rect.height < 1) continue;
        glyphs.push({
          x: Math.round(rect.left + rect.width / 2),
          y: Math.round(rect.top + rect.height / 2),
          text: data[index],
        });
        break;
      }
    }
    const inRow = (point) => {
      const hit = document.elementFromPoint(point.x, point.y);
      if (!hit || !row.contains(hit)) return null;
      const caret = document.caretRangeFromPoint(point.x, point.y);
      if (!caret) return null;
      const container = caret.startContainer;
      /* 落点认两种容器：
       *   text      → 光标直接落在字形里（DOM 同级直排的文本）；
       *   element   → 光标落在行内某个包裹元素上（Reka 行是 flex 嵌套，caret 常停在元素层）。
       * 两种都必须属于本行；字形矩形本身来自本行文本节点，所以"点压着字"由构造保证。 */
      if (!row.contains(container)) return null;
      const isText = container.nodeType === 3;
      const data = isText
        ? container.data
        : (container.textContent || "");
      if (!data.trim()) return null;
      return { hit, caret, isText, data };
    };
    let chosen = null;
    for (const glyph of glyphs) {
      const found = inRow(glyph);
      if (found) {
        chosen = { ...glyph, ...found };
        break;
      }
    }
    if (!chosen) {
      return { invalid: true, glyphs: glyphs.length, rowBox: { w: Math.round(box.width), h: Math.round(box.height) } };
    }
    const caret = chosen.caret;
    const offset = caret.startOffset;
    return {
      x: chosen.x,
      y: chosen.y,
      glyph: chosen.text,
      rowUserSelect: getComputedStyle(row).userSelect,
      labelUserSelect: getComputedStyle(label).userSelect,
      parentUserSelect: row.parentElement ? getComputedStyle(row.parentElement).userSelect : null,
      hit: { class: String(chosen.hit.className || chosen.hit.tagName || ""), insideRow: true },
      caret: {
        type: chosen.isText ? "text" : `element:${caret.startContainer.nodeName}`,
        insideRow: true,
        around: chosen.data.slice(Math.max(0, Math.min(offset, chosen.data.length - 1) - 2), Math.min(chosen.data.length, offset + 12)),
      },
      rowBox: { w: Math.round(box.width), h: Math.round(box.height) },
      dragTarget: {
        x5: Math.min(Math.round(box.right - 2), chosen.x + 5),
        x30: Math.min(Math.round(box.right - 2), chosen.x + 30),
      },
    };
  }, [rowSel, labelSel]);
}

async function selection(rowSel) {
  return page.evaluate((rSel) => {
    const row = document.querySelector(rSel);
    const sel = document.getSelection();
    const describe = (node) => {
      if (!node) return null;
      if (node.nodeType === 3) return `#text:${node.data.slice(0, 12)}`;
      return `${node.nodeName}.${String(node.className || "").split(" ")[0]}`;
    };
    return {
      text: sel.toString(),
      anchor: describe(sel.anchorNode),
      anchorInsideRow: Boolean(row && sel.anchorNode && row.contains(sel.anchorNode)),
      rowInDom: Boolean(row),
    };
  }, rowSel);
}

/* held 模式：捕获阶段掐断落在弹层内的鼠标事件，弹层不会因选择而关闭。 */
async function hold(kind, enabled) {
  if (!popups[kind]) return;
  await page.evaluate(([sel, on]) => {
    if (window.__holdHandler) {
      for (const type of ["pointerdown", "mousedown", "mouseup", "click", "dblclick"]) {
        document.removeEventListener(type, window.__holdHandler, true);
      }
      delete window.__holdHandler;
    }
    if (!on) return;
    window.__holdHandler = (event) => {
      if (event.target.closest?.(sel)) event.stopPropagation();
    };
    for (const type of ["pointerdown", "mousedown", "mouseup", "click", "dblclick"]) {
      document.addEventListener(type, window.__holdHandler, true);
    }
  }, [popups[kind], enabled]);
}

async function gestures(kind, rowSel, labelSel, prepare) {
  const out = {};
  const setup = async () => {
    await closeAll();
    await openPopup(kind);
    if (prepare) await prepare();
  };
  await setup();
  const first = await probe(rowSel, labelSel);
  if (!first) return { missing: rowSel };
  out.rowUserSelect = first.rowUserSelect;
  out.labelUserSelect = first.labelUserSelect;
  out.parentUserSelect = first.rowInherited;
  out.hit = first.hit;
  out.caret = first.caret;
  out.rowBox = first.rowBox;
  if (first.invalid) {
    out.invalid = first;
    return out;
  }

  const run = async (mode) => {
    const result = {};
    const steps = [
      ["click", async (p) => page.mouse.click(p.x, p.y)],
      ["dblclick", async (p) => page.mouse.dblclick(p.x, p.y, { delay: 60 })],
      ["drag5", async (p) => {
        await page.mouse.move(p.x, p.y);
        await page.mouse.down();
        await page.mouse.move(p.dragTarget.x5, p.y, { steps: 3 });
        /* 松手前先量：拖动过程中才是选区真正成形的时刻。
         * 松手会合成 click → 弹层按正常逻辑关闭，那时行已卸载，量不到东西。 */
        result.drag5 = await selection(rowSel);
        await page.mouse.up();
      }],
      ["drag30", async (p) => {
        await page.mouse.move(p.x, p.y);
        await page.mouse.down();
        await page.mouse.move(p.dragTarget.x30, p.y, { steps: 6 });
        result.drag30 = await selection(rowSel);
        await page.mouse.up();
      }],
    ];
    for (const [name, action] of steps) {
      await closeAll();
      await openPopup(kind);
      if (prepare) await prepare();
      await hold(kind, mode === "held");
      await clearSelection();
      const p = await probe(rowSel, labelSel);
      if (!p || p.invalid) {
        result[name] = { missing: true };
        continue;
      }
      await action(p);
      /* drag 分支自己在松手前写结果；其余在这里量。 */
      if (!result[name]) result[name] = await selection(rowSel);
      result[`${name}Hit`] = p.hit;
      /* 弹层行会按正常逻辑被第一击关掉（双击的第二击就落到页面上去了）。
       * 这次手势的结果只在行还站着时才算「行级证据」，否则如实标注。 */
      const stillOpen = popups[kind]
        ? await page.evaluate((sel) => Boolean(document.querySelector(sel)), popups[kind])
        : true;
      if (!stillOpen) result[name] = { ...result[name], popupClosed: true };
      await page.mouse.up().catch(() => {});
      await hold(kind, false);
    }
    await hold(kind, false);
    await clearSelection();
    await page.mouse.move(4, 4);
    return result;
  };

  out.natural = await run("natural");
  out.held = await run("held");
  await closeAll();
  return out;
}

const results = { gestures: {}, interactions: {}, keyboard: {} };

/* ---------- 一、面包屑：当前项（末项）+ 可交互项对照 ---------- */
results.gestures["breadcrumb-current"] = await gestures(
  "breadcrumb",
  "#bc .kima-breadcrumb-item--current .kima-breadcrumb-item-button__base",
  "#bc .kima-breadcrumb-item--current .kima-breadcrumb-item-button__overflow",
);
/* 同族参照：可交互的面包屑项（链接），修复前就已是 none —— 当前项缺的就是这一档。 */
results.breadcrumbLinkRef = await page.evaluate(() => {
  const base = document.querySelector("#bc kima-breadcrumb-item:first-child .kima-breadcrumb-item-button__base");
  return { userSelect: getComputedStyle(base).userSelect, labelSelect: getComputedStyle(base.querySelector(".kima-breadcrumb-item-button__overflow")).userSelect };
});
await closeAll();

await page.evaluate(() => { window.log.length = 0; });
await page.locator("#bc kima-breadcrumb-item:nth-child(2) .kima-breadcrumb-item-button").click();
await page.waitForTimeout(100);
results.interactions.breadcrumbClick = await page.evaluate(() => window.log.slice());

await page.locator("#bc kima-breadcrumb-item:nth-child(2) .kima-breadcrumb-item-button").focus();
await page.evaluate(() => { window.log.length = 0; });
await page.keyboard.press("Enter");
await page.keyboard.press(" ");
await page.waitForTimeout(100);
results.interactions.breadcrumbKeyboard = await page.evaluate(() => window.log.slice());
results.interactions.breadcrumbRoles = await page.evaluate(() => [...document.querySelectorAll("#bc .kima-breadcrumb-item-button")].map((node) => ({
  role: node.getAttribute("role"),
  tabindex: node.getAttribute("tabindex"),
  text: node.textContent.trim(),
})));

/* ---------- 二、菜单 ---------- */
results.gestures.menu = await gestures("menu", "#mn .kima-shell-menu__item", "#mn .kima-shell-menu__item .kima-shell-menu__copy > span");

await page.evaluate(() => { window.log.length = 0; });
await openPopup("menu");
await page.locator("#mn .kima-shell-menu__item").filter({ hasText: "保存设置" }).click();
await page.waitForTimeout(180);
results.interactions.menuSelect = await page.evaluate(() => ({
  log: window.log.slice(),
  popup: document.querySelectorAll("#mn .kima-menu__popup").length,
  trigger: document.querySelector("#mn .kima-menu__trigger")?.textContent.trim(),
}));
await closeAll();

const menuSteps = [];
await page.locator("#mn .kima-menu__trigger").focus();
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(260);
menuSteps.push(await page.evaluate(() => ({
  step: "open",
  focus: String(document.activeElement?.className || document.activeElement?.tagName || ""),
  active: [...document.querySelectorAll("#mn .kima-shell-menu__item")].filter((node) => node.hasAttribute("data-highlighted")).map((node) => node.textContent.trim().slice(0, 4)),
})));
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(160);
menuSteps.push(await page.evaluate(() => ({
  step: "arrow-down",
  active: [...document.querySelectorAll("#mn .kima-shell-menu__item")].filter((node) => node.hasAttribute("data-highlighted")).map((node) => node.textContent.trim().slice(0, 4)),
})));
await page.keyboard.press("ArrowUp");
await page.waitForTimeout(160);
menuSteps.push(await page.evaluate(() => ({
  step: "arrow-up",
  active: [...document.querySelectorAll("#mn .kima-shell-menu__item")].filter((node) => node.hasAttribute("data-highlighted")).map((node) => node.textContent.trim().slice(0, 4)),
})));
await page.evaluate(() => { window.log.length = 0; });
await page.keyboard.press("Enter");
await page.waitForTimeout(220);
menuSteps.push(await page.evaluate(() => ({
  step: "enter",
  log: window.log.slice(),
  popup: document.querySelectorAll("#mn .kima-menu__popup").length,
  trigger: document.querySelector("#mn .kima-menu__trigger")?.textContent.trim(),
})));
await page.locator("#mn .kima-menu__trigger").focus();
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(260);
await page.keyboard.press("Escape");
await page.waitForTimeout(220);
menuSteps.push(await page.evaluate(() => ({ step: "escape", popup: document.querySelectorAll("#mn .kima-menu__popup").length })));
results.keyboard.menu = menuSteps;
await closeAll();

/* ---------- 三、选择器 ---------- */
await page.evaluate(() => { document.getElementById("sl").modelValue = null; });
await page.waitForTimeout(120);
results.gestures.select = await gestures("select", ".kima-select__option", ".kima-select__option-label");

/* 空态行：解释性文本，按判断保留可选（记录现状，不参与禁选验收） */
const noMatch = async () => {
  await page.locator(".kima-select__search").fill("不存在的城市");
  await page.waitForTimeout(180);
};
await closeAll();
await openPopup("select");
await noMatch();
results.gestures["select-空态(保留可选)"] = await probe(".kima-select__empty", ".kima-select__empty");
await page.locator(".kima-select__search").fill("");
await page.waitForTimeout(140);
await closeAll();

/* 阳性对照：正文段落必须选得中——证明上面的空结果不是探针失灵。
 * 同一套手势打在普通 <p> 上，必须选出非空文本。 */
results.gestures["正文对照(必须可选)"] = await gestures(
  "plain",
  "#prose",
  "#prose",
);

await page.evaluate(() => { window.log.length = 0; });
await openPopup("select");
await page.locator(".kima-select__option").filter({ hasText: "上海" }).click();
await page.waitForTimeout(180);
results.interactions.selectPick = await page.evaluate(() => ({
  log: window.log.slice(),
  popup: document.querySelectorAll(".kima-select__popup").length,
  trigger: document.querySelector("#sl .kima-select__trigger")?.textContent.trim(),
  formValue: document.querySelector("#sl select")?.value,
}));
await closeAll();

const selectSteps = [];
await page.locator("#sl .kima-select__trigger").focus();
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(260);
selectSteps.push(await page.evaluate(() => ({
  step: "open",
  expanded: document.querySelector("#sl .kima-select__trigger")?.getAttribute("aria-expanded"),
  active: document.querySelector(".kima-select__option--active .kima-select__option-label")?.textContent,
})));
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(160);
selectSteps.push(await page.evaluate(() => ({
  step: "arrow-down",
  active: document.querySelector(".kima-select__option--active .kima-select__option-label")?.textContent,
})));
await page.keyboard.press("ArrowUp");
await page.waitForTimeout(160);
selectSteps.push(await page.evaluate(() => ({
  step: "arrow-up",
  active: document.querySelector(".kima-select__option--active .kima-select__option-label")?.textContent,
})));
/* 停在另一个选项上再按 Enter：证明键盘选中会回写值，不是只关面板。 */
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(160);
await page.evaluate(() => { window.log.length = 0; });
await page.keyboard.press("Enter");
await page.waitForTimeout(220);
selectSteps.push(await page.evaluate(() => ({
  step: "enter",
  log: window.log.slice(),
  expanded: document.querySelector("#sl .kima-select__trigger")?.getAttribute("aria-expanded"),
  trigger: document.querySelector("#sl .kima-select__trigger")?.textContent.trim(),
})));
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(260);
await page.keyboard.press("Escape");
await page.waitForTimeout(220);
selectSteps.push(await page.evaluate(() => ({
  step: "escape",
  expanded: document.querySelector("#sl .kima-select__trigger")?.getAttribute("aria-expanded"),
  popups: document.querySelectorAll(".kima-select__popup").length,
})));
results.keyboard.select = selectSteps;
await closeAll();

/* ---------- 四、组合框 ---------- */
await page.evaluate(() => { document.getElementById("cb").modelValue = null; });
await page.waitForTimeout(120);
results.gestures.combobox = await gestures("combobox", ".kima-combobox__option", ".kima-combobox__option-label");

await page.evaluate(() => { window.log.length = 0; });
await openPopup("combobox");
await page.locator("#cb .kima-combobox__input").fill("vite");
await page.waitForTimeout(200);
const filtered = await page.evaluate(() => [...document.querySelectorAll(".kima-combobox__option")].map((node) => node.textContent.trim().slice(0, 6)));
await page.locator(".kima-combobox__option").first().click();
await page.waitForTimeout(220);
results.interactions.comboboxPick = await page.evaluate((list) => ({
  filtered: list,
  log: window.log.slice(),
  input: document.querySelector("#cb .kima-combobox__input")?.value,
  popup: document.querySelectorAll(".kima-combobox__popup").length,
}), filtered);
await closeAll();

const comboSteps = [];
await page.locator("#cb .kima-combobox__input").focus();
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(260);
comboSteps.push(await page.evaluate(() => ({
  step: "open",
  expanded: document.querySelector("#cb .kima-combobox__input")?.getAttribute("aria-expanded"),
  active: document.querySelector(".kima-combobox__option--active .kima-combobox__option-label")?.textContent,
})));
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(160);
comboSteps.push(await page.evaluate(() => ({
  step: "arrow-down",
  active: document.querySelector(".kima-combobox__option--active .kima-combobox__option-label")?.textContent,
})));
await page.keyboard.press("ArrowUp");
await page.waitForTimeout(160);
comboSteps.push(await page.evaluate(() => ({
  step: "arrow-up",
  active: document.querySelector(".kima-combobox__option--active .kima-combobox__option-label")?.textContent,
})));
await page.evaluate(() => { window.log.length = 0; });
await page.keyboard.press("Enter");
await page.waitForTimeout(220);
comboSteps.push(await page.evaluate(() => ({
  step: "enter",
  log: window.log.slice(),
  expanded: document.querySelector("#cb .kima-combobox__input")?.getAttribute("aria-expanded"),
  input: document.querySelector("#cb .kima-combobox__input")?.value,
})));
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(260);
await page.keyboard.press("Escape");
await page.waitForTimeout(220);
comboSteps.push(await page.evaluate(() => ({
  step: "escape",
  expanded: document.querySelector("#cb .kima-combobox__input")?.getAttribute("aria-expanded"),
  popups: document.querySelectorAll(".kima-combobox__popup").length,
})));
results.keyboard.combobox = comboSteps;

results.pageErrors = errors;
const json = JSON.stringify(results, null, 2);
console.log(json);
if (OUT) await writeFile(OUT, `${json}\n`);

await browser.close();
server.close();
await vite.close();
