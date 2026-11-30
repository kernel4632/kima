/* 不传参回归对比：node tests/radius-regression.mjs before.json after.json
 * 逐组件比 baseline 的 computed border-radius（不传 radius 时）以及是否携带 data 属性。 */
import { readFileSync } from "node:fs";

const [, , beforePath, afterPath] = process.argv;
if (!beforePath || !afterPath) {
  console.error("usage: node tests/radius-regression.mjs <before.json> <after.json>");
  process.exit(2);
}

const before = JSON.parse(readFileSync(beforePath, "utf8")).baseline.rows;
const after = JSON.parse(readFileSync(afterPath, "utf8")).baseline.rows;
const byId = (rows) => Object.fromEntries(rows.map((row) => [row.id, row]));

const beforeIndex = byId(before);
const afterIndex = byId(after);
const ids = [...new Set([...Object.keys(beforeIndex), ...Object.keys(afterIndex)])].sort();

const fmt = (value) => (value === undefined || value === null ? "-" : String(value));
const results = ids.map((id) => {
  const a = beforeIndex[id];
  const b = afterIndex[id];
  const radiusSame = a && b ? Math.abs(a.radius - b.radius) < 0.02 : false;
  const sizeSame = a && b ? Math.abs(a.short - b.short) < 0.6 : false;
  const noData = b ? b.hasData === false : false;
  return { id, before: fmt(a?.radius), after: fmt(b?.radius), sizeBefore: fmt(a?.short), sizeAfter: fmt(b?.short), radiusSame, sizeSame, noData };
});

const headers = ["component", "radius(before)", "radius(after)", "short(before)", "short(after)", "same", "no data"];
const lines = [headers, ...results.map((row) => [row.id, row.before, row.after, row.sizeBefore, row.sizeAfter, row.radiusSame ? "ok" : "DIFF", row.noData ? "ok" : "DATA"])];
const widths = headers.map((header, index) => Math.max(...lines.map((line) => String(line[index]).length)));
for (const line of lines) console.log(line.map((value, index) => String(value).padEnd(widths[index])).join("  "));

const radiusDiffs = results.filter((row) => !row.radiusSame);
const withData = results.filter((row) => !row.noData);
const sizeDiffs = results.filter((row) => !row.sizeSame);
console.log();
console.log(`radius identical: ${results.length - radiusDiffs.length}/${results.length}`);
console.log("radius differs:", radiusDiffs.map((row) => `${row.id} ${row.before}->${row.after}`).join(", ") || "none");
console.log("carries data-kima-radius by default (must be none):", withData.map((row) => row.id).join(", ") || "none");
console.log("size differs (layout drift check):", sizeDiffs.map((row) => `${row.id} ${row.sizeBefore}->${row.sizeAfter}`).join(", ") || "none");
process.exitCode = radiusDiffs.length || withData.length ? 1 : 0;
