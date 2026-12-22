<!-- 滑块：效果对齐 Material Web labs/gb slider（md-slider），代码自有写法。
     交互层 = 原生 input[type=range] 铺满全宽：拖拽、吸附、键盘、表单、a11y 全白拿；
     渲染层 = 三个全宽轨道盒子 clip-path 裁段 + 拇指条 + 边界点 + 渐变刻度点。

     几何规格（gb 官方令牌）：
       行程 travel = 轨道宽 − 拇指宽；拇指中心 = ratio × travel + 拇指宽/2，到头与轨道端齐平；
       段端离拇指中心 ±8px（条边留 6px 空槽）；靠拇指内角默认 2px、靠端外角帽按尺寸档；
       刻度点只离散画、点心间距 <8px 全抑制、偏移 6px、pitch = (W−12)÷档数间隔；
       边界点离端 6px：单拇指 start 恒隐藏、到端隐藏该端，离散时整体让位渐变点。

     属性 doc：modelValue 单值或 [下, 上] 双拇指 / min・max 值域 / step 步长 /
       size 尺寸档 / vertical 竖放 / ticks 轨道刻度点 / show-value 数值气泡 / disabled 禁用 /
       label thumb aria-label / name 表单名 / format 气泡文字格式化函数 /
       thumb-radius 拇指圆角 / inner-radius 靠拇指内角 / outer-radius 靠端外角帽 /
       thumb-width 拇指粗细 / thumb-height 拇指长度（不传跟尺寸档）/
       ruler-padding 刻度尺刻线两端附加内缩（0 = 刻线严格对齐拇指中心行程，默认 0）/
       marks 刻度尺档位 [{ value, label?, note?, isDefault? }]。
     事件：update:modelValue（v-model）/ input / change。插槽：#ruler 每格给 { value, fraction, mark, highlighted }。
      调用示例：
       <kima-slider v-model="volume" label="音量" show-value></kima-slider>
       <kima-slider :model-value="[20, 80]" label="区间" ticks :step="10"></kima-slider>
       <kima-slider :model-value="19" :min="12" :max="44" vertical
         :marks="[{ value: 12, label: '小' }, { value: 28, label: '默认', isDefault: true }]"></kima-slider>
      效果：
      {
        "默认": { "modelValue": 40, "label": "音量" },
        "区间双拇指": { "modelValue": [20, 80], "label": "区间" },
        "离散刻度": { "modelValue": 30, "ticks": true, "step": 10, "label": "刻度" },
        "数值气泡": { "modelValue": 60, "show-value": true, "label": "亮度" },
        "垂直": { "modelValue": 30, "vertical": true, "label": "亮度" },
        "大尺寸": { "modelValue": 50, "size": "large", "label": "大滑块" },
        "负值域": { "modelValue": -20, "min": -50, "max": 50, "label": "温度" },
        "禁用": { "modelValue": 40, "disabled": true, "label": "禁用" },
        "刻度尺": { "modelValue": 28, "min": 12, "max": 44, "marks": [ { "value": 12, "label": "小" }, { "value": 28, "label": "默认", "isDefault": true }, { "value": 44, "label": "大" } ] },
        "靠拇指圆角 2": { "modelValue": 60, "size": "medium", "label": "接缝" },
        "靠拇指圆角 8": { "modelValue": 60, "size": "medium", "inner-radius": 8, "label": "接缝" },
        "全方角": { "modelValue": 60, "size": "medium", "inner-radius": 0, "outer-radius": 0, "label": "接缝" }
      }
-->
<script lang="ts">
export interface SliderMark {
  value: number;
  label?: string;
  note?: string;
  isDefault?: boolean;
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

const props = withDefaults(
  defineProps<{
    modelValue?: number | number[];
    min?: number;
    max?: number;
    step?: number;
    size?: "extra-small" | "small" | "medium" | "large" | "extra-large";
    vertical?: boolean;
    ticks?: boolean;
    showValue?: boolean;
    disabled?: boolean;
    label?: string;
    name?: string;
    format?: (value: number) => string;
    thumbRadius?: string | number | null;
    innerRadius?: number | null;
    outerRadius?: number | null;
    thumbWidth?: number;
    thumbHeight?: number | null;
    rulerPadding?: number;
    marks?: SliderMark[];
  }>(),
  {
    modelValue: 0,
    min: 0,
    max: 100,
    step: 1,
    size: "extra-small",
    vertical: false,
    ticks: false,
    showValue: false,
    disabled: false,
    label: "",
    name: undefined,
    format: undefined,
    thumbRadius: null,
    innerRadius: null,
    outerRadius: null,
    thumbWidth: 4,
    thumbHeight: null,
    rulerPadding: 0,
    marks: () => [],
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: number | number[]];
  input: [value: number | number[]];
  change: [value: number | number[]];
}>();

/* ---- 值状态：单拇指 [v]、区间 [下, 上]；modelValue 是唯一事实源 ---- */
const values = ref<number[]>(Array.isArray(props.modelValue) ? [...props.modelValue] : [props.modelValue]);
const range = computed(() => values.value.length > 1);

watch(
  () => props.modelValue,
  (model) => {
    values.value = Array.isArray(model) ? [...model] : [model];
  },
);

function modelOf(next: number[]): number | number[] {
  return next.length > 1 ? next : next[0];
}

function commit(next: number[]): void {
  values.value = next;
  emit("update:modelValue", modelOf(next));
  emit("input", modelOf(next));
}

/* 原生 input 拖拽/键盘回读：跟另一拇指互夹后提交。 */
function onInput(index: 0 | 1, event: Event): void {
  const raw = (event.target as HTMLInputElement).valueAsNumber;
  if (Number.isNaN(raw)) return;
  const next = [...values.value];
  next[index] = range.value && index === 0 ? Math.min(raw, values.value[1]) : range.value ? Math.max(raw, values.value[0]) : raw;
  commit(next);
}

function onChangeInput(): void {
  emit("change", modelOf(values.value));
}

/* ---- 比例：拇指中心在行程里的位置（travel = 轨道宽 − 拇指宽，gb 规格）---- */
function ratio(value: number): number {
  return (value - props.min) / (props.max - props.min || 1);
}

const rootStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {
    "--ratio-l": `${ratio(values.value[0] ?? props.min)}`,
    "--thumb-w": `${props.thumbWidth}px`,
    "--tick-stops": `${tickStops.value}`,
    "--ruler-pad": `${props.rulerPadding}px`,
  };
  if (range.value) style["--ratio-u"] = `${ratio(values.value[1] ?? props.min)}`;
  if (props.thumbHeight != null) style["--thumb-h"] = `${props.thumbHeight}px`;
  if (props.innerRadius != null) style["--inner-r"] = `${props.innerRadius}px`;
  if (props.outerRadius != null) style["--outer-r"] = `${props.outerRadius}px`;
  return style;
});

const thumbRadiusStyle = computed<Record<string, string>>(() => {
  if (props.thumbRadius == null) return {};
  return { "border-radius": typeof props.thumbRadius === "number" ? `${props.thumbRadius}px` : props.thumbRadius };
});

/* ---- 刻度点：只离散画；gb 抑制——点心间距 <8px 全抑制，端点让位边界点 ---- */
const root = ref<HTMLElement | null>(null);
const trackWidth = ref(0);
let resizeObserver: ResizeObserver | null = null;
onMounted(() => {
  resizeObserver = new ResizeObserver(() => {
    trackWidth.value = root.value?.getBoundingClientRect().width ?? 0;
  });
  resizeObserver.observe(root.value!);
});
onBeforeUnmount(() => resizeObserver?.disconnect());

const tickStops = computed(() => {
  if (!props.ticks || props.step <= 1) return 0;
  const stops = Math.floor((props.max - props.min) / props.step) + 1;
  const travel = trackWidth.value - props.thumbWidth;
  if (trackWidth.value > 0 && travel / (stops - 1) < 8) return 0;
  return stops;
});

/* ---- 边界点隐藏规则（gb slider-selected）---- */
const boundaryStartHidden = computed(() => !range.value || values.value[0] <= props.min);
const boundaryEndHidden = computed(() => (values.value[1] ?? values.value[0]) >= props.max);

/* ---- 刻度尺档位 ---- */
const rulerMarks = computed(() =>
  props.marks.map((mark) => ({ ...mark, fraction: Math.min(1, Math.max(0, ratio(mark.value))) })),
);

/* ---- 气泡文字：gb formatValueIndicatorLabel 同构，小数压到 ≤4 字符 ---- */
function labelText(value: number): string {
  if (typeof props.format === "function") return props.format(value);
  if (Number.isInteger(value)) return String(value);
  let text = String(value);
  if (text.length <= 4) return text;
  let decimals = text.length - text.indexOf(".") - 1;
  while (text.length > 4 && decimals > 0) {
    decimals -= 1;
    text = value.toFixed(decimals);
  }
  return text;
}
</script>

<template>
  <div
    ref="root"
    class="kima-slider"
    :class="[
      `kima-slider--${size}`,
      {
        'kima-slider--vertical': vertical,
        'kima-slider--ticks': tickStops > 1,
        'kima-slider--range': range,
        'kima-slider--ruler': !vertical && rulerMarks.length > 0,
        'kima-slider--disabled': disabled,
      },
    ]"
    :style="rootStyle"
  >
    <div class="zone">
      <input
        v-if="!range"
        class="hit"
        type="range"
        :min="min"
        :max="max"
        :step="step"
        :value="values[0]"
        :disabled="disabled"
        :name="name"
        :aria-label="label || undefined"
        @input="onInput(0, $event)"
        @change="onChangeInput"
      />
      <template v-else>
        <input
          class="hit"
          type="range"
          :min="min"
          :max="values[1]"
          :step="step"
          :value="values[0]"
          :disabled="disabled"
          :name="name"
          :aria-label="label || undefined"
          @input="onInput(0, $event)"
          @change="onChangeInput"
        />
        <input
          class="hit hit-upper"
          type="range"
          :min="values[0]"
          :max="max"
          :step="step"
          :value="values[1]"
          :disabled="disabled"
          :name="name"
          :aria-label="label || undefined"
          @input="onInput(1, $event)"
          @change="onChangeInput"
        />
      </template>

      <div class="track" aria-hidden="true">
        <div v-if="range" class="track-lead"></div>
        <div class="track-active"></div>
        <div class="track-trail"></div>
        <div class="tick-dot start" :class="{ hidden: boundaryStartHidden }"></div>
        <div class="tick-dot end" :class="{ hidden: boundaryEndHidden }"></div>
      </div>

      <div
        v-for="(value, index) in values"
        :key="index"
        class="thumb"
        :class="index === 0 ? 'thumb-lower' : 'thumb-upper'"
      >
        <div class="thumb-bar" :style="thumbRadiusStyle"></div>
        <div v-if="showValue" class="thumb-label">{{ labelText(value) }}</div>
      </div>
    </div>

    <div v-if="!vertical && rulerMarks.length > 0" class="ruler" aria-hidden="true">
      <div
        v-for="(mark, index) in rulerMarks"
        :key="index"
        class="ruler-mark"
        :class="{ 'ruler-mark--default': mark.isDefault }"
        :style="{ '--fraction': mark.fraction }"
      >
        <slot
          name="ruler"
          :value="mark.value"
          :fraction="mark.fraction"
          :mark="mark"
          :highlighted="mark.isDefault === true"
        >
          <i class="ruler-tick"></i>
          <b class="ruler-label">{{ mark.label }}</b>
          <small v-if="mark.note" class="ruler-note">{{ mark.note }}</small>
        </slot>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "sass:map";

/* 尺寸档：拇指长 / 轨道高 / 外角帽（gb xsmall→xlarge）。 */
$slider-sizes: (
  "extra-small": (thumb-h: 44px, track-h: 16px, outer-r: 8px),
  "small": (thumb-h: 44px, track-h: 24px, outer-r: 8px),
  "medium": (thumb-h: 52px, track-h: 40px, outer-r: 12px),
  "large": (thumb-h: 68px, track-h: 56px, outer-r: 16px),
  "extra-large": (thumb-h: 108px, track-h: 96px, outer-r: 28px),
);

.kima-slider {
  --travel: calc(100% - var(--thumb-w, 4px));
  display: inline-flex;
  flex-direction: column;
  inline-size: 100%;
  min-inline-size: 200px;
  line-height: 0;
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0);
  -webkit-user-select: none;
  user-select: none;
}
.kima-slider[hidden] {
  display: none;
}
@each $size, $metrics in $slider-sizes {
  .kima-slider--#{$size} {
    --thumb-h: #{map.get($metrics, thumb-h)};
    --track-h: #{map.get($metrics, track-h)};
    --outer-r: #{map.get($metrics, outer-r)};
  }
}
.kima-slider--disabled {
  cursor: default;
}

/* ---- 交互层：原生 input 铺满 zone，拖拽/键盘/表单/a11y 全在这 ---- */
.zone {
  position: relative;
  block-size: var(--thumb-h, 44px);
}
.kima-slider .hit {
  position: absolute;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  margin: 0;
  opacity: 0;
  appearance: none;
  background: transparent;
  cursor: pointer;
  touch-action: none;
  z-index: 2;
}
.kima-slider--disabled .hit {
  cursor: default;
}
/* 区间两个 input 叠放：上半归上拇指，避免下拇指全程遮挡命中。 */
.kima-slider--range .hit-upper {
  clip-path: inset(0 0 0 50%);
}

/* ---- 轨道三段：全宽盒子 + clip-path 裁段形四角 ----
 * 中心 = ratio × travel + 拇指宽/2；段端离中心 ±8px（条边留 6px 空槽）。 */
.kima-slider .track {
  position: absolute;
  inset-inline: 0;
  inset-block: 0;
  margin-block: auto;
  block-size: var(--track-h, 16px);
  pointer-events: none;
}
.kima-slider .track-lead,
.kima-slider .track-active,
.kima-slider .track-trail {
  position: absolute;
  inset-inline: 0;
  inset-block: 0;
  background-color: var(--kima-slider-inactive-track-color, var(--kima-secondary-container));
}
.kima-slider .track-active {
  background-color: var(--kima-slider-active-track-color, var(--kima-primary));
}
/* 水平 ltr 单拇指：active [0, 中心−8]，trail [中心+8, W]。 */
.kima-slider .track-active {
  clip-path: inset(
    0 calc((1 - var(--ratio-l, 0)) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px) 0 0
      round var(--outer-r, 8px) var(--inner-r, 2px) var(--inner-r, 2px) var(--outer-r, 8px)
  );
}
.kima-slider .track-trail {
  clip-path: inset(
    0 0 0 calc(var(--ratio-l, 0) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px)
      round var(--inner-r, 2px) var(--outer-r, 8px) var(--outer-r, 8px) var(--inner-r, 2px)
  );
}
/* 水平 ltr 区间：lead [0, 下中心−8]，active [下中心+8, 上中心−8]，trail [上中心+8, W]。 */
.kima-slider--range .track-lead {
  clip-path: inset(
    0 calc((1 - var(--ratio-l, 0)) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px) 0 0
      round var(--outer-r, 8px) var(--inner-r, 2px) var(--inner-r, 2px) var(--outer-r, 8px)
  );
}
.kima-slider--range .track-active {
  clip-path: inset(
    0 calc((1 - var(--ratio-u, 1)) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px)
      0 calc(var(--ratio-l, 0) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px)
      round var(--inner-r, 2px) var(--inner-r, 2px) var(--inner-r, 2px) var(--inner-r, 2px)
  );
}
.kima-slider--range .track-trail {
  clip-path: inset(
    0 0 0 calc(var(--ratio-u, 1) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px)
      round var(--inner-r, 2px) var(--outer-r, 8px) var(--outer-r, 8px) var(--inner-r, 2px)
  );
}
/* 水平 rtl：clip 左右互换、round 物理序镜像。 */
.kima-slider:dir(rtl) .track-active {
  clip-path: inset(
    0 0 0 calc((1 - var(--ratio-l, 0)) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px)
      round var(--inner-r, 2px) var(--outer-r, 8px) var(--outer-r, 8px) var(--inner-r, 2px)
  );
}
.kima-slider:dir(rtl) .track-trail {
  clip-path: inset(
    0 calc(var(--ratio-l, 0) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px) 0 0
      round var(--outer-r, 8px) var(--inner-r, 2px) var(--inner-r, 2px) var(--outer-r, 8px)
  );
}
.kima-slider--range:dir(rtl) .track-lead {
  clip-path: inset(
    0 0 0 calc((1 - var(--ratio-l, 0)) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px)
      round var(--inner-r, 2px) var(--outer-r, 8px) var(--outer-r, 8px) var(--inner-r, 2px)
  );
}
.kima-slider--range:dir(rtl) .track-active {
  clip-path: inset(
    0 calc(var(--ratio-l, 0) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px)
      0 calc((1 - var(--ratio-u, 1)) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px)
      round var(--inner-r, 2px) var(--inner-r, 2px) var(--inner-r, 2px) var(--inner-r, 2px)
  );
}
.kima-slider--range:dir(rtl) .track-trail {
  clip-path: inset(
    0 calc(var(--ratio-u, 1) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px) 0 0
      round var(--outer-r, 8px) var(--inner-r, 2px) var(--inner-r, 2px) var(--outer-r, 8px)
  );
}
/* 垂直：活动段自底向上，靠拇指侧=上角内角、靠端侧=下角外角帽。 */
.kima-slider--vertical .track-active {
  clip-path: inset(
    calc(100% - var(--ratio-l, 0) * var(--travel) - var(--thumb-w, 4px) / 2 + 8px) 0 0 0
      round var(--inner-r, 2px) var(--inner-r, 2px) var(--outer-r, 8px) var(--outer-r, 8px)
  );
}
.kima-slider--vertical .track-trail {
  clip-path: inset(
    0 0 calc(var(--ratio-l, 0) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px) 0
      round var(--outer-r, 8px) var(--outer-r, 8px) var(--inner-r, 2px) var(--inner-r, 2px)
  );
}
.kima-slider--vertical.kima-slider--range .track-lead {
  clip-path: inset(
    calc(100% - var(--ratio-l, 0) * var(--travel) - var(--thumb-w, 4px) / 2 + 8px) 0 0 0
      round var(--inner-r, 2px) var(--inner-r, 2px) var(--outer-r, 8px) var(--outer-r, 8px)
  );
}
.kima-slider--vertical.kima-slider--range .track-active {
  clip-path: inset(
    calc(100% - var(--ratio-u, 1) * var(--travel) - var(--thumb-w, 4px) / 2 + 8px)
      0 calc(var(--ratio-l, 0) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px) 0
      round var(--inner-r, 2px) var(--inner-r, 2px) var(--inner-r, 2px) var(--inner-r, 2px)
  );
}
.kima-slider--vertical.kima-slider--range .track-trail {
  clip-path: inset(
    0 0 calc(var(--ratio-u, 1) * var(--travel) + var(--thumb-w, 4px) / 2 + 8px) 0
      round var(--outer-r, 8px) var(--outer-r, 8px) var(--inner-r, 2px) var(--inner-r, 2px)
  );
}

/* 垂直：轨道转竖（宽 track-h、高占满 zone 居中），拇指自底向上。 */
.kima-slider--vertical {
  inline-size: auto;
  min-inline-size: auto;
}
.kima-slider--vertical .zone {
  block-size: 200px;
  inline-size: var(--thumb-h, 44px);
}
.kima-slider--vertical .track {
  inset-inline: auto;
  inset-inline-start: 50%;
  translate: -50% 0;
  inline-size: var(--track-h, 16px);
  block-size: 100%;
  margin-block: 0;
}

/* ---- 刻度点：只离散画（--ticks），渐变铺在段盒子上；端点让位边界点 ---- */
.kima-slider--ticks .track-lead,
.kima-slider--ticks .track-active,
.kima-slider--ticks .track-trail {
  --dot: var(--kima-slider-tick-inactive-color, var(--kima-on-secondary-container));
  background-image: radial-gradient(
    circle at 6px center,
    var(--dot) calc(2px - 0.25px),
    transparent calc(2px + 0.25px)
  );
  background-size: calc((100% - 12px) / max(var(--tick-stops, 2) - 1, 1)) 100%;
  background-repeat: repeat-x;
}
.kima-slider--ticks .track-active {
  --dot: var(--kima-slider-tick-active-color, var(--kima-on-primary));
}
.kima-slider--vertical.kima-slider--ticks .track-lead,
.kima-slider--vertical.kima-slider--ticks .track-active,
.kima-slider--vertical.kima-slider--ticks .track-trail {
  background-image: radial-gradient(
    circle at center 6px,
    var(--dot) calc(2px - 0.25px),
    transparent calc(2px + 0.25px)
  );
  background-size: 100% calc((100% - 12px) / max(var(--tick-stops, 2) - 1, 1));
}

/* ---- 边界点：中心离端 2px = 拇指到头时的中心，跟刻度尺端点刻线对齐；
 * 单拇指 start 恒隐藏、到端隐藏该端；离散整体让位渐变点 ---- */
.kima-slider .tick-dot {
  position: absolute;
  inset-block: 0;
  margin-block: auto;
  inline-size: 4px;
  block-size: 4px;
  border-radius: 999px;
  background-color: var(--kima-slider-tick-inactive-color, var(--kima-on-secondary-container));
}
.kima-slider .tick-dot.start {
  inset-inline-start: 0;
}
.kima-slider .tick-dot.end {
  inset-inline-end: 0;
}
.kima-slider .tick-dot.hidden,
.kima-slider--ticks .tick-dot,
/* 有刻度尺时端点刻线已标两端，边界点让位不挤一起。 */
.kima-slider--ruler .tick-dot {
  visibility: hidden;
}
.kima-slider--vertical .tick-dot {
  inset-inline: auto;
  inset-inline-start: 50%;
  translate: -50% 0;
}
.kima-slider--vertical .tick-dot.start {
  inset-block: auto;
  inset-block-end: 0;
}
.kima-slider--vertical .tick-dot.end {
  inset-block: auto;
  inset-block-start: 0;
}

/* ---- 拇指：竖条（横放）/ 横条（竖放），按压收窄到 2px ---- */
/* 横放拇指 = 竖条：宽 thumb-w、长 thumb-h（gb handle-height）。 */
.kima-slider .thumb {
  position: absolute;
  inset-block: 0;
  margin-block: auto;
  inline-size: var(--thumb-w, 4px);
  block-size: var(--thumb-h, 44px);
  pointer-events: none;
  z-index: 1;
}
.kima-slider .thumb-lower {
  inset-inline-start: calc(var(--ratio-l, 0) * var(--travel));
}
.kima-slider .thumb-upper {
  inset-inline-start: calc(var(--ratio-u, 0) * var(--travel));
}
.kima-slider .thumb-bar {
  inline-size: 100%;
  block-size: 100%;
  margin-inline: auto;
  border-radius: 999px;
  background-color: var(--kima-slider-thumb-color, var(--kima-primary));
  transition: inline-size 100ms var(--kima-ease-standard, ease);
}
.kima-slider:has(.hit:active) .thumb-bar,
.kima-slider:has(.hit:focus-visible) .thumb-bar {
  inline-size: 2px;
}
.kima-slider:has(.hit:focus-visible) .thumb-bar {
  outline: 3px solid var(--kima-primary);
  outline-offset: 2px;
}
.kima-slider--vertical .thumb {
  inset-inline: auto;
  inset-inline-start: 50%;
  translate: -50% 0;
  inline-size: var(--thumb-h, 44px);
  block-size: var(--thumb-w, 4px);
}
.kima-slider--vertical .thumb-lower {
  inset-block: auto;
  inset-block-end: calc(var(--ratio-l, 0) * var(--travel));
}
.kima-slider--vertical .thumb-upper {
  inset-block: auto;
  inset-block-end: calc(var(--ratio-u, 0) * var(--travel));
}
.kima-slider--vertical .thumb-bar {
  inline-size: 100%;
  block-size: 100%;
  margin-inline: 0;
  margin-block: auto;
  transition: block-size 100ms var(--kima-ease-standard, ease);
}
.kima-slider--vertical:has(.hit:active) .thumb-bar,
.kima-slider--vertical:has(.hit:focus-visible) .thumb-bar {
  inline-size: 100%;
  block-size: 2px;
}

/* ---- 数值气泡：inverse 深底、14/20、min 48 撑宽、离拇指 4；仅拇指命中带/按住/聚焦亮 ---- */
.kima-slider .thumb-label {
  position: absolute;
  inset-block-end: calc(100% + 4px);
  inset-inline-start: 50%;
  translate: -50% 0;
  min-inline-size: 48px;
  padding: 12px 16px;
  border-radius: 100px;
  background-color: var(--kima-inverse-surface, var(--kima-primary));
  color: var(--kima-inverse-on-surface, var(--kima-on-primary));
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  letter-spacing: 0.1px;
  white-space: nowrap;
  opacity: 0;
  transform: scale(0.8);
  transform-origin: center bottom;
  transition:
    opacity 100ms var(--kima-ease-standard, ease),
    transform 100ms var(--kima-ease-standard, ease);
  pointer-events: none;
}
.kima-slider:has(.hit:hover) .thumb-label,
.kima-slider:has(.hit:active) .thumb-label,
.kima-slider:has(.hit:focus-visible) .thumb-label {
  opacity: 1;
  transform: scale(1);
}
.kima-slider--vertical .thumb-label {
  inset-block-end: auto;
  inset-inline-end: calc(100% + 4px);
  inset-inline-start: auto;
  inset-block-start: 50%;
  translate: 0 -50%;
  transform-origin: right center;
}

/* ---- 刻度尺（KIMA 自加层）：轨道下档位刻线+标签+备注，默认格主题色高亮 ---- */
.kima-slider .ruler {
  position: relative;
  margin-top: 2px;
  block-size: 38px;
  line-height: 1.2;
}
/* 刻线对齐拇指中心行程：left = fraction × travel + 拇指半宽；ruler-padding 再两端加内缩。 */
.kima-slider .ruler-mark {
  position: absolute;
  top: 0;
  left: calc(
    var(--ruler-pad, 0px) +
      var(--fraction, 0) * (100% - 2 * var(--ruler-pad, 0px) - var(--thumb-w, 4px)) +
      var(--thumb-w, 4px) / 2
  );
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  translate: -50% 0;
  white-space: nowrap;
}
.kima-slider .ruler-tick {
  inline-size: 2px;
  block-size: 8px;
  border-radius: 1px;
  background-color: var(--kima-slider-ruler-tick-color, var(--kima-on-surface-variant, var(--kima-on-surface)));
}
.kima-slider .ruler-label {
  font-size: 12px;
  font-weight: 400;
  color: var(--kima-slider-ruler-label-color, var(--kima-on-surface-variant, var(--kima-on-surface)));
}
.kima-slider .ruler-note {
  font-size: 11px;
  color: var(--kima-slider-ruler-note-color, var(--kima-on-surface-variant, var(--kima-on-surface)));
}
.kima-slider .ruler-mark--default .ruler-tick {
  block-size: 10px;
  background-color: var(--kima-slider-ruler-default-color, var(--kima-primary));
}
.kima-slider .ruler-mark--default .ruler-label {
  font-weight: 600;
  color: var(--kima-slider-ruler-default-color, var(--kima-primary));
}

/* ---- 禁用：轨道/拇指/点全 38% 或 12% on-surface（gb disabled 同浓度）---- */
.kima-slider--disabled .track-active {
  background-color: color-mix(in srgb, var(--kima-on-surface) 38%, transparent);
}
.kima-slider--disabled .track-lead,
.kima-slider--disabled .track-trail {
  background-color: color-mix(in srgb, var(--kima-on-surface) 12%, transparent);
}
.kima-slider--disabled .thumb-bar {
  background-color: color-mix(in srgb, var(--kima-on-surface) 38%, transparent);
}
.kima-slider--disabled .tick-dot {
  background-color: color-mix(in srgb, var(--kima-on-surface) 38%, transparent);
}
</style>