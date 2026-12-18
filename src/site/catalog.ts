/* 组件目录：属性与事件由构建时读取组件源码生成；示例自动发现 src/demos/<slug>.vue。
 * 分类直接来自组件所在的文件夹名（src/components/<group>/xxx.ce.vue），不用任何名单；
 * 直接放 src/components/xxx.ce.vue 则归入“未分类”。
 * 新增组件只需放 src/components/ 和（可选）src/demos/<slug>.vue，首页自动出现。 */
import type { Component } from "vue";
import metadata from "virtual:kima-docs";
import { GROUP_LABELS, groupMeta } from "./groups.ts";

const demos = import.meta.glob<Component>("../demos/*.vue", { eager: true, import: "default" });
const components = import.meta.glob<Component>("../components/**/*.ce.vue", { eager: true, import: "default" });

const find = (modules: Record<string, Component>, suffix: string) =>
  modules[Object.keys(modules).find((path) => path.endsWith(suffix)) ?? ""] ?? null;

export const catalog = metadata
  .map((item) => ({
    ...item,
    name: item.slug.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(""),
    tag: `kima-${item.slug}`,
    demo: find(demos, `/${item.slug}.vue`),
    component: find(components, `/${item.slug}.ce.vue`),
  }))
  .sort((a, b) => a.slug.localeCompare(b.slug));

export type CatalogItem = (typeof catalog)[number];

/* 目录名排序：已登记分类按 GROUP_LABELS 顺序，未知分类排后面按字母。 */
const order = (id: string) => {
  const index = Object.keys(GROUP_LABELS).indexOf(id);
  return index === -1 ? Infinity : index;
};

export const groups = [...new Set(catalog.map((item) => item.group))]
  .sort((a, b) => order(a) - order(b) || a.localeCompare(b))
  .map((id) => ({ ...groupMeta(id), items: catalog.filter((item) => item.group === id) }));
