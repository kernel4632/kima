/* Table 排序三态回归：默认 → 升序 → 降序 → 默认。
 * 盯三件事：连点四次必须逐位回到原始顺序（不是按 id 排）、
 * aria-sort 与箭头三态一一对应、换列时上一列复位。 */
import { test, expect } from "@playwright/test";

/* 数据故意不按 id 排，名字用单字母：升序结果只由字母序决定，中文排序规则不掺进来。 */
const rows = [
  { id: "3", name: "Delta" },
  { id: "1", name: "Alpha" },
  { id: "4", name: "Echo" },
  { id: "2", name: "Charlie" },
  { id: "5", name: "Bravo" },
];

test("table: 表头排序是三态循环", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ rows }) =>
      window.fixture.mount('<kima-table id="t" sortable row-key="id"></kima-table>', {
        t: {
          columns: [
            { key: "name", label: "名称", sortable: true },
            { key: "id", label: "编号", sortable: true },
          ],
          rows,
        },
      }),
    { rows }
  );

  const snapshot = () =>
    page.evaluate(() => {
      const th = document.querySelector("#t thead th");
      const svg = th.querySelector("svg");
      return {
        order: [...document.querySelectorAll("#t tbody tr")].map((tr) => tr.children[0].textContent.trim()),
        ariaSort: [...document.querySelectorAll("#t thead th")].map((node) => node.getAttribute("aria-sort")),
        label: th.querySelector("button").getAttribute("aria-label"),
        // 双向箭头有两条 path，单箭头一条——用它区分默认态和升/降态。
        strokes: (svg.innerHTML.match(/<path/g) || []).length,
        color: getComputedStyle(svg).color,
      };
    });

  const header = page.locator("#t thead th").first().locator("button");
  const base = await snapshot();
  const states = [base];
  for (let i = 0; i < 4; i += 1) {
    await header.click();
    // 采样前把指针挪开：悬停会把默认箭头提亮一档，不能混进三态颜色对比。
    await page.mouse.move(0, 0);
    await page.waitForTimeout(420);
    states.push(await snapshot());
  }

  const order = states.map((state) => state.order);
  // 第 1 次进入升序，第 2 次降序，第 3 次回到原始顺序（逐位相等），第 4 次再升序。
  expect(order[0]).toEqual(rows.map((row) => row.name));
  expect(order[1]).toEqual(["Alpha", "Bravo", "Charlie", "Delta", "Echo"]);
  expect(order[2]).toEqual(["Echo", "Delta", "Charlie", "Bravo", "Alpha"]);
  expect(order[3]).toEqual(order[0]);
  expect(order[4]).toEqual(order[1]);

  // aria-sort 三态：none / ascending / descending。
  expect(states.map((state) => state.ariaSort[0])).toEqual([
    "none", "ascending", "descending", "none", "ascending",
  ]);

  // 视觉三态：默认双向箭头且不是强调色；升/降是单箭头且用强调色。
  const accent = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--kima-color-accent").trim()
  );
  expect(states[0].strokes).toBeGreaterThan(states[1].strokes);
  expect(states[0].color).not.toBe(states[1].color);
  expect(states[1].color).toBe(states[2].color);
  expect(states[3].color).toBe(states[0].color);
  expect(accent.length).toBeGreaterThan(0);

  // 可访问名说明"下一次点击会到哪一态"。
  expect(states[0].label).toContain("升序");
  expect(states[1].label).toContain("降序");
  expect(states[2].label).toContain("默认");

  // 换列：新列从升序开始，上一列复位成 none。
  await page.locator("#t thead th").nth(1).locator("button").click();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(420);
  const switched = await snapshot();
  expect(switched.ariaSort).toEqual(["none", "ascending"]);
  // 按编号升序 = Alpha(1) / Charlie(2) / Delta(3) / Echo(4) / Bravo(5)，名字列跟着数据走。
  expect(switched.order).toEqual(["Alpha", "Charlie", "Delta", "Echo", "Bravo"]);
});
