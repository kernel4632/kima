<!-- 进度指示器：线形四模式、圆环、M3 七形加载件一个组件（main 的 progress + loading-indicator 合并）。
     mode：determinate/indeterminate/buffer/query = 官方线形四模式；circular = 圆环；loading = M3 LoadingIndicator 七形旋转件；variant 跟 mode 走（线形/圆环 flat/wavy，loading contained/uncontained）。
     值语义：value/max 管确定进度；pullProgress（loading）管下拉刷新逆转（null = 动画，数值 = 停转并逆时针转圈数）。
     M3E 全源码逐行照抄（github.com/matraic/m3e progress-indicator + loading-indicator）；
     几何数学在 utils/progress-geometry.ts，渲染状态在 utils/progress-state.ts，探针/帧机在 utils/progress-runtime.ts，样式在 progress.styles.scss。
     KIMA 适配：indeterminate 布尔是 linear 的 mode="indeterminate" 等价糖（显式 mode 优先）；label → aria-label；
     默认插槽 = .content（圆心文本 / 线形数值标签）；showValue 开圆心数值（字号 = 内径一半）；
     thickness 厚度统一入口（线形默认 4px、flat 环粗直径 15%、wavy 官方 4px）；radius 归一圆角；
     determinate 活段 260ms inline-size 过渡（初值不播、连点补间、reduced-motion 压 0s）。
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
import {
  computed,
  getCurrentInstance,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  useAttrs,
  useId,
  watch,
} from "vue";
import { loadingShapePolygons } from "../utils/loading-shapes.ts";
import { useRadius } from "../utils/radius.ts";
import { WavyAmplitude } from "../utils/progress-geometry.ts";
import {
  WavyRuntime,
  applyPullRotation,
  clearPullState,
  applyShapeVariables,
} from "../utils/progress-runtime.ts";
import {
  useProgressState,
  type ProgressProps,
} from "../utils/progress-state.ts";

defineOptions({ inheritAttrs: false });
/* 默认值在 useProgressState 里归一（value 0 / max 100 / variant flat 等），这里不重复写。 */
const props = defineProps<ProgressProps>();

/* ---- 状态：渲染几何全在 useProgressState；探针读取/帧机全在 WavyRuntime ---- */
const root = ref<HTMLElement | null>(null),
  containerRef = ref<HTMLElement | null>(null),
  strokeProbe = ref<HTMLElement | null>(null),
  amplitudeProbe = ref<HTMLElement | null>(null),
  diameterProbe = ref<HTMLElement | null>(null);
const { radiusStyle } = useRadius(() => props.radius);
const measured = ref({
  width: 0,
  strokeWidth: 0,
  amplitude: 0,
  wavelength: 0,
  diameter: 0,
});
const wavyAmplitude = new WavyAmplitude();
const state = reactive(useProgressState(props, measured, wavyAmplitude));
const wavyRuntime = new WavyRuntime(root, measured, state, {
  stroke: strokeProbe,
  amplitude: amplitudeProbe,
  diameter: diameterProbe,
});

/* ---- loading / 生命周期（官方 connectedCallback / updated 同构） ---- */
const applyPullProgress = () =>
  applyPullRotation(containerRef.value, props.pullProgress ?? null);
let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  wavyRuntime.readProbes();
  applyShapeVariables(root.value, loadingShapePolygons);
  applyPullProgress();
  wavyRuntime.bindSpinner();
  wavyRuntime.mediaQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  wavyRuntime.mediaQuery.addEventListener(
    "change",
    wavyRuntime.syncMotionPreference,
  );
  resizeObserver = new ResizeObserver(() => {
    wavyRuntime.readProbes();
    wavyRuntime.ensureLoop();
  });
  if (root.value) resizeObserver.observe(root.value);
  wavyRuntime.syncMotionPreference();
});
onBeforeUnmount(() => {
  wavyRuntime.stop();
  resizeObserver?.disconnect();
  clearPullState(containerRef.value);
});
watch(() => props.pullProgress, applyPullProgress);
watch([() => props.mode, () => props.variant, () => props.indeterminate], () =>
  nextTick(() => {
    wavyRuntime.readProbes();
    wavyRuntime.bindSpinner();
    wavyRuntime.syncMotionPreference();
  }),
);
watch([() => props.value, () => props.max, () => props.bufferValue], () =>
  wavyRuntime.ensureLoop(),
);
</script>

<template>
  <div ref="root" v-bind="state.rootBind">
    <div
      v-if="!state.isCircular && !state.isLoading"
      v-bind="state.progressBind"
    >
      <div v-if="!state.hasWave" v-bind="state.trackBind"></div>
      <template v-if="state.isDeterminateLike || state.showPrimary">
        <div v-bind="state.primaryBind">
          <svg v-if="state.waveSvgVisible" v-bind="state.waveSvgBind">
            <path v-bind="state.wavePathBind" />
          </svg>
          <div v-if="state.completeWave" v-bind="state.completeBind"></div>
        </div>
        <div
          v-if="state.isDeterminateLike && state.clampedValue > 0"
          v-bind="state.gapBind"
        ></div>
      </template>
      <div v-if="state.showSecondary" v-bind="state.secondaryBind"></div>
      <div
        v-if="state.linearMode === 'buffer' && state.safeBufferValue > 0"
        v-bind="state.gapBind"
      ></div>
      <div v-if="state.linearMode === 'buffer'" v-bind="state.bufferBind"></div>
      <template v-if="state.showStop"
        ><div v-bind="state.gapBind"></div>
        <div v-bind="state.stopBind"></div
      ></template>
      <svg
        v-if="state.hasWave && !state.isDeterminateLike"
        v-bind="state.waveSvgBind"
      >
        <template v-for="(m, i) in state.waveMasks" :key="i">
          <mask v-bind="m.mask">
            <rect v-for="(r, j) in m.rects" :key="j" v-bind="r" />
          </mask>
        </template>
        <g v-bind="state.gMaskBind"><path v-bind="state.wavePathBind" /></g>
        <g v-bind="state.gMaskInvBind"><rect v-bind="state.trackRectBind" /></g>
      </svg>
    </div>
    <template v-if="!state.isCircular && !state.isLoading"
      ><div ref="strokeProbe" v-bind="state.strokeBind"></div>
      <div ref="amplitudeProbe" v-bind="state.awBind"></div
    ></template>
    <div v-if="state.isCircular" v-bind="state.progressBind">
      <div v-if="state.flatIndeterminate" v-bind="state.spinnerBind">
        <div v-bind="state.leftBind">
          <svg v-bind="state.circleSvgBind">
            <path v-bind="state.circlePathBindL" />
          </svg>
        </div>
        <div v-bind="state.rightBind">
          <svg v-bind="state.circleSvgBind">
            <path v-bind="state.circlePathBindR" />
          </svg>
        </div>
      </div>
      <svg v-else v-bind="state.circularSvgBind">
        <template v-if="state.wavyIndeterminate">
          <path v-bind="state.wavyActiveBind" />
          <path v-bind="state.wavyTrackBind" />
        </template>
        <template v-else>
          <g v-if="state.circular.degrees > 0" v-bind="state.gDetBind">
            <path v-bind="state.detPathBind" />
          </g>
          <path
            v-if="360 - state.circular.degrees >= state.circular.minDegrees"
            v-bind="state.detTrackBind"
          />
        </template>
      </svg>
    </div>
    <div v-if="state.showValue || !state.isCircular" v-bind="state.contentBind">
      <slot></slot>
    </div>
    <span v-if="state.isLoading" ref="containerRef" v-bind="state.loadingBind"
      ><span v-bind="state.wrapperBind"><span v-bind="state.activeBind" /></span
    ></span>
    <template v-if="state.isCircular"
      ><div ref="diameterProbe" v-bind="state.diameterBind"></div>
      <div ref="amplitudeProbe" v-bind="state.awBind"></div
    ></template>
  </div>
</template>

<style scoped lang="scss" src="./progress.styles.scss"></style>
