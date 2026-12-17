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
  const library = ["lib", "elements", "react"].includes(mode);
  const elements = mode === "elements";
  const react = mode === "react";
  const entryName = react ? "kima-react" : elements ? "kima-elements" : "kima";
  const entryFile = react ? "./src/react.js" : elements ? "./src/elements.js" : "./src/index.js";

  return {
    root: fileURLToPath(new URL("./", import.meta.url)),
    publicDir: library ? false : "public",
    // Do not scan ignored screenshots/old consumers as application entry points.
    optimizeDeps: { entries: mode === "smoke" ? ["tests/smoke-fixture.html"] : ["index.html"] },
    // The self-contained browser entry must not depend on Node globals.
    define: elements || react ? { "process.env.NODE_ENV": JSON.stringify("production") } : {},
    // Ordinary Vue mounts need extracted CSS; only elements need component.styles.
    plugins: [vue({ customElement: elements || react, compilerOptions: { isCustomElement: (tag) => tag.startsWith("kima-") } }), ...(!library ? [docsPlugin()] : [])],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
        ...(elements || react ? { "@hugeicons/core-free-icons/loader": fileURLToPath(new URL("./src/utils/icon-loader.js", import.meta.url)) } : {}),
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
        // 元素产物主文件零静态导入；图标由 src/utils/icon-loader.js 从 dist/icons/ 按需加载。
        output: elements || react ? { inlineDynamicImports: true } : undefined,
      },
    } : {
      outDir: "site-dist",
    },
  };
});
