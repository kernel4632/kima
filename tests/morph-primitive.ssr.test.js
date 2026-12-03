/* 形变原语 SSR：node --test tests/morph-primitive.ssr.test.js
 * 只验渲染结构与状态属性；测量依赖 ResizeObserver / getBoundingClientRect，SSR 不跑。 */
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

test("morph 原语 SSR 渲染根节点、状态与插槽内容", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
  const { componentPaths } = await server.ssrLoadModule("/src/component-paths.js");
  try {
    const Morph = (await server.ssrLoadModule(componentPaths["morph"])).default;
    const html = await renderToString(createSSRApp({
      render: () =>
        h(Morph, { id: "ssr-morph", label: "工具栏", expanded: true, auto: () => null }, {
          default: () => h("div", { "data-morph-part": "bar" }, [
            h("span", { "data-morph-when": "expanded", "data-morph-hidden": "inline" }, "文字"),
          ]),
        }),
    }));
    assert.ok(html.includes("kima-morph"), "root class");
    assert.ok(html.includes('role="group"'), "group semantics when labelled");
    assert.ok(html.includes('aria-label="工具栏"'), "label lands on root");
    assert.ok(html.includes('data-morph-part="bar"'), "host part declared");
    assert.ok(html.includes('data-morph-when="expanded"'), "host visibility part declared");
  } finally {
    await server.close();
  }
});

test("morph 原语 SSR 无 label 时不声明 group；空插槽不炸", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
  const { componentPaths } = await server.ssrLoadModule("/src/component-paths.js");
  try {
    const Morph = (await server.ssrLoadModule(componentPaths["morph"])).default;
    const html = await renderToString(createSSRApp({ render: () => h(Morph) }));
    assert.ok(html.includes("kima-morph"), "root class");
    assert.ok(!html.includes('role="group"'), "no group without label");
  } finally {
    await server.close();
  }
});
