/* 形变布局原语共用引擎（Issue #21）：一个节点树在两种布局之间连续过渡。
 *
 * 这一层只做「测量 → 写 CSS 变量 → 状态 / 首帧门控 / 高度通道 / 显隐语义」，
 * 不逐帧改样式：
 *   - 位移、宽度、显隐交给宿主 CSS 的 transition（同一颗弹簧 token）；
 *   - 高度只在「内容原位消失」时补一段一次性 WAAPI（浏览器驱动帧），
 *     增长默认瞬时（打字不能等），可用 data-morph-grow="animate" 或组件 grow 改成补间。
 *
 * DOM 契约（详见 docs/morph.md）：
 *   [data-morph-part="name"]   被测量的部件，引擎写宽度/高度/位置/首行中线变量
 *   [data-morph-anchor]        该部件按内部文本控件（textarea/input/contenteditable）
 *                              的首行中线测量，给「按钮对齐首行」这类布局用
 *   [data-morph-when]          "expanded" | "collapsed"：显隐通道，写 data-morph-visible
 *   [data-morph-hidden]        "fade"（默认）| "block" | "inline" | "collapse"：
 *                              隐藏时收起哪个轴，过渡由全局契约 CSS 提供
 *   [data-morph-height]        高度宿主：自身高度做一次性补间，内容取第一个元素子节点
 *   [data-morph-height-source] 高度宿主的自然高度来源（默认第一个元素子节点）
 *   [data-morph-grow]          "instant" | "animate"：高度增长策略（默认 instant）
 *   [data-morph-reflow]        "ignore"：宽度变化时仍保留高度补间（宽度与高度同属设计通道）
 *
 * 根节点属性：data-kima-morph / data-morph-ready / data-morph-expanded。
 * 根节点 CSS 变量（部件名 name）：--kima-morph-<name>-width|height|x|y|line-center|visible。
 * 部件自身 CSS 变量：--kima-morph-width|height|x|y|line-center|visible（同名，供通用 CSS 复用）。
 *
 * 组件 kima-morph 与 morph-composer 共用这一个引擎：宿主差异（聊天语义、自动规则）
 * 只通过 expanded getter / onMeasure 回调注入，场景变化不需要改本文件。
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { prefersReducedMotion } from "./motion.js";

const PART_ATTRIBUTE = "data-morph-part";
const HEIGHT_ATTRIBUTE = "data-morph-height";
const SOURCE_ATTRIBUTE = "data-morph-height-source";
const WHEN_ATTRIBUTE = "data-morph-when";
const GROW_ATTRIBUTE = "data-morph-grow";
const REFLOW_ATTRIBUTE = "data-morph-reflow";
const ANCHOR_ATTRIBUTE = "data-morph-anchor";

const CHANNELS = ["width", "height", "x", "y", "line-center", "visible"];

function pixels(value) {
  return `${Math.round(value * 100) / 100}px`;
}

function number(value) {
  return Math.round(value * 100) / 100;
}

function pxValue(value) {
  return Number.parseFloat(value) || 0;
}

function rectHeight(element) {
  return element?.getBoundingClientRect().height || 0;
}

/* 弹簧 token 形如 "450ms linear(...)"：拆成时长 + 采样串。
 * 宿主可用 --kima-morph-spring 换成自己的完整 transition 值；
 * 解析不出来时退回 --kima-duration-slow，不把魔法数写进组件。 */
export function springTiming(element) {
  const view = element?.ownerDocument?.defaultView;
  if (!view) return { duration: 320, easing: "ease-out" };
  const style = view.getComputedStyle(element);
  for (const name of ["--kima-morph-spring", "--kima-spring-spatial-m3-close"]) {
    const token = style.getPropertyValue(name).trim();
    const match = token.match(/^([\d.]+)(ms|s)\s+([\s\S]+)$/);
    if (!match) continue;
    return {
      duration: match[2] === "ms" ? Number(match[1]) : Number(match[1]) * 1000,
      easing: match[3].trim(),
    };
  }
  const slow = style.getPropertyValue("--kima-duration-slow").trim();
  const raw = /^([\d.]+)(ms|s)$/.exec(slow);
  return {
    duration: raw ? (raw[2] === "ms" ? Number(raw[1]) : Number(raw[1]) * 1000) : 320,
    easing: "ease-out",
  };
}

/* 一次性高度补间：fill both 让取消后的 auto 高度在动画结束后接管。
 * 与 CSS 通道共用同一颗弹簧，所以按钮落位、正文让位、外壳高度同钟同轨。 */
export function animateHeight(element, from, to, timing = springTiming(element)) {
  return element.animate(
    [{ height: `${from}px` }, { height: `${to}px` }],
    { duration: timing.duration, easing: timing.easing, fill: "both" },
  );
}

/* 首行中线：有文本控件就对控件算，没有就按部件自身的第一行算。
 * 返回相对根节点 border box 顶边的 px 值，宿主再按自己的定位参照换算。 */
function firstLineCenter(rootElement, part) {
  const view = rootElement.ownerDocument.defaultView;
  if (!view) return 0;
  const control =
    part.matches("textarea, input, [contenteditable]")
      ? part
      : part.querySelector('textarea, input, [contenteditable]:not([contenteditable="false"])');
  const target = control || part;
  const style = view.getComputedStyle(target);
  const lineHeight = pxValue(style.lineHeight) || pxValue(style.fontSize) * 1.5 || 20;
  const offset = target.getBoundingClientRect().top - rootElement.getBoundingClientRect().top;
  return offset + pxValue(style.borderTopWidth) + pxValue(style.paddingTop) + lineHeight / 2;
}

/**
 * 形变布局引擎。
 * @param {import("vue").Ref<HTMLElement|null>} root 根节点
 * @param {{
 *   expanded?: () => boolean,
 *   setExpanded?: (value: boolean) => void,
 *   grow?: "instant" | "animate",
 *   onMeasure?: (api: {
 *     root: HTMLElement,
 *     expanded: boolean,
 *     parts: Map<string, { width: number, height: number, x: number, y: number,
 *                           lineCenter: number|null, visible: boolean }>,
 *     setExpanded?: (value: boolean) => void,
 *     syncHeight: (host: HTMLElement, natural: number,
 *                 options?: { reflow?: boolean, grow?: string }) => void,
 *   }) => void,
 * }} [options]
 */
export function useMorphLayout(rootRef, options = {}) {
  const ready = ref(false);
  const parts = shallowRef(new Map());
  const expanded = computed(() => Boolean(options.expanded?.()));
  const growDefault = options.grow === "animate" ? "animate" : "instant";

  let observer = null;
  let scheduled = 0;
  let readyFrame = 0;
  let unmounted = false;
  let rootWidth = -1;

  const observed = new Set();
  const partCache = new WeakMap();
  const namedParts = new Map();
  const heightStates = new Map();
  const visibilityCache = new WeakMap();
  const inertCache = new WeakMap();

  /* WeakMap 里存「最后一次写入的值」，避免每帧重复 setProperty。 */
  function cacheOf(map, element) {
    let cache = map.get(element);
    if (!cache) {
      cache = new Map();
      map.set(element, cache);
    }
    return cache;
  }

  function write(element, cache, key, cssVariable, value) {
    if (cache.get(key) === value) return;
    cache.set(key, value);
    element.style.setProperty(cssVariable, value);
  }

  function writePart(element, values) {
    const cache = cacheOf(partCache, element);
    write(element, cache, "width", "--kima-morph-width", pixels(values.width));
    write(element, cache, "height", "--kima-morph-height", pixels(values.height));
    write(element, cache, "x", "--kima-morph-x", pixels(values.x));
    write(element, cache, "y", "--kima-morph-y", pixels(values.y));
    if (values.lineCenter !== null) {
      write(element, cache, "line-center", "--kima-morph-line-center", pixels(values.lineCenter));
    }
    write(element, cache, "visible", "--kima-morph-visible", values.visible ? "1" : "0");
    if (element.getAttribute(WHEN_ATTRIBUTE)) {
      const attribute = values.visible ? "true" : "false";
      if (element.getAttribute("data-morph-visible") !== attribute) {
        element.setAttribute("data-morph-visible", attribute);
      }
      const inertCacheValue = inertCache.get(element);
      if (inertCacheValue !== !values.visible) {
        inertCache.set(element, !values.visible);
        if (values.visible) element.removeAttribute("inert");
        else element.setAttribute("inert", "");
      }
    }
  }

  /* 根节点同名变量给「跨部件排版」用（正文两侧让位 = 操作区实测宽度 + gap）。 */
  function writeNamed(element, name, values) {
    let cache = namedParts.get(name);
    if (!cache) {
      cache = new Map();
      namedParts.set(name, cache);
    }
    for (const channel of CHANNELS) {
      const value = values[channel === "line-center" ? "lineCenter" : channel];
      if (value === null || value === undefined) {
        if (cache.has(channel)) {
          element.style.removeProperty(`--kima-morph-${name}-${channel}`);
          cache.delete(channel);
        }
        continue;
      }
      write(element, cache, channel, `--kima-morph-${name}-${channel}`, typeof value === "number" ? pixels(value) : value);
    }
  }

  function clearNamed(names) {
    const element = rootRef.value;
    for (const [name, cache] of namedParts) {
      if (names.has(name)) continue;
      for (const channel of cache.keys()) {
        element?.style.removeProperty(`--kima-morph-${name}-${channel}`);
      }
      namedParts.delete(name);
    }
  }

  function observe(elementArg) {
    if (!observer || !elementArg || elementArg.nodeType !== 1 || observed.has(elementArg)) return;
    observed.add(elementArg);
    observer.observe(elementArg);
  }

  function pruneObserved(rootElement) {
    for (const element of observed) {
      if (element === rootElement) continue;
      if (!element.isConnected || !rootElement.contains(element)) {
        observer?.unobserve(element);
        observed.delete(element);
      }
    }
  }

  function heightSource(host) {
    return host.querySelector(`[${SOURCE_ATTRIBUTE}]`) || host.firstElementChild || host;
  }

  function naturalHeight(host, source) {
    const sourceHeight = rectHeight(source);
    if (source === host) return sourceHeight;
    const style = host.ownerDocument.defaultView.getComputedStyle(host);
    return (
      sourceHeight +
      pxValue(style.paddingTop) +
      pxValue(style.paddingBottom) +
      pxValue(style.borderTopWidth) +
      pxValue(style.borderBottomWidth)
    );
  }

  function stopHeight(host, state) {
    if (!state.animation) return;
    state.animation.cancel();
    state.animation = null;
    host.style.overflow = state.overflow;
  }

  /**
   * 高度通道的唯一入口：内容原位消失补一段；增长按 grow 策略走。
   * reflow 默认按「宿主内容宽度变了」判定——文本换行引起的高度变化不补间，
   * 否则会和宽度过渡互相打架。data-morph-reflow="ignore" 可关掉该判定。
   */
  function syncHeight(host, natural, { reflow, grow } = {}) {
    if (!host) return;
    let state = heightStates.get(host);
    if (!state) {
      state = { natural: -1, width: -1, animation: null, overflow: "" };
      heightStates.set(host, state);
    }
    const source = heightSource(host);
    const width = source.getBoundingClientRect().width;
    if (reflow === undefined) {
      reflow = state.width >= 0 && Math.abs(width - state.width) > 0.5;
      if (host.getAttribute(REFLOW_ATTRIBUTE) === "ignore") reflow = false;
    }
    state.width = width;

    if (state.natural < 0) {
      state.natural = natural;
      return;
    }
    if (Math.abs(natural - state.natural) < 0.5) return;

    const from = state.animation ? rectHeight(host) : state.natural;
    state.natural = natural;
    const policy = grow || host.getAttribute(GROW_ATTRIBUTE) || growDefault;
    const instantGrowth = policy !== "animate";
    const abandon =
      !ready.value ||
      reflow ||
      prefersReducedMotion(host) ||
      !host.animate ||
      (instantGrowth && natural >= from - 0.5) ||
      Math.abs(natural - from) < 0.5;

    if (abandon) {
      stopHeight(host, state);
      return;
    }
    stopHeight(host, state);
    state.overflow = host.style.overflow;
    host.style.overflow = "clip";
    const animation = animateHeight(host, from, natural);
    state.animation = animation;
    animation.finished
      .then(() => {
        if (state.animation !== animation) return;
        state.animation = null;
        animation.cancel();
        host.style.overflow = state.overflow;
      })
      .catch(() => {});
  }

  function visibleFor(element, state) {
    const when = element.getAttribute(WHEN_ATTRIBUTE);
    if (!when) return null;
    return when === "expanded" ? state : !state;
  }

  /* 状态翻转的同一帧就把 data-morph-visible / inert 落下去：
   * CSS 过渡从这一帧开始，读屏和 Tab 也不用等到下一次测量。 */
  function syncVisibility() {
    const element = rootRef.value;
    if (!element) return;
    const state = expanded.value;
    for (const target of element.querySelectorAll(`[${WHEN_ATTRIBUTE}]`)) {
      const visible = visibleFor(target, state);
      const attribute = visible ? "true" : "false";
      if (target.getAttribute("data-morph-visible") !== attribute) {
        target.setAttribute("data-morph-visible", attribute);
      }
      const cache = cacheOf(visibilityCache, target);
      write(target, cache, "visible", "--kima-morph-visible", visible ? "1" : "0");
      const last = inertCache.get(target);
      if (last !== !visible) {
        inertCache.set(target, !visible);
        if (visible) target.removeAttribute("inert");
        else target.setAttribute("inert", "");
      }
      observe(target);
    }
  }

  function measure() {
    scheduled = 0;
    const rootElement = rootRef.value;
    if (!rootElement) return;
    const rootRect = rootElement.getBoundingClientRect();
    rootWidth = rootRect.width;
    const state = expanded.value;
    const values = new Map();
    const names = new Set();

    for (const element of rootElement.querySelectorAll(`[${PART_ATTRIBUTE}]`)) {
      const name = element.getAttribute(PART_ATTRIBUTE).trim();
      if (!name) continue;
      const rect = element.getBoundingClientRect();
      const when = element.getAttribute(WHEN_ATTRIBUTE);
      const visible = !when || (when === "expanded" ? state : !state);
      const part = {
        width: number(rect.width),
        height: number(rect.height),
        x: number(rect.left - rootRect.left),
        y: number(rect.top - rootRect.top),
        lineCenter: element.hasAttribute(ANCHOR_ATTRIBUTE) ? number(firstLineCenter(rootElement, element)) : null,
        visible,
      };
      values.set(name, part);
      names.add(name);
      writePart(element, part);
      writeNamed(rootElement, name, part);
      observe(element);
    }
    clearNamed(names);

    for (const host of rootElement.querySelectorAll(`[${HEIGHT_ATTRIBUTE}]`)) {
      const source = heightSource(host);
      observe(source);
      observe(host);
      const heightState = heightStates.get(host);
      // 没有内容包裹层时，动画期间宿主自身高度就是动画值，不能当自然高度再测。
      if (source === host && heightState?.animation) continue;
      syncHeight(host, naturalHeight(host, source));
    }

    pruneObserved(rootElement);
    parts.value = values;
    options.onMeasure?.({
      root: rootElement,
      expanded: state,
      parts: values,
      setExpanded: options.setExpanded,
      syncHeight,
    });
  }

  /* 过渡期间正文宽度每帧都在变，RO 会连发；合并到一帧只量一次。
   * 只关心根节点的宽度变化；高度动画自己会改变根高度，不必反过来再测一轮。 */
  function schedule() {
    if (unmounted) return;
    const view = rootRef.value?.ownerDocument?.defaultView;
    if (!view?.requestAnimationFrame) {
      measure();
      return;
    }
    if (scheduled) return;
    scheduled = view.requestAnimationFrame(measure);
  }

  function handleResize(entries) {
    let needed = false;
    for (const entry of entries) {
      if (entry.target !== rootRef.value) {
        needed = true;
        continue;
      }
      const width = entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
      if (Math.abs(width - rootWidth) < 0.5) continue;
      needed = true;
    }
    if (needed) schedule();
  }

  watch(expanded, () => {
    syncVisibility();
    writeState();
    schedule();
  }, { flush: "post" });

  /* 根节点 attribute 是宿主声明两态布局的唯一开关（CSS 只按它分支）。 */
  function writeState() {
    const element = rootRef.value;
    if (!element) return;
    const value = expanded.value ? "true" : "false";
    if (element.getAttribute("data-morph-expanded") !== value) {
      element.setAttribute("data-morph-expanded", value);
    }
  }

  onMounted(() => {
    const element = rootRef.value;
    if (!element) return;
    element.setAttribute("data-kima-morph", "");
    syncVisibility();
    writeState();
    measure();
    const view = element.ownerDocument.defaultView;
    if (view?.ResizeObserver) {
      observer = new view.ResizeObserver(handleResize);
      observe(element);
    }
    if (view?.requestAnimationFrame) {
      // 首帧只做无动画落位，下一帧才放开过渡，避免挂载时从 0 内衬/高度动画进来。
      readyFrame = view.requestAnimationFrame(() => {
        readyFrame = view.requestAnimationFrame(() => {
          if (unmounted) return;
          ready.value = true;
          element.setAttribute("data-morph-ready", "");
        });
      });
    } else {
      ready.value = true;
      element.setAttribute("data-morph-ready", "");
    }
  });

  onBeforeUnmount(() => {
    unmounted = true;
    observer?.disconnect();
    observer = null;
    const view = rootRef.value?.ownerDocument?.defaultView;
    if (readyFrame) view?.cancelAnimationFrame(readyFrame);
    if (scheduled) view?.cancelAnimationFrame(scheduled);
    for (const [host, state] of heightStates) stopHeight(host, state);
    heightStates.clear();
  });

  return { ready, parts, measure, schedule, syncHeight };
}
