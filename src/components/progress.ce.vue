<!-- 进度指示器：线形四模式、圆环、M3 七形加载件一个组件（main 的 progress + loading-indicator 合并）。
     mode：determinate/indeterminate/buffer/query = 官方线形四模式；circular = 圆环；loading = M3 LoadingIndicator 七形旋转件；variant 跟 mode 走（线形/圆环 flat/wavy，loading contained/uncontained）。
     实现：三个形态全用 @m3e/web 原生 Web Component（wavy 星形 morph、波幅包络、buffer 打点、indeterminate keyframes、七形 clip-path、pull-progress、reduced-motion 全官方原生）；本组件只做 KIMA 属性映射与主题 token 桥接。
     值语义：value/max 管确定进度；pullProgress（loading）管下拉刷新逆转（null = 动画，数值 = 停转并逆时针转圈数）。
     KIMA 适配：indeterminate 布尔是 linear 的 mode="indeterminate" 等价糖（显式 mode 优先）；label → aria-label；默认插槽 = .content（圆心文本 / 线形数值标签）；showValue 开圆心数值（字号 = 内径一半）；thickness 厚度统一入口（线形默认 6px、圆环自动厚度 = 直径 10%）；radius 归一圆角。
     属性 doc：size 显式直径 / value・max 当前值与最大值 / mode 五形态 / indeterminate 圆环不定态 / buffer 缓冲值 / variant 样式变体 / pullProgress 下拉刷新进度 / label 可访问名 / showValue 圆心数值开关 / thickness 厚度统一入口 / radius 圆角。
     效果：
     {
       "确定": { "value": 40, "label": "下载进度" },
       "不定": { "mode": "indeterminate", "label": "正在连接" },
       "缓冲": { "mode": "buffer", "value": 10, "bufferValue": 25, "label": "缓冲" },
       "查询": { "mode": "query", "label": "正在查询" },
       "波浪": { "value": 60, "variant": "wavy", "label": "波浪进度" },
       "圆环确定": { "mode": "circular", "value": 25, "label": "完成度", "size": 40, "showValue": true, "slots": { "default": "25" } },
       "圆环小环自动厚度": { "mode": "circular", "value": 60, "label": "顶栏上下文", "size": 16, "showValue": true, "slots": { "default": "60" } },
       "圆环大环": { "mode": "circular", "value": 75, "label": "完成度", "size": 92, "showValue": true, "slots": { "default": "75" } },
       "圆环不定": { "mode": "circular", "indeterminate": true, "label": "加载中" },
       "圆环波浪": { "mode": "circular", "variant": "wavy", "indeterminate": true, "label": "加载中" },
       "加载": { "mode": "loading", "label": "加载中" },
       "加载带容器": { "mode": "loading", "variant": "contained", "label": "刷新中" }
     }
-->
<script setup lang="ts">
import { computed, getCurrentInstance, useAttrs, useId } from "vue";
import { useRadius } from "../utils/radius.ts";

/* m3e 懒加载：lit-html 顶层碰 document，静态引入会让 node/SSR import elements 包炸；
 * 元素升级后异步注册 m3e CE，模板里的 m3e 标签届时自动升级。 */
void import("@m3e/web/progress-indicator");
void import("@m3e/web/loading-indicator");

defineOptions({ inheritAttrs: false });

/* 默认值在状态机归一（value 0 / max 100 / variant flat 等），props 不重复写。 */
const props = defineProps<{
  size?: number;
  value?: number;
  max?: number;
  mode?:
    | "determinate"
    | "indeterminate"
    | "buffer"
    | "query"
    | "circular"
    | "loading";
  indeterminate?: boolean;
  bufferValue?: number;
  variant?: "flat" | "wavy" | "contained" | "uncontained";
  pullProgress?: number | null;
  label?: string;
  showValue?: boolean;
  thickness?: number;
  radius?: string | number | null;
}>();

/* ---- 状态机（非法值回落官方默认；loading 的 variant 域是 contained/uncontained） ---- */
const isCircular = computed(() => props.mode === "circular");
const isLoading = computed(() => props.mode === "loading");
const variant = computed(() =>
  isLoading.value
    ? props.variant === "contained" || props.variant === "uncontained"
      ? props.variant
      : "uncontained"
    : props.variant === "wavy"
      ? "wavy"
      : "flat",
);
const isWavy = computed(() => variant.value === "wavy");
const linearMode = computed(() => {
  const m = props.mode;
  return m === "determinate" ||
    m === "indeterminate" ||
    m === "buffer" ||
    m === "query"
    ? m
    : props.indeterminate
      ? "indeterminate"
      : "determinate";
});
const indeterminate = computed(() =>
  isLoading.value
    ? true
    : isCircular.value
      ? (props.indeterminate ?? false)
      : linearMode.value === "indeterminate" || linearMode.value === "query",
);
const safeMax = computed(() => {
  const m = props.max ?? 100;
  return Number.isFinite(m) && m > 0 ? m : 100;
});
const clamped = computed(() =>
  Math.max(0, Math.min(props.value ?? 0, safeMax.value)),
);
const safeBuffer = computed(() =>
  Math.max(0, Math.min(props.bufferValue ?? 0, safeMax.value)),
);
const showValue = computed(() => props.showValue ?? false);
const pullProgress = computed(() => props.pullProgress ?? null);

/* ---- 圆环直径/厚度：size 显式直径；自动厚度 #34（未传 thickness 时按直径 15% 缩放，保底 1.5px、封顶半直径） ---- */
const circularDiameter = computed(() => props.size ?? (isWavy.value ? 48 : 40));
const circularThickness = computed(
  () =>
    props.thickness ??
    Math.min(
      Math.max(1.5, circularDiameter.value * 0.1),
      circularDiameter.value / 2,
    ),
);
/* thickness 统一入口：写进 m3e 的线形/圆环厚度 token；线形默认 6px（KIMA 调粗）、圆环默认自动厚度（直径 10%）；圆心数值字号基准 = 内径。 */
const hostStyle = computed(() => ({
  "--m3e-linear-progress-indicator-thickness": `${props.thickness ?? 6}px`,
  "--m3e-circular-progress-indicator-thickness": `${props.thickness ?? circularThickness.value}px`,
  "--_circular-inner": `${circularDiameter.value - 2 * circularThickness.value}px`,
}));

/* ---- attrs ---- */
const { radiusStyle } = useRadius(() => props.radius);
const attrs = useAttrs();
const isCustomElement = Boolean(
  (getCurrentInstance() as unknown as { ce?: boolean } | null)?.ce,
);
const forwardedAttrs = computed(() =>
  isCustomElement ? { ...attrs, id: undefined } : attrs,
);
const ariaLabel = computed(
  () => (attrs["aria-label"] as string | undefined) || props.label || undefined,
);
const rootClass = computed(() => [
  isCircular.value
    ? "kima-progress--circular"
    : isLoading.value
      ? "kima-progress--loading"
      : "kima-progress--linear",
  `kima-progress--${variant.value}`,
  isCircular.value || isLoading.value
    ? { "kima-progress--indeterminate": indeterminate.value }
    : `kima-progress--${linearMode.value}`,
]);
</script>

<template>
  <div
    class="kima-progress"
    :class="rootClass"
    role="progressbar"
    :aria-valuemin="0"
    :aria-valuenow="indeterminate ? undefined : clamped"
    :aria-valuemax="safeMax"
    :aria-label="ariaLabel"
    v-bind="forwardedAttrs"
    :style="[radiusStyle, hostStyle]"
  >
    <m3e-linear-progress-indicator
      v-if="!isCircular && !isLoading"
      :value="clamped"
      :max="safeMax"
      :buffer-value="safeBuffer"
      :mode="linearMode"
      :variant="variant"
    />
    <m3e-circular-progress-indicator
      v-else-if="isCircular"
      :value="clamped"
      :max="safeMax"
      :indeterminate="indeterminate"
      :variant="variant"
      :style="{
        width: `${circularDiameter}px`,
        height: `${circularDiameter}px`,
      }"
    />
    <m3e-loading-indicator
      v-else
      :variant="variant"
      :pull-progress="pullProgress ?? undefined"
    />
    <div v-if="showValue || !isCircular" class="content" aria-hidden="true">
      <slot></slot>
    </div>
  </div>
</template>

<style scoped lang="scss">
/* KIMA 主题 → m3e token 映射（三个原生件吃这套变量）。 */
.kima-progress {
  position: relative;
  --m3e-progress-indicator-color: var(--kima-primary);
  --m3e-progress-indicator-track-color: var(--kima-secondary-container);
  --m3e-loading-indicator-active-indicator-color: var(--kima-primary);
  --m3e-loading-indicator-contained-active-indicator-color: var(
    --kima-on-surface
  );
  --m3e-loading-indicator-contained-container-color: var(
    --kima-surface-container-high
  );
}

/* 中心内容：circular 圆心数值（字号 = 内径一半，跟环走）；linear 叠在条上。 */
/* 线形根在 lab 的 flex 布局里会缩成内容宽，交还整行；m3e host 自身 display:block 填满父级、高度按 state 自设，不覆盖。 */
.kima-progress--linear {
  width: 100%;
}

.kima-progress .content {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.kima-progress--circular .content {
  font-size: calc(var(--_circular-inner, 32px) / 2);
}
</style>
