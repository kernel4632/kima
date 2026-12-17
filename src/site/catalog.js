/* 组件目录：属性与事件由构建时读取组件源码生成；示例自动发现 src/demos/<slug>.vue。
 * 新增组件只需放 src/components/ 和（可选）src/demos/<slug>.vue，首页自动出现。 */
import metadata from "virtual:kima-docs";
import { tierOf } from "../component-tiers.js";

const demos = import.meta.glob("../demos/*.vue", { eager: true, import: "default" });

function demoFor(slug) {
  const key = Object.keys(demos).find((path) => path.endsWith(`/${slug}.vue`));
  return key ? demos[key] : null;
}

export const catalog = metadata
  .map((item) => ({
    ...item,
    name: item.slug.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(""),
    tag: `kima-${item.slug}`,
    tier: tierOf(item.slug) || "experimental",
    demo: demoFor(item.slug),
  }))
  .sort((a, b) => a.slug.localeCompare(b.slug));
