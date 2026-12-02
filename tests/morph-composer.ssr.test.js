// 形变输入区 SSR 回归：node --test tests/morph-composer.ssr.test.js
// 外壳只渲染结构，编辑器由宿主插槽决定；SSR 不能碰 ResizeObserver / window。
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

test("morph-composer SSR renders wrapper, slots and props without DOM APIs", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
  const { componentPaths } = await server.ssrLoadModule("/src/component-paths.js");
  try {
    const Composer = (await server.ssrLoadModule(componentPaths["morph-composer"])).default;
    const html = await renderToString(createSSRApp({
      render: () =>
        h(Composer, { id: "ssr-composer", label: "消息输入", expanded: true }, {
          default: () => h("textarea", { rows: 1, class: "host-editor" }),
          attachments: () => h("span", { class: "host-file" }, "设计稿.pdf"),
          leading: () => h("button", { type: "button" }, "附件"),
          actions: () => h("button", { type: "button" }, "发送"),
        }),
    }));
    assert.ok(html.includes("kima-morph-composer"), "root class");
    assert.ok(html.includes("kima-morph-composer--expanded"), "controlled expanded state");
    assert.ok(html.includes("kima-morph-composer__editor-content"), "editor host");
    assert.ok(html.includes('class="host-editor"'), "host editor rendered inside slot");
    assert.ok(html.includes("设计稿.pdf"), "attachments slot");
    assert.ok(html.includes("发送"), "actions slot");
    assert.ok(html.includes('aria-label="消息输入"'), "label lands on group");
  } finally {
    await server.close();
  }
});

test("morph-composer SSR defaults to collapsed and tolerates empty slots", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
  const { componentPaths } = await server.ssrLoadModule("/src/component-paths.js");
  try {
    const Composer = (await server.ssrLoadModule(componentPaths["morph-composer"])).default;
    const html = await renderToString(createSSRApp({ render: () => h(Composer) }));
    assert.ok(!html.includes("kima-morph-composer--expanded"), "uncontrolled starts collapsed");
    assert.ok(html.includes('role="group"'), "group semantics");
  } finally {
    await server.close();
  }
});
