/* 感知圆角实测：挂真实 SFC，量 computed border-radius。
 * 结果写到 window.__radiusReport，供 agent-browser eval 读取。 */
import { createApp, h, nextTick, ref } from "vue";
import "../src/styles/_tokens.scss";
import {
  KimaBadge,
  KimaButton,
  KimaDialog,
  KimaMenu,
} from "../src/index.js";

const px = (value) => Math.round(Number.parseFloat(value) * 100) / 100;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function row(label, el, extra = {}) {
  const rect = el.getBoundingClientRect();
  const width = px(rect.width);
  const height = px(rect.height);
  const short = px(Math.min(width, height));
  const radius = px(getComputedStyle(el).borderTopLeftRadius);
  return {
    label,
    width,
    height,
    short,
    radius,
    ratio: short > 0 ? Math.round((radius / short) * 10000) / 10000 : null,
    clampMin: radius <= 2.01,
    clampMax: Boolean(extra.hasMax) && radius >= extra.max - 0.01,
    ...extra,
  };
}

const FILL = "width:100%;height:100%;min-height:0;min-width:0";

function fillBox(short, child) {
  return h("div", { class: "probe-box", "data-short": String(short) }, [child]);
}

const dialogDefault = ref(false);
const dialog12 = ref(false);
const dialogPanel = ref(false);

const App = {
  setup() {
    return () => h("div", {}, [
      h("section", { id: "normalization" }, [
        h("h2", {}, "归一性"),
        h("div", { class: "probe-row" }, [
          fillBox(32, h(KimaButton, { radius: "12", style: FILL }, () => "32")),
          fillBox(40, h(KimaButton, { radius: "12", style: FILL }, () => "40")),
          fillBox(64, h(KimaButton, { radius: "12", style: FILL }, () => "64")),
          fillBox(200, h(KimaButton, { radius: "12", style: FILL }, () => "200")),
        ]),
      ]),
      h("section", { id: "components" }, [
        h("h2", {}, "组件圆角"),
        h("div", { class: "stack" }, [
          h("div", { class: "probe-row" }, [
            h(KimaButton, { id: "btn-default" }, () => "默认"),
            h(KimaButton, { id: "btn-12", radius: "12" }, () => "radius 12"),
            h(KimaButton, { id: "btn-panel", radius: "panel" }, () => "radius panel"),
          ]),
          h("div", { class: "probe-row" }, [
            h(KimaButton, { id: "btn-h32", radius: "12", style: "min-height:32px" }, () => "高 32"),
            h(KimaButton, { id: "btn-h44", radius: "12", style: "min-height:44px" }, () => "高 44"),
            h(KimaButton, { id: "btn-icon-default", iconOnly: true, label: "默认图标" }, () => "＋"),
            h(KimaButton, { id: "btn-icon-12", iconOnly: true, label: "半径 12", radius: "12" }, () => "＋"),
            h(KimaButton, { id: "btn-icon-panel", iconOnly: true, label: "面板半径", radius: "panel" }, () => "＋"),
          ]),
          h("div", { class: "probe-row" }, [
            h(KimaBadge, { id: "badge-default", value: "8" }),
            h(KimaBadge, { id: "badge-12", value: "8", radius: "12" }),
            h(KimaBadge, { id: "badge-panel", value: "8", radius: "panel" }),
            h(KimaBadge, { id: "badge-dot", dot: true, radius: "12" }),
          ]),
          h("div", { class: "probe-row" }, [
            h(KimaMenu, { id: "menu-default", items: [{ value: "a", label: "一" }], label: "默认" }),
            h(KimaMenu, { id: "menu-12", items: [{ value: "a", label: "一" }], label: "半径 12", radius: "12" }),
            h(KimaMenu, { id: "menu-panel", items: [{ value: "a", label: "一" }], label: "面板半径", radius: "panel" }),
          ]),
        ]),
      ]),
      h("section", { id: "visual" }, [
        h("h2", {}, "视觉同框"),
        h("div", { class: "probe-row" }, [
          h(KimaButton, { id: "visual-btn", radius: "panel" }, () => "小按钮"),
          h(KimaButton, { id: "visual-btn-44", radius: "panel", style: "min-height:44px" }, () => "44 按钮"),
          h(KimaBadge, { id: "visual-badge", radius: "panel", value: "12" }),
        ]),
      ]),
      h(KimaDialog, {
        id: "dialog-default",
        title: "默认圆角",
        open: dialogDefault.value,
        "onUpdate:open": (value) => { dialogDefault.value = value; },
      }, () => "默认"),
      h(KimaDialog, {
        id: "dialog-12",
        title: "radius 12",
        radius: "12",
        open: dialog12.value,
        "onUpdate:open": (value) => { dialog12.value = value; },
      }, () => "十二"),
      h(KimaDialog, {
        id: "dialog-panel",
        title: "radius panel",
        radius: "panel",
        open: dialogPanel.value,
        "onUpdate:open": (value) => { dialogPanel.value = value; },
      }, () => "面板"),
    ]);
  },
};

createApp(App).mount(document.getElementById("app-root"));

async function report() {
  await nextTick();
  await wait(300);

  const out = { normalization: [], components: [], dialog: [], menu: [] };

  for (const short of [32, 40, 64, 200]) {
    const box = document.querySelector(`.probe-box[data-short="${short}"]`);
    out.normalization.push(row(`short ${short}`, box.firstElementChild, { max: 22, hasMax: true }));
  }

  for (const id of [
    "btn-default", "btn-12", "btn-panel", "btn-h32", "btn-h44",
    "btn-icon-default", "btn-icon-12", "btn-icon-panel",
    "badge-default", "badge-12", "badge-panel", "badge-dot",
    "visual-btn", "visual-btn-44", "visual-badge",
  ]) {
    const el = document.getElementById(id);
    if (el) out.components.push(row(id, el, { max: 22, hasMax: true }));
  }

  /* 对话面板：逐个开、量、关。 */
  for (const [id, state] of [["dialog-default", dialogDefault], ["dialog-12", dialog12], ["dialog-panel", dialogPanel]]) {
    state.value = true;
    await nextTick();
    await wait(150);
    const panel = document.querySelector(`#${id} .kima-dialog__panel`);
    if (panel) out.dialog.push(row(id, panel, { max: 22, hasMax: true }));
    state.value = false;
    await nextTick();
    await wait(100);
  }

  /* 菜单弹层：逐个点开、量、关。 */
  for (const id of ["menu-default", "menu-12", "menu-panel"]) {
    const trigger = document.querySelector(`#${id} .kima-menu__trigger`);
    trigger?.click();
    await nextTick();
    await wait(320);
    const popup = document.querySelector(`#${id} .kima-menu__popup`);
    if (popup) out.menu.push(row(id, popup, { max: 22, hasMax: true }));
    trigger?.click();
    await nextTick();
    await wait(150);
  }

  window.__radiusReport = out;
  document.getElementById("report").textContent = JSON.stringify(out, null, 2);
}

requestAnimationFrame(() => report());
