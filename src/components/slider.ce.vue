<!-- 滑杆：杆/滑块绝对定位，left/width 全由值公式算；尺子挂杆带下面。
     属性 doc：
       modelValue 值（number 单拇指 / [lo,hi] 区间）/ min / max / step 步长（驱动离散刻度点与点击吸附）/
       ticks 显示离散刻度点 / disabled 禁用灰化 / label 拇指 aria-label /
       thumbWidth 拇指宽（默认 5）/ thumbWidthPressed 按下宽（默认 3）/ thumbHeight 拇指高（默认 44）/
       thumbRadius 拇指圆角（默认 999 pill）/ innerRadius 靠拇指内角（默认 2）/ outerRadius 靠端外角帽（默认 8）/
       gap 滑块旁空白间隔（默认 4）/ rodHeight 杆体高度（默认 16）/
       boundaryDots 边界点显隐（默认 true）/ dotSize 圆点大小（默认 4，边界点与刻度点共用）/
       rulerPadding 尺子刻线两端额外内缩（默认 0 = 严格对齐拇指中心行程）/
       marks 尺子档位 [{ value, label?, isDefault? }]；#ruler 插槽每档给 { value, fraction, mark, highlighted } /
       showValue 数值气泡显隐（悬停/按下立即出、跟拇指移动，数字按 step 精度）/ format 气泡文字格式化 / bubbleFontSize 气泡字号（默认 14）。
效果：
{
  "默认": { "modelValue": 40, "label": "音量", "showValue": true },
  "区间": { "modelValue": [20, 80], "showValue": true },
  "离散刻度": { "modelValue": 30, "step": 10, "ticks": true },
  "最左": { "modelValue": 0, "step": 10, "ticks": true },
  "最右": { "modelValue": 100, "step": 10, "ticks": true },
  "禁用": { "modelValue": 40, "disabled": true },
  "尺子": { "modelValue": 28, "marks": [{ "value": 0, "label": "小" }, { "value": 28, "label": "默认", "isDefault": true }, { "value": 50, "label": "大" }] }
}
-->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import KimaHint from "./hint.ce.vue";

export interface SliderMark {
  value: number;
  label?: string;
  isDefault?: boolean;
}

/* ---- props / emits ---- */

const props = withDefaults(defineProps<{
  modelValue: number | [number, number];
  min?: number;
  max?: number;
  step?: number;
  ticks?: boolean;
  showValue?: boolean;
  disabled?: boolean;
  label?: string;
  format?: (value: number) => string;
  thumbRadius?: number;
  innerRadius?: number;
  outerRadius?: number;
  bubbleFontSize?: number;
  boundaryDots?: boolean;
  dotSize?: number;
  thumbWidth?: number;
  thumbWidthPressed?: number;
  thumbHeight?: number | null;
  rulerPadding?: number;
  marks?: SliderMark[];
  gap?: number;
  rodHeight?: number;
}>(), {
  min: 0,
  max: 100,
  step: undefined,
  ticks: false,
  showValue: false,
  disabled: false,
  gap: 4,
  rodHeight: 16,
  thumbRadius: 999,
  innerRadius: 2,
  outerRadius: 8,
  bubbleFontSize: 14,
  boundaryDots: true,
  dotSize: 4,
  rulerPadding: 0,
  thumbWidth: 5,
  thumbWidthPressed: 3,
  thumbHeight: 44,
});

const emit = defineEmits<{
  "update:modelValue": [value: number | [number, number]];
  input: [value: number | [number, number]];
  change: [value: number | [number, number]];
}>();

/* ---- 值拆解 ---- */

const isRange = computed(() => Array.isArray(props.modelValue));
const lo = computed(() => (Array.isArray(props.modelValue) ? props.modelValue[0] : props.modelValue));
const hi = computed(() => (Array.isArray(props.modelValue) ? props.modelValue[1] : props.modelValue));
const rLo = computed(() => (lo.value - props.min) / (props.max - props.min));
const rHi = computed(() => (hi.value - props.min) / (props.max - props.min));

/* 数值气泡文字：format 给了走 format；没给按 step 的小数位数取整（step 没设取整数）。 */
const stepDecimals = computed(() => {
  const step = props.step;
  if (step === undefined || step <= 0) return 0;
  const matched = String(step).match(/\.(\d+)$/);
  return matched ? matched[1].length : 0;
});
const fmt = (value: number) =>
  typeof props.format === "function"
    ? props.format(value)
    : Number(value).toFixed(stepDecimals.value);
/* 拇指高兜底 44：属性类型 number | null，模板里要做算术，null 不能参与。 */
const thumbH = computed(() => props.thumbHeight ?? 44);

/* ---- 测量：容器实宽 W，ResizeObserver 盯着变 ---- */

const root = ref<HTMLElement | null>(null);
const w = ref(0);
let ro: ResizeObserver | null = null;
onMounted(() => {
  ro = new ResizeObserver(() => { w.value = root.value?.clientWidth ?? 0; });
  if (root.value) ro.observe(root.value);
});
onBeforeUnmount(() => ro?.disconnect());

/* ---- 行程与定位：行程 = W − 拇指宽（中心缩半指，极端贴边） ---- */

const travelLo = computed(() => props.thumbWidth / 2);
const travelHi = computed(() => w.value - props.thumbWidth / 2);
const travel = computed(() => travelHi.value - travelLo.value);
const posOf = (ratio: number) => travelLo.value + ratio * travel.value;
const thumbLeft = (value: number) => posOf((value - props.min) / (props.max - props.min));

/* ---- 颜色组：disabled 时走 gb 灰化（on-surface 加透明度） ---- */

const dim = (pct: number) => `hsl(from var(--kima-on-surface) h s l / ${pct}%)`;
const colPrimary = computed(() => (props.disabled ? dim(38) : "var(--kima-primary)"));
const colSecondary = computed(() => (props.disabled ? dim(12) : "var(--kima-secondary-container)"));

/* ---- 离散刻度点：ticks 且 step 设了才画；pitch = (W−16)÷n，首点 8px，pitch<8 全抑制 ---- */

const tickCount = computed(() =>
  props.ticks && props.step !== undefined && props.step > 0
    ? Math.round((props.max - props.min) / props.step)
    : 0,
);
const tickPitch = computed(() =>
  tickCount.value > 0 ? (w.value - 16) / tickCount.value : 0,
);
const showTicks = computed(() => tickCount.value > 0 && tickPitch.value >= 8);

/* 点阵 = 单点渐变横向 repeat（tile 宽 pitch）；偏移把第一颗点钉到指定全局坐标。 */
const dotTile = (color: string, offset: number) =>
  `radial-gradient(circle at center 50%, ${color} ${props.dotSize / 2 - 0.25}px, transparent ${props.dotSize / 2 + 0.25}px) ${offset}px 0 / ${tickPitch.value}px 100% repeat-x`;
const boundaryLayer = (pos: string) =>
  `radial-gradient(circle at ${pos} 50%, ${colPrimary.value} ${props.dotSize / 2 - 0.25}px, transparent ${props.dotSize / 2 + 0.25}px)`;

/* ---- 三段杆背景：底色 + 刻度点阵 + 边界点 ---- */

const activeLeft = computed(() => posOf(rLo.value) + props.thumbWidth / 2 + props.gap);
const endLeft = computed(() => posOf(rHi.value) + props.thumbWidth / 2 + props.gap);
const endW = computed(() => Math.max(0, w.value - rHi.value * travel.value - props.thumbWidth - props.gap));

const startBg = computed(() => {
  const layers: string[] = [];
  if (showTicks.value) layers.push(dotTile(isRange.value ? colPrimary.value : colSecondary.value, 8 - tickPitch.value / 2));
  if (isRange.value && props.boundaryDots && !showTicks.value) layers.push(boundaryLayer("8px"));
  layers.push(isRange.value ? colSecondary.value : colPrimary.value);
  return layers.join(", ");
});
const activeBg = computed(() => {
  const layers: string[] = [];
  if (showTicks.value) layers.push(dotTile(colSecondary.value, 8 - tickPitch.value / 2 - activeLeft.value));
  layers.push(colPrimary.value);
  return layers.join(", ");
});
/* 右杆只出底色/边界点；刻度点阵在独立点层（不带过渡，点不跟着滑），右锚 rodW−8−k×pitch。 */
const endBg = computed(() => {
  const layers: string[] = [];
  if (props.boundaryDots && !showTicks.value) layers.push(boundaryLayer("calc(100% - 8px)"));
  layers.push(colSecondary.value);
  return layers.join(", ");
});
const endDotsBg = computed(() => dotTile(colPrimary.value, endW.value - 8 - tickPitch.value / 2));

/* ---- 尺子：杆带高 bandH，marks 有值时下面挂刻线行；刻线对齐拇指中心行程 ---- */

const bandH = computed(() => Math.max(props.rodHeight, props.thumbHeight ?? 0));
const tickX = (value: number) => {
  const p = props.rulerPadding;
  return Math.round(travelLo.value + p + ((value - props.min) / (props.max - props.min)) * (travel.value - 2 * p));
};
const isHighlighted = (m: SliderMark) => m.isDefault === true;

/* ---- 交互：容器点按跳值、拖动跟手（step 吸附，区间移较近拇指） ---- */

const valueAt = (ratio: number) => {
  const raw = props.min + ratio * (props.max - props.min);
  if (props.step !== undefined && props.step > 0) {
    return props.min + Math.round((raw - props.min) / props.step) * props.step;
  }
  return raw;
};
const ratioFromX = (clientX: number, rect: DOMRect) =>
  Math.min(1, Math.max(0, (clientX - rect.left - travelLo.value) / travel.value));
const valueFromRatio = (ratio: number): number | [number, number] => {
  const v = valueAt(ratio);
  if (isRange.value) {
    const [a, b] = props.modelValue as [number, number];
    return Math.abs(rLo.value - ratio) <= Math.abs(rHi.value - ratio) ? [v, b] : [a, v];
  }
  return v;
};

const dragging = ref(false);
/* 按下不等于移动：点击跳值要让滑块缓动过去，只有真的拖了才关过渡精确跟手。 */
const moved = ref(false);
const onPointerDown = (e: PointerEvent) => {
  if (props.disabled) return;
  dragging.value = true;
  moved.value = false;
  root.value?.setPointerCapture(e.pointerId);
  emit("update:modelValue", valueFromRatio(ratioFromX(e.clientX, root.value!.getBoundingClientRect())));
  emit("input", valueFromRatio(ratioFromX(e.clientX, root.value!.getBoundingClientRect())));
  emit("change", valueFromRatio(ratioFromX(e.clientX, root.value!.getBoundingClientRect())));
};
const onPointerMove = (e: PointerEvent) => {
  if (!dragging.value) return;
  moved.value = true;
  const rect = root.value?.getBoundingClientRect();
  if (!rect) return;
  const v = valueFromRatio(ratioFromX(e.clientX, rect));
  emit("update:modelValue", v);
  emit("input", v);
};
const onPointerUp = (e: PointerEvent) => {
  if (!dragging.value) return;
  dragging.value = false;
  moved.value = false;
  root.value?.releasePointerCapture(e.pointerId);
  const rect = root.value?.getBoundingClientRect();
  if (rect) emit("change", valueFromRatio(ratioFromX(e.clientX, rect)));
};
</script>

<template>
  <div
    ref="root"
    class="kima-slider"
    :aria-label="label"
    :class="{ 'kima-slider--disabled': disabled, 'kima-slider--dragging': dragging, 'kima-slider--moved': moved }"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    :style="{
      '--kima-rod-height': `${rodHeight}px`,
      '--kima-thumb-width': `${thumbWidth}px`,
      '--kima-thumb-width-pressed': `${thumbWidthPressed}px`,
      '--kima-handle-color': colPrimary,
      '--kima-band': `${bandH}px`,
      '--kima-hint-font': `${bubbleFontSize}px`,
      height: `${bandH + (marks?.length ? 24 : 0)}px`,
    }"
  >
    <span
      class="kima-slider__track-start"
      :style="{
        background: startBg,
        width: `${Math.max(0, posOf(rLo) - thumbWidth / 2 - gap)}px`,
        borderRadius: `${outerRadius}px ${innerRadius}px ${innerRadius}px ${outerRadius}px`,
      }"
    ></span>
    <!-- 拇指挂 hint：showValue 开时悬停/按下立即出数值气泡（delay 0、大圆角、主题色），
         按下不消失、打开期间每帧跟手重定位；showValue 关时 text 空、hint 不开空气泡。 -->
    <KimaHint
      class="kima-slider__thumb-hint"
      :text="showValue ? fmt(lo) : ''"
      placement="top"
      :delay="0"
      radius="full"
      background="var(--kima-primary)"
      :style="{
        left: `calc(${thumbLeft(lo)}px - var(--kima-thumb-width) / 2)`,
        top: `calc(var(--kima-band) / 2 - ${thumbH / 2}px)`,
        height: `${thumbH}px`,
      }"
    >
      <span
        class="kima-slider__thumb-start"
        :style="{ borderRadius: `${thumbRadius}px` }"
      ></span>
    </KimaHint>
    <span
      v-show="isRange"
      class="kima-slider__track-active"
      :style="{
        background: activeBg,
        left: `${activeLeft}px`,
        width: `${Math.max(0, (rHi - rLo) * travel - thumbWidth - 2 * gap)}px`,
        borderRadius: `${innerRadius}px`,
      }"
    ></span>
    <KimaHint
      v-show="isRange"
      class="kima-slider__thumb-hint"
      :text="showValue ? fmt(hi) : ''"
      placement="top"
      :delay="0"
      radius="full"
      background="var(--kima-primary)"
      :style="{
        left: `calc(${thumbLeft(hi)}px - var(--kima-thumb-width) / 2)`,
        top: `calc(var(--kima-band) / 2 - ${thumbH / 2}px)`,
        height: `${thumbH}px`,
      }"
    >
      <span
        class="kima-slider__thumb-end"
        :style="{ borderRadius: `${thumbRadius}px` }"
      ></span>
    </KimaHint>
    <span
      class="kima-slider__track-end"
      :style="{
        background: endBg,
        left: `${endLeft}px`,
        width: `${endW}px`,
        borderRadius: `${innerRadius}px ${outerRadius}px ${outerRadius}px ${innerRadius}px`,
      }"
    ></span>
    <div
      v-if="showTicks"
      class="kima-slider__dots"
      :style="{ left: `${endLeft}px`, background: endDotsBg }"
    ></div>
    <div v-if="marks?.length" class="kima-slider__ruler">
      <span
        v-for="(m, i) in marks"
        :key="i"
        class="kima-slider__tick"
        :style="{ left: `${tickX(m.value)}px` }"
      >
        <slot
          name="ruler"
          :value="m.value"
          :fraction="(m.value - min) / (max - min)"
          :mark="m"
          :highlighted="isHighlighted(m)"
        >
          <span
            class="kima-slider__tick-line"
            :class="{ 'kima-slider__tick-line--default': m.isDefault }"
          ></span>
          <span
            v-if="m.label"
            class="kima-slider__tick-label"
            :class="{ 'kima-slider__tick-label--default': m.isDefault }"
            >{{ m.label }}</span
          >
        </slot>
      </span>
    </div>
  </div>
</template>

<style scoped>
/* ---- 容器 ---- */

.kima-slider {
  position: relative;
  width: 100%;
  height: var(--kima-rod-height);
  /* 触摸拖动归我们：禁止浏览器在这条上滚页面，pointermove 才抢得回来。 */
  touch-action: none;
  /* 关掉文本选择：按下拖动时选择区一扩到旁边文字，Chrome 就把选中当拖拽源开始原生拖，
   * 拖过滑杆这种非 drop 目标显示 🚫。继承到整棵子树。 */
  user-select: none;
}

.kima-slider--disabled {
  cursor: default;
}

/* ---- 杆体：left/width 全由公式给（含滑块旁空白），高度吃 rodHeight ---- */

.kima-slider__track-start,
.kima-slider__track-active,
.kima-slider__track-end {
  position: absolute;
  top: calc(var(--kima-band) / 2);
  transform: translateY(-50%);
  height: var(--kima-rod-height);
  /* 值变化（点击跳值、外部设值）走 settle 缓动；拖动期间被 --moved 关掉。 */
  transition:
    left var(--kima-duration-settle, 340ms) var(--kima-ease-standard, cubic-bezier(0.2, 0, 0, 1)),
    width var(--kima-duration-settle, 340ms) var(--kima-ease-standard, cubic-bezier(0.2, 0, 0, 1));
}

/* ---- 滑块：left 由公式给，transform 居中；按住期间变窄 ---- */

/* ---- 滑块：拇指挂 hint 包装（气泡归 hint）；包装接 left 定位与 settle 缓动，
 * 不用 transform 居中——transform 会把包装变成 fixed 气泡的包含块。居中靠 calc 减半个拇指宽。 ---- */

.kima-slider__thumb-hint {
  position: absolute;
  width: var(--kima-thumb-width);
  transition:
    left var(--kima-duration-settle, 340ms) var(--kima-ease-standard, cubic-bezier(0.2, 0, 0, 1)),
    width var(--kima-duration-fast, 100ms) var(--kima-ease-standard, cubic-bezier(0.2, 0, 0, 1));
}

/* 按住即窄：按拇指或按杆拖都算，松手回宽（包装宽变，left 的 calc 跟 var 走中心不跑）。 */
.kima-slider--dragging .kima-slider__thumb-hint {
  width: var(--kima-thumb-width-pressed);
}

.kima-slider__thumb-start,
.kima-slider__thumb-end {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--kima-handle-color, var(--kima-primary));
}

/* 真的拖了才关掉位移过渡：值每帧都在变，过渡会让滑块一直吊在鼠标后面追
   （m3e-canvas 同款规则——用户自己拖出来的值精确跟随）。
   只是按下没动 → 过渡还活着，滑块用 settle 缓动飘到点击位置。 */
.kima-slider--moved .kima-slider__track-start,
.kima-slider--moved .kima-slider__track-active,
.kima-slider--moved .kima-slider__track-end,
.kima-slider--moved .kima-slider__thumb-hint {
  transition: none;
}

/* ---- 刻度点层：独立于杆盒、不带过渡；右锚点阵钉在右缘 ---- */

.kima-slider__dots {
  position: absolute;
  top: calc(var(--kima-band) / 2);
  transform: translateY(-50%);
  right: 0;
  height: var(--kima-rod-height);
}

/* ---- 尺子：挂杆带下面；刻线 span 宽 0、left 定位到 tickX，
 * 刻线/标签各自 translateX(-50%)，跟滑块同一条渲染路径，亚像素取整一致 ---- */

.kima-slider__ruler {
  position: absolute;
  top: var(--kima-band);
  left: 0;
  right: 0;
  height: 24px;
}

.kima-slider__tick {
  position: absolute;
  top: 0;
  width: 0;
}

/* CyIME 规格：普通档 1×6 onSurfaceVariant 60%；高亮档 2×8 主色。 */
.kima-slider__tick-line {
  display: block;
  width: 1px;
  height: 6px;
  transform: translateX(-50%);
  background: color-mix(in srgb, var(--kima-on-surface-variant) 60%, transparent);
}

.kima-slider__tick-line--default {
  width: 2px;
  height: 8px;
  background: var(--kima-primary);
}

.kima-slider__tick-label {
  display: inline-block;
  transform: translateX(-50%);
  margin-top: 2px;
  font-size: 11px;
  line-height: 12px;
  color: var(--kima-on-surface-variant);
  white-space: nowrap;
}

.kima-slider__tick-label--default {
  color: var(--kima-primary);
  font-weight: 600;
}

/* ---- 数值气泡：hint 气泡吃滑杆的字号变量（bubbleFontSize），其余样式滑杆模板上传属性
 * （delay 0 / radius full / background 主题色），按下不消失与跟手是 hint 内建行为。 ---- */
</style>
