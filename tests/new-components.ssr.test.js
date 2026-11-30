// 新组件 SSR 回归：node --test tests/new-components.ssr.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

const slugs = [
  "fab", "extended-fab", "split-button", "fab-menu",
  "nav-item",
  "list-item", "snackbar",
  "image",
];

test("all new components SSR safely", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
  const { componentPaths } = await server.ssrLoadModule('/src/component-paths.js');
  try {
    const modules = {};
    for (const slug of slugs) modules[slug] = (await server.ssrLoadModule(componentPaths[slug])).default;
    for (const slug of slugs) {
      // snackbar 默认收起（v-if），SSR 输出空注释——断言不炸即可。
      const html = await renderToString(createSSRApp({ render: () => h(modules[slug], { id: `ssr-${slug}` }) }));
      assert.ok(html.includes(`kima-${slug}`) || slug === "snackbar", slug);
    }
  } finally { await server.close(); }
});

test("list-item renders headline and supporting as separate levels", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
  const { componentPaths } = await server.ssrLoadModule('/src/component-paths.js');
  try {
    const ListItem = (await server.ssrLoadModule(componentPaths["list-item"])).default;
    const html = await renderToString(createSSRApp({
      render: () => h(ListItem, { label: "通知", supporting: "新消息到达时在右下角弹出横幅", value: "a" }),
    }));
    // 主标题与副文本各自独立成节点，副文本不能为空或缺失。
    assert.match(html, /class="kima-list-item__headline"[^>]*>通知</);
    assert.match(html, /class="kima-list-item__supporting"[^>]*>新消息到达时在右下角弹出横幅</);
    // 两行结构走两行高度档。
    assert.match(html, /kima-list-item--2-line/);
    // 没有副文本时退回单行，不多渲染空 span。
    const single = await renderToString(createSSRApp({ render: () => h(ListItem, { label: "单行", value: "b" }) }));
    assert.doesNotMatch(single, /kima-list-item__supporting/);
    assert.match(single, /kima-list-item--1-line/);
  } finally { await server.close(); }
});
