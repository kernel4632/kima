/* 组件目录：属性与事件由构建时读取组件源码生成；示例自动发现 src/demos/<slug>.vue。
 * 分类直接来自组件所在的文件夹名（src/components/<group>/xxx.ce.vue），不用任何名单；
 * 直接放 src/components/xxx.ce.vue 则归入“未分类”。
 * 新增组件只需放 src/components/ 和（可选）src/demos/<slug>.vue，首页自动出现。 */
import metadata from "virtual:kima-docs";
import { GROUP_LABELS, groupMeta } from "./groups.js";

const demos = import.meta.glob("../demos/*.vue", { eager: true, import: "default" });
const components = import.meta.glob("../components/**/*.ce.vue", { eager: true, import: "default" });

function demoFor(slug) {
  const key = Object.keys(demos).find((path) => path.endsWith(`/${slug}.vue`));
  return key ? demos[key] : null;
}

function componentFor(slug) {
  const key = Object.keys(components).find((path) => path.endsWith(`/${slug}.ce.vue`));
  return key ? components[key] : null;
}

export const catalog = metadata
  .map((item) => ({
    ...item,
    name: item.slug.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(""),
    tag: `kima-${item.slug}`,
    demo: demoFor(item.slug),
    component: componentFor(item.slug),
    variants: item.variants || [],
  }))
  .sort((a, b) => a.slug.localeCompare(b.slug));

/* 目录名排序：已登记分类按 GROUP_LABELS 顺序，未知分类排后面按字母。 */
export const groups = [...new Set(catalog.map((item) => item.group))]
  .sort((a, b) => {
    const ia = Object.keys(GROUP_LABELS).indexOf(a);
    const ib = Object.keys(GROUP_LABELS).indexOf(b);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    return a.localeCompare(b);
  })
  .map((id) => ({
    ...groupMeta(id),
    items: catalog.filter((item) => item.group === id),
  }));
