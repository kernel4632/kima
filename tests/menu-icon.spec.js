/* 菜单图标位回归（Issue #17）：
 * items 条目支持 icon（Hugeicons 数据对象），渲染在文字前、16px、currentColor、
 * 与文字间距 6px（官方 Grok 菜单项：--grok-icon-size 16 + column-gap space-1-5）。
 * 没有 icon 的条目不能出现空白缩进——文字起点必须与容器起点重合。
 * 顺带盯住菜单行几何不动：视觉高 32、圆角 10、命中区外扩到 44。 */
import { test, expect } from "@playwright/test";

/* Hugeicons 的数据对象就是普通数组，直接构造可省掉打包依赖。 */
const icon = [["path", { d: "M4 12h16", stroke: "currentColor", strokeLinecap: "round", strokeWidth: 1.5, key: "0" }]];
const arrow = [["path", { d: "M7 7l10 10M17 7L7 17", stroke: "currentColor", strokeLinecap: "round", strokeWidth: 1.5, key: "0" }]];

const items = [
  { value: "upload", label: "上传文件", icon, description: "从本地选择", shortcut: "⌘U" },
  { value: "plain", label: "无图标条目" },
  { value: "more", label: "更多操作", icon: arrow, children: [{ value: "prefs", label: "偏好设置", icon }, { value: "about", label: "关于" }] },
  { type: "separator" },
  { value: "notify", label: "通知", type: "checkbox", icon, checked: true },
  { value: "auto", label: "自动排序", type: "radio", group: "sort", icon },
  { value: "manual", label: "手动排序", type: "radio", group: "sort" },
];

async function mount(page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ items }) => window.fixture.mount('<kima-menu id="m" label="文件操作"></kima-menu>', { m: { items, checked: { notify: true, sort: "auto" } } }),
    { items }
  );
  await page.locator("#m .kima-menu__trigger").click();
  await page.waitForTimeout(420);
}

test("menu icon: 图标尺寸/间距/无图标不占位", async ({ page }) => {
  await mount(page);

  const rows = await page.evaluate(() =>
    [...document.querySelectorAll(".kima-menu__popup .kima-shell-menu__item")].map((row) => {
      const content = row.querySelector(".kima-shell-menu__content");
      const icon = row.querySelector(".kima-shell-menu__icon");
      const copy = row.querySelector(".kima-shell-menu__copy");
      const label = copy?.firstElementChild;
      const box = (node) => node && node.getBoundingClientRect();
      return {
        text: row.textContent.trim().replace(/\s+/g, " "),
        icon: icon ? { w: box(icon).width, h: box(icon).height, color: getComputedStyle(icon).color, strokeWidth: icon.querySelector("path").getAttribute("stroke-width") } : null,
        gap: getComputedStyle(content).gap,
        contentLeft: box(content).left,
        labelLeft: box(label)?.left ?? null,
        rowHeight: box(row).height,
        radius: getComputedStyle(row).borderRadius,
        textLeft: box(row).left + parseFloat(getComputedStyle(row).paddingLeft),
      };
    })
  );

  const withIcon = rows.find((row) => row.text.startsWith("上传文件"));
  const plain = rows.find((row) => row.text === "无图标条目");
  const submenu = rows.find((row) => row.text.startsWith("更多操作"));
  const checkbox = rows.find((row) => row.text === "通知");
  const radio = rows.find((row) => row.text === "自动排序");

  // 四种条目（普通 / 子菜单 / 复选 / 单选）都渲染图标，且尺寸 16、描边跟着 KimaIcon 的线宽。
  for (const [name, row] of Object.entries({ withIcon, submenu, checkbox, radio })) {
    expect(row.icon, name).not.toBeNull();
    expect(row.icon.w, name).toBe(16);
    expect(row.icon.h, name).toBe(16);
    expect(row.icon.strokeWidth, name).toBe("2");
    expect(row.gap, name).toBe("6px");
  }

  // 图标-文字间距 = 6px（copy 左沿 = 图标右沿）。
  const gap = await page.evaluate(() => {
    const row = [...document.querySelectorAll(".kima-menu__popup .kima-shell-menu__item")].find((n) => n.textContent.trim().startsWith("上传文件"));
    const icon = row.querySelector(".kima-shell-menu__icon").getBoundingClientRect();
    const copy = row.querySelector(".kima-shell-menu__copy").getBoundingClientRect();
    return copy.left - icon.right;
  });
  expect(gap).toBe(6);

  // 无图标不占位：文字起点 = 行内边距起点，与图标行的容器起点一致。
  expect(plain.icon).toBeNull();
  expect(plain.labelLeft).toBe(plain.contentLeft);
  expect(plain.labelLeft).toBe(plain.textLeft);
  // 有图标的行文字向后让出 16 + 6。
  expect(withIcon.labelLeft).toBe(plain.labelLeft + 22);

  // 行几何没动：单行条目视觉 32、圆角 10（带 description 的条目按内容长高，官方同款两行结构）。
  for (const row of rows.filter((entry) => !entry.text.includes("从本地选择"))) {
    expect(row.rowHeight).toBe(32);
    expect(row.radius).toBe("10px");
  }

  // 命中区靠伪元素外扩：视觉 32 + 上下各 (--kima-touch-target 48 - 32)/2 = 48，不低于 44 触摸下限。
  const touch = await page.evaluate(() => {
    const row = document.querySelector(".kima-menu__popup .kima-shell-menu__item");
    const before = getComputedStyle(row, "::before");
    return { top: parseFloat(before.top), bottom: parseFloat(before.bottom), rowHeight: row.getBoundingClientRect().height };
  });
  expect(touch.rowHeight - touch.top - touch.bottom).toBeGreaterThanOrEqual(44);
});

test("menu icon: 键盘导航与选中态", async ({ page }) => {
  await mount(page);

  const focused = () =>
    page.evaluate(() => ({
      text: document.activeElement?.textContent?.trim().replace(/\s+/g, " "),
      role: document.activeElement?.getAttribute("role"),
      checked: document.activeElement?.getAttribute("aria-checked"),
    }));

  // ArrowDown 走遍全部条目（含带图标项），分隔线跳过。
  const trail = [];
  await page.keyboard.press("ArrowDown");
  for (let i = 0; i < 5; i += 1) {
    trail.push(await focused());
    await page.keyboard.press("ArrowDown");
  }
  expect(trail.map((entry) => entry.text)).toEqual([
    "上传文件从本地选择⌘U",
    "无图标条目",
    "更多操作",
    "通知",
    "自动排序",
  ]);
  expect(trail.map((entry) => entry.role)).toEqual([
    "menuitemradio", "menuitemradio", "menuitem", "menuitemcheckbox", "menuitemradio",
  ]);

  // 选中态：图标跟着文字一起换 on-accent-secondary，不另立颜色。
  const checked = await page.evaluate(() => {
    const row = [...document.querySelectorAll(".kima-menu__popup .kima-shell-menu__item")].find((n) => n.textContent.trim() === "通知");
    return { text: getComputedStyle(row).color, icon: getComputedStyle(row.querySelector("svg")).color };
  });
  expect(checked.icon).toBe(checked.text);

  // Enter 在带图标项上照常选中并关闭。
  await page.keyboard.press("Escape");
  await page.waitForTimeout(320);
  await page.evaluate(() => {
    window.selected = [];
    document.getElementById("m").addEventListener("select", (event) => window.selected.push(event.detail[0]));
  });
  await page.locator("#m .kima-menu__trigger").click();
  await page.waitForTimeout(420);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(320);
  expect(await page.evaluate(() => window.selected)).toEqual(["upload"]);
  await expect(page.locator(".kima-menu__popup")).toHaveCount(0);
});
