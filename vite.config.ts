/* Build the site or one library target with the matching Vue style compiler.
 * Usage: pnpm build (site-dist), pnpm build:lib (all dist entries).
 * New components are discovered whenever Vite loads this configuration.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, URL } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig, type Plugin, type UserConfig } from "vite";
import { generateExports } from "./scripts/components.ts";
import { docsPlugin } from "./scripts/docs.ts";

/* gb 源码 import './slider.css' with {type:'css'}：Vite 默认把 .css 给成字符串/空模块，
 * lit adoptStyles 要 CSSResult。这里把 slider-core 内的 .css 重定向到虚拟 JS 模块，
 * 文件内容用 lit css`` 包好默认导出，dev 与 build 行为一致。 */
const sliderCoreDir = fileURLToPath(new URL("./src/components/slider-core/", import.meta.url));
const litCss: Plugin = {
  name: "kima-lit-css",
  enforce: "pre",
  resolveId(source, importer) {
    if (!importer?.replace(/\\/g, "/").includes("/slider-core/")) return null;
    const match = /^\.\/([\w-]+)\.css$/.exec(source);
    return match ? `\0kima-lit-css:${match[1]}` : null;
  },
  load(id) {
    if (!id.startsWith("\0kima-lit-css:")) return null;
    const css = readFileSync(join(sliderCoreDir, `${id.slice("\0kima-lit-css:".length)}.css`), "utf8");
    const escaped = css.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
    return `import {css} from "lit";\nexport default css\`${escaped}\`;`;
  },
};

export default defineConfig(async ({ mode }): Promise<UserConfig> => {
  await generateExports();
  const library = ["lib", "elements", "react"].includes(mode);
  const elements = mode === "elements";
  const react = mode === "react";
  const entryName = react ? "kima-react" : elements ? "kima-elements" : "kima";
  const entryFile = react ? "./src/react.ts" : elements ? "./src/elements.ts" : "./src/index.ts";

  return {
    root: fileURLToPath(new URL("./", import.meta.url)),
    publicDir: library ? false : "public",
    // Do not scan ignored screenshots/old consumers as application entry points.
    optimizeDeps: { entries: mode === "smoke" ? ["tests/smoke-fixture.html"] : ["index.html"] },
    // The self-contained browser entry must not depend on Node globals.
    define: elements || react ? { "process.env.NODE_ENV": JSON.stringify("production") } : {},
    // Ordinary Vue mounts need extracted CSS; only elements need component.styles.
    plugins: [vue({ customElement: elements || react, template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith("kima-") } } }), litCss, ...(!library ? [docsPlugin()] : [])],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      /* Windows 事件队列溢出会静默丢文件变更（chokidar 漏了不恢复），vite 缓存随之冻住；
       * 轮询模式主动扫文件，切分支/密集编辑不再冻缓存。 */
      watch: { usePolling: true },
    },
    build: library ? {
      outDir: "dist",
      // The Vue build clears old library files; later builds keep them.
      emptyOutDir: mode === "lib",
      lib: {
        entry: fileURLToPath(new URL(entryFile, import.meta.url)),
        formats: ["es" as const],
        fileName: () => `${entryName}.js`,
        cssFileName: "style",
      },
      rolldownOptions: {
        // React 入口自带 Vue 运行时（与原生元素入口同款），React 宿主无需安装 Vue。
        external: react ? [/^react(?:\/|$)/, /^react-dom(?:\/|$)/] : elements ? [] : [/^vue(?:\/|$)/, /^@iconify\//],
        // 单文件入口把依赖内部的动态 import（如 reka Popover 的模态实现）也并进来，保持零分块。
        ...(elements || react ? { output: { inlineDynamicImports: true } } : {}),
        // 元素产物必须单文件、零外部导入；图标由 Iconify 运行时按名字请求。
      },
    } : {
      outDir: "site-dist",
    },
  };
});
