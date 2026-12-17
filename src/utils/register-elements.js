/* 注册 KIMA 自定义元素：light DOM、样式只注入一次。 */
import { defineCustomElement } from "vue";
import tokens from "../styles/_tokens.scss?inline";
import { applyKimaTheme } from "./theme.js";

const STYLE_ID = "kima-component-styles";

function styleNode() {
  let node = document.getElementById(STYLE_ID);
  if (!node) {
    node = document.createElement("style");
    node.id = STYLE_ID;
    node.textContent = tokens;
    document.head.append(node);
  }
  return node;
}

function injectStyles(components) {
  const css = components
    .map((component) => (component.styles || []).join("\n"))
    .filter(Boolean)
    .join("\n");
  if (css) styleNode().textContent += `\n${css}`;
}

/** 注册单个自定义元素；重复调用同一个标签是安全的。 */
export function defineKimaElement(tagName, component) {
  if (typeof document === "undefined" || typeof customElements === "undefined") return;
  applyKimaTheme();
  if (customElements.get(tagName)) return;
  injectStyles([component]);
  customElements.define(tagName, defineCustomElement(component, {
    shadowRoot: false,
    styles: undefined,
    configureApp(app) {
      app.config.idPrefix = `${tagName}-0`;
    },
  }));
}

/** slug → 组件对象；返回 kima-<slug> → 组件对象的注册表。 */
export function defineKimaElements(bySlug) {
  const elements = Object.fromEntries(
    Object.entries(bySlug).map(([slug, component]) => [`kima-${slug}`, component]),
  );
  if (typeof document === "undefined" || typeof customElements === "undefined") return elements;
  applyKimaTheme();
  const pending = Object.entries(elements).filter(([tagName]) => !customElements.get(tagName));
  injectStyles(pending.map(([, component]) => component));
  let nextElementId = 0;
  for (const [tagName, component] of pending) {
    customElements.define(tagName, defineCustomElement(component, {
      shadowRoot: false,
      styles: undefined,
      configureApp(app) {
        app.config.idPrefix = `${tagName}-${nextElementId++}`;
      },
    }));
  }
  return elements;
}
