/* React 适配层：把 React props 映射到 KIMA 自定义元素的属性、事件与插槽。
 * 真实源码文件（非生成），生成器只为每个组件调用 createKimaComponent。 */
import {
  cloneElement,
  createElement,
  forwardRef,
  isValidElement,
  useEffect,
  useImperativeHandle,
  useRef,
  type ReactNode,
} from "react";
import type { Component } from "vue";
import { defineKimaElement } from "./register-elements.ts";

type Listener = (event: Event) => void;
type Handler = (...args: unknown[]) => void;

/** 从 Vue 组件类型取出它的公开属性（含 onXxx 事件回调），去掉 Vue 内部用的键。 */
type VueProps<C> = C extends abstract new (...args: never) => { $props: infer P } ? P : Record<string, unknown>;
type PublicProps<C> = Omit<VueProps<C>, "class" | "style" | "key" | "ref" | "ref_for" | "ref_key" | `onVnode${string}`>;

/** 自定义元素实例：适配层在上面记住上一次的属性和事件监听。 */
interface KimaHost extends HTMLElement {
  __kimaProps?: Record<string, unknown>;
  __kimaEvents?: Map<string, Listener>;
  [key: string]: unknown;
}

/** 所有 React 包装组件共有的属性。 */
export interface KimaReactBaseProps {
  children?: ReactNode;
  /** 具名插槽：{ icon: <MyIcon /> }。 */
  slots?: Record<string, ReactNode>;
  className?: string;
  style?: Record<string, string | number>;
}

/** 某个组件的 React 属性：组件自己的属性和事件回调，加上通用属性。 */
export type KimaReactProps<C> = PublicProps<C> & KimaReactBaseProps;

function eventPropCandidates(event: string) {
  const base = event.replace(/[-:](\w)/g, (_, c: string) => c.toUpperCase());
  const list = ["on" + base[0].toUpperCase() + base.slice(1)];
  if (event.includes(":")) list.push("on" + event[0].toUpperCase() + event.slice(1));
  return list;
}

const attrName = (key: string) => key.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
const isEventKey = (key: string) => /^on[A-Z]/.test(key) || key.startsWith("onUpdate:");

function eventNameOf(key: string, events: string[]) {
  return events.find((event) => eventPropCandidates(event).includes(key))
    ?? (key.startsWith("onUpdate:") ? key.slice(2) : key.slice(2).toLowerCase());
}

function applyProps(element: KimaHost, props: Record<string, unknown>, events: string[]) {
  const previous = element.__kimaProps ?? {};
  const listeners = element.__kimaEvents ?? new Map<string, Listener>();
  const declared = new Set(events);
  const handlers = new Map<string, unknown>();

  for (const key of Object.keys(previous)) {
    if (key in props || isEventKey(key)) continue;
    element[key] = undefined;
    element.removeAttribute(attrName(key));
  }

  for (const [key, value] of Object.entries(props)) {
    if (key === "children" || key === "slots" || key === "key" || key === "style" || value === undefined) continue;
    if (key === "className") {
      if (value) element.setAttribute("class", String(value));
      else element.removeAttribute("class");
      continue;
    }
    if (isEventKey(key)) {
      handlers.set(eventNameOf(key, events), value);
      continue;
    }
    const attr = attrName(key);
    if (typeof value === "boolean") {
      if (value) element.setAttribute(attr, "");
      else element.removeAttribute(attr);
    } else if (typeof value === "string" || typeof value === "number") {
      element.setAttribute(attr, String(value));
    }
    element[key] = value;
  }

  for (const [eventName, listener] of listeners) {
    element.removeEventListener(eventName, listener);
    listeners.delete(eventName);
  }
  for (const [eventName, value] of handlers) {
    if (typeof value !== "function") continue;
    const handler = value as Handler;
    // 组件 emit 的事件是 CustomEvent（detail 是参数数组）；原生 DOM 事件（如 click）直接传事件对象。
    const listener: Listener = (event) => {
      if (declared.has(eventName) && eventName !== "click" && event instanceof CustomEvent && Array.isArray(event.detail)) handler(...event.detail);
      else handler(event);
    };
    element.addEventListener(eventName, listener);
    listeners.set(eventName, listener);
  }

  element.__kimaEvents = listeners;
  element.__kimaProps = { ...props };
}

/** 注册自定义元素并返回 React 包装组件；属性类型直接取自 Vue 组件。events 来自组件源码解析。 */
export function createKimaComponent<C extends Component>(tag: string, component: C, events: string[] = []) {
  defineKimaElement(tag, component);
  return forwardRef<HTMLElement, KimaReactProps<C>>(function KimaElement(props, ref) {
    const inner = useRef<KimaHost>(null);
    useImperativeHandle(ref, () => inner.current!);
    useEffect(() => {
      if (inner.current) applyProps(inner.current, props as Record<string, unknown>, events);
    });
    const { children, slots, className, style, ...rest } = props as KimaReactBaseProps & Record<string, unknown>;
    const attrs: Record<string, unknown> = { ref: inner, class: className, style };
    for (const [key, value] of Object.entries(rest)) {
      if (isEventKey(key) || key === "key" || value === undefined || typeof value === "function" || typeof value === "object") continue;
      if (typeof value === "boolean") {
        if (value) attrs[attrName(key)] = "";
      } else attrs[attrName(key)] = value;
    }
    const slotNodes = Object.entries(slots ?? {}).map(([name, node]: [string, ReactNode]) =>
      isValidElement(node)
        ? cloneElement(node as React.ReactElement<Record<string, unknown>>, { key: "kima-slot-" + name, slot: name })
        : createElement("span", { key: "kima-slot-" + name, slot: name, style: { display: "contents" } }, node));
    return createElement(tag, attrs, ...slotNodes, children);
  });
}
