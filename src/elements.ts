/* 注册全部 KIMA 自定义元素并安装样式。 */
import type { Component } from "vue";
import { defineKimaElements } from "./utils/register-elements.ts";

const components = import.meta.glob<Component>("./components/**/*.ce.vue", { eager: true, import: "default" });
const bySlug = Object.fromEntries(Object.entries(components).map(([path, component]) => [
  path.split("/").pop()!.replace(/\.ce\.vue$/, ""),
  component,
]));

export const elements = defineKimaElements(bySlug);
