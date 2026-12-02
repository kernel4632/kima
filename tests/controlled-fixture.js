/* 受控 / 非受控回归页：Vue SFC 直挂 + 自定义元素（light DOM）同页。
 *
 * 受控判定的唯一依据是「宿主有没有显式传这个 prop」，不是值真假：
 *   - Vue 侧看 vnode.props 里有没有该 key（:open="false" 也算传了）；
 *   - CE 侧看公开 property 是否已被外部写过（Vue 的 _resolveProps 会先把
 *     属性/赋值灌进元素，之后内部再回写就等于自己声明「我受控」）。
 * 两处判定都收在 utils/model.js，组件不再各自猜。 */
import "../src/styles/_tokens.scss";
import "../src/elements.js";
import { createApp, nextTick } from "vue";
import VueCase from "./controlled-fixture.vue";

const menuItems = [
  { value: "a", label: "选项 A" },
  { value: "b", label: "选项 B" },
];

const ceRoot = document.getElementById("ce-root");
const ceMenu = document.getElementById("ce-menu");
ceMenu.items = menuItems;
ceMenu.checked = {};

const ceUpdates = [];
for (const id of ["ce-claimed", "ce-free", "ce-pop", "ce-menu", "ce-morph"]) {
  document.getElementById(id).addEventListener("update:open", (event) => {
    ceUpdates.push({ id, value: event.detail[0] });
  });
}

const app = createApp(VueCase);
app.mount("#vue-root");

const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

window.controlled = {
  ceUpdates,
  async ready() {
    await nextTick();
    await frame();
  },
  async setVue(key, value) {
    window.vueCase.set(key, value);
    await nextTick();
    await frame();
  },
  /* 外部写 CE 公开 property：与 Vue 的 _resolveProps 同一入口，代表「父级显式传入」。 */
  async setCe(id, key, value) {
    document.getElementById(id)[key] = value;
    await nextTick();
    await frame();
  },
  /* 点击触发钮（组件根内部真实按钮，不点宿主）。 */
  async click(selector) {
    const root = document.querySelector(selector);
    const target = root?.matches("button") ? root : root?.querySelector("button, .kima-menu__trigger, .kima-collapsible .kima-button");
    if (!target) throw new Error(`找不到可点击目标：${selector}`);
    target.click();
    await nextTick();
    await frame();
  },
  read(id) {
    const host = document.getElementById(id);
    const expanded = host.querySelector("[aria-expanded]");
    const content = host.querySelector(".kima-collapsible__content");
    const panel = content?.parentElement ?? null;
    const style = panel ? getComputedStyle(panel) : null;
    return {
      ariaExpanded: expanded?.getAttribute("aria-expanded") ?? null,
      display: style?.display ?? null,
      visibility: style?.visibility ?? null,
      height: panel ? Math.round(panel.getBoundingClientRect().height) : null,
      hidden: panel?.getAttribute("aria-hidden") ?? null,
    };
  },
};
document.documentElement.dataset.ready = "true";
