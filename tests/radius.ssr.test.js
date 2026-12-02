// 感知圆角回归：node --test tests/radius.ssr.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

test("radius resolver: numbers, semantic names, full", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
  try {
    const { resolveRadius } = await server.ssrLoadModule("/src/utils/radius.js");
    assert.deepEqual(resolveRadius("12"), { mode: "normalized", ratio: "0.3" });
    assert.deepEqual(resolveRadius(12), { mode: "normalized", ratio: "0.3" });
    assert.deepEqual(resolveRadius("12px"), { mode: "normalized", ratio: "0.3" });
    assert.deepEqual(resolveRadius("panel"), { mode: "normalized", ratio: "var(--kima-radius-ratio-panel)" });
    assert.deepEqual(resolveRadius("FULL"), { mode: "full" });
    assert.deepEqual(resolveRadius("round"), { mode: "full" });
    assert.deepEqual(resolveRadius("0"), { mode: "square" });
    assert.deepEqual(resolveRadius(null), { mode: null });
    assert.deepEqual(resolveRadius(""), { mode: null });
    assert.deepEqual(resolveRadius("bogus"), { mode: null });
  } finally {
    await server.close();
  }
});

test("radius prop renders data hooks without changing default markup", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
  try {
    const { componentPaths } = await server.ssrLoadModule("/src/component-paths.js");
    const button = (await server.ssrLoadModule(componentPaths.button)).default;
    const badge = (await server.ssrLoadModule(componentPaths.badge)).default;
    const dialog = (await server.ssrLoadModule(componentPaths.dialog)).default;

    const withRadius = await renderToString(createSSRApp({
      render: () => h(button, { radius: 12 }, () => "保存"),
    }));
    assert.match(withRadius, /data-kima-radius="normalized"/);
    assert.match(withRadius, /--kima-radius-ratio:\s*0\.3/);

    const withoutRadius = await renderToString(createSSRApp({
      render: () => h(button, {}, () => "保存"),
    }));
    assert.doesNotMatch(withoutRadius, /data-kima-radius/);
    assert.doesNotMatch(withoutRadius, /--kima-radius-ratio/);

    const badgeHtml = await renderToString(createSSRApp({
      render: () => h(badge, { radius: "full", value: 8 }),
    }));
    assert.match(badgeHtml, /data-kima-radius="full"/);
    assert.doesNotMatch(badgeHtml, /--kima-radius-ratio/);

    const dialogHtml = await renderToString(createSSRApp({
      render: () => h(dialog, { radius: "panel", title: "设置" }, () => "内容"),
    }));
    assert.match(dialogHtml, /data-kima-radius="normalized"[^>]*class="kima-dialog__panel/);
    assert.match(dialogHtml, /--kima-radius-ratio:\s*var\(--kima-radius-ratio-panel\)/);
  } finally {
    await server.close();
  }
});

test("every component accepts the radius prop and stays silent without it", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
  try {
    const { componentPaths } = await server.ssrLoadModule("/src/component-paths.js");
    const cases = {
      "list-item": {}, snackbar: {}, badge: {}, button: {}, checkbox: {}, combobox: {},
      dialog: {}, "fab-menu": {}, fab: {}, "loading-indicator": {},
      menu: {}, "morph-field": {}, progress: {}, select: {}, slider: {}, "split-button": {},
      switch: {}, tabs: {}, "text-field": {}, tooltip: {}, tree: {}, table: {}, image: {},
      skeleton: {}, "radio-group": {}, textarea: {}, popover: {}, "breadcrumb-item": {},
      collapsible: {}, "nav-item": {}, "morph-composer": {},
    };
    /* 这些组件的造型件只在弹层打开时才挂载（SSR 默认关闭）：不要求首屏带钩子，
     * 但必须保证"不传参完全无痕"。其余组件首屏即应带钩子。 */
    const closedByDefault = new Set(["snackbar", "combobox", "menu", "select", "tooltip", "popover"]);
    const failures = [];
    for (const [slug, extra] of Object.entries(cases)) {
      const component = (await server.ssrLoadModule(componentPaths[slug])).default;
      let html;
      try {
        html = await renderToString(createSSRApp({
          render: () => h(component, { radius: 12, ...extra }),
        }));
      } catch (error) {
        failures.push(`${slug}: render threw (${error.message})`);
        continue;
      }
      if (!closedByDefault.has(slug) && !/data-kima-radius="normalized"/.test(html)) failures.push(`${slug}: no radius hook`);
      if (closedByDefault.has(slug) && /data-kima-radius/.test(html)) failures.push(`${slug}: closed popup rendered a hook`);
      const plain = await renderToString(createSSRApp({ render: () => h(component, { ...extra }) }));
      if (/data-kima-radius/.test(plain)) failures.push(`${slug}: hook leaks without radius`);
      if (/--kima-radius-ratio/.test(plain)) failures.push(`${slug}: ratio leaks without radius`);
    }
    assert.deepEqual(failures, []);
    assert.equal(Object.keys(cases).length, 31);
  } finally {
    await server.close();
  }
});
