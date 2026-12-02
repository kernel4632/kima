/* 菜单超长标识符回归（Issue #19）：
 * 无空格的长标识符 / URL 会把菜单项撑宽，弹层量出 1735px 的横向溢出。
 * 断行策略挂在 content 级（overflow-wrap: anywhere），只影响图标与文字；
 * 快捷键与子菜单箭头是 content 的兄弟节点，不被断行。
 * 盯住三件事：1) 弹层与行横向零溢出；2) 正常标签仍单行 32；
 * 3) 行几何（视觉 32 / 命中外扩 48 / 宽度上限）不退化。 */
import { test, expect } from "@playwright/test";

const icon = [["path", { d: "M4 12h16", stroke: "currentColor", strokeLinecap: "round", strokeWidth: 1.5, key: "0" }]];
const LONG_ID = "open_this_really_long_identifier_without_spaces_value_here";
const LONG_URL = `https://example.com/${"segment".repeat(24)}/file.json`;
const short = "上传文件";

const items = [
  { value: "plain", label: short },
  { value: "full", label: short, icon, description: "从本地选择", shortcut: "⌘U" },
  { value: "id", label: LONG_ID },
  { value: "url", label: LONG_URL },
  { value: "mix", label: LONG_ID, icon, description: "带描述的长标识符条目", shortcut: "⌘⇧K" },
  ...Array.from({ length: 20 }, (_, index) => ({ value: `long${index}`, label: `长菜单第 ${index + 1} 项` })),
];

const subItems = [
  { value: "sub", label: "更多操作", children: [{ value: "deep", label: LONG_URL, shortcut: "⌘C" }, { value: "plain", label: "关于" }] },
];

async function mount(page, list) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(({ list }) => window.fixture.mount('<kima-menu id="m" label="文件操作"></kima-menu>', { m: { items: list } }), { list });
  await page.locator("#m .kima-menu__trigger").click();
  await page.waitForTimeout(420);
}

const geometry = (page) =>
  page.evaluate(() => {
    const popup = document.querySelector(".kima-menu__popup");
    const rows = [...popup.querySelectorAll(".kima-shell-menu__item")];
    const box = (node) => node && node.getBoundingClientRect();
    return {
      popup: { scrollW: popup.scrollWidth, clientW: popup.clientWidth, width: Math.round(box(popup).width), overflowX: getComputedStyle(popup).overflowX },
      doc: { scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth },
      rows: rows.map((row) => {
        const content = row.querySelector(".kima-shell-menu__content");
        const label = row.querySelector(".kima-shell-menu__copy > span") || content.querySelector(":scope > span:last-child");
        const shortcut = row.querySelector(":scope > small");
        const lineHeight = parseFloat(getComputedStyle(label).lineHeight);
        const labelBox = box(label);
        return {
          text: (label.textContent ?? "").slice(0, 16),
          scrollW: row.scrollWidth,
          clientW: row.clientWidth,
          height: box(row).height,
          lines: Math.round(labelBox.height / lineHeight),
          linesFit: labelBox.width <= box(content).width + 0.5,
          shortcutW: shortcut ? Math.round(box(shortcut).width) : null,
          shortcutLines: shortcut ? Math.round(box(shortcut).height / lineHeight) : null,
          overflowWrap: getComputedStyle(content).overflowWrap,
        };
      }),
    };
  });

test("菜单超长标识符：横向零溢出且弹层宽度不被内容撑开", async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await mount(page, items);
    const data = await geometry(page);

    // 弹层：scrollWidth 必须等于 clientWidth（修复前 1735 / 360）。
    expect(data.popup.scrollW, `${viewport.width}px popup`).toBe(data.popup.clientW);
    expect(data.doc.scrollW, `${viewport.width}px document`).toBe(data.doc.clientW);
    // 宽度上限仍是 min(360px, calc(100vw - 24px))。
    expect(data.popup.width).toBeLessThanOrEqual(Math.min(360, viewport.width - 24));
    // 每一行也不许有自己的横向溢出（修复前长标识符行 435 / 344）。
    for (const row of data.rows) {
      expect(row.scrollW, `${viewport.width}px ${row.text}`).toBe(row.clientW);
      expect(row.overflowWrap).toBe("anywhere");
      // 文本宽度不超过内容盒本身，说明断行真的生效而不是溢出。
      expect(row.linesFit, `${viewport.width}px ${row.text} lines fit`).toBe(true);
    }
  }
});

test("菜单超长标识符：正常标签仍单行，行几何不退化", async ({ page }) => {
  await mount(page, items);
  const data = await geometry(page);
  const plain = data.rows.find((row) => row.text === short && row.shortcutW === null);
  const full = data.rows.find((row) => row.text === short && row.shortcutW !== null);
  const identifier = data.rows.find((row) => row.text === LONG_ID.slice(0, 16));
  const url = data.rows.find((row) => row.text === LONG_URL.slice(0, 16));

  // 正常标签不换行：单行、视觉高 32。
  expect(plain.lines).toBe(1);
  expect(plain.height).toBe(32);
  expect(full.lines).toBe(1);

  // 长词确实换了行，且换行后高度自然增长。
  expect(identifier.lines).toBeGreaterThan(1);
  expect(identifier.height).toBeGreaterThan(32);
  expect(url.lines).toBeGreaterThan(identifier.lines);

  // 快捷键不被断行（断行策略挂在 content 上，快捷键是兄弟节点）。
  expect(full.shortcutLines).toBe(1);
  const mixed = data.rows.find((row) => row.text === LONG_ID.slice(0, 16) && row.shortcutW !== null);
  expect(mixed.shortcutLines).toBe(1);

  // 命中区仍靠伪元素纵向外扩到 48，圆角与行宽不动。
  const row = await page.locator(".kima-menu__popup .kima-shell-menu__item").first().evaluate((node) => {
    const before = getComputedStyle(node, "::before");
    return {
      top: parseFloat(before.top),
      bottom: parseFloat(before.bottom),
      height: node.getBoundingClientRect().height,
      radius: getComputedStyle(node).borderRadius,
      width: Math.round(node.getBoundingClientRect().width),
      popupInner: Math.round(node.parentElement.clientWidth - parseFloat(getComputedStyle(node.parentElement).paddingLeft) * 2),
    };
  });
  expect(row.height - row.top - row.bottom).toBeGreaterThanOrEqual(44);
  expect(row.height - row.top - row.bottom).toBe(48);
  expect(row.radius).toBe("10px");
  expect(row.width).toBe(row.popupInner);
});

test("菜单超长标识符：子菜单同样断行且纵向滚动可用", async ({ page }) => {
  await mount(page, subItems);
  await page.locator("#m .kima-menu__popup .kima-shell-menu__item").first().hover();
  await page.waitForTimeout(500);

  const sub = await page.evaluate(() => {
    const popup = document.querySelector(".kima-shell-menu__popup:not(.kima-menu__popup)");
    const row = popup.querySelector(".kima-shell-menu__item");
    const label = row.querySelector(".kima-shell-menu__copy > span") || row.querySelector(".kima-shell-menu__content > span:last-child");
    const lineHeight = parseFloat(getComputedStyle(label).lineHeight);
    const shortcut = row.querySelector(":scope > small");
    return {
      scrollW: popup.scrollWidth,
      clientW: popup.clientWidth,
      width: Math.round(popup.getBoundingClientRect().width),
      rowOverflow: row.scrollWidth - row.clientWidth,
      lines: Math.round(label.getBoundingClientRect().height / lineHeight),
      shortcutLines: Math.round(shortcut.getBoundingClientRect().height / lineHeight),
      plainHeight: Math.round(popup.querySelectorAll(".kima-shell-menu__item")[1].getBoundingClientRect().height),
    };
  });

  expect(sub.scrollW).toBe(sub.clientW);
  // 子菜单宽度上限 min(260px, calc(100vw - 24px))。
  expect(sub.width).toBeLessThanOrEqual(260);
  expect(sub.rowOverflow).toBe(0);
  expect(sub.lines).toBeGreaterThan(1);
  expect(sub.shortcutLines).toBe(1);
  expect(sub.plainHeight).toBe(32);

  // 20 项长菜单：纵向滚动到底，最后一项可见。
  await page.keyboard.press("Escape");
  await page.waitForTimeout(320);
  await mount(page, items);
  const scroll = await page.evaluate(() => {
    const popup = document.querySelector(".kima-menu__popup");
    const before = popup.scrollTop;
    popup.scrollTop = popup.scrollHeight;
    const last = popup.querySelectorAll(".kima-shell-menu__item");
    const node = last[last.length - 1];
    const popupBox = popup.getBoundingClientRect();
    const nodeBox = node.getBoundingClientRect();
    return {
      before,
      top: popup.scrollTop,
      max: popup.scrollHeight - popup.clientHeight,
      lastVisible: nodeBox.bottom <= popupBox.bottom + 1 && nodeBox.top >= popupBox.top - 1,
      overflowY: getComputedStyle(popup).overflowY,
    };
  });
  expect(scroll.max).toBeGreaterThan(0);
  expect(scroll.top).toBeGreaterThan(0);
  expect(scroll.top).toBe(scroll.max);
  expect(scroll.lastVisible).toBe(true);
  expect(scroll.overflowY).toBe("auto");
});
