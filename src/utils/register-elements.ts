/* 注册 KIMA 自定义元素：light DOM、样式只注入一次。 */
import { defineCustomElement, type Component } from "vue";
import tokens from "../styles/_tokens.scss?inline";
import { applyKimaTheme } from "./theme.ts";
import { applyMotion } from "./motion.ts";
import "./ripple.ts";

const STYLE_ID = "kima-component-styles";

/** 自定义元素模式编译出的组件会带上 styles（每个 <style> 一段 CSS）。 */
type KimaComponent = Component & { styles?: string[] };

function injectStyles(components: KimaComponent[]) {
  const css = components.map((component) => (component.styles ?? []).join("\n")).filter(Boolean).join("\n");
  if (!css) return;
  let node = document.getElementById(STYLE_ID);
  if (!node) {
    node = document.createElement("style");
    node.id = STYLE_ID;
    node.textContent = tokens;
    document.head.append(node);
  }
  node.textContent += `\n${css}`;
}

function defineElement(tagName: string, component: KimaComponent, idPrefix: string) {
  customElements.define(tagName, defineCustomElement(component as Parameters<typeof defineCustomElement>[0], {
    shadowRoot: false,
    configureApp(app) {
      app.config.idPrefix = idPrefix;
    },
  }));
}

const canDefine = () => typeof document !== "undefined" && typeof customElements !== "undefined";

/** 注册单个自定义元素；重复调用同一个标签是安全的。 */
export function defineKimaElement(tagName: string, component: KimaComponent): void {
  if (!canDefine()) return;
  applyKimaTheme();
  applyMotion();
  if (customElements.get(tagName)) return;
  injectStyles([component]);
  defineElement(tagName, component, `${tagName}-0`);
}

/** slug → 组件对象；返回 kima-<slug> → 组件对象的注册表。 */
export function defineKimaElements(bySlug: Record<string, KimaComponent>): Record<string, KimaComponent> {
  const elements = Object.fromEntries(Object.entries(bySlug).map(([slug, component]) => [`kima-${slug}`, component]));
  if (!canDefine()) return elements;
  applyKimaTheme();
  applyMotion();
  const pending = Object.entries(elements).filter(([tagName]) => !customElements.get(tagName));
  injectStyles(pending.map(([, component]) => component));
  pending.forEach(([tagName, component], index) => defineElement(tagName, component, `${tagName}-${index}`));
  return elements;
}
