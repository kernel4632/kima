/* React 适配层：把 React props 映射到 KIMA 自定义元素的属性、事件与插槽。
 * 真实源码文件（非生成），生成器只为每个组件调用 createKimaComponent。 */
import { forwardRef, useEffect, useImperativeHandle, useRef, createElement, cloneElement, isValidElement } from "react";
import { defineKimaElement } from "./register-elements.js";

function eventPropCandidates(event) {
  const base = event.replace(/[-:](\w)/g, (_, c) => c.toUpperCase());
  const list = ["on" + base[0].toUpperCase() + base.slice(1)];
  if (event.includes(":")) list.push("on" + event[0].toUpperCase() + event.slice(1));
  return list;
}

function attrName(key) {
  return key.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
}

function isEventKey(key) {
  return /^on[A-Z]/.test(key) || key.startsWith("onUpdate:");
}

function applyProps(element, props, events) {
  const previous = element.__kimaProps || {};
  const previousEvents = element.__kimaEvents || new Map();
  const declared = new Set(events);
  const nextEvents = new Map();

  for (const key of Object.keys(previous)) {
    if (key in props) continue;
    if (isEventKey(key)) continue;
    element[key] = undefined;
    element.removeAttribute(attrName(key));
  }

  for (const [key, value] of Object.entries(props)) {
    if (key === "children" || key === "slots" || key === "key" || value === undefined) continue;
    if (key === "className") {
      if (value) element.setAttribute("class", value);
      else element.removeAttribute("class");
      continue;
    }
    if (key === "style") continue;
    if (isEventKey(key)) {
      let eventName = null;
      for (const event of events) {
        if (eventPropCandidates(event).includes(key)) {
          eventName = event;
          break;
        }
      }
      if (!eventName) {
        if (key.startsWith("onUpdate:")) eventName = key.slice(2);
        else eventName = key.slice(2).toLowerCase();
      }
      nextEvents.set(eventName, value);
      continue;
    }
    const attr = attrName(key);
    if (typeof value === "boolean") {
      if (value) element.setAttribute(attr, "");
      else element.removeAttribute(attr);
      element[key] = value;
    } else if (typeof value === "string" || typeof value === "number") {
      element.setAttribute(attr, String(value));
      element[key] = value;
    } else {
      element[key] = value;
    }
  }

  for (const [eventName, listener] of previousEvents) {
    if (!nextEvents.has(eventName)) {
      element.removeEventListener(eventName, listener);
      previousEvents.delete(eventName);
    }
  }

  for (const [eventName, value] of nextEvents) {
    const old = previousEvents.get(eventName);
    if (old) {
      element.removeEventListener(eventName, old);
      previousEvents.delete(eventName);
    }
    if (typeof value !== "function") continue;
    const isDeclared = declared.has(eventName);
    const listener = (event) => {
      // 组件 emit 的事件是 CustomEvent（detail 是参数数组）；原生 DOM 事件（如 click）直接传事件对象。
      if (isDeclared && event instanceof CustomEvent && Array.isArray(event.detail)) {
        if (eventName === "click") value(event);
        else value(...event.detail);
        return;
      }
      value(event);
    };
    element.addEventListener(eventName, listener);
    previousEvents.set(eventName, listener);
  }

  element.__kimaEvents = previousEvents;
  element.__kimaProps = { ...props };
}

/** 注册自定义元素并返回 React 包装组件。events / slots 来自组件源码解析。 */
export function createKimaComponent(tag, Component, events = [], slots = []) {
  defineKimaElement(tag, Component);
  return forwardRef(function KimaElement(props, ref) {
    const inner = useRef(null);
    useImperativeHandle(ref, () => inner.current);
    useEffect(() => {
      if (inner.current) applyProps(inner.current, props, events);
    });
    const { children, slots: slotContent, ...rest } = props;
    const attrs = { ref: inner };
    for (const [key, value] of Object.entries(rest)) {
      if (isEventKey(key) || key === "className" || key === "style" || key === "key" || value === undefined || typeof value === "function" || typeof value === "object") continue;
      if (typeof value === "boolean") {
        if (value) attrs[attrName(key)] = "";
      } else attrs[attrName(key)] = value;
    }
    if (rest.className) attrs.class = rest.className;
    if (rest.style) attrs.style = rest.style;
    const slotNodes = slotContent
      ? Object.entries(slotContent).map(([name, node]) => {
          if (isValidElement(node)) return cloneElement(node, { key: "kima-slot-" + name, slot: name });
          return createElement("span", { key: "kima-slot-" + name, slot: name, style: { display: "contents" } }, node);
        })
      : [];
    return createElement(tag, attrs, ...slotNodes, children);
  });
}
