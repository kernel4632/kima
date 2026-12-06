/* 形变布局原语共用引擎（Issue #21）：一个节点树在两种布局之间连续过渡。
 *
 * 这一层只做「测量 → 写 CSS 变量 → 状态 / 首帧门控 / 高度通道 / 显隐语义」，
 * 不逐帧改样式：
 *   - 位移、宽度、显隐交给宿主 CSS 的 transition（同一颗弹簧 token）；
 *   - 高度只在「内容原位增删」时补一段一次性 WAAPI（浏览器驱动帧）。
 *     增删由 MutationObserver 在改动后的微任务里捕获，早于这次绘制，
 *     起点是上一次实测高度，所以首帧不会先跳到新高度；
 *     增长默认瞬时（打字不能等），可用 data-morph-grow="animate" 或组件 grow 改成补间。
 *     收起 / 展开本身也会改布局：翻转前先把高度宿主钉在当前渲染高，
 *     等 measure 起好补间再还原，首帧不会先按新布局塌一下。
 *   - data-morph-hidden="block" 的 0 ↔ auto 仍由 CSS 过渡；可见期间内容增删
 *     也走同一条高度补间（默认 animate，可用 data-morph-grow="instant" 关掉）。
 *
 * DOM 契约（详见 docs/morph.md）：
 *   [data-morph-part="name"]   被测量的部件，引擎写宽度/高度/位置/首行中线变量
 *   [data-morph-anchor]        该部件按内部文本控件（textarea/input/contenteditable）
 *                              的首行中线测量，给「按钮对齐首行」这类布局用
 *   [data-morph-when]          "expanded" | "collapsed"：显隐通道，写 data-morph-visible
 *   [data-morph-hidden]        "fade"（默认）| "block" | "inline" | "collapse" | "text"：
 *                              隐藏时收起哪个轴，过渡由全局契约 CSS 提供；
 *                              可见的 block 也接内容增删的高度补间
 *   [data-morph-height]        高度宿主：自身高度做一次性补间，内容取第一个元素子节点；
 *                              内容增删由原语自动从当前帧接上，调用方不用手动钉高
 *   [data-morph-height-source] 高度宿主的自然高度来源（默认第一个元素子节点）
 *   [data-morph-grow]          "instant" | "animate"：高度增长策略（默认 instant）
 *   [data-morph-reflow]        "ignore"：宽度变化时仍保留高度补间（宽度与高度同属设计通道）
 *
 * 简写（等价别名，省去 when + hidden 两连写）：
 *   data-morph-fade   = data-morph-when="expanded" data-morph-hidden="fade"
 *   data-morph-block  = data-morph-when="expanded" data-morph-hidden="block"
 *   data-morph-inline = data-morph-when="expanded" data-morph-hidden="inline"
 *   data-morph-text   = data-morph-when="expanded" data-morph-hidden="text"
 *   data-morph-collapse-* 同理（collapsed 态）。引擎启动时展开成标准属性，
 *   CSS 只认标准属性，简写是纯糖。
 *
 * 根节点属性：data-kima-morph / data-morph-ready / data-morph-expanded。
 * 根节点 CSS 变量（部件名 name）：--kima-morph-<name>-width|height|x|y|line-center|visible。
 * 部件自身 CSS 变量：--kima-morph-width|height|x|y|line-center|visible（同名，供通用 CSS 复用）。
 *
 * 组件 kima-morph 是这套引擎的外壳：宿主差异（聊天语义、自动规则）只通过
 * expanded getter / auto 回调注入，换场景不需要改本文件。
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

/* 简写别名 → 标准属性。expandShorthands 在 onMounted 最早跑一遍，
 * 之后所有 querySelector 都只需要认标准属性。 */
const SHORTHANDS = [
  ["data-morph-fade", "fade"],
  ["data-morph-block", "block"],
  ["data-morph-inline", "inline"],
  ["data-morph-text", "text"],
  ["data-morph-collapse-fade", "fade"],
  ["data-morph-collapse-block", "block"],
  ["data-morph-collapse-inline", "inline"],
  ["data-morph-collapse-text", "text"],
];

function expandShorthands(rootElement) {
  let expandedCount = 0;
  for (const [attribute, axis] of SHORTHANDS) {
    for (const element of rootElement.querySelectorAll(`[${attribute}]`)) {
      if (element.hasAttribute(WHEN_ATTRIBUTE)) continue;
      const collapsed = attribute.startsWith("data-morph-collapse");
      element.setAttribute(WHEN_ATTRIBUTE, collapsed ? "collapsed" : "expanded");
      element.setAttribute("data-morph-hidden", axis);
      element.removeAttribute(attribute);
      expandedCount += 1;
    }
  }
  return expandedCount;
}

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
  let mutationObserver = null;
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

  /* 状态翻转与高度补间之间隔着一次 rAF 测量：属性一改，内容已经按新布局排版，
   * 但在补间起跑前的那次布局读取（或绘制）会看到「新自然高」——收起时就是
   * 先塌到底、再跳回旧高补间的那一帧。翻转前把当前渲染高度钉成内联高，
   * 让起点从点击瞬间接住；measure 起好补间后立刻还原内联值。 */
  function holdHeight(host) {
    if (!host?.isConnected || !ready.value || prefersReducedMotion(host)) return;
    const state = heightState(host);
    if (state.animation) return;
    /* 没有内容包裹层时「宿主高度」就是自然高度来源：钉高会把新自然高一起
     * 藏掉，测量就看不到变化。这类场景继续交给 MutationObserver 从旧实测高接上。 */
    const source = heightSource(host);
    if (source === host) {
      releaseHeight(host, state);
      return;
    }
    if (state.holding) {
      host.style.height = `${state.hold}px`;
      return;
    }
    /* 内容已经先于状态翻转离开排版（v-if / 宿主 class）时，当前渲染高已经
     * 不是点击瞬间值；用上一次实测的自然高起钉，等 MutationObserver 或
     * measure 从这一帧接上。 */
    const height = state.natural >= 0 ? state.natural : rectHeight(host);
    state.holding = true;
    state.hold = height;
    state.holdStyle = host.style.height;
    host.style.height = `${height}px`;
  }

  function releaseHeight(host, state) {
    if (!state.holding) return;
    state.holding = false;
    state.hold = -1;
    host.style.height = state.holdStyle;
    state.holdStyle = "";
  }

  function stopHeight(host, state) {
    releaseHeight(host, state);
    if (!state.animation) return;
    state.animation.cancel();
    state.animation = null;
    host.style.overflow = state.overflow;
  }

  function heightState(host) {
    let state = heightStates.get(host);
    if (!state) {
      state = { natural: -1, width: -1, animation: null, overflow: "", holding: false, hold: -1, holdStyle: "" };
      heightStates.set(host, state);
    }
    return state;
  }

  /* 只记状态、不起动画：用于显隐通道的 block。
   * 0 ↔ auto 由 CSS 过渡负责；状态只需要知道「当前可见内容有多高」，
   * 后续内容增删才能从这一帧接上。 */
  function seedHeight(host, natural) {
    const state = heightState(host);
    stopHeight(host, state);
    const source = heightSource(host);
    state.natural = natural;
    state.width = source.getBoundingClientRect().width;
  }

  /* block 的 0 ↔ auto 由 CSS 过渡驱动；展开/收起途中内容又变时，
   * 起点必须取当前过渡帧，而不是上一次的自然高。 */
  function heightTransitionRunning(host) {
    return Boolean(host.getAnimations?.().some((animation) => animation.transitionProperty === "height"));
  }

  /* 内容在原位增删时，ResizeObserver 要等到布局之后才发、measure 再等一帧，
   * 浏览器就会先把新自然高度画出来——观测到的那一刻已经晚了。
   * MutationObserver 在 DOM 改动后的微任务里同步跑，早于这次绘制：
   * 在这里直接用「上一次实测高度」起补间，首帧仍然是旧高度。
   * 起点取 state.natural（上一次 measure 的实测值）；已有补间则取当前动画帧。 */
  function syncHeightNow(host) {
    if (!host?.isConnected) return;
    const source = heightSource(host);
    syncHeight(host, naturalHeight(host, source));
  }

  const BLOCK_SELECTOR = `[${WHEN_ATTRIBUTE}][data-morph-hidden="block"]`;

  function handleMutations(records) {
    const rootElement = rootRef.value;
    if (!rootElement) return;
    /* 嵌套 morph 各管各的：外层不能替内层的高度宿主起动画。 */
    const owns = (element) => element?.closest("[data-kima-morph]") === rootElement;
    const touched = new Set();
    for (const record of records) {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (!target || !rootElement.contains(target)) continue;
      /* 最内层的高度宿主优先：block 里再挂 data-morph-height 时，
       * 内容增删只让内层补间，外层随内容自然生长，避免两层同轴抢动画。 */
      const host = target.closest(`[${HEIGHT_ATTRIBUTE}]`);
      if (host && host !== rootElement && owns(host)) {
        if (touched.has(host)) continue;
        touched.add(host);
        syncHeightNow(host);
        continue;
      }
      /* block 通道在展开态下内容增删同样要连续：它没有 data-morph-height，
       * 但可见时就是一个自然高度容器，按同一套状态补间。 */
      const block = target.closest(BLOCK_SELECTOR);
      if (!block || !owns(block)) continue;
      if (block.getAttribute("data-morph-visible") !== "true") continue;
      if (touched.has(block)) continue;
      touched.add(block);
      syncHeightNow(block);
    }
    if (touched.size) schedule();
  }

  /* 补间起点：有补间时取当前动画帧；block 的 0 ↔ auto 过渡正在跑时，
   * 取当前过渡帧；其余取上一次实测的自然高。
   * 不能直接量宿主——DOM 已经改完，量到的是新高度，正是要避免的那一帧。 */
  function heightStart(host, state) {
    if (state.animation) return rectHeight(host);
    /* 翻转时钉下的就是点击瞬间的渲染高度，优先于上一次测量值：
     * 上一次测量可能还没追上两帧之间的 CSS 变化。 */
    if (state.holding) return state.hold;
    if (host.matches(BLOCK_SELECTOR) && heightTransitionRunning(host)) return rectHeight(host);
    return state.natural;
  }

  /**
   * 高度通道的唯一入口：内容原位消失补一段；增长按 grow 策略走。
   * reflow 默认按「宿主内容宽度变了」判定——文本换行引起的高度变化不补间，
   * 否则会和宽度过渡互相打架。data-morph-reflow="ignore" 可关掉该判定。
   */
  function syncHeight(host, natural, { reflow, grow } = {}) {
    if (!host) return;
    const state = heightState(host);
    const source = heightSource(host);
    const width = source.getBoundingClientRect().width;
    if (reflow === undefined) {
      reflow = state.width >= 0 && Math.abs(width - state.width) > 0.5;
      if (host.getAttribute(REFLOW_ATTRIBUTE) === "ignore") reflow = false;
    }
    state.width = width;

    if (state.natural < 0) {
      state.natural = natural;
      releaseHeight(host, state);
      return;
    }
    if (Math.abs(natural - state.natural) < 0.5) {
      releaseHeight(host, state);
      return;
    }

    const from = heightStart(host, state);
    state.natural = natural;
    /* block 通道的显隐本身就是 0 ↔ auto 过渡；可见之后内容再增删，
     * 默认继续补间（可用 data-morph-grow="instant" 显式改回瞬变）。 */
    const policy =
      grow ||
      host.getAttribute(GROW_ATTRIBUTE) ||
      (host.matches(BLOCK_SELECTOR) ? "animate" : growDefault);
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
      const wasVisible = target.getAttribute("data-morph-visible") === "true";
      const block = target.getAttribute("data-morph-hidden") === "block";
      const changed = wasVisible !== visible;
      if (block && changed && !visible) {
        /* 收起前先停掉内容增删的高度补间，并把自然高度刷新到当前内容，
         * 交给 CSS 的 auto → 0 过渡从这一帧接上。 */
        seedHeight(target, naturalHeight(target, heightSource(target)));
      }
      if (target.getAttribute("data-morph-visible") !== attribute) {
        target.setAttribute("data-morph-visible", attribute);
      }
      if (block && changed && visible) {
        /* 展开时 CSS 从 0 过渡到 auto；高度状态先记下内容自然高，
         * 这样展开途中内容再增删也能从当前帧接上。 */
        seedHeight(target, naturalHeight(target, heightSource(target)));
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
    /* 简写在每次测量开头展开（幂等）：CE 升级时 slot 内容可能晚于 onMounted
     * 才进入文档，挂在 measure 里能接住任何挂载时序。
     * 同理补一次 syncVisibility：初次挂载时 slot 成员可能尚未进入文档，
     * onMounted 那一轮看不到它们，data-morph-visible / inert 就永远缺失。 */
    expandShorthands(rootElement);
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

    /* 可见的 block 也当自然高度容器：第一次出现时只登记内容高，
     * 之后的增删由 MutationObserver 从这一帧起补间。 */
    for (const target of rootElement.querySelectorAll(BLOCK_SELECTOR)) {
      if (target.getAttribute("data-morph-visible") !== "true") continue;
      const source = heightSource(target);
      observe(source);
      observe(target);
      if (heightStates.has(target)) continue;
      seedHeight(target, naturalHeight(target, source));
    }

    pruneObserved(rootElement);
    /* slot 成员可能在 onMounted 之后才进入文档（CE 升级时序）：
     * 首次 measure 时补一次可见性同步，让 data-morph-visible / inert 落上。
     * 幂等：writePart 只在值变化时写，重复调用零成本。 */
    syncVisibility();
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
        /* 高度补间自己逐帧改尺寸；期间 RO 的回报不需要再驱动一轮测量。
         * 内容若在这期间又变，MutationObserver 会从当前动画帧重新接上。 */
        if (heightStates.get(entry.target)?.animation) continue;
        needed = true;
        continue;
      }
      const width = entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
      if (Math.abs(width - rootWidth) < 0.5) continue;
      needed = true;
    }
    if (needed) schedule();
  }

  /* 翻转前先把所有高度宿主钉在当前渲染高度。
   * 必须在 syncVisibility / writeState 改动布局之前跑，否则量到的已经是新内容高。 */
  function holdHeights() {
    const element = rootRef.value;
    if (!element) return;
    for (const host of element.querySelectorAll(`[${HEIGHT_ATTRIBUTE}]`)) {
      holdHeight(host);
    }
  }

  watch(expanded, () => {
    holdHeights();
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
    expandShorthands(element);
    syncVisibility();
    writeState();
    const view = element.ownerDocument.defaultView;
    /* observer 必须先于首次 measure 建立：measure 里的 observe(host) 才真正挂上，
     * 否则 first measure 先把节点记进 observed、observer 仍是 null，之后永远不再挂。 */
    if (view?.ResizeObserver) {
      observer = new view.ResizeObserver(handleResize);
      observe(element);
    }
    measure();
    /* 高度宿主的「内容增删」由 DOM 变更同步捕获；
     * 只监听结构/文本，属性写入（原语自己的 data-morph-visible 等）不触发。 */
    if (view?.MutationObserver) {
      mutationObserver = new view.MutationObserver(handleMutations);
      mutationObserver.observe(element, { childList: true, characterData: true, subtree: true });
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
    mutationObserver?.disconnect();
    mutationObserver = null;
    const view = rootRef.value?.ownerDocument?.defaultView;
    if (readyFrame) view?.cancelAnimationFrame(readyFrame);
    if (scheduled) view?.cancelAnimationFrame(scheduled);
    for (const [host, state] of heightStates) stopHeight(host, state);
    heightStates.clear();
  });

  return { ready, parts, measure, schedule, syncHeight };
}
