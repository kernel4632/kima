/* 排序位移实测：连点同一表头 4 次记录行顺序，逐帧采样首行 top 判断有没有平滑过渡。
 * 用法：node tests/table-sort-measure.mjs http://127.0.0.1:5214 */
import { chromium } from "@playwright/test";

const base = process.argv[2] || "http://127.0.0.1:5214";
const rows = [
  { id: "3", name: "Delta" },
  { id: "1", name: "Alpha" },
  { id: "4", name: "Echo" },
  { id: "2", name: "Charlie" },
  { id: "5", name: "Bravo" },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
const report = {};

try {
  await page.goto(`${base}/tests/fixture.html`, { waitUntil: "networkidle" });
  await page.evaluate(({ rows }) => window.fixture.mount(
    '<kima-table id="t" sortable row-key="id"></kima-table>',
    { t: { columns: [
      { key: "name", label: "名称", sortable: true },
      { key: "id", label: "编号", sortable: true },
    ], rows } },
  ), { rows });

  const order = () => page.evaluate(() =>
    [...document.querySelectorAll("#t tbody tr")].map((tr) => tr.children[0].textContent.trim()));
  const states = () => page.evaluate(() => [...document.querySelectorAll("#t thead th")].map((th) => {
    const svg = th.querySelector("svg");
    return {
      ariaSort: th.getAttribute("aria-sort"),
      label: th.querySelector("button")?.getAttribute("aria-label"),
      // Hugeicons 在 24 画布上描线：双向箭头 2 条 path，单箭头 1 条。
      paths: (svg?.innerHTML.match(/<path/g) || []).length,
      color: svg ? getComputedStyle(svg).color : null,
    };
  }));

  const header = page.locator("#t thead th").first().locator("button");
  report.base = { order: await order(), states: await states() };
  report.cycle = [];
  for (let i = 1; i <= 4; i += 1) {
    // 固定跟踪同一条数据（Delta）：逐帧读它的 top，看它是滑过去还是瞬移。
    const frames = await page.evaluate(async () => {
      const find = () => [...document.querySelectorAll("#t tbody tr")]
        .find((tr) => tr.children[0].textContent.trim() === "Delta");
      const readTop = () => Math.round(find().getBoundingClientRect().top * 10) / 10;
      const samples = [readTop()];
      document.querySelector("#t thead th button").click();
      for (let frame = 0; frame < 8; frame += 1) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        samples.push(readTop());
      }
      window.__sortAnimations = document.getAnimations()
        .filter((a) => a.effect?.getKeyframes().some((f) => String(f.transform || "").includes("translate")))
        .map((a) => ({ duration: a.effect.getTiming().duration, delay: a.effect.getTiming().delay, easing: a.effect.getTiming().easing }));
      return samples;
    });
    await page.mouse.move(0, 0);
    await page.waitForTimeout(500);
    report.cycle.push({
      click: i,
      order: await order(),
      states: await states(),
      deltaTopFrames: frames,
      animations: await page.evaluate(() => window.__sortAnimations),
    });
  }

  report.originalMatch = JSON.stringify(report.cycle[2].order) === JSON.stringify(report.base.order);
  report.rows = await page.evaluate(() => document.querySelectorAll("#t tbody tr").length);

  // 排序动画时长与曲线来自 token：确认 FLIP 真的在跑，而不是 CSS transition 补位。
  report.animations = await page.evaluate(() => {
    const host = document.getElementById("t");
    host.querySelector("thead th button").click();
    return document.getAnimations()
      .filter((a) => a.effect?.getKeyframes().some((f) => String(f.transform || "").includes("translate")))
      .map((a) => ({ duration: a.effect.getTiming().duration, delay: a.effect.getTiming().delay }));
  });
  console.log(JSON.stringify(report, null, 2));
  const { writeFile } = await import("node:fs/promises");
  await writeFile("shots/table-sort-measure.json", JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
