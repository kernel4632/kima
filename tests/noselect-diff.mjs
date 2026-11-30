/* 几何零回归比对：geom-before.json vs geom-after.json，逐值打印差异。 */
import { readFile } from "node:fs/promises";

const before = JSON.parse(await readFile(process.argv[2], "utf8"));
const after = JSON.parse(await readFile(process.argv[3], "utf8"));

const diffs = [];
const same = [];

function walk(a, b, path) {
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") {
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      const field = path.split(".").pop().replace(/\[\d+\]/g, "");
      const isSelectField = /select/i.test(field);
      diffs.push({ path, before: a, after: b, expected: isSelectField && a === "auto" && b === "none" });
    } else same.push(path);
    return;
  }
  if (Array.isArray(a) !== Array.isArray(b)) {
    diffs.push({ path, before: a, after: b });
    return;
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) walk(a[key], b[key], path ? `${path}.${key}` : key);
}

walk(before, after, "");

const expected = diffs.filter((diff) => diff.expected);
const real = diffs.filter((diff) => !diff.expected);

console.log(`字段总数 ${same.length + diffs.length}，完全一致 ${same.length}，差异 ${diffs.length}`);
console.log(`\n=== 预期差异（user-select）===${expected.length ? "" : " 无"}`);
for (const diff of expected) console.log(`  ${diff.path}: ${diff.before} → ${diff.after}`);
console.log(`\n=== 非预期差异${real.length ? "" : "：0（几何零回归）"}`);
for (const diff of real) console.log(`  ${diff.path}: ${JSON.stringify(diff.before)} → ${JSON.stringify(diff.after)}`);

