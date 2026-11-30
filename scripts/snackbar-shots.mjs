/* Snackbar v2 截图：四变体 × 深浅两主题 + FAB 场景 + 堆叠 3 条。
 * 跑法：node scripts/snackbar-shots.mjs 5210（dev server 需已启动） */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const port = process.argv[2] || "5210";
const outDir = "shots";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
await page.goto(`http://localhost:${port}/`, { waitUntil: "domcontentloaded", timeout: 40000 });
await page.waitForTimeout(1200);

const card = page.locator(".kima-gallery__demo", { hasText: "Snackbar 底部提示条" }).first();
await card.scrollIntoViewIfNeeded();
const trigger = (label) => card.getByRole("button", { name: label, exact: true });

async function closeAll() {
  for (let i = 0; i < 4; i += 1) {
    const close = page.locator(".kima-snackbar__close");
    const n = await close.count();
    if (!n) break;
    for (let j = 0; j < n; j += 1) await close.nth(0).click({ force: true }).catch(() => {});
    await page.waitForTimeout(200);
  }
}

async function shot(name) {
  // 只截视口底部一条带：提示条与留白都进来，方便量位置
  await page.screenshot({ path: `${outDir}/${name}.png`, clip: { x: 0, y: 700, width: 1280, height: 200 } });
  console.log(`shot ${name}`);
}

const VARIANTS = [
  ["信息", "info"],
  ["成功", "success"],
  ["警告", "warning"],
  ["错误", "error"],
];

for (const scheme of ["light", "dark"]) {
  await page.evaluate((s) => { document.documentElement.style.colorScheme = s; }, scheme);
  await page.waitForTimeout(150);
  for (const [variant, slug] of VARIANTS) {
    await closeAll();
    await trigger(variant).click();
    await page.waitForTimeout(420);
    await shot(`snackbar-v2-${slug}-${scheme}`);
  }
  // FAB 场景
  await closeAll();
  await trigger("FAB 场景（上抬避让）").click();
  await page.waitForTimeout(420);
  await shot(`snackbar-v2-fab-${scheme}`);

  // 堆叠：连发 5 条，等稳定后同屏应为 3 条
  await closeAll();
  for (const [variant] of VARIANTS) {
    await trigger(variant).click();
    await page.waitForTimeout(120);
  }
  await trigger("FAB 场景（上抬避让）").click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${outDir}/snackbar-v2-stack-${scheme}.png`, clip: { x: 0, y: 560, width: 1280, height: 340 } });
  console.log(`shot snackbar-v2-stack-${scheme} (${await page.locator(".kima-snackbar").count()} on screen)`);
  console.log("stack boxes:", JSON.stringify(await page.evaluate(() => [...document.querySelectorAll(".kima-snackbar")].map((n) => {
    const b = n.getBoundingClientRect();
    return { text: n.textContent.trim().slice(0, 8), bottom: Math.round(innerHeight - b.bottom), h: Math.round(b.height), w: Math.round(b.width) };
  }))));

  /* 纯普通条堆叠（不含 FAB）：验证 24 / 88 / 152 的标准三档底距。 */
  await closeAll();
  for (const [variant] of VARIANTS.slice(0, 2)) {
    await trigger(variant).click();
    await page.waitForTimeout(140);
  }
  await trigger("错误").click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${outDir}/snackbar-v2-stack-plain-${scheme}.png`, clip: { x: 0, y: 560, width: 1280, height: 340 } });
  console.log(`shot snackbar-v2-stack-plain-${scheme} (${await page.locator(".kima-snackbar").count()} on screen)`);
  console.log("plain stack bottoms:", JSON.stringify(await page.evaluate(() => [...document.querySelectorAll(".kima-snackbar")]
    .map((n) => Math.round(innerHeight - n.getBoundingClientRect().bottom)).sort((a, b) => a - b))));
}

await closeAll();
await browser.close();
