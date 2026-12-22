/* 全局类型：虚拟模块、SCSS 内联导入。 */
/// <reference types="vite/client" />

declare module "virtual:kima-docs" {
  const entries: Array<import("../scripts/parse-component.ts").ParsedComponent & { slug: string; group: string }>;
  export default entries;
}

/* slider-core 里 gb 源码 `import styles from './slider.css' with {type:'css'}`：
 * 运行时由 vite.config 的 kima-lit-css 插件包成 lit CSSResult，类型按 CSSResult 走。 */
declare module "*.css" {
  const css: import("lit").CSSResultOrNative;
  export default css;
}
