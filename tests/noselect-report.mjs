/* 把 noselect-measure 的 JSON 压成一张人读的表：四种手势 × 各组件，导出表格行。 */
import { readFile, writeFile } from "node:fs/promises";

const file = process.argv[2];
const data = JSON.parse(await readFile(file, "utf8"));
const rows = [];

for (const [name, value] of Object.entries(data.gestures)) {
  if (value.missing) {
    rows.push({ 目标: name, 行select: "缺失", 单点: value.missing, 双击: "", 拖5: "", 拖30: "", 命中: "", 备注: "" });
    continue;
  }
  for (const mode of ["natural", "held"]) {
    const group = value[mode];
    const pick = (step) => {
      if (!group) return "—";
      const state = group[step];
      if (!state) return "—";
      if (state.missing) return "行已卸载";
      const text = state.text === "" ? "" : `「${state.text.replace(/\n/g, "⏎")}」`;
      /* 只有锚点落在行内的选区才算这一行的证据；
       * 行外的字（弹层关掉后第二击选中了页面文字）单独标出来，不冒充行级结论。 */
      if (text && !state.anchorInsideRow) return `${text}(行外)`;
      return text;
    };
    rows.push({
      目标: `${name}${mode === "held" ? "(冻结)" : ""}`,
      行select: value.rowUserSelect,
      单点: pick("click"),
      双击: pick("dblclick"),
      拖5: pick("drag5"),
      拖30: pick("drag30"),
      命中: value.hit?.class ?? "",
      备注: `caret: ${value.caret?.type ?? ""}/${value.caret?.around ?? ""}${value.invalid ? " 无有效落点" : ""}`,
    });
  }
}

const header = ["目标", "行select", "单点", "双击", "拖5", "拖30", "命中", "备注"];
const widths = header.map((key) => Math.max(key.length * 2, ...rows.map((row) => String(row[key] ?? "").length)));
const line = (cells) => cells.map((cell, index) => {
  const text = String(cell ?? "");
  const pad = widths[index] - text.length;
  return text + " ".repeat(Math.max(0, pad));
}).join(" | ");

console.log(line(header));
console.log(widths.map((width) => "-".repeat(width)).join("-+-"));
for (const row of rows) console.log(line(header.map((key) => row[key] ?? "")));

const out = [
  line(header),
  widths.map((width) => "-".repeat(width)).join("-+-"),
  ...rows.map((row) => line(header.map((key) => row[key] ?? ""))),
  "",
  "=== 交互 ===",
  JSON.stringify(data.interactions, null, 1),
  "",
  "=== 键盘 ===",
  JSON.stringify(data.keyboard, null, 1),
  "",
  "=== 页面错误 ===",
  JSON.stringify(data.pageErrors),
].join("\n");

if (process.argv[3]) await writeFile(process.argv[3], `${out}\n`);


