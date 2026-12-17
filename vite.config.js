/* Build the site or one library target with the matching Vue style compiler.
 * Usage: pnpm build (site-dist), pnpm build:lib (both dist entries).
 * New components are discovered whenever Vite loads this configuration.
 */
import { fileURLToPath, URL } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import { generateExports } from "./scripts/components.js";
import { docsPlugin } from "./scripts/docs.js";

export default defineConfig(async ({ mode }) => {
  await generateExports();
  const library = ["lib", "elements", "elements-core", "react"].includes(mode);
  // 两个自定义元素入口共用一个入口名判断：core 只是组件范围不同，构建行为一致。
  const elements = mode === "elements" || mode === "elements-core";
  const core = mode === "elements-core";
  const react = mode === "react";
  const entryName = react ? "kima-react" : core ? "kima-elements-core" : elements ? "kima-elements" : "kima";
  const entryFile = react ? "./src/react.js" : core ? "./src/elements-core.js" : elements ? "./src/elements.js" : "./src/index.js";

  return {
    root: fileURLToPath(new URL("./", import.meta.url)),
    publicDir: library ? false : "public",
    // Do not scan ignored screenshots/old consumers as application entry points.
    optimizeDeps: { entries: mode === "smoke" ? ["tests/smoke-fixture.html"] : ["index.html", "tests/fixture.html"] },
    // The self-contained browser entry must not depend on Node globals.
    define: elements || react ? { "process.env.NODE_ENV": JSON.stringify("production") } : {},
    // Ordinary Vue mounts need extracted CSS; only elements need component.styles.
    plugins: [vue({ customElement: elements || react, compilerOptions: { isCustomElement: (tag) => tag.startsWith("kima-") } }), ...(!library ? [docsPlugin()] : [])],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    build: library ? {
      outDir: "dist",
      // The Vue build clears old library files; the elements build preserves its CSS.
      emptyOutDir: mode === "lib",
      lib: {
        entry: fileURLToPath(new URL(entryFile, import.meta.url)),
        formats: ["es"],
        fileName: () => `${entryName}.js`,
        cssFileName: "style",
      },
      rolldownOptions: {
        // React 入口自带 Vue 运行时（与原生元素入口同款），React 宿主无需安装 Vue。
        external: react ? [/^react(?:\/|$)/, /^react-dom(?:\/|$)/] : elements ? [] : [/^vue(?:\/|$)/, /^@hugeicons\//],
        // 元素产物必须单文件：switch 的守卫式动态注册（@m3e/web）在此内联提升为同步模块。
      },
    } : {
      outDir: "site-dist",
    },
  };
});
