/* 点选控件禁选回归：菜单 / 下拉 / 组合框的选项行、面包屑当前页，
 * 都是「点了就执行」的控件，双击或拖拽不得拖出文字选区。
 * 用户报过 Tree 点节点选中文字，全库同类行一并锁死。
 *
 * 注意：popup-manager 有全局互斥（同时只允许一个小弹层打开），
 * 所以这里必须逐组件串行挂载，不能一次把所有弹层都打开。 */
import { test, expect } from "@playwright/test";

const CASES = [
  {
    name: "menu",
    html: `<kima-menu id="host" label="打开" open></kima-menu>`,
    props: { host: { items: [{ label: "新建", value: "new" }, { label: "保存", value: "save" }] } },
    row: ".kima-shell-menu__item",
  },
  {
    name: "select",
    html: `<kima-select id="host" label="城市" open></kima-select>`,
    props: { host: { items: [{ label: "北京", value: "bj" }, { label: "上海", value: "sh" }] } },
    row: ".kima-select__option",
  },
  {
    name: "combobox",
    html: `<kima-combobox id="host" label="框架" open></kima-combobox>`,
    props: { host: { items: [{ label: "Vue", value: "vue" }, { label: "React", value: "react" }] } },
    row: ".kima-combobox__option",
  },
  {
    name: "breadcrumb-current",
    html: `<kima-breadcrumb-item id="host" current>当前页面</kima-breadcrumb-item>`,
    props: {},
    row: ".kima-breadcrumb-item-button__base",
  },
];

for (const testCase of CASES) {
  test(`noselect: ${testCase.name} 行禁选，且拖不出选区文本`, async ({ page }) => {
    await page.goto("/tests/fixture.html");
    const found = await page.evaluate(
      async ({ html, props, row }) => {
        await window.fixture.mount(html, props);
        await new Promise((resolve) => setTimeout(resolve, 500));
        const node = document.querySelector(row);
        if (!node) return { ok: false, reason: "row-not-rendered" };
        const userSelect = getComputedStyle(node).userSelect;
        // 模拟双击/拖拽选区：浏览器按 computed user-select 抑制
        document.getSelection().removeAllRanges();
        const range = document.createRange();
        range.selectNodeContents(node);
        document.getSelection().addRange(range);
        const selected = document.getSelection().toString();
        document.getSelection().removeAllRanges();
        return { ok: true, userSelect, selected };
      },
      { html: testCase.html, props: testCase.props, row: testCase.row }
    );

    expect(found.ok, found.reason).toBe(true);
    expect(found.userSelect).toBe("none");
    expect(found.selected).toBe("");
  });
}

test("noselect: 阳性对照——普通正文仍可选中", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  const result = await page.evaluate(async () => {
    await window.fixture.mount(`<p id="prose">这是可以选中的正文</p>`);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const node = document.querySelector("#prose");
    const range = document.createRange();
    range.selectNodeContents(node);
    document.getSelection().removeAllRanges();
    document.getSelection().addRange(range);
    const selected = document.getSelection().toString();
    document.getSelection().removeAllRanges();
    return { userSelect: getComputedStyle(node).userSelect, selected };
  });
  // 若这条失败，说明 user-select: none 洒到了全局，前四条就是假绿。
  expect(result.userSelect).not.toBe("none");
  expect(result.selected).not.toBe("");
});
