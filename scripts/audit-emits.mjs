/* 全库 emit 声明审计：找出「emit 了但 defineEmits 没列」的遗漏。
 * 用法：node scripts/audit-emits.mjs（有遗漏时退出码 1）
 *
 * 判定范围（Vue 只对组件自己发出的字面事件名做 emits 校验）：
 *   1. 组件自身 emit("literal") / emit?.("literal")，含模板里的 @x="emit('literal')"；
 *   2. 组件直接 import 的 src/utils、src/internal 帮助函数发出的事件：
 *      - 字面量事件（remote-options 的 options-load 等）直接并入；
 *      - 模板字符串事件（`update:${key}`）按调用点实参还原：
 *        先在该帮助函数的参数表里找出 `${key}` 对应的形参位置，
 *        再在组件里找到对它的调用，取同位置的字符串字面量实参；
 *   3. defineModel("open") 由 Vue 自动声明 update:open；
 *      defineModel() 无参自动声明 update:modelValue。
 * 帮助函数里存在、但本组件没调用的模板事件不算它的。
 */
import { readFileSync, globSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const LITERAL_EMIT = /\bemit\??\(\s*["'`]([^"'`$]+)["'`]/g;
const TEMPLATE_EMIT = /\bemit\??\(\s*`([^`]+)`/g;

function literalEmits(source) {
  return [...source.matchAll(LITERAL_EMIT)].map((match) => match[1]);
}

/* 找包含 emit(`...${param}`) 的帮助函数，返回 { name, params }。 */
function templateEmitters(helperSource) {
  const result = [];
  for (const match of helperSource.matchAll(/export\s+function\s+([\w$]+)\s*\(([^)]*)\)/g)) {
    const name = match[1];
    const params = match[2].split(",").map((param) => param.trim().split(/[=\s]/)[0]).filter(Boolean);
    const body = match.index ?? 0;
    const end = helperSource.indexOf("\nexport ", body + 1);
    const segment = helperSource.slice(body, end === -1 ? undefined : end);
    for (const emitMatch of segment.matchAll(TEMPLATE_EMIT)) {
      const placeholders = [...emitMatch[1].matchAll(/\$\{([\w$]+)\}/g)].map((entry) => entry[1]);
      if (placeholders.length !== 1) continue;
      const index = params.indexOf(placeholders[0]);
      if (index === -1) continue;
      result.push({ name, template: emitMatch[1], placeholder: placeholders[0], index });
    }
  }
  return result;
}

/* 在组件源码里找 helperName(...) 的调用，取第 index 个实参的字符串字面量。 */
function resolveTemplateEmits(emitter, callSource) {
  const names = [];
  for (const call of callSource.matchAll(new RegExp(`\\b${emitter.name}\\s*\\(([^)]*)\\)`, "g"))) {
    const args = call[1].split(",").map((arg) => arg.trim());
    const raw = args[emitter.index];
    const literal = raw?.match(/^["'`]([^"'`]+)["'`]$/)?.[1];
    if (!literal) continue;
    names.push(emitter.template.replace(new RegExp(`\\$\\{${emitter.placeholder}\\}`, "g"), literal));
  }
  return names;
}

function importedHelpers(file, source) {
  const dir = dirname(file);
  const shared = [resolve(root, "src/utils"), resolve(root, "src/internal")];
  return [...source.matchAll(/from\s+["'](\.[^"']+)["']/g)]
    .map((match) => resolve(dir, match[1]))
    .filter((path) => shared.some((base) => path.startsWith(base)) && path.endsWith(".js"));
}

export function audit() {
  const files = globSync("src/**/*.vue", { cwd: root }).map((file) => resolve(root, file));
  const rows = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const block = source.match(/defineEmits\(([\s\S]*?)\);/);
    if (!block && !/\bemit\??\(/.test(source)) continue;
    const declared = new Set(
      block ? [...block[1].matchAll(/["'`]([^"'`]+)["'`]/g)].map((match) => match[1]) : [],
    );
    for (const match of source.matchAll(/defineModel\(\s*["'`]([^"'`]+)["'`]/g)) declared.add(`update:${match[1]}`);
    if (/defineModel\(/.test(source) && !/defineModel\(\s*["'`]/.test(source)) declared.add("update:modelValue");

    const emitted = new Set(literalEmits(source));
    for (const helper of importedHelpers(file, source)) {
      const helperSource = readFileSync(helper, "utf8");
      for (const name of literalEmits(helperSource)) emitted.add(name);
      for (const emitter of templateEmitters(helperSource)) {
        for (const name of resolveTemplateEmits(emitter, source)) emitted.add(name);
      }
    }
    const relative = file.slice(root.length).replace(/\\/g, "/");
    const missing = [...emitted].filter((name) => !declared.has(name));
    if (missing.length) rows.push({ file: relative, missing, declared: [...declared], emitted: [...emitted] });
  }
  return rows;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rows = audit();
  for (const row of rows) {
    console.log(`${row.file}\n  漏声明: ${row.missing.join(", ")}\n  已声明: ${row.declared.join(", ")}\n  实际发出: ${row.emitted.join(", ")}`);
  }
  console.log(rows.length ? `\n${rows.length} 个组件存在 emit 未声明` : "全部组件 emit 均已声明");
  process.exitCode = rows.length ? 1 : 0;
}
