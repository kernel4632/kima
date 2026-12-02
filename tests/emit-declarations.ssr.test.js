// 全库 emit 声明回归：node --test tests/emit-declarations.ssr.test.js
// 静态扫描源码，任何「emit 了但 defineEmits 没列」的组件都会在这里失败。
// 覆盖组件自身、其直接 import 的 src/utils 帮助函数，以及 defineModel 自动声明的事件。
import test from "node:test";
import assert from "node:assert/strict";
import { audit } from "../scripts/audit-emits.mjs";

test("every emitted event is declared in defineEmits", () => {
  const rows = audit();
  assert.deepEqual(
    rows.map((row) => `${row.file}: ${row.missing.join(", ")}`),
    [],
    "以下组件发出了未声明的事件（Vue 会在宿主控制台报警告）",
  );
});

test("table column-resize and morph-field change stay declared", () => {
  const rows = audit();
  const files = rows.map((row) => row.file);
  assert.ok(!files.some((file) => file.endsWith("data/table.ce.vue")), "table 不能再漏 column-resize");
  assert.ok(!files.some((file) => file.endsWith("core/morph-field.ce.vue")), "morph-field 不能再漏 change");
});
