/* 通用冒烟夹具：注册全部当前组件，把每个组件都渲染一遍，供 smoke.spec.ts 检查零报错。 */
import "../src/elements.ts";

declare global {
  interface Window {
    smoke: { slugs: string[]; tags: string[] };
  }
}

const components = import.meta.glob("../src/components/**/*.ce.vue", { eager: true, import: "default" });
const slugs = Object.keys(components).map((path) => path.split("/").pop()!.replace(/\.ce\.vue$/, ""));
const tags = slugs.map((slug) => `kima-${slug}`);
window.smoke = { slugs, tags };

const fixture = document.getElementById("fixture")!;
for (const tag of tags) {
  const el = document.createElement(tag);
  el.setAttribute("data-smoke", "");
  fixture.append(el);
}
document.documentElement.setAttribute("data-ready", "true");
