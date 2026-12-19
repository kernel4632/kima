/* 感知圆角（radius normalization）——一个入口把宿主传的圆角按组件短边归一。
 *
 * 模型：
 *   参考短边 S0 = 40px（库内控件基准高）
 *   ratio = 参考圆角 / 40
 *   实际圆角 = clamp(2px, ratio × min(宽, 高), 22px)
 *
 * 为什么用 ResizeObserver 而不是容器查询：
 *   container-type: inline-size 里 cqh / cqmin 会回落到视口尺寸（实测 100×40
 *   与 100×200 的 30cqmin 都解析成 175.8px），且 inline-size containment 会让
 *   自动宽内联控件忽略内容宽度（实测 64px 按钮缩成 32px）；container-type: size
 *   则让内容高度归零。
 *   这里每个实例只观察自己的造型元素，多实例共用一个 ResizeObserver；
 *   首帧 1000 个目标实测 1.4ms，日常一屏几十个控件可忽略。
 *
 * 只在宿主显式传 radius 时启用：不传 = 零观察、零变量、组件原圆角不变。
 * 圆角永不参与状态变化：这里只写 --kima-radius-ratio / --kima-radius-short，
 * 不挂 hover / active / focus 分支。
 */
import { computed, onBeforeUnmount, watch, type Ref } from "vue";

const REFERENCE_SHORT_SIDE = 40;

/* 语义名 → 比例 token。比例值本身留在 _tokens.scss（唯一来源），这里只存名字；
 * 运行时以 var(--kima-radius-ratio-*) 传给 CSS，JS 不复制具体像素值。 */
const SEMANTIC_RATIOS = new Set([
  "xs",
  "sm",
  "s",
  "md",
  "m",
  "control",
  "lg",
  "l",
  "alert",
  "panel",
  "card",
  "overlay",
  "xl",
  "island",
]);

const NUMERIC = /^(\d+(?:\.\d+)?)(?:px)?$/;

interface ResolvedRadius {
  mode: "full" | "normalized" | "square" | null;
  ratio?: string;
}

function resolveRadius(value: string | number | null | undefined): ResolvedRadius {
  if (value === null || value === undefined) return { mode: null };
  const raw = String(value).trim().toLowerCase();
  if (!raw) return { mode: null };
  if (raw === "full" || raw === "round") return { mode: "full" };
  if (SEMANTIC_RATIOS.has(raw)) {
    return { mode: "normalized", ratio: `var(--kima-radius-ratio-${raw})` };
  }
  const match = raw.match(NUMERIC);
  if (match) {
    const px = Number(match[1]);
    if (!Number.isFinite(px)) return { mode: null };
    // 0 是明确的直角请求，不能被 min 抬成 2px。
    if (px === 0) return { mode: "square" };
    return { mode: "normalized", ratio: String(px / REFERENCE_SHORT_SIDE) };
  }
  return { mode: null };
}

export { resolveRadius };

/* 多实例共用一个观察器：组件库一屏可能有几十个控件，逐实例 new 观察器
 * 没必要；统一回调里只读 border-box 两个边长（不被按下缩放 transform 影响）。 */
let sharedObserver: ResizeObserver | null = null;
const sizeHandlers = new Map<Element, (width: number, height: number) => void>();

function observer(): ResizeObserver {
  if (!sharedObserver) {
    sharedObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const handler = sizeHandlers.get(entry.target);
        if (!handler) continue;
        const box = entry.borderBoxSize?.[0];
        if (box) handler(box.inlineSize, box.blockSize);
        else handler(entry.contentRect.width, entry.contentRect.height);
      }
    });
  }
  return sharedObserver;
}

function observeSize(element: unknown, handler: (width: number, height: number) => void): boolean {
  if (typeof ResizeObserver === "undefined") return false;
  // 传进来的可能是组件实例（模板 ref 落在组件上时 $el 才是元素）：只观测真元素。
  if (!element || (element as Node).nodeType !== 1) return false;
  const el = element as Element;
  sizeHandlers.set(el, handler);
  observer().observe(el);
  return true;
}

function releaseSize(element: Element) {
  sizeHandlers.delete(element);
  sharedObserver?.unobserve(element);
  if (sizeHandlers.size === 0) {
    sharedObserver?.disconnect();
    sharedObserver = null;
  }
}

/**
 * 给造型元素挂上归一圆角数据。
 * targetRef：实际画圆角的元素；radiusRef：宿主传的 radius。
 * options.writeTo：数据落点与测量对象分开时用（条目类组件在宿主上写属性，
 * 但归一要根据单个条目行的尺寸算——行的短边才是条目自身的观感基准）。
 */
export function useNormalizedRadius(
  targetRef: Ref<HTMLElement | null>,
  radiusRef: () => string | number | null | undefined,
  options: { writeTo?: Ref<HTMLElement | null> } = {},
) {
  const resolved = computed(() => resolveRadius(radiusRef()));
  const radiusAttrs = computed(() => (
    resolved.value.mode ? { "data-kima-radius": resolved.value.mode } : {}
  ));
  const radiusStyle = computed(() => {
    const style: Record<string, string> = {};
    if (resolved.value.mode === "normalized") style["--kima-radius-ratio"] = resolved.value.ratio!;
    return style;
  });

  const sinkRef = options.writeTo || targetRef;
  let observed: HTMLElement | null = null;

  function disconnect() {
    if (!observed) return;
    releaseSize(observed);
    // 传参撤销/换元素时清掉测量值，避免残留内联变量误导排查。
    observed.style.removeProperty("--kima-radius-short");
    if (sinkRef.value && sinkRef.value !== observed) {
      sinkRef.value.style.removeProperty("--kima-radius-short");
    }
    observed = null;
  }

  const stop = watch(
    [targetRef, () => resolved.value.mode],
    ([element, mode]) => {
      disconnect();
      if (!element || mode !== "normalized") return;
      const sink = sinkRef.value || element;
      if (!observeSize(element, (width, height) => {
        const short = Math.min(width, height);
        // 隐藏/未布局时 RO 会给 0；保留上一次或 CSS 的 40px 参考值。
        if (short > 0) sink.style.setProperty("--kima-radius-short", `${short}px`);
      })) return;
      observed = element;
      // RO 首回调在绘制前，但 SSR/首帧 CSS 仍需要一个合理初值；
      // 这里同步补一次未变换的 border-box，避免大面板闪一帧参考圆角。
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      if (width > 0 && height > 0) {
        sink.style.setProperty("--kima-radius-short", `${Math.min(width, height)}px`);
      }
    },
    { immediate: true, flush: "post" },
  );

  onBeforeUnmount(() => {
    stop();
    disconnect();
  });

  return { radiusAttrs, radiusStyle };
}
