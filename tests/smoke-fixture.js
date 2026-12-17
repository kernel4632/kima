/* 通用冒烟夹具：注册全部当前组件，把每个组件都渲染一遍，供 smoke.spec.js 检查零报错。 */
import "/src/elements.js";

const components = import.meta.glob("/src/components/**/*.ce.vue", { eager: true, import: "default" });
const slugs = Object.keys(components).map((path) => path.split("/").pop().replace(/\.ce\.vue$/, ""));

const fixture = document.getElementById("fixture");
window.smoke = {
  slugs,
  tags: slugs.map((slug) => `kima-${slug}`),
  events: [],
  mount(html) {
    fixture.innerHTML = html;
  },
};

for (const tag of window.smoke.tags) {
  const el = document.createElement(tag);
  el.setAttribute("data-smoke", "");
  fixture.append(el);
}
document.documentElement.setAttribute("data-ready", "true");
