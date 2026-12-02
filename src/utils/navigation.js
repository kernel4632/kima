/* 导航组共用：原生插槽、CE id 去重、本地交互同步和滚动目标解析。 */
import { computed, ref, useAttrs } from "vue";
import { useNativeSlots } from "./native-slots.js";
import { useModelState } from "./model.js";

export { useModelState } from "./model.js";

export function useNavigationRoot() {
  const root = ref(null);
  const attrs = useAttrs();
  const { hasNativeSlot, isCustomElement } = useNativeSlots(root);
  const forwardedAttrs = computed(() => isCustomElement ? { ...attrs, id: undefined } : attrs);
  return { root, forwardedAttrs, hasNativeSlot, isCustomElement };
}

export function useNavigationModel(props, key, emit, options) {
  // 受控判定与写入策略共用 utils/model.js：显式传入的 open 永远权威。
  // change 是导航组约定（open / 导航状态变化时附带），共享核心不掺业务语义。
  const [value, update] = useModelState(props, key, emit, options);
  return [value, (next) => { if (update(next)) emit("change", next); }];
}

export function scrollTarget(target) {
  if (typeof window === "undefined") return null;
  if (!target) return window;
  const element = typeof target === "string" ? (() => { try { return document.querySelector(target); } catch { return null; } })() : target;
  // light DOM CE 的 id 位于宿主，实际滚动的是内部具名区域。
  return element?.matches?.("kima-scroll-area") ? element.querySelector(".kima-scroll-area") : element;
}

export function scrollBehavior(smooth = true) {
  return smooth && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant";
}

export function cssSize(value) {
  return typeof value === "number" || /^\d+(\.\d+)?$/.test(String(value).trim()) ? `${Math.max(0, Number(value))}px` : value;
}
