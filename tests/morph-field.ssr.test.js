// 独立 SSR 回归：node --test tests/morph-field.ssr.test.js
// morph 搜索字段：渲染安全 + props 传递（label→aria-label、width→CSS 变量、受控 open）。
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

test("morph-field SSR renders closed pill with props forwarded", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
  const { componentPaths } = await server.ssrLoadModule('/src/component-paths.js');
  try {
    const morphField = (await server.ssrLoadModule(componentPaths["morph-field"])).default;
    const html = await renderToString(createSSRApp({
      render: () => h(morphField, {
        id: "ssr-morph-field",
        modelValue: "kima",
        placeholder: "搜索…",
        label: "搜索",
        width: "360px",
      }),
    }));
    // 胶囊本体 + 三通道结构齐全，默认收起态。
    assert.ok(html.includes("kima-morph-field"), "root class");
    assert.ok(html.includes('aria-expanded="false"'), "closed by default");
    assert.ok(html.includes("--kima-morph-field-open"), "width prop lands as CSS variable");
    assert.ok(html.includes('aria-label="搜索"'), "label falls to input aria-label");
    assert.ok(html.includes('placeholder="搜索…"'), "placeholder forwarded");
    assert.ok(html.includes('value="kima"'), "modelValue bound to input");
  } finally { await server.close(); }
});

test("morph-field SSR controlled open renders expanded state", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
  const { componentPaths } = await server.ssrLoadModule('/src/component-paths.js');
  try {
    const morphField = (await server.ssrLoadModule(componentPaths["morph-field"])).default;
    const html = await renderToString(createSSRApp({
      render: () => h(morphField, { open: true, label: "搜索" }),
    }));
    assert.ok(html.includes('aria-expanded="true"'), "controlled open renders expanded");
    assert.ok(html.includes("kima-morph-field--active"), "active class");
    assert.ok(!html.includes("kima-morph-field--active") || html.includes('tabindex="0"'), "input focusable when open");
  } finally { await server.close(); }
});
