<!-- 进度指示器：线形四模式、圆环、M3 七形加载件一个组件（main 的 progress + loading-indicator 合并）。
     mode：determinate/indeterminate/buffer/query = 官方线形四模式；circular = 圆环；loading = M3 LoadingIndicator 七形旋转件；variant 跟 mode 走（线形/圆环 flat/wavy，loading contained/uncontained）。
     实现混用：线形手写（保 KIMA 260ms 值过渡 + wavy 波幅包络）；圆环/loading 用 @m3e/web 原生 Web Component（wavy 星形 morph、七形 clip-path、pull-progress、reduced-motion 全官方原生）。
     值语义：value/max 管确定进度；pullProgress（loading）管下拉刷新逆转（null = 动画，数值 = 停转并逆时针转圈数）。
     KIMA 适配：indeterminate 布尔是 linear 的 mode="indeterminate" 等价糖（显式 mode 优先）；label → aria-label；默认插槽 = .content（圆心文本 / 线形数值标签）；showValue 开圆心数值（字号 = 内径一半）；thickness 厚度统一入口（圆环自动厚度 #34：未传时按直径 15% 缩放）；radius 归一圆角。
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
import {
  computed,
  getCurrentInstance,
  nextTick,
  onMounted,
  ref,
  useAttrs,
  useId,
  watch,
} from "vue";
import {
  usePreferredReducedMotion,
  useRafFn,
  useResizeObserver,
} from "@vueuse/core";
import "@m3e/web/progress-indicator";
import "@m3e/web/loading-indicator";
import { useRadius } from "../utils/radius.ts";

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
const wavyProgress = computed(() =>
  safeMax.value > 0
    ? Math.max(0, Math.min(clamped.value / safeMax.value, 1))
    : 0,
);
const isDetLike = computed(
  () => linearMode.value === "determinate" || linearMode.value === "buffer",
);
const showPrimary = computed(() => !(isDetLike.value && clamped.value <= 0));
const showSecondary = computed(
  () => linearMode.value !== "buffer" || safeBuffer.value > 0,
);
const showStop = computed(() => isDetLike.value && clamped.value > 0);
const showValue = computed(() => props.showValue ?? false);
const pullProgress = computed(() => props.pullProgress ?? null);
const pulling = computed(
  () => pullProgress.value !== null && !Number.isNaN(pullProgress.value),
);

/* ---- 圆环直径/厚度：size 显式直径；自动厚度 #34（未传 thickness 时按直径 15% 缩放，保底 1.5px、封顶半直径） ---- */
const circularDiameter = computed(() => props.size ?? (isWavy.value ? 48 : 40));
const circularThickness = computed(
  () =>
    props.thickness ??
    Math.min(
      Math.max(1.5, circularDiameter.value * 0.15),
      circularDiameter.value / 2,
    ),
);
const hostStyle = computed(() => ({
  ...(props.thickness == null
    ? {}
    : {
        "--m3e-linear-progress-indicator-thickness": `${props.thickness}px`,
        "--m3e-circular-progress-indicator-thickness": `${props.thickness}px`,
      }),
  "--_circular-inner": `${circularDiameter.value - 2 * circularThickness.value}px`,
}));

/* ---- 线形几何（手写保留：260ms 值过渡 + wavy 波幅包络） ---- */
const cubicEasing = (
  p: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) => {
  if (p <= 0 || p >= 1) return p;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i++) {
    const t = (lo + hi) / 2;
    const x = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3;
    if (x < p) lo = t;
    else hi = t;
  }
  const t = (lo + hi) / 2;
  return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3;
};

/* WavyAmplitude：500ms 形变追踪，retarget 从当前采样值重启。 */
class WavyAmplitude {
  value: number | undefined;
  private target = 0;
  private from = 0;
  private start: number | undefined;

  get animating() {
    return this.start !== undefined;
  }

  setTarget(target: number, time: number) {
    if (this.value === undefined) {
      this.value = this.target = target;
    } else if (target !== this.target) {
      this.sample(time);
      this.from = this.value;
      this.target = target;
      this.start = time;
    }
  }

  sample(time: number) {
    if (this.start === undefined) return false;
    const prev = this.value;
    const p = Math.max(0, Math.min(1, (time - this.start) / 0.5));
    const eased =
      this.target > this.from
        ? cubicEasing(p, 0.2, 0, 0, 1)
        : cubicEasing(p, 0.3, 0, 0.8, 0.15);
    this.value = this.from + (this.target - this.from) * eased;
    if (p === 1) {
      this.value = this.target;
      this.start = undefined;
    }
    return this.value !== prev;
  }

  reset() {
    this.value = undefined;
    this.start = undefined;
  }
}

const wavy = new WavyAmplitude();
const targetAmplitude = () =>
  indeterminate.value || (wavyProgress.value > 0.1 && wavyProgress.value < 0.95)
    ? Math.max(0, measured.value.amplitude)
    : 0;

/* 线形波形：半波长 Q 贝塞尔，控制点跨中线。 */
const linearWavyPath = (
  width: number,
  sw: number,
  conf: number,
  amp: number,
  wave: number,
) => {
  const extent = Math.max(conf, amp);
  const y = extent + sw / 2;
  const step = wave / 2;
  const path = [`M 0,${y}`];
  if (amp === 0) path.push(`H ${width}`);
  else {
    for (let x = 0; x <= width; x += step) {
      const ex = x + step;
      path.push(
        `Q ${x + step / 2},${y + amp * Math.sin((2 * Math.PI * (x + step / 2)) / wave)} ${ex},${y + amp * Math.sin((2 * Math.PI * ex) / wave)}`,
      );
    }
  }
  return {
    path: path.join(" "),
    viewBox: `0 0 ${width} ${sw + extent * 2}`,
    height: sw + extent * 2,
  };
};

/* ---- refs / attrs / 线形探针量测 ---- */
const root = ref<HTMLElement | null>(null);
const strokeProbe = ref<HTMLElement | null>(null);
const amplitudeProbe = ref<HTMLElement | null>(null);
const { radiusStyle } = useRadius(() => props.radius);
const measured = ref({ width: 0, strokeWidth: 0, amplitude: 0, wavelength: 0 });

function readProbes() {
  const stroke = strokeProbe.value;
  const aw = amplitudeProbe.value;
  if (!stroke || !aw) return;
  const st = getComputedStyle(aw);
  measured.value = {
    strokeWidth: stroke.clientHeight,
    width: Math.round(stroke.getBoundingClientRect().width),
    amplitude: parseFloat(st.height),
    wavelength: parseFloat(st.width),
  };
}
useResizeObserver(root, readProbes);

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
const baseId = `kima-progress-${useId()}`;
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

/* ---- 线形渲染几何 ---- */
const hasWave = computed(
  () =>
    isWavy.value &&
    measured.value.strokeWidth > 0 &&
    measured.value.wavelength > 0,
);
/* determinate 波形按「满宽 + 3λ」生成（值过渡期间右缘不跳），indeterminate/query 全宽。 */
const waveGeometry = computed(() =>
  hasWave.value
    ? linearWavyPath(
        linearMode.value === "indeterminate" || linearMode.value === "query"
          ? measured.value.width
          : measured.value.width + measured.value.wavelength * 3,
        measured.value.strokeWidth,
        measured.value.amplitude,
        wavy.value ?? targetAmplitude(),
        measured.value.wavelength,
      )
    : { path: "", viewBox: "0 0 0 0", height: 0 },
);
/* morph 收平到 0 波幅才换完成条（官方 amplitude 归零语义）。 */
const completeWave = computed(
  () =>
    hasWave.value &&
    isDetLike.value &&
    safeMax.value > 0 &&
    clamped.value >= safeMax.value &&
    wavy.value === 0,
);
const progressVars = computed(() => ({
  "--_translate-x": `-${(clamped.value / safeMax.value) * measured.value.width}px`,
  "--_value": `${(clamped.value / safeMax.value) * 100}%`,
  "--_buffer-value": `${(safeBuffer.value / safeMax.value) * 100}%`,
}));
const strokeAttrs = computed(() => ({
  stroke: "currentColor",
  "stroke-width": measured.value.strokeWidth,
  fill: "none",
  "stroke-linecap": "round" as const,
}));
const waveSvgAttrs = computed(() => ({
  width: waveGeometry.value.viewBox.split(" ")[2],
  height: waveGeometry.value.height,
  viewBox: waveGeometry.value.viewBox,
}));
const maskRects = computed(() => [
  { ...waveSvgAttrs.value, fill: "black" },
  { ...waveSvgAttrs.value, class: "primary", fill: "white" },
  { ...waveSvgAttrs.value, class: "secondary", fill: "white" },
]);
const maskRectsInv = computed(() => [
  { ...waveSvgAttrs.value, fill: "white" },
  { ...waveSvgAttrs.value, class: "primary", fill: "black" },
  { ...waveSvgAttrs.value, class: "secondary", fill: "black" },
]);

/* ---- 线形 wavy 波幅包络帧机：useRafFn 自调度，静止即停 ---- */
/* 官方把「配置波幅与采样波幅的较大者」写回宿主，免得收平过程中高度跟着塌；只在真变了才写。 */
function reserveHeight() {
  const el = root.value;
  if (!el) return;
  if (!isWavy.value) {
    el.style.removeProperty("--_linear-wavy-amplitude");
    return;
  }
  const conf = measured.value.amplitude;
  const next = `${Math.max(conf, wavy.value ?? conf)}px`;
  if (el.style.getPropertyValue("--_linear-wavy-amplitude") !== next)
    el.style.setProperty("--_linear-wavy-amplitude", next);
}
const reducedPref = usePreferredReducedMotion();
/* vueuse v15 返回偏好字符串（no-preference / reduce），归一成布尔。 */
const reduced = computed(() => reducedPref.value === "reduce");
const raf = useRafFn(
  ({ timestamp }) => {
    const time = timestamp / 1000;
    if (wavy.sample(time)) {
      reserveHeight();
      measured.value = { ...measured.value };
    }
    if (!reduced.value && !wavy.animating) raf.pause();
  },
  { immediate: false },
);
function ensureLoop() {
  if (!isWavy.value) {
    wavy.reset();
    reserveHeight();
    return;
  }
  wavy.reset();
  wavy.setTarget(targetAmplitude(), performance.now() / 1000);
  reserveHeight();
  if (!reduced.value && wavy.animating) raf.resume();
}
watch(reduced, (r) => {
  if (r) raf.pause();
  else ensureLoop();
});

/* ---- 生命周期 ---- */
onMounted(() => {
  readProbes();
  ensureLoop();
});
watch([() => props.mode, () => props.variant, () => props.indeterminate], () =>
  nextTick(() => {
    readProbes();
    ensureLoop();
  }),
);
watch([() => props.value, () => props.max, () => props.bufferValue], () =>
  ensureLoop(),
);
</script>

<template>
  <div
    ref="root"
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
    <!-- 线形：手写（保 260ms 值过渡 + wavy 包络） -->
    <div
      v-if="!isCircular && !isLoading"
      class="progress"
      aria-hidden="true"
      :style="progressVars"
    >
      <div v-if="!hasWave" class="track"></div>
      <template v-if="isDetLike || showPrimary">
        <div class="primary">
          <svg
            v-if="hasWave && isDetLike && !completeWave"
            class="wave"
            v-bind="waveSvgAttrs"
            preserveAspectRatio="none"
          >
            <path
              class="wave-path"
              v-bind="strokeAttrs"
              :d="waveGeometry.path"
            />
          </svg>
          <div v-if="completeWave" class="complete"></div>
        </div>
        <div v-if="isDetLike && clamped > 0" class="gap"></div>
      </template>
      <div v-if="showSecondary" class="secondary"></div>
      <div v-if="linearMode === 'buffer' && safeBuffer > 0" class="gap"></div>
      <div v-if="linearMode === 'buffer'" class="buffer"></div>
      <template v-if="showStop">
        <div class="gap"></div>
        <div class="stop"></div>
      </template>
      <svg
        v-if="hasWave && !isDetLike"
        class="wave"
        v-bind="waveSvgAttrs"
        preserveAspectRatio="none"
      >
        <mask
          :id="baseId + '-mask'"
          maskUnits="userSpaceOnUse"
          v-bind="waveSvgAttrs"
        >
          <rect v-for="(r, i) in maskRects" :key="i" v-bind="r" />
        </mask>
        <mask
          :id="baseId + '-mask-inverse'"
          maskUnits="userSpaceOnUse"
          v-bind="waveSvgAttrs"
        >
          <rect v-for="(r, i) in maskRectsInv" :key="i" v-bind="r" />
        </mask>
        <g :mask="`url(#${baseId}-mask)`">
          <path class="wave-path" v-bind="strokeAttrs" :d="waveGeometry.path" />
        </g>
        <g :mask="`url(#${baseId}-mask-inverse)`">
          <rect
            class="track"
            width="100%"
            :height="measured.strokeWidth"
            fill="currentColor"
          />
        </g>
      </svg>
      <div ref="strokeProbe" class="stroke" aria-hidden="true"></div>
      <div
        ref="amplitudeProbe"
        class="amplitude-and-wavelength"
        aria-hidden="true"
      ></div>
    </div>
    <!-- 圆环 / loading：@m3e/web 原生 -->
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
/* KIMA 主题 → m3e token 映射（圆环/loading 原生件吃这套变量）。 */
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

/* ---- 线形（手写） ---- */
.kima-progress--linear {
  display: block;
  width: 100%;
  position: relative;

  .progress {
    width: 100%;
    height: 100%;
    position: relative;
    align-items: center;
    border-radius: 4px;
  }

  .stroke,
  .amplitude-and-wavelength {
    visibility: hidden;
    position: absolute;
  }

  .stroke {
    width: 100%;
    height: 4px;
  }

  .amplitude-and-wavelength {
    height: 3px;
    width: var(--_linear-wavy-wavelength, 40px);
  }

  .primary,
  .secondary,
  .stop {
    height: 4px;
    border-radius: inherit;
  }

  .stop {
    aspect-ratio: 1;
    flex: none;
  }

  .wave {
    position: absolute;
    display: block;
  }

  .primary .wave,
  .secondary .wave {
    margin-inline-start: calc(0px - var(--_linear-wavy-wavelength, 40px));
  }

  &.kima-progress--flat {
    height: 4px;
  }

  /* wavy 高度 = 厚度 + 波幅×2；不定态波长 24px。 */
  &.kima-progress--wavy {
    --_linear-wavy-wavelength: 40px;
    height: calc(4px + calc(var(--_linear-wavy-amplitude, 3px) * 2));

    .primary,
    .secondary {
      position: relative;
      height: 100%;
      overflow: hidden;
    }

    .secondary {
      height: 4px;
    }

    .wave-path {
      animation: wave-slide 1s linear infinite;
    }

    .complete {
      position: absolute;
      margin: auto;
      top: calc(50% - 2px);
      left: 0;
      right: 0;
      height: 4px;
      border-radius: inherit;
    }

    &.kima-progress--indeterminate,
    &.kima-progress--query {
      --_linear-wavy-wavelength: 24px;
    }
  }

  /* determinate/buffer 排布；值过渡是 KIMA 适配：过渡挂在活段尺寸上，不走 scaleX；260ms 标准曲线，初值不播，连点补间。 */
  &.kima-progress--determinate,
  &.kima-progress--buffer {
    .progress {
      display: flex;
      overflow: hidden;
    }

    .primary {
      inline-size: var(--_value, 0px);
      flex: none;
    }

    .gap {
      flex-basis: 4px;
      flex-shrink: 1;
    }
  }

  &.kima-progress--determinate .primary,
  &.kima-progress--buffer .primary,
  &.kima-progress--buffer .secondary {
    transition: inline-size var(--kima-duration-plate, 260ms)
      var(--kima-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }

  &.kima-progress--determinate .secondary,
  &.kima-progress--buffer .buffer {
    flex: 1 1 auto;
  }

  /* buffer 打点 mask + 250ms 平移一个点距。 */
  &.kima-progress--buffer .buffer {
    flex-shrink: 5;
    height: 100%;
    width: 100%;
    background-color: var(--kima-secondary-container);
    -webkit-mask-image: radial-gradient(
      circle,
      black 0,
      black calc(4px / 2),
      transparent calc(4px / 2)
    );
    mask-image: radial-gradient(
      circle,
      black 0,
      black calc(4px / 2),
      transparent calc(4px / 2)
    );
    mask-size: calc(4px * 2) 100%;
    mask-repeat: repeat;
    animation: buffer 250ms linear infinite;
  }

  &.kima-progress--buffer .buffer:dir(rtl) {
    transform: scaleX(-1);
  }

  &.kima-progress--buffer .secondary {
    inline-size: var(--_buffer-value, 0px);
    flex: none;
  }

  /* indeterminate/query：主段绝对定位 + keyframes；secondary delay 1.15s 同曲线相位平移。 */
  &.kima-progress--indeterminate .primary,
  &.kima-progress--query .primary {
    position: absolute;
    top: 0;
    height: 100%;
    border-radius: inherit;
    animation: indeterminate-primary 2.1s infinite linear;
  }

  &.kima-progress--wavy.kima-progress--indeterminate .primary,
  &.kima-progress--wavy.kima-progress--query .primary {
    animation-name: wavy-indeterminate-primary;
  }

  &.kima-progress--indeterminate .secondary,
  &.kima-progress--query .secondary {
    position: absolute;
    top: 0;
    height: 100%;
    border-radius: inherit;
    animation: indeterminate-secondary 2.1s infinite linear;
    animation-delay: 1.15s;
    animation-fill-mode: backwards;
  }

  &.kima-progress--wavy.kima-progress--indeterminate .secondary,
  &.kima-progress--wavy.kima-progress--query .secondary {
    animation-name: wavy-indeterminate-secondary;
  }

  &.kima-progress--indeterminate .progress,
  &.kima-progress--query .progress {
    overflow: hidden;
    position: relative;
  }

  /* 镜像：官方是「LTR 的 query」与「RTL 的 indeterminate」各镜像一次。 */
  &.kima-progress--query:dir(ltr) .progress,
  &.kima-progress--indeterminate:dir(rtl) .progress {
    transform: scaleX(-1);
  }

  &.kima-progress--flat .primary,
  &.kima-progress--flat.kima-progress--indeterminate .secondary,
  &.kima-progress--flat.kima-progress--query .secondary,
  &.kima-progress--wavy .complete,
  .stop {
    background-color: var(--kima-primary);
  }

  &.kima-progress--wavy .progress {
    color: var(--kima-primary);
  }

  &.kima-progress--determinate .secondary,
  &.kima-progress--buffer .secondary,
  &.kima-progress--flat.kima-progress--indeterminate .track,
  &.kima-progress--flat.kima-progress--query .track {
    background-color: var(--kima-secondary-container);
  }

  &.kima-progress--wavy.kima-progress--indeterminate .track,
  &.kima-progress--wavy.kima-progress--query .track {
    color: var(--kima-secondary-container);
    y: calc(50% - 2px);
    border-radius: inherit;
  }

  &.kima-progress--flat.kima-progress--indeterminate .track,
  &.kima-progress--flat.kima-progress--query .track {
    position: absolute;
    margin: auto;
    top: calc(50% - 2px);
    left: 0;
    right: 0;
    height: 4px;
    border-radius: inherit;
  }
}

@keyframes wave-slide {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(calc(0px - var(--_linear-wavy-wavelength, 40px)));
  }
}

@keyframes buffer {
  from {
    mask-position: 0 0;
  }
  to {
    mask-position: calc(-1 * calc(4px * 2)) 0;
  }
}

@keyframes indeterminate-primary {
  0% {
    left: -145.167%;
    width: 8%;
  }
  20% {
    left: -113.333%;
    width: 48%;
  }
  60% {
    left: 56.333%;
    width: 78%;
  }
  100% {
    left: 100%;
    width: 8%;
  }
}

@keyframes indeterminate-secondary {
  0% {
    left: -54.888%;
    width: 8%;
  }
  20% {
    left: -20%;
    width: 48%;
  }
  60% {
    left: 60%;
    width: 78%;
  }
  100% {
    left: 160%;
    width: 8%;
  }
}

@keyframes wavy-indeterminate-primary {
  0% {
    transform: translateX(-145.167%);
    width: 8%;
  }
  20% {
    transform: translateX(-113.333%);
    width: 48%;
  }
  60% {
    transform: translateX(56.333%);
    width: 78%;
  }
  100% {
    transform: translateX(100%);
    width: 8%;
  }
}

@keyframes wavy-indeterminate-secondary {
  0% {
    transform: translateX(-54.888%);
    width: 8%;
  }
  20% {
    transform: translateX(-20%);
    width: 48%;
  }
  60% {
    transform: translateX(60%);
    width: 78%;
  }
  100% {
    transform: translateX(160%);
    width: 8%;
  }
}

/* ---- 中心内容：circular 圆心数值（字号 = 内径一半，跟环走）；linear 叠在条上 ---- */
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

/* ---- reduced-motion：线形侧兜底（圆环/loading 由 m3e 原生处理） ---- */
@media (prefers-reduced-motion: reduce) {
  .kima-progress--linear .wave-path,
  .kima-progress--linear.kima-progress--wavy .wave-path,
  .kima-progress--linear.kima-progress--buffer .buffer,
  .kima-progress--linear.kima-progress--indeterminate .primary,
  .kima-progress--linear.kima-progress--indeterminate .secondary,
  .kima-progress--linear.kima-progress--query .primary,
  .kima-progress--linear.kima-progress--query .secondary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate
    .primary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate
    .secondary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--query .primary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--query .secondary {
    animation: none;
  }

  /* 不定态降级成静止的 36% 段：轨道还在，进度语义没丢。 */
  .kima-progress--linear.kima-progress--indeterminate .primary,
  .kima-progress--linear.kima-progress--query .primary {
    left: 32%;
    width: 36%;
    transform: none;
  }

  .kima-progress--linear.kima-progress--indeterminate .secondary,
  .kima-progress--linear.kima-progress--query .secondary {
    display: none;
  }

  .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate
    mask
    .primary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--query
    mask
    .primary {
    left: auto;
    width: 36%;
    transform: translateX(32%);
  }

  .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate
    mask
    .secondary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--query
    mask
    .secondary {
    width: 0;
  }

  .kima-progress--linear.kima-progress--determinate .primary,
  .kima-progress--linear.kima-progress--buffer .primary,
  .kima-progress--linear.kima-progress--buffer .secondary {
    transition-duration: 0s;
  }
}
</style>
