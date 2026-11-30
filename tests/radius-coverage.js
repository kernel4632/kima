/* 全库圆角覆盖实测：按组件逐项量 computed border-radius。
 * 用法：node tests/radius-coverage.mjs（由 Playwright 打开 /tests/radius-coverage.html 驱动）
 *
 * 页面只暴露三个钩子，打开弹层/等待动画由 Node 侧用真点击控制：
 *   window.__radiusMount(radius) —— 挂载一整套组件；radius 为 undefined 即不传参
 *   window.__radiusMeasure()     —— 返回当前 DOM 上每个探针的尺寸/圆角
 *   window.__radiusStates()      —— 返回 8 个组件的 rest/active/focus 圆角
 *
 * "造型件"是每个组件真正画圆角的那块：形状件归自身、面板归面板、条目归条目。
 * 探针选择器写在这里，和组件实现一一对应（selector 会进报告）。 */
import { createApp, h, nextTick, ref } from "vue";
import "../src/styles/_tokens.scss";
import {
  KimaBadge, KimaBreadcrumbItem, KimaButton, KimaCheckbox, KimaCollapsible, KimaCombobox,
  KimaDialog, KimaExtendedFab, KimaFab, KimaFabMenu, KimaImage, KimaListItem,
  KimaLoadingIndicator, KimaMenu, KimaMorphField, KimaNavItem, KimaPopover, KimaProgress,
  KimaRadioGroup, KimaSelect, KimaSkeleton, KimaSlider, KimaSnackbar, KimaSplitButton,
  KimaSwitch, KimaTable, KimaTabs, KimaTextField, KimaTextarea, KimaTooltip, KimaTree,
} from "../src/index.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const px = (value) => Math.round(Number.parseFloat(value) * 100) / 100;

/* 每个条目：id / 探针选择器 / 额外读法（如 split-button 的外端角） */
const CASES = [
  { id: "button", selector: "#case-button .kima-button" },
  { id: "badge", selector: "#case-badge .kima-badge" },
  { id: "dialog", selector: ".kima-dialog__panel" },
  { id: "menu", selector: ".kima-menu__popup" },
  { id: "list-item", selector: "#case-list-item .kima-list-item" },
  { id: "snackbar", selector: ".kima-snackbar" },
  { id: "checkbox", selector: "#case-checkbox .kima-checkbox__control" },
  { id: "combobox", selector: ".kima-combobox__popup" },
  { id: "extended-fab", selector: "#case-extended-fab .kima-extended-fab" },
  { id: "fab", selector: "#case-fab .kima-fab" },
  { id: "fab-menu", selector: "#case-fab-menu .kima-fab-menu__trigger" },
  { id: "loading-indicator", selector: "#case-loading-indicator .kima-loading-indicator__container" },
  { id: "morph-field", selector: "#case-morph-field .kima-morph-field" },
  { id: "progress", selector: "#case-progress .kima-progress--linear .progress" },
  { id: "select", selector: ".kima-select__popup" },
  { id: "slider", selector: "#case-slider .kima-slider-thumb" },
  { id: "split-button", selector: "#case-split-button .kima-split-button__main", corner: "borderStartStartRadius" },
  { id: "switch", selector: "#case-switch .kima-switch__track" },
  { id: "tabs", selector: "#case-tabs .kima-tabs__list" },
  { id: "text-field", selector: "#case-text-field .kima-text-field__control" },
  { id: "tooltip", selector: ".kima-tooltip__content" },
  { id: "tree", selector: "#case-tree .kima-tree__item" },
  { id: "table", selector: "#case-table .kima-table__scroll" },
  { id: "image", selector: "#case-image .kima-image" },
  { id: "skeleton", selector: "#case-skeleton .kima-skeleton__line" },
  { id: "radio-group", selector: "#case-radio-group .kima-radio-group__base" },
  { id: "textarea", selector: "#case-textarea .kima-textarea__surface" },
  { id: "popover", selector: ".kima-popover__popup" },
  { id: "breadcrumb-item", selector: "#case-breadcrumb-item .kima-breadcrumb-item-button__base" },
  { id: "collapsible", selector: "#case-collapsible .kima-collapsible" },
  { id: "nav-item", selector: "#case-nav-item .kima-nav-item__indicator" },
];

const items = [{ value: "a", label: "选项一" }, { value: "b", label: "选项二" }];
const columns = [{ key: "name", label: "名称" }, { key: "amount", label: "金额" }];
const rows = [{ id: 1, name: "甲", amount: 10 }];
const W = { style: "width:260px" };

/* 受控开关：dialog / snackbar / popover 用 prop 控制，Node 侧改这些 ref。 */
function makeState() {
  return {
    dialog: ref(false),
    snackbar: ref(false),
    popover: ref(false),
    tooltip: ref(false),
  };
}

function label(text) {
  return h("div", { style: "font:12px system-ui;color:#666;margin-top:4px" }, text);
}

function cell(id, node, text) {
  return h("div", { id, style: "margin:10px;display:inline-block;vertical-align:top" }, [node, label(text)]);
}

let state = makeState();

function build(radius) {
  const r = radius;
  const pass = (value) => (r === undefined ? {} : { radius: value });
  return h("div", { id: "stage" }, [
    cell("case-button", h(KimaButton, { ...pass("12") }, () => "按钮"), "button"),
    cell("case-badge", h(KimaBadge, { ...pass("12"), value: "8" }), "badge"),
    cell("case-dialog", h(KimaDialog, { ...pass("12"), title: "标题", open: state.dialog.value, "onUpdate:open": (v) => { state.dialog.value = v; } }, () => "内容"), "dialog"),
    cell("case-menu", h(KimaMenu, { ...pass("12"), items, label: "菜单" }), "menu"),
    cell("case-list-item", h(KimaListItem, { ...pass("12"), label: "列表项", supporting: "副文本" }), "list-item"),
    cell("case-snackbar", h(KimaSnackbar, { ...pass("12"), open: state.snackbar.value, "onUpdate:open": (v) => { state.snackbar.value = v; } }, () => "提示内容"), "snackbar"),
    cell("case-checkbox", h(KimaCheckbox, { ...pass("12"), modelValue: true, label: "复选框" }), "checkbox"),
    cell("case-combobox", h(KimaCombobox, { ...pass("12"), ...W, items, modelValue: "a" }), "combobox"),
    cell("case-extended-fab", h(KimaExtendedFab, { ...pass("12"), label: "新建" }, () => "新建"), "extended-fab"),
    cell("case-fab", h(KimaFab, { ...pass("12"), label: "新建" }, () => "＋"), "fab"),
    cell("case-fab-menu", h(KimaFabMenu, { ...pass("12"), label: "操作", items }), "fab-menu"),
    cell("case-loading-indicator", h(KimaLoadingIndicator, { ...pass("12"), variant: "contained", label: "加载" }), "loading-indicator"),
    cell("case-morph-field", h(KimaMorphField, { ...pass("12"), label: "搜索" }), "morph-field"),
    cell("case-progress", h(KimaProgress, { ...pass("12"), value: 40, ...W }), "progress"),
    cell("case-select", h(KimaSelect, { ...pass("12"), ...W, items, modelValue: "a" }), "select"),
    cell("case-slider", h(KimaSlider, { ...pass("12"), modelValue: 40, label: "滑块" }), "slider"),
    cell("case-split-button", h(KimaSplitButton, { ...pass("12"), label: "发送", items }), "split-button"),
    cell("case-switch", h(KimaSwitch, { ...pass("12"), modelValue: true }, () => "开关"), "switch"),
    cell("case-tabs", h(KimaTabs, { ...pass("12"), ...W, items, modelValue: "a" }), "tabs"),
    cell("case-text-field", h(KimaTextField, { ...pass("12"), ...W, placeholder: "输入" }), "text-field"),
    cell("case-tooltip", h(KimaTooltip, { ...pass("12"), text: "提示文字" }, { trigger: () => h("button", {}, "触发") }), "tooltip"),
    cell("case-tree", h(KimaTree, { ...pass("12"), ...W, items: [{ value: "a", label: "节点", children: [{ value: "b", label: "子节点" }] }], expanded: ["a"] }), "tree"),
    cell("case-table", h(KimaTable, { ...pass("12"), ...W, columns, rows }), "table"),
    cell("case-image", h(KimaImage, { ...pass("12"), size: 120, alt: "图" }), "image"),
    cell("case-skeleton", h(KimaSkeleton, { ...pass("12"), rows: 2 }), "skeleton"),
    cell("case-radio-group", h(KimaRadioGroup, { ...pass("12"), options: items, modelValue: "a", label: "单选" }), "radio-group"),
    cell("case-textarea", h(KimaTextarea, { ...pass("12"), ...W, placeholder: "多行" }), "textarea"),
    cell("case-popover", h(KimaPopover, { ...pass("12"), label: "打开", contentLabel: "内容", open: state.popover.value, "onUpdate:open": (v) => { state.popover.value = v; } }, () => "弹层内容"), "popover"),
    cell("case-breadcrumb-item", h(KimaBreadcrumbItem, { ...pass("12"), href: "#" }, () => "面包屑"), "breadcrumb-item"),
    cell("case-collapsible", h(KimaCollapsible, { ...pass("12"), open: true, label: "折叠标题" }, () => "折叠内容"), "collapsible"),
    cell("case-nav-item", h(KimaNavItem, { ...pass("12"), label: "首页" }), "nav-item"),
  ]);
}

function measure(entry) {
  const el = document.querySelector(entry.selector);
  if (!el) return { id: entry.id, selector: entry.selector, missing: true };
  const rect = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  const radius = px(entry.corner ? style[entry.corner] : style.borderTopLeftRadius);
  const short = px(Math.min(rect.width, rect.height));
  return {
    id: entry.id,
    selector: entry.selector,
    width: px(rect.width),
    height: px(rect.height),
    short,
    radius,
    ratio: short > 0 ? Math.round((radius / short) * 10000) / 10000 : null,
    hasData: el.hasAttribute("data-kima-radius"),
  };
}

/* 状态恒定性：rest / active(pointerdown) / focus 各量一次圆角。
 * 圆角规则里没有任何伪类或状态分支——这三份值必须完全一致。 */
function measureStates() {
  const targets = [
    ["button", "#case-button .kima-button"],
    ["list-item", "#case-list-item .kima-list-item"],
    ["switch", "#case-switch .kima-switch__track"],
    ["text-field", "#case-text-field .kima-text-field__control"],
    ["nav-item", "#case-nav-item .kima-nav-item__indicator"],
    ["tree", "#case-tree .kima-tree__item"],
    ["tabs", "#case-tabs .kima-tabs__list"],
    ["checkbox", "#case-checkbox .kima-checkbox__control"],
  ];
  const out = {};
  for (const [name, selector] of targets) {
    const el = document.querySelector(selector);
    if (!el) { out[name] = { missing: true }; continue; }
    const read = () => px(getComputedStyle(el).borderTopLeftRadius);
    const states = { rest: read() };
    el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerId: 1 }));
    states.active = read();
    el.focus?.();
    states.focus = read();
    el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, button: 0, pointerId: 1 }));
    el.blur?.();
    out[name] = states;
  }
  return out;
}

let app = null;
const host = document.getElementById("app-root");

window.__radiusMount = async (radius) => {
  if (app) { app.unmount(); app = null; }
  state = makeState();
  host.innerHTML = "";
  app = createApp({ render: () => build(radius) });
  app.mount(host);
  await nextTick();
  await wait(280);
  return true;
};

/* 受控弹层的开关（dialog / snackbar / popover / tooltip）由 Node 侧经这里改。 */
window.__radiusSet = async (key, value) => {
  if (!state[key]) return false;
  state[key].value = value;
  await nextTick();
  await wait(60);
  return true;
};

window.__radiusMeasure = () => CASES.map(measure);
/* 只量子集：模态 dialog 打开时挡住整页点击，单独一轮打开它再量。 */
window.__radiusMeasureIds = (ids) => CASES.filter((entry) => ids.includes(entry.id)).map(measure);
window.__radiusStates = () => measureStates();

document.documentElement.dataset.ready = "true";
