// 新组件 SSR 回归：node --test tests/new-components.ssr.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

const slugs = [
  "fab", "extended-fab", "split-button", "fab-menu",
  "top-app-bar", "bottom-nav", "nav-rail", "toolbar",
  "list-item", "box", "snackbar",
  "time-picker", "image", "carousel", "camera", "map",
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
