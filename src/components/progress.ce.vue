<!-- 进度指示器：线形四模式、圆环、M3 七形加载件一个组件（main 的 progress + loading-indicator 合并）。
     mode：determinate/indeterminate/buffer/query = 官方线形四模式；circular = 圆环；loading = M3 LoadingIndicator 七形旋转件；variant 跟 mode 走（线形/圆环 flat/wavy，loading contained/uncontained）。
     值语义：value/max 管确定进度；pullProgress（loading）管下拉刷新逆转（null = 动画，数值 = 停转并逆时针转圈数）。
     M3E 全源码逐行照抄（github.com/matraic/m3e progress-indicator + loading-indicator）；纯几何数学在 src/utils/progress-geometry.ts，探针读取/loading 状态/波幅帧机在 src/utils/progress-runtime.ts。
     KIMA 适配：indeterminate 布尔是 linear 的 mode="indeterminate" 等价糖（显式 mode 优先）；label → aria-label；默认插槽 = .content（圆心文本 / 线形数值标签）；showValue 开圆心数值（字号 = 内径一半）；
     thickness 厚度统一入口（线形默认 4px、flat 环粗直径 15%、wavy 官方 4px）；radius 归一圆角；determinate 活段 260ms inline-size 过渡（初值不播、连点补间、reduced-motion 压 0s）。
     属性 doc：size 显式直径 / value・max 当前值与最大值 / mode 五形态 / indeterminate 圆环不定态 /
     buffer 缓冲值 / variant 样式变体 / pullProgress 下拉刷新进度 / label 可访问名 /
     showValue 圆心数值开关 / thickness 厚度统一入口 / radius 圆角。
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
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, useId, watch } from "vue";
import { loadingShapePolygons } from "../utils/loading-shapes.ts";
import { useRadius } from "../utils/radius.ts";
import { WavyAmplitude, wavyProgress, wavyAmplitudeTarget, linearWavyPath, createCircularProgressCircle, circularProgressSizeToDegrees, circularProgressArc, circularWavyWaveCount, createCircularWavyGeometry, circularWavyPath } from "../utils/progress-geometry.ts";
import { WavyRuntime, readProgressProbes, applyPullRotation, clearPullState, applyShapeVariables } from "../utils/progress-runtime.ts";
defineOptions({ inheritAttrs: false });
/* ---- props 与默认值（逐属性 doc 见头注释） ---- */
const props = withDefaults(defineProps<{
  size?: number; value?: number; max?: number; mode?: "determinate" | "indeterminate" | "buffer" | "query" | "circular" | "loading";
  indeterminate?: boolean; bufferValue?: number; variant?: "flat" | "wavy" | "contained" | "uncontained";
  pullProgress?: number | null; label?: string; showValue?: boolean; thickness?: number; radius?: string | number | null;
}>(), { value: 0, max: 100, mode: undefined, indeterminate: false, bufferValue: 0, variant: "flat", pullProgress: null, label: "", showValue: false });
/* ---- 状态与量测（探针是官方架构决策：cssprop 只能经 DOM 布局读像素） ---- */
const root = ref<HTMLElement | null>(null), containerRef = ref<HTMLElement | null>(null), strokeProbe = ref<HTMLElement | null>(null), amplitudeProbe = ref<HTMLElement | null>(null), diameterProbe = ref<HTMLElement | null>(null);
const { radiusStyle } = useRadius(() => props.radius);
const measured = ref({ width: 0, strokeWidth: 0, amplitude: 0, wavelength: 0, diameter: 0 });
let resizeObserver: ResizeObserver | null = null, geometryCache: ReturnType<typeof createCircularWavyGeometry> | null = null, geometryWaveCount = 0;
const attrs = useAttrs();
const isCustomElement = Boolean((getCurrentInstance() as unknown as { ce?: boolean } | null)?.ce);
const forwardedAttrs = computed(() => (isCustomElement ? { ...attrs, id: undefined } : attrs));
const ariaLabel = computed(() => (attrs["aria-label"] as string | undefined) || props.label || undefined);
const baseId = `kima-progress-${useId()}`;
/* ---- mode/variant 状态机（非法值回落官方默认；loading 的 variant 域是 contained/uncontained） ---- */
const isCircular = computed(() => props.mode === "circular");
const isLoading = computed(() => props.mode === "loading");
const variant = computed(() => isLoading.value ? (props.variant === "contained" || props.variant === "uncontained" ? props.variant : "uncontained") : (props.variant === "flat" || props.variant === "wavy" ? props.variant : "flat"));
const isWavy = computed(() => variant.value === "wavy");
const linearMode = computed(() => ["determinate", "indeterminate", "buffer", "query"].includes(props.mode as string) ? props.mode : props.indeterminate ? "indeterminate" : "determinate");
const indeterminate = computed(() => isLoading.value ? true : isCircular.value ? props.indeterminate : linearMode.value === "indeterminate" || linearMode.value === "query");
const safeMax = computed(() => (Number.isFinite(props.max) && props.max > 0 ? props.max : 100));
const clampedValue = computed(() => Math.max(0, Math.min(props.value, safeMax.value)));
const safeBufferValue = computed(() => Math.max(0, Math.min(props.bufferValue, safeMax.value)));
const wavyProgressValue = computed(() => wavyProgress(clampedValue.value, safeMax.value));
const isDeterminateLike = computed(() => linearMode.value === "determinate" || linearMode.value === "buffer");
const showPrimary = computed(() => !((linearMode.value === "determinate" || linearMode.value === "buffer") && clampedValue.value <= 0));
const showSecondary = computed(() => linearMode.value !== "buffer" || safeBufferValue.value > 0);
const showStop = computed(() => (linearMode.value === "determinate" || linearMode.value === "buffer") && clampedValue.value > 0);
/* 根 style：thickness 只写当前模式的 token；size 给显式直径；圆心数值字号基准 = 内径。 */
const rootStyle = computed(() => ({
  ...(props.thickness == null ? {} : { [isCircular.value ? "--kima-progress-circular-thickness" : "--kima-progress-linear-thickness"]: `${props.thickness}px` }),
  ...(isCircular.value && props.size ? { "--kima-progress-circular-flat-diameter": `${props.size}px`, "--kima-progress-circular-wavy-diameter": `${props.size}px` } : {}),
  ...(isCircular.value && measured.value.diameter > 0 ? { "--_circular-inner": `${Math.max(0, measured.value.diameter - measured.value.strokeWidth * 2)}px` } : {}),
}));
const progressVars = computed<Record<string, string>>(() => ({ "--_translate-x": `-${(clampedValue.value / safeMax.value) * measured.value.width}px`, "--_value": `${(clampedValue.value / safeMax.value) * 100}%`, "--_buffer-value": `${(safeBufferValue.value / safeMax.value) * 100}%` }));
/* ---- 量测与几何包装（探针读取在 utils/progress-runtime.ts；unit 几何按 waveCount 缓存） ---- */
const readProbes = () => { if (root.value) measured.value = readProgressProbes(root.value, strokeProbe.value, amplitudeProbe.value, diameterProbe.value, isCircular.value, isWavy.value, measured.value); };
const computeCircle = (padding: number) => createCircularProgressCircle(measured.value.diameter, measured.value.strokeWidth, variant.value, padding);
const sizeToDegrees = (size: number, padding = measured.value.amplitude) => circularProgressSizeToDegrees(size, computeCircle(padding).r);
const drawArc = (o: { padding?: number; startAngle?: number; endAngle?: number; gap?: number }) => circularProgressArc(measured.value.diameter, measured.value.strokeWidth, variant.value, { padding: measured.value.amplitude, ...o });
const wavyCircleWaveCount = () => circularWavyWaveCount(measured.value.diameter, measured.value.strokeWidth, measured.value.wavelength);
const targetAmplitude = () => wavyAmplitudeTarget(wavyProgressValue.value, measured.value.amplitude, indeterminate.value);
function drawWavyPath() {
  if (measured.value.diameter === 0 || measured.value.strokeWidth === 0) return { path: "", viewBox: "0 0 0 0" };
  const circle = computeCircle(0), waveCount = wavyCircleWaveCount();
  if (!geometryCache || geometryWaveCount !== waveCount) { geometryCache = createCircularWavyGeometry(waveCount); geometryWaveCount = waveCount; }
  return { path: circularWavyPath(geometryCache, circle.r, circle.cx, (wavyRuntime.amplitude.value ?? targetAmplitude()) / 1.6), viewBox: `0 0 ${measured.value.diameter} ${measured.value.diameter}` };
}
/* ---- 波幅 / 不定态帧机（WavyRuntime：rAF 自调度，静止即停） ---- */
const wavyRuntime = new WavyRuntime({ root: () => root.value, isWavy: () => isWavy.value, isSpinner: () => isCircular.value && isWavy.value && indeterminate.value, targetAmplitude, waveCount: wavyCircleWaveCount, strokeWidth: () => measured.value.strokeWidth, amplitude: () => measured.value.amplitude, drawArc, onSampled: () => { measured.value = { ...measured.value }; } });
/* ---- 渲染几何 ---- */
const hasWave = computed(() => isWavy.value && measured.value.strokeWidth > 0 && measured.value.wavelength > 0);
const waveGeometry = computed(() => {
  if (!hasWave.value) return { path: "", viewBox: "0 0 0 0", height: 0 };
  const width = linearMode.value === "indeterminate" || linearMode.value === "query" ? measured.value.width : measured.value.width + measured.value.wavelength * 3;
  return linearWavyPath({ width, strokeWidth: measured.value.strokeWidth, configuredAmplitude: measured.value.amplitude, amplitude: wavyRuntime.amplitude.value ?? targetAmplitude(), wavelength: measured.value.wavelength });
});
/* 圆环确定态（flat/wavy 合并）：flat 是双弧，wavy 是 morph 星形 dash + 弧 track。 */
const circular = computed(() => {
  const sw = measured.value.strokeWidth, minDegrees = sizeToDegrees(sw * 2);
  if (isWavy.value) {
    const degrees = wavyProgressValue.value * 360;
    return { degrees, minDegrees, progress: wavyProgressValue.value, amplitude: wavyRuntime.amplitude.value ?? targetAmplitude(), dash: `${wavyProgressValue.value * 100} ${(1 - wavyProgressValue.value) * 100}`, active: drawWavyPath(), inactive: drawArc({ gap: degrees > 0 ? sw * 2 : 0, startAngle: degrees, endAngle: 360 }) };
  }
  let degrees = (clampedValue.value / safeMax.value) * 360;
  if (degrees > 0) degrees = Math.max(0, minDegrees, degrees);
  return { degrees, minDegrees, progress: 0, amplitude: 0, dash: undefined, active: drawArc({ gap: degrees < 360 ? sw : 0, endAngle: degrees }), inactive: drawArc({ gap: degrees > 0 ? sw : 0, startAngle: degrees, endAngle: 360 }) };
});
const flatIndeterminate = computed(() => isCircular.value && variant.value === "flat" && indeterminate.value);
const wavyIndeterminate = computed(() => isCircular.value && isWavy.value && indeterminate.value);
const circularFlatIndeterminate = computed(() => ({ left: drawArc({ startAngle: -45, endAngle: 90 + measured.value.strokeWidth }), right: drawArc({ startAngle: -measured.value.strokeWidth, endAngle: 135 }) }));
const waveDuration = computed(() => `${wavyCircleWaveCount()}s`);
const pulling = computed(() => props.pullProgress !== null && !Number.isNaN(props.pullProgress));
const applyPullProgress = () => applyPullRotation(containerRef.value, props.pullProgress);
/* ---- 生命周期（官方 connectedCallback / updated 同构） ---- */
onMounted(() => {
  readProbes(); applyShapeVariables(root.value, loadingShapePolygons); applyPullProgress(); wavyRuntime.bindSpinner();
  wavyRuntime.mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  wavyRuntime.mediaQuery.addEventListener("change", wavyRuntime.syncMotionPreference);
  resizeObserver = new ResizeObserver(() => { readProbes(); wavyRuntime.ensureLoop(); });
  if (root.value) resizeObserver.observe(root.value);
  wavyRuntime.syncMotionPreference();
});
onBeforeUnmount(() => { wavyRuntime.stop(); resizeObserver?.disconnect(); clearPullState(containerRef.value); });
watch(() => props.pullProgress, applyPullProgress);
watch([() => props.mode, () => props.variant, () => props.indeterminate], () => nextTick(() => { readProbes(); wavyRuntime.bindSpinner(); wavyRuntime.syncMotionPreference(); }));
watch([() => props.value, () => props.max, () => props.bufferValue], () => wavyRuntime.ensureLoop());
</script>
<template>
  <div ref="root" class="kima-progress" :class="[isCircular ? 'kima-progress--circular' : isLoading ? 'kima-progress--loading' : 'kima-progress--linear', `kima-progress--${variant}`, isCircular || isLoading ? { 'kima-progress--indeterminate': indeterminate } : `kima-progress--${linearMode}`]" role="progressbar" :aria-valuemin="0" :aria-valuenow="indeterminate ? undefined : clampedValue" :aria-valuemax="safeMax" :aria-label="ariaLabel" v-bind="forwardedAttrs" :style="[radiusStyle, rootStyle]">
    <div v-if="!isCircular && !isLoading" class="progress" aria-hidden="true" :style="progressVars">
      <div v-if="!hasWave" class="track"></div>
      <template v-if="isDeterminateLike || showPrimary">
        <div class="primary">
          <svg v-if="hasWave && isDeterminateLike && !(safeMax > 0 && clampedValue >= safeMax && wavyRuntime.amplitude.value === 0)" class="wave" :width="waveGeometry.viewBox.split(' ')[2]" :height="waveGeometry.height" :viewBox="waveGeometry.viewBox" preserveAspectRatio="none"><path class="wave-path" :d="waveGeometry.path" stroke="currentColor" :stroke-width="measured.strokeWidth" fill="none" stroke-linecap="round" /></svg>
          <div v-if="hasWave && isDeterminateLike && safeMax > 0 && clampedValue >= safeMax && wavyRuntime.amplitude.value === 0" class="complete"></div>
        </div>
        <div v-if="isDeterminateLike && clampedValue > 0" class="gap"></div>
      </template>
      <div v-if="showSecondary" class="secondary"></div>
      <div v-if="linearMode === 'buffer' && safeBufferValue > 0" class="gap"></div>
      <div v-if="linearMode === 'buffer'" class="buffer"></div>
      <template v-if="showStop"><div class="gap"></div><div class="stop"></div></template>
      <svg v-if="hasWave && !isDeterminateLike" class="wave" :width="waveGeometry.viewBox.split(' ')[2]" :height="waveGeometry.height" :viewBox="waveGeometry.viewBox" preserveAspectRatio="none">
        <mask :id="`${baseId}-mask`" maskUnits="userSpaceOnUse" :width="waveGeometry.viewBox.split(' ')[2]" :height="waveGeometry.height"><rect :width="waveGeometry.viewBox.split(' ')[2]" :height="waveGeometry.height" fill="black" /><rect class="primary" :height="waveGeometry.height" fill="white" /><rect class="secondary" :height="waveGeometry.height" fill="white" /></mask>
        <mask :id="`${baseId}-mask-inverse`" maskUnits="userSpaceOnUse" :width="waveGeometry.viewBox.split(' ')[2]" :height="waveGeometry.height"><rect :width="waveGeometry.viewBox.split(' ')[2]" :height="waveGeometry.height" fill="white" /><rect class="primary" :height="waveGeometry.height" fill="black" /><rect class="secondary" :height="waveGeometry.height" fill="black" /></mask>
        <g :mask="`url(#${baseId}-mask)`"><path class="wave-path" :d="waveGeometry.path" stroke="currentColor" :stroke-width="measured.strokeWidth" fill="none" stroke-linecap="round" /></g>
        <g :mask="`url(#${baseId}-mask-inverse)`"><rect class="track" width="100%" :height="measured.strokeWidth" fill="currentColor" /></g>
      </svg>
    </div>
    <template v-if="!isCircular && !isLoading">
      <div ref="strokeProbe" class="stroke" aria-hidden="true"></div>
      <div ref="amplitudeProbe" class="amplitude-and-wavelength" aria-hidden="true"></div>
    </template>
    <div v-if="isCircular" class="progress" aria-hidden="true">
      <div v-if="flatIndeterminate" class="spinner">
        <div class="left"><svg class="circle" :width="measured.diameter" :height="measured.diameter" :viewBox="circularFlatIndeterminate.left.viewBox"><path class="active-track" :d="circularFlatIndeterminate.left.path" stroke="currentColor" :stroke-width="measured.strokeWidth" fill="none" stroke-linecap="round" /></svg></div>
        <div class="right"><svg class="circle" :width="measured.diameter" :height="measured.diameter" :viewBox="circularFlatIndeterminate.right.viewBox"><path class="active-track" :d="circularFlatIndeterminate.right.path" stroke="currentColor" :stroke-width="measured.strokeWidth" fill="none" stroke-linecap="round" /></svg></div>
      </div>
      <svg v-else :viewBox="circular.active.viewBox">
        <template v-if="wavyIndeterminate">
          <path class="spinner active-track" :d="circular.active.path" pathLength="100" stroke-dasharray="10 90" style="transform-origin: center" stroke="currentColor" :stroke-width="measured.strokeWidth" stroke-linecap="round" stroke-linejoin="round" fill="none" />
          <path class="spinner track" stroke="currentColor" :stroke-width="measured.strokeWidth" fill="none" stroke-linecap="round" />
        </template>
        <template v-else>
          <g v-if="circular.degrees > 0" class="active-track"><path :class="{ wave: isWavy && circular.amplitude > 0 }" :style="{ '--_circular-wave-duration': waveDuration }" :d="circular.active.path" pathLength="100" :stroke-dasharray="circular.dash" stroke="currentColor" :stroke-width="measured.strokeWidth" stroke-linecap="round" stroke-linejoin="round" fill="none" /></g>
          <path v-if="360 - circular.degrees >= circular.minDegrees" class="track" :d="circular.inactive.path" stroke="currentColor" :stroke-width="measured.strokeWidth" fill="none" stroke-linecap="round" />
        </template>
      </svg>
    </div>
    <div v-if="showValue || !isCircular" class="content" aria-hidden="true"><slot></slot></div>
    <span v-if="isLoading" ref="containerRef" class="kima-progress__loading" :class="{ 'kima-progress__loading--animate': !pulling, 'kima-progress__loading--pull': pulling }" aria-hidden="true"><span class="kima-progress__loading-wrapper"><span class="kima-progress__loading-active" /></span></span>
    <template v-if="isCircular">
      <div ref="diameterProbe" class="diameter-and-stroke" aria-hidden="true"></div>
      <div ref="amplitudeProbe" class="amplitude-and-wavelength" aria-hidden="true"></div>
    </template>
  </div>
</template>
<style scoped lang="scss">
/* M3E ProgressElementIndicatorBase + Linear + Circular + LoadingIndicator 逐行翻译：
 * :host → .kima-progress；:state(--x) → .kima-progress--x；${DesignToken.*} → --kima-* token。 */
.kima-progress[hidden] { display: none; }
@media (forced-colors: active) { .kima-progress .progress { --kima-progress-track-color: GrayText; --kima-progress-color: CanvasText; } }
/* ---- 线形 ---- */
.kima-progress--linear { display: block; width: 100%; position: relative; }
.kima-progress--linear .progress { width: 100%; height: 100%; position: relative; align-items: center; border-radius: 4px; }
.kima-progress--linear .stroke, .kima-progress--linear .amplitude-and-wavelength { visibility: hidden; position: absolute; }
.kima-progress--linear .stroke { width: 100%; height: 4px; }
.kima-progress--linear .amplitude-and-wavelength { height: 3px; width: var(--_linear-wavy-wavelength, 40px); }
.kima-progress--linear .primary, .kima-progress--linear .secondary, .kima-progress--linear .stop { height: 4px; border-radius: inherit; }
.kima-progress--linear .stop { aspect-ratio: 1; flex: none; }
.kima-progress--linear.kima-progress--flat { height: 4px; }
.kima-progress--linear.kima-progress--wavy { --_linear-wavy-wavelength: 40px; height: calc(4px + calc(var(--_linear-wavy-amplitude, 3px) * 2)); }
.kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate, .kima-progress--linear.kima-progress--wavy.kima-progress--query { --_linear-wavy-wavelength: 24px; }
.kima-progress--linear.kima-progress--wavy .primary, .kima-progress--linear.kima-progress--wavy .secondary { position: relative; height: 100%; overflow: hidden; }
.kima-progress--linear.kima-progress--wavy .complete { position: absolute; margin: auto; top: calc(50% - calc(4px / 2)); left: 0; right: 0; height: 4px; border-radius: inherit; }
.kima-progress--linear.kima-progress--wavy .secondary { height: 4px; }
.kima-progress--linear .wave { position: absolute; display: block; }
.kima-progress--linear .primary .wave, .kima-progress--linear .secondary .wave { margin-inline-start: calc(0px - var(--_linear-wavy-wavelength, 40px)); }
.kima-progress--linear.kima-progress--wavy .wave-path { animation: wave-slide 1s linear infinite; }
@keyframes wave-slide { from { transform: translateX(0); } to { transform: translateX(calc(0px - var(--_linear-wavy-wavelength, 40px))); } }
/* determinate/buffer 排布；值过渡是 KIMA 适配：过渡挂在活段尺寸上，不走 scaleX（会压扁圆角和波形圆帽）；260ms 标准曲线，初值不播，连点补间。 */
.kima-progress--linear.kima-progress--determinate .progress, .kima-progress--linear.kima-progress--buffer .progress { display: flex; overflow: hidden; }
.kima-progress--linear.kima-progress--determinate .primary, .kima-progress--linear.kima-progress--buffer .primary { inline-size: var(--_value, 0px); flex: none; }
.kima-progress--linear.kima-progress--determinate .primary, .kima-progress--linear.kima-progress--buffer .primary, .kima-progress--linear.kima-progress--buffer .secondary { transition: inline-size var(--kima-duration-plate, 260ms) var(--kima-ease-standard, cubic-bezier(0.2, 0, 0, 1)); }
.kima-progress--linear.kima-progress--determinate .gap, .kima-progress--linear.kima-progress--buffer .gap { flex-basis: 4px; flex-shrink: 1; }
.kima-progress--linear.kima-progress--determinate .secondary, .kima-progress--linear.kima-progress--buffer .buffer { flex: 1 1 auto; }
.kima-progress--linear.kima-progress--buffer .buffer { flex-shrink: 5; height: 100%; width: 100%; background-color: var(--kima-secondary-container); -webkit-mask-image: radial-gradient(circle, black 0, black calc(4px / 2), transparent calc(4px / 2)); mask-image: radial-gradient(circle, black 0, black calc(4px / 2), transparent calc(4px / 2)); mask-size: calc(4px * 2) 100%; mask-repeat: repeat; animation: buffer 250ms linear infinite; }
.kima-progress--linear.kima-progress--buffer .buffer:dir(rtl) { transform: scaleX(-1); }
@keyframes buffer { from { mask-position: 0 0; } to { mask-position: calc(-1 * calc(4px * 2)) 0; } }
.kima-progress--linear.kima-progress--buffer .secondary { inline-size: var(--_buffer-value, 0px); flex: none; }
.kima-progress--linear.kima-progress--indeterminate .primary, .kima-progress--linear.kima-progress--query .primary { position: absolute; top: 0; height: 100%; border-radius: inherit; animation: indeterminate-primary 2.1s infinite linear; }
.kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate .primary, .kima-progress--linear.kima-progress--wavy.kima-progress--query .primary { animation-name: wavy-indeterminate-primary; }
.kima-progress--linear.kima-progress--indeterminate .secondary, .kima-progress--linear.kima-progress--query .secondary { position: absolute; top: 0; height: 100%; border-radius: inherit; animation: indeterminate-secondary 2.1s infinite linear; animation-delay: 1.15s; animation-fill-mode: backwards; }
.kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate .secondary, .kima-progress--linear.kima-progress--wavy.kima-progress--query .secondary { animation-name: wavy-indeterminate-secondary; }
.kima-progress--linear.kima-progress--indeterminate .progress, .kima-progress--linear.kima-progress--query .progress { overflow: hidden; position: relative; }
.kima-progress--linear.kima-progress--query:dir(ltr) .progress, .kima-progress--linear.kima-progress--indeterminate:dir(rtl) .progress { transform: scaleX(-1); }
.kima-progress--linear.kima-progress--flat .primary, .kima-progress--linear.kima-progress--flat.kima-progress--indeterminate .secondary, .kima-progress--linear.kima-progress--flat.kima-progress--query .secondary, .kima-progress--linear.kima-progress--wavy .complete, .kima-progress--linear .stop { background-color: var(--kima-primary); }
.kima-progress--linear.kima-progress--wavy .progress { color: var(--kima-primary); }
.kima-progress--linear.kima-progress--determinate .secondary, .kima-progress--linear.kima-progress--buffer .secondary, .kima-progress--linear.kima-progress--flat.kima-progress--indeterminate .track, .kima-progress--linear.kima-progress--flat.kima-progress--query .track { background-color: var(--kima-secondary-container); }
.kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate .track, .kima-progress--linear.kima-progress--wavy.kima-progress--query .track { color: var(--kima-secondary-container); y: calc(50% - calc(4px / 2)); border-radius: inherit; }
.kima-progress--linear.kima-progress--flat.kima-progress--indeterminate .track, .kima-progress--linear.kima-progress--flat.kima-progress--query .track { position: absolute; margin: auto; top: calc(50% - calc(4px / 2)); left: 0; right: 0; height: 4px; border-radius: inherit; }
@keyframes indeterminate-primary { 0% { left: -145.167%; width: 8%; } 20% { left: -113.333%; width: 48%; } 60% { left: 56.333%; width: 78%; } 100% { left: 100%; width: 8%; } }
@keyframes indeterminate-secondary { 0% { left: -54.888%; width: 8%; } 20% { left: -20%; width: 48%; } 60% { left: 60%; width: 78%; } 100% { left: 160%; width: 8%; } }
@keyframes wavy-indeterminate-primary { 0% { transform: translateX(-145.167%); width: 8%; } 20% { transform: translateX(-113.333%); width: 48%; } 60% { transform: translateX(56.333%); width: 78%; } 100% { transform: translateX(100%); width: 8%; } }
@keyframes wavy-indeterminate-secondary { 0% { transform: translateX(-54.888%); width: 8%; } 20% { transform: translateX(-20%); width: 48%; } 60% { transform: translateX(60%); width: 78%; } 100% { transform: translateX(160%); width: 8%; } }
/* ---- 圆环 ---- */
.kima-progress--circular { display: inline-flex; vertical-align: middle; aspect-ratio: 1; position: relative; align-items: center; justify-content: center; }
.kima-progress--circular .progress { --_arc-duration: 1333ms; --_cycle-duration: calc(4 * var(--_arc-duration)); --_linear-rotate-duration: calc(var(--_arc-duration) * 360 / 306); --_indeterminate-easing: cubic-bezier(0.4, 0, 0.2, 1); }
.kima-progress--circular .progress, .kima-progress--circular .spinner, .kima-progress--circular .left, .kima-progress--circular .right, .kima-progress--circular .circle { position: absolute; inset: 0; }
.kima-progress--circular .progress > svg { position: absolute; inset: 0; }
.kima-progress--circular .active-track { transition: stroke-dashoffset 500ms cubic-bezier(0, 0, 0.2, 1); }
.kima-progress--circular.kima-progress--flat .progress { flex: 1; align-self: stretch; pointer-events: none; }
.kima-progress--circular .diameter-and-stroke, .kima-progress--circular .amplitude-and-wavelength { visibility: hidden; position: absolute; }
.kima-progress--circular .diameter-and-stroke { width: inherit; height: var(--kima-progress-circular-thickness, 4px); }
.kima-progress--circular .amplitude-and-wavelength { width: 1.6px; height: 15px; }
.kima-progress--circular.kima-progress--flat { width: 40px; }
.kima-progress--circular.kima-progress--wavy { width: 48px; }
.kima-progress .content { position: absolute; inset: 0; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
.kima-progress--circular .content { font-size: calc(var(--_circular-inner, 32px) / 2); }
.kima-progress--circular.kima-progress--flat.kima-progress--indeterminate .progress { animation: linear infinite linear-rotate; animation-duration: var(--_linear-rotate-duration); }
.kima-progress--circular.kima-progress--flat.kima-progress--indeterminate .spinner { animation: infinite both rotate-arc; animation-duration: var(--_cycle-duration); animation-timing-function: var(--_indeterminate-easing); }
.kima-progress--circular.kima-progress--wavy.kima-progress--indeterminate .progress > svg { transform-origin: center; }
.kima-progress--circular.kima-progress--wavy.kima-progress--indeterminate .active-track { transition: none; }
.kima-progress--circular .left { clip-path: inset(0); inset: 0 50% 0 0; }
.kima-progress--circular .right { clip-path: inset(0); inset: 0 0 0 50%; }
.kima-progress--circular .circle { animation: expand-arc; animation-iteration-count: infinite; animation-fill-mode: both; animation-duration: var(--_arc-duration), var(--_cycle-duration); animation-timing-function: var(--_indeterminate-easing); }
.kima-progress--circular .left .circle { rotate: 135deg; inset: 0 -100% 0 0; }
.kima-progress--circular .right .circle { rotate: 100deg; inset: 0 0 0 -100%; animation-delay: calc(-0.5 * var(--_arc-duration)), 0ms; }
.kima-progress--circular .track { color: var(--kima-secondary-container); }
.kima-progress--circular .active-track { color: var(--kima-primary); }
.kima-progress--circular .wave { animation: spin-reverse var(--_circular-wave-duration, 8s) linear infinite; transform-origin: 50% 50%; }
@keyframes expand-arc { 0% { transform: rotate(265deg); } 50% { transform: rotate(130deg); } 100% { transform: rotate(265deg); } }
@keyframes rotate-arc { 12.5% { transform: rotate(135deg); } 25% { transform: rotate(270deg); } 37.5% { transform: rotate(405deg); } 50% { transform: rotate(540deg); } 62.5% { transform: rotate(675deg); } 75% { transform: rotate(810deg); } 87.5% { transform: rotate(945deg); } 100% { transform: rotate(1080deg); } }
@keyframes linear-rotate { to { transform: rotate(360deg); } }
@keyframes spin-reverse { from { transform: rotate(360deg); stroke-dashoffset: 0; } to { transform: rotate(0deg); stroke-dashoffset: -100; } }
@media (forced-colors: active) { .kima-progress--circular.kima-progress--flat circle { fill: Canvas; } .kima-progress--circular.kima-progress--flat .circle { border-color: var(--kima-primary) var(--kima-primary) Canvas Canvas; } }

/* ---- loading（uncontained = activeIndicatorSize 38；contained = 容器 48 + 对比色活动件） ---- */
.kima-progress--loading { --kima-progress-loading-active-size: 38px; --kima-progress-loading-container-size: 48px; display: inline-block; aspect-ratio: 1 / 1; contain: layout paint style; vertical-align: middle; width: var(--kima-progress-loading-active-size); }
.kima-progress--loading[hidden] { display: none; }
.kima-progress--loading.kima-progress--contained { width: var(--kima-progress-loading-container-size); }
.kima-progress__loading { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: 999px; }
.kima-progress__loading-wrapper { display: flex; align-items: center; justify-content: center; transform-origin: center; }
.kima-progress__loading--animate .kima-progress__loading-wrapper { animation: kima-progress-loading-rotate-outer 4666ms linear infinite; will-change: transform; }
.kima-progress__loading--animate .kima-progress__loading-active { animation: kima-progress-loading-rotate-inner 4666ms cubic-bezier(0.34, 0.88, 0.34, 1) infinite; }
.kima-progress__loading--pull .kima-progress__loading-wrapper { transform: rotate(var(--_kima-pull-rotation, 0deg)); will-change: transform; }
.kima-progress__loading--pull .kima-progress__loading-active { clip-path: polygon(var(--kima-loading-shape-soft-burst)); }
.kima-progress__loading-active { margin: auto; aspect-ratio: 1 / 1; width: calc(var(--kima-progress-loading-active-size) * 0.842); transform-origin: center; transition: clip-path 300ms linear(0 0%, 0.0048 1.2%, 0.0196 2.5%, 0.0461 4%, 0.0828 5.6%, 0.1171 6.9%, 0.1603 8.4%, 0.3635 15%, 0.4569 18.2%, 0.5058 20%, 0.5493 21.7%, 0.5901 23.4%, 0.628 25.1%, 0.6631 26.8%, 0.6955 28.5%, 0.7253 30.2%, 0.7541 32%, 0.7803 33.8%, 0.8039 35.6%, 0.8264 37.4%, 0.8466 39.4%, 0.8681 41.7%, 0.8868 44%, 0.9037 46.4%, 0.9193 49%, 0.9448 54.5%, 0.9644 60.7%, 0.9781 67.5%, 0.9877 75.4%, 0.9943 85.9%, 0.998 99.9%, 1 100%); will-change: transform, clip-path; background-color: var(--kima-primary); }
.kima-progress--loading.kima-progress--contained .kima-progress__loading-active { background-color: var(--kima-on-surface); }
.kima-progress--loading.kima-progress--contained .kima-progress__loading { background-color: var(--kima-surface-container-high); }
@keyframes kima-progress-loading-rotate-outer { to { transform: rotate(360deg); } }
@keyframes kima-progress-loading-rotate-inner {
  0% { clip-path: polygon(var(--kima-loading-shape-soft-burst)); transform: rotate(0deg); }
  14% { clip-path: polygon(var(--kima-loading-shape-9-sided-cookie)); transform: rotate(154deg) scale(1); } 29% { clip-path: polygon(var(--kima-loading-shape-pentagon)); transform: rotate(309deg) scale(1); }
  43% { clip-path: polygon(var(--kima-loading-shape-pill)); transform: rotate(463deg) scale(1); } 57% { clip-path: polygon(var(--kima-loading-shape-sunny)); transform: rotate(617deg) scale(1); }
  71% { clip-path: polygon(var(--kima-loading-shape-4-sided-cookie)); transform: rotate(771deg) scale(1); } 83% { clip-path: polygon(var(--kima-loading-shape-oval)); transform: rotate(926deg) scale(1); }
  100% { clip-path: polygon(var(--kima-loading-shape-soft-burst)); transform: rotate(1080deg) scale(1); }
}
@media (forced-colors: active) { .kima-progress__loading-active { background-color: CanvasText !important; } }

/* ---- reduced-motion：rAF 帧机不在 CSS 管辖内，JS 侧自停（WavyRuntime）；CSS 侧同步兜底 ---- */
@media (prefers-reduced-motion: reduce) {
  .kima-progress--linear .wave-path, .kima-progress--linear.kima-progress--wavy .wave-path, .kima-progress--linear.kima-progress--buffer .buffer, .kima-progress--linear.kima-progress--indeterminate .primary, .kima-progress--linear.kima-progress--indeterminate .secondary, .kima-progress--linear.kima-progress--query .primary, .kima-progress--linear.kima-progress--query .secondary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate .primary, .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate .secondary, .kima-progress--linear.kima-progress--wavy.kima-progress--query .primary, .kima-progress--linear.kima-progress--wavy.kima-progress--query .secondary, .kima-progress--circular .wave, .kima-progress--circular .circle, .kima-progress--circular.kima-progress--flat.kima-progress--indeterminate .progress, .kima-progress--circular.kima-progress--flat.kima-progress--indeterminate .spinner { animation: none; }
  /* 不定态降级成静止的 36% 段：轨道还在，进度语义没丢。 */
  .kima-progress--linear.kima-progress--indeterminate .primary, .kima-progress--linear.kima-progress--query .primary { left: 32%; width: 36%; transform: none; }
  .kima-progress--linear.kima-progress--indeterminate .secondary, .kima-progress--linear.kima-progress--query .secondary { display: none; }
  .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate mask .primary, .kima-progress--linear.kima-progress--wavy.kima-progress--query mask .primary { left: auto; width: 36%; transform: translateX(32%); }
  .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate mask .secondary, .kima-progress--linear.kima-progress--wavy.kima-progress--query mask .secondary { width: 0; }
  .kima-progress--linear.kima-progress--determinate .primary, .kima-progress--linear.kima-progress--buffer .primary, .kima-progress--linear.kima-progress--buffer .secondary { transition-duration: 0s; }
}
</style>
