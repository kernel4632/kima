/* Morph 内容层静态审计：把「容器平滑、内容瞬跳」这类测量排查不出的坑
 * 变成构建红灯。用法：node scripts/audit-morph.mjs，有违禁时退出码 1。
 *
 * 扫描所有含 data-morph- 契约属性的 .vue 文件，检查两态分支里的已知违禁：
 *   1. line-clamp 出现在按 data-morph-expanded 分支的规则里
 *      —— clamp 是离散属性，两态切换必然一帧跳完；
 *        card/media 双双中招，media 还因展开态忘删而永久读不到全文。
 *   2. display: none / visibility: hidden 出现在显隐契约分支里
 *      —— 没有上一帧，瞬现瞬消。正确做法是常驻 DOM + when/hidden 通道。
 *   3. transition 声明里含 font-weight（面向静态字体）
 *      —— 静态字体不插值字重，这行等于没写；正确做法是两层字重叠 opacity。
 *   4. transition 声明里含 grid-template-columns
 *      —— 轨道数不可插值，两态分支里必然瞬跳。
 *   5. mask-image 手搓渐隐（@property + fade 变量）
 *      —— 契约已有 data-morph-hidden="text"，别再手写一遍。
 *
 * 判定口径：只看「写在 data-morph-expanded 分支下」或「写在挂了契约属性的
 * 选择器上」的规则；全局规则不归 morph 管，不误报。
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const violations = [];

const RULES = [
  {
    id: "line-clamp-in-morph-branch",
    message: "line-clamp 写在 morph 两态分支里：clamp 是离散属性，切换必然一帧跳完。改用高度窗口 + data-morph-hidden=\"text\" 渐隐；若摘要态需要省略号，让 clamp 只在收起终帧落下（值走可动画的自定义属性变量）。",
    test: (line, context) => {
      if (!/line-clamp\s*:/.test(line) || !context.inMorphBranch) return false;
      /* 值是 var(--animatable-custom-property) = 终帧才落下的规避写法，放行。 */
      return !/line-clamp\s*:\s*var\(--/.test(line);
    },
  },
  {
    id: "display-none-in-morph-branch",
    message: "display:none 写在 morph 两态分支里：没有上一帧，瞬现瞬消。改用 data-morph-when / data-morph-hidden 通道，或常驻 DOM 交叉淡入。",
    test: (line, context) => /display\s*:\s*none/.test(line) && context.inMorphBranch,
  },
  {
    id: "transition-font-weight",
    message: "transition 里含 font-weight：静态字体不插值字重，这行等于没写。改用两层字重叠加、切 opacity。",
    test: (line) => /transition[^;]*\bfont-weight\b/.test(line),
  },
  {
    id: "transition-grid-template",
    message: "transition 里含 grid-template-columns：轨道数不可插值，必然瞬跳。两态保持同轨道数，或接受瞬跳并说明。",
    test: (line) => /transition[^;]*\bgrid-template-columns\b/.test(line),
  },
  {
    id: "handmade-mask-fade",
    message: "手搓 mask 渐隐（@property fade 变量）：契约已有 data-morph-hidden=\"text\"，删掉手写版本。",
    test: (line) => /mask-image\s*:\s*linear-gradient/.test(line),
  },
];

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      if (entry === "node_modules" || entry === "dist" || entry === ".git") continue;
      walk(path, files);
    } else if (entry.endsWith(".vue")) {
      files.push(path);
    }
  }
  return files;
}

function auditVue(source, file) {
  const lines = source.split("\n");
  /* 粗粒度状态：当前是否处于「按 data-morph-expanded 分支的规则块」或
   * 「选择器里含契约属性（data-morph-when/hidden/height）的规则块」。
   * SCSS 嵌套用花括号深度跟踪。 */
  let inMorphBranch = false;
  let morphDepth = -1;
  let depth = 0;
  let inStyle = false;

  lines.forEach((line, index) => {
    if (/<style/.test(line)) inStyle = true;
    if (/<\/style>/.test(line)) inStyle = false;
    if (!inStyle) return;

    const open = (line.match(/\{/g) || []).length;
    const close = (line.match(/\}/g) || []).length;

    if (morphDepth < 0 && (/\[data-morph-expanded/.test(line) || /\[data-morph-(when|hidden|height)/.test(line))) {
      morphDepth = depth;
      inMorphBranch = true;
    }
    depth += open - close;
    if (morphDepth >= 0 && depth <= morphDepth) {
      morphDepth = -1;
      inMorphBranch = false;
    }

    const context = { inMorphBranch };
    for (const rule of RULES) {
      if (rule.test(line, context)) {
        violations.push({
          file: file.replace(root, ""),
          line: index + 1,
          id: rule.id,
          message: rule.message,
          source: line.trim().slice(0, 90),
        });
      }
    }
  });
}

const files = walk(join(root, "src"));
for (const file of files) {
  if (!/data-morph-|morph/.test(readFileSync(file, "utf8"))) continue;
  auditVue(readFileSync(file, "utf8"), file);
}

if (violations.length) {
  console.error(`morph 审计：${violations.length} 处违禁\n`);
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line}  [${v.id}]`);
    console.error(`    ${v.source}`);
    console.error(`    → ${v.message}\n`);
  }
  process.exit(1);
}
console.log("morph 审计：内容层无已知违禁");
