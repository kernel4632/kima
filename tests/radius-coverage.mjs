/* 圆角覆盖实测：node tests/radius-coverage.mjs
 *
 * 起浏览器打开 /tests/radius-coverage.html（vite dev 需已在跑，默认 5202），
 * 分两轮挂载（不传参 / radius="12"），每轮按"静态件 → 逐个弹层"量，避免
 * 弹层互相抢外部点击。输出三张表：不传参回归 → 传参实测 → 状态恒定性。 */
import { chromium } from "@playwright/test";

const PORT = Number(process.env.KIMA_RADIUS_PORT || 5202);
const url = process.env.KIMA_RADIUS_URL || `http://127.0.0.1:${PORT}/tests/radius-coverage.html`;
const OUT = process.env.KIMA_RADIUS_OUT || "";
const BASELINE_ONLY = process.env.KIMA_RADIUS_BASELINE_ONLY === "1";

/* 需要先打开才能量的条目：id → 打开方式 */
const POPUPS = {
  menu: async (page) => page.click("#case-menu .kima-menu__trigger"),
  select: async (page) => page.click("#case-select .kima-select__trigger"),
  combobox: async (page) => page.click("#case-combobox .kima-combobox__input"),
  tooltip: async (page) => {
    await page.hover("#case-tooltip .kima-tooltip__trigger");
    /* tooltip 的 delay 默认 500ms，它的 Provider 还会再加 skipDelayDuration。 */
    await page.waitForTimeout(900);
  },
  popover: async (page) => page.evaluate(() => window.__radiusSet("popover", true)),
  snackbar: async (page) => page.evaluate(() => window.__radiusSet("snackbar", true)),
  dialog: async (page) => page.evaluate(() => window.__radiusSet("dialog", true)),
};

const CLOSE = {
  tooltip: async (page) => page.mouse.move(0, 0),
  popover: async (page) => page.evaluate(() => window.__radiusSet("popover", false)),
  snackbar: async (page) => page.evaluate(() => window.__radiusSet("snackbar", false)),
  dialog: async (page) => page.evaluate(() => window.__radiusSet("dialog", false)),
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
page.on("console", (message) => { if (message.type() === "error") console.error("[page]", message.text()); });
page.on("pageerror", (error) => console.error("[pageerror]", error.message));
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.documentElement.dataset.ready === "true", null, { timeout: 20000 });

const STATIC_IDS = ["button", "badge", "list-item", "checkbox", "extended-fab", "fab", "fab-menu",
  "loading-indicator", "morph-field", "progress", "slider", "split-button", "switch", "tabs",
  "text-field", "tree", "table", "image", "skeleton", "radio-group", "textarea",
  "breadcrumb-item", "collapsible", "nav-item"];

async function collect(radius) {
  await page.evaluate((value) => window.__radiusMount(value), radius);
  const rows = [];
  rows.push(...await page.evaluate((ids) => window.__radiusMeasureIds(ids), STATIC_IDS));

  for (const [id, open] of Object.entries(POPUPS)) {
    await open(page);
    await page.waitForTimeout(id === "dialog" ? 240 : 560);
    rows.push(...await page.evaluate((ids) => window.__radiusMeasureIds(ids), [id]));
    const close = CLOSE[id];
    if (close) await close(page);
    else await page.keyboard.press("Escape");
    await page.waitForTimeout(id === "dialog" ? 200 : 260);
  }

  const states = radius === undefined ? null : await page.evaluate(() => window.__radiusStates());
  return { rows, states };
}

const baseline = await collect(undefined);
const parameterized = BASELINE_ONLY ? { rows: [], states: null } : await collect(12);
await browser.close();

if (OUT) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(OUT, JSON.stringify({ baseline, parameterized }, null, 2), "utf8");
  console.log(`wrote ${OUT}`);
  process.exit(0);
}

const byId = (rows) => Object.fromEntries(rows.map((row) => [row.id, row]));
const baseIndex = byId(baseline.rows);
const paramIndex = byId(parameterized.rows);
const ALL_IDS = ["button", "badge", "dialog", "menu", "list-item", "snackbar", "checkbox", "combobox",
  "extended-fab", "fab", "fab-menu", "loading-indicator", "morph-field", "progress", "select", "slider",
  "split-button", "switch", "tabs", "text-field", "tooltip", "tree", "table", "image", "skeleton",
  "radio-group", "textarea", "popover", "breadcrumb-item", "collapsible", "nav-item"];

const fmt = (value) => (value === undefined || value === null ? "-" : String(value));
const joined = ALL_IDS.map((id) => {
  const base = baseIndex[id] || { id, missing: true };
  const param = paramIndex[id] || { id, missing: true };
  const state = (parameterized.states || {})[id] || {};
  return {
    component: id,
    defaultRadius: fmt(base.radius),
    defaultData: String(Boolean(base.hasData)),
    short: fmt(param.short),
    radius12: fmt(param.radius),
    ratio: fmt(param.ratio),
    states: [state.rest, state.active, state.focus].map(fmt).join("/"),
    missing: base.missing || param.missing ? "MISSING" : "",
  };
});

const headers = ["component", "default", "data?", "short", "r=12", "ratio", "rest/active/focus"];
const lines = [headers, ...joined.map((row) => [row.component, row.defaultRadius, row.defaultData, row.short, row.radius12, row.ratio, row.states])];
const widths = headers.map((header, index) => Math.max(...lines.map((line) => String(line[index]).length)));
for (const line of lines) console.log(line.map((value, index) => String(value).padEnd(widths[index])).join("  "));
console.log();

const missing = joined.filter((row) => row.missing);
const withDataByDefault = joined.filter((row) => row.defaultData === "true");
const clamped = ALL_IDS.map((id) => paramIndex[id]).filter((row) => row && (row.radius <= 2.01 || row.radius >= 21.99));
const exact = ALL_IDS.map((id) => paramIndex[id]).filter((row) => row?.ratio != null && Math.abs(row.ratio - 0.3) < 0.005);
const offRatio = ALL_IDS.map((id) => paramIndex[id]).filter((row) => row?.ratio != null && Math.abs(row.ratio - 0.3) >= 0.005 && !(row.radius <= 2.01 || row.radius >= 21.99));
const changedStates = Object.entries(parameterized.states || {}).filter(([, state]) => {
  const values = [state.rest, state.active, state.focus].filter((value) => value !== undefined);
  return values.length > 1 && new Set(values).size > 1;
});

console.log("MISSING:", missing.map((row) => row.component).join(", ") || "none");
console.log("default carries data-kima-radius (must be empty):", withDataByDefault.map((row) => row.component).join(", ") || "none");
console.log("ratio == 0.3:", `${exact.length}/${ALL_IDS.length}`);
console.log("ratio != 0.3 not clamped:", offRatio.map((row) => `${row.id}=${row.ratio}`).join(", ") || "none");
console.log("clamped (MIN 2 / MAX 22):", clamped.map((row) => `${row.id}=${row.radius}`).join(", ") || "none");
console.log("radius changed across states (must be empty):", changedStates.map(([id]) => id).join(", ") || "none");

process.exitCode = missing.length || withDataByDefault.length || offRatio.length || changedStates.length ? 1 : 0;
