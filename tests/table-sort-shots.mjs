/* 排序三态截图：深浅两主题 × 默认/升/降。
 * 用法：node tests/table-sort-shots.mjs http://127.0.0.1:5214 */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const base = process.argv[2] || "http://127.0.0.1:5214";
const output = "shots";
await mkdir(output, { recursive: true });

const browser = await chromium.launch();

for (const scheme of ["dark", "light"]) {
  const page = await browser.newPage({ viewport: { width: 820, height: 520 }, colorScheme: scheme });
  await page.goto(`${base}/tests/fixture.html`, { waitUntil: "networkidle" });
  await page.evaluate(() => window.fixture.mount('<kima-table id="t" sortable row-key="id" striped hoverable></kima-table>', {
    t: {
      columns: [
        { key: "name", label: "成员", sortable: true },
        { key: "role", label: "角色", sortable: true },
        { key: "state", label: "状态", align: "end" },
      ],
      rows: [
        { id: "3", role: "测试", name: "钱三", state: "在线" },
        { id: "1", role: "设计", name: "林一", state: "在线" },
        { id: "4", role: "研发", name: "孙四", state: "离开" },
        { id: "2", role: "开发", name: "赵二", state: "离线" },
        { id: "5", role: "产品", name: "周五", state: "在线" },
      ],
    },
  }));
  await page.addStyleTag({ content: "body{background:var(--kima-color-surface);color:var(--kima-color-on-surface);margin:24px}#fixture{display:block;max-width:none}" });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(200);

  const header = page.locator("#t thead th").first().locator("button");
  const shots = [
    ["default", null],
    ["asc", header],
    ["desc", header],
  ];
  for (const [name, action] of shots) {
    if (action) {
      await action.click();
      await page.mouse.move(0, 0);
      await page.waitForTimeout(420);
    }
    const state = await page.evaluate(() => {
      const th = document.querySelector("#t thead th");
      return {
        ariaSort: th.getAttribute("aria-sort"),
        label: th.querySelector("button").getAttribute("aria-label"),
        iconColor: getComputedStyle(th.querySelector("svg")).color,
        order: [...document.querySelectorAll("#t tbody tr")].map((tr) => tr.children[0].textContent.trim()),
      };
    });
    console.log(scheme, name, JSON.stringify(state));
    await page.locator("#t").screenshot({ path: `${output}/table-sort-${scheme}-${name}.png` });
  }
  await page.close();
}

await browser.close();
