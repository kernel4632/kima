/* 全局类型：虚拟模块、SCSS 内联导入。 */
/// <reference types="vite/client" />

declare module "virtual:kima-docs" {
  const entries: Array<import("../scripts/parse-component.ts").ParsedComponent & { slug: string; group: string }>;
  export default entries;
}
