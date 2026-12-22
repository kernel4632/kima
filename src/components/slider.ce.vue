<!-- 滑块：效果对齐 Material Web labs/gb slider（md-slider），代码自有写法。
     交互层 = 原生 input[type=range] 铺满全宽：拖拽、吸附、键盘、表单、a11y 全白拿；
     渲染层 = 三个全宽轨道盒子 clip-path 裁段 + 拇指条 + 边界点 + 渐变刻度点。
     几何进 JS 单一事实源：lead/active/trail 三段 clip 四元组与圆角四元组（物理 TL/TR/BR/BL，
     rtl 与垂直在 JS 镜像好）、拇指坐标、刻度点 offset/pitch、区间命中分割线全算成 CSS 变量，
     CSS 每段只吃一条 clip-path: inset(var(...) round var(...))，垂直靠 writing-mode 转竖共用规则。

     几何规格（gb 官方令牌）：
       行程 travel = 轨道宽 − 拇指宽；拇指中心 = ratio × travel + 拇指宽/2，到头与轨道端齐平；
       段端离拇指中心 ±8px（= active-handle-leading-space 6 + 半宽 2，条边留 6px 空槽）；
       靠拇指内角默认 2px、靠端外角帽按尺寸档 8/8/12/16/28；
       刻度点只离散画、点心间距 <8px 全抑制、偏移 6px、pitch = (W−12)÷档数间隔；
       边界点 4px 圆点中心离端 2px：单拇指 start 恒隐藏、到端隐藏该端，离散时整体让位渐变点。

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

/* ---- 尺寸档几何（gb xsmall→xlarge）：拇指长 / 轨道高 / 外角帽 ---- */
const SIZE_GEOMETRY = {
  "extra-small": { thumbH: 44, trackH: 16, outerR: 8 },
  small: { thumbH: 44, trackH: 24, outerR: 8 },
  medium: { thumbH: 52, trackH: 40, outerR: 12 },
  large: { thumbH: 68, trackH: 56, outerR: 16 },
  "extra-large": { thumbH: 108, trackH: 96, outerR: 28 },
} as const;

/* ---- 根元素实测：刻度点抑制守卫要行程像素；rtl 镜像要书写方向 ---- */
const root = ref<HTMLElement | null>(null);
const trackLength = ref(0);
const isRtl = ref(false);
let resizeObserver: ResizeObserver | null = null;
onMounted(() => {
  const sync = () => {
    const el = root.value;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    trackLength.value = props.vertical ? rect.height : rect.width;
    isRtl.value = getComputedStyle(el).direction === "rtl";
  };
  sync();
  resizeObserver = new ResizeObserver(sync);
  resizeObserver.observe(root.value!);
});
onBeforeUnmount(() => resizeObserver?.disconnect());

/* 比例：拇指中心在行程里的位置（travel = 轨道宽 − 拇指宽，gb 规格）。 */
function ratio(value: number): number {
  return (value - props.min) / (props.max - props.min || 1);
}

/* ---- 几何单一事实源：三段 clip/圆角、拇指坐标、命中分割线全算成 CSS 变量 ---- */
const geometry = computed(() => {
  const w = props.thumbWidth;
  const half = w / 2;
  const gap = 6 + half; // gb：active-handle-leading-space 6 + handle 半宽
  const travel = `(100% - ${w}px)`;
  const f0 = ratio(values.value[0] ?? props.min);
  const f1 = range.value ? ratio(values.value[1] ?? props.min) : f0;
  const lo = Math.min(f0, f1);
  const hi = Math.max(f0, f1);

  // 行程坐标边界（自 min 侧起）：a×travel + b（b 为 px 常数）；"end" = 100% 轨道端。
  type Bound = [number, number] | "end";
  const pos = (bound: Bound): string => {
    if (bound === "end") return "100%";
    const [a, b] = bound;
    if (a === 0 && b === 0) return "0px";
    return `calc(${a} * ${travel} ${b < 0 ? `- ${-b}px` : `+ ${b}px`})`;
  };
  // 100% − pos：镜像到对侧的 inset 值。
  const mirror = (bound: Bound): string => {
    if (bound === "end") return "0px";
    const [a, b] = bound;
    const c = w - b;
    if (a === 1 && c === 0) return "0px";
    return `calc(${1 - a} * ${travel} ${c < 0 ? `- ${-c}px` : `+ ${c}px`})`;
  };

  const outer = `${props.outerRadius ?? SIZE_GEOMETRY[props.size].outerR}px`;
  const inner = `${props.innerRadius ?? 2}px`;
  // 圆角四元组（物理 TL TR BR BL）：垂直 start 侧=下、end 侧=上；rtl start 侧=右。
  const round = (startR: string, endR: string): string =>
    props.vertical
      ? `${endR} ${endR} ${startR} ${startR}`
      : isRtl.value
        ? `${endR} ${startR} ${startR} ${endR}`
        : `${startR} ${endR} ${endR} ${startR}`;
  // inset 四元组（物理 top right bottom left）。
  const inset = (start: Bound, end: Bound): string => {
    const s = pos(start);
    const e = mirror(end);
    if (props.vertical) return `${e} 0px ${s} 0px`;
    return isRtl.value ? `0px ${s} 0px ${e}` : `0px ${e} 0px ${s}`;
  };

  const activeStart: Bound = range.value ? [lo, half + gap] : [0, 0];
  const activeEnd: Bound = [hi, half - gap];
  const leadEnd: Bound = [lo, half - gap];
  const trailStart: Bound = [hi, half + gap];

  // 区间命中分割线：两拇指中心中点（gb $_clip-to-start）。
  const mid = (f0 + f1) / 2;
  const splitPos = `calc(${mid} * ${travel} + ${half}px)`;
  const splitMirror = `calc(${1 - mid} * ${travel} + ${w - half}px)`;

  const thumbX = (f: number): string => (f === 0 ? "0px" : `calc(${f} * ${travel})`);

  return {
    leadClip: inset([0, 0], leadEnd),
    leadRound: round(outer, inner),
    activeClip: inset(activeStart, activeEnd),
    activeRound: round(range.value ? inner : outer, inner),
    trailClip: inset(trailStart, "end"),
    trailRound: round(inner, outer),
    thumbLowerX: thumbX(f0),
    thumbUpperX: thumbX(f1),
    hitLowerClip: props.vertical
      ? `${splitMirror} 0px 0px 0px`
      : isRtl.value
        ? `0px 0px 0px ${splitMirror}`
        : `0px ${splitMirror} 0px 0px`,
    hitUpperClip: props.vertical
      ? `0px 0px ${splitPos} 0px`
      : isRtl.value
        ? `0px ${splitMirror} 0px 0px`
        : `0px 0px 0px ${splitPos}`,
  };
});

/* ---- 刻度点：只离散画；gb computeStopIntervals 同构——点距 <8px 全抑制 ---- */
const tickIntervals = computed(() => {
  if (!props.ticks) return 0;
  const span = props.max - props.min;
  if (!Number.isFinite(span) || span <= 0) return 0;
  const step = Number.isFinite(props.step) && props.step > 0 ? props.step : 1;
  const raw = span / step;
  if (!Number.isFinite(raw)) return 0;
  const rounded = Math.round(raw);
  const n = Math.abs(raw - rounded) <= 1e-6 * Math.max(1, Math.abs(raw)) ? rounded : Math.floor(raw);
  if (n < 1 || n > 1000) return 0;
  const travel = Math.max(0, trackLength.value - props.thumbWidth);
  if (trackLength.value > 0 && travel / n < 8) return 0;
  return n;
});

/* ---- 边界点隐藏规则（gb slider-selected）---- */
const startDotHidden = computed(() => !range.value || ratio(values.value[0] ?? props.min) <= 1e-6);
const endDotHidden = computed(() => ratio(values.value[range.value ? 1 : 0] ?? props.min) >= 1 - 1e-6);

/* ---- 刻度尺档位 ---- */
const rulerMarks = computed(() =>
  props.marks.map((mark) => ({ ...mark, fraction: Math.min(1, Math.max(0, ratio(mark.value))) })),
);

const rootStyle = computed<Record<string, string>>(() => {
  const g = geometry.value;
  const size = SIZE_GEOMETRY[props.size];
  const style: Record<string, string> = {
    "--thumb-w": `${props.thumbWidth}px`,
    "--thumb-h": `${props.thumbHeight ?? size.thumbH}px`,
    "--track-h": `${size.trackH}px`,
    "--lead-clip": g.leadClip,
    "--lead-round": g.leadRound,
    "--active-clip": g.activeClip,
    "--active-round": g.activeRound,
    "--trail-clip": g.trailClip,
    "--trail-round": g.trailRound,
    "--thumb-l-x": g.thumbLowerX,
    "--thumb-u-x": g.thumbUpperX,
    "--hit-lower-clip": g.hitLowerClip,
    "--hit-upper-clip": g.hitUpperClip,
    "--ruler-pad": `${props.rulerPadding}px`,
  };
  const n = tickIntervals.value;
  if (n > 0) {
    const offset = props.thumbWidth / 2 + 4;
    style["--tick-at"] = props.vertical ? `center ${offset}px` : `${offset}px center`;
    style["--tick-size"] = props.vertical
      ? `100% calc((100% - ${props.thumbWidth + 8}px) / ${n})`
      : `calc((100% - ${props.thumbWidth + 8}px) / ${n}) 100%`;
  }
  return style;
});

const thumbRadiusStyle = computed<Record<string, string>>(() => {
  if (props.thumbRadius == null) return {} as Record<string, string>;
  return { "border-radius": typeof props.thumbRadius === "number" ? `${props.thumbRadius}px` : props.thumbRadius };
});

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
        'kima-slider--ticks': tickIntervals > 0,
        'kima-slider--range': range,
        'kima-slider--ruler': !vertical && rulerMarks.length > 0,
        'kima-slider--disabled': disabled,
      },
    ]"
    :style="rootStyle"
  >
    <div class="zone">
      <input
        class="hit hit-lower"
        type="range"
        :min="min"
        :max="range ? values[1] : max"
        :step="step"
        :value="values[0]"
        :disabled="disabled"
        :name="name"
        :aria-label="label || undefined"
        @input="onInput(0, $event)"
        @change="onChangeInput"
      />
      <input
        v-if="range"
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

      <div class="track" aria-hidden="true">
        <div v-if="range" class="track-lead"></div>
        <div class="track-active"></div>
        <div class="track-trail"></div>
        <div class="tick-dot start" :class="{ hidden: startDotHidden }"></div>
        <div class="tick-dot end" :class="{ hidden: endDotHidden }"></div>
      </div>

      <div
        v-for="(value, index) in values"
        :key="index"
        class="thumb"
        :class="index === 0 ? 'thumb-lower' : 'thumb-upper'"
        :style="{ '--thumb-x': index === 0 ? geometry.thumbLowerX : geometry.thumbUpperX }"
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
.kima-slider {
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
.kima-slider--disabled {
  cursor: default;
}
/* 垂直：writing-mode 转竖（gb 同款），逻辑属性自动换轴；flex row 主轴=竖轴，ruler 仍在下。 */
.kima-slider--vertical {
  writing-mode: vertical-lr;
  direction: rtl;
  flex-direction: row;
  inline-size: auto;
  min-inline-size: auto;
}

/* ---- 交互层：原生 input 铺满 zone，拖拽/键盘/表单/a11y 全在这 ---- */
.zone {
  position: relative;
  block-size: var(--thumb-h, 44px);
}
.kima-slider--vertical .zone {
  inline-size: 200px;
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
/* 区间两个 input 按两拇指中点分割命中，hover/按压只亮对应拇指的气泡。 */
.kima-slider--range .hit-lower {
  clip-path: inset(var(--hit-lower-clip));
}
.kima-slider--range .hit-upper {
  clip-path: inset(var(--hit-upper-clip));
}

/* ---- 轨道三段：全宽盒子 + 一条 clip-path 吃 JS 算好的四元组 ---- */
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
  clip-path: inset(var(--active-clip) round var(--active-round));
}
.kima-slider .track-lead {
  clip-path: inset(var(--lead-clip) round var(--lead-round));
}
.kima-slider .track-trail {
  clip-path: inset(var(--trail-clip) round var(--trail-round));
}

/* ---- 刻度点：只离散画；点心距 <8px 全抑制在 JS；活动段点色 on-primary ---- */
.kima-slider--ticks .track-lead,
.kima-slider--ticks .track-active,
.kima-slider--ticks .track-trail {
  --dot: var(--kima-slider-tick-inactive-color, var(--kima-on-secondary-container));
  background-image: radial-gradient(
    circle at var(--tick-at, 6px center),
    var(--dot) calc(2px - 0.25px),
    transparent calc(2px + 0.25px)
  );
  background-size: var(--tick-size, 24px 100%);
  background-repeat: repeat;
}
.kima-slider--ticks .track-active {
  --dot: var(--kima-slider-tick-active-color, var(--kima-on-primary));
}

/* ---- 边界点：4px 圆点中心离端 2px；单拇指 start 恒隐藏、到端隐藏该端 ---- */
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
/* 离散时整体让位渐变点；有刻度尺时端点刻线已标两端。 */
.kima-slider--ticks .tick-dot,
.kima-slider--ruler .tick-dot {
  visibility: hidden;
}

/* ---- 拇指：竖条（横放）/ 横条（竖放），按压/聚焦收窄到 2px ---- */
.kima-slider .thumb {
  position: absolute;
  inset-block: 0;
  margin-block: auto;
  inset-inline-start: var(--thumb-x, 0px);
  inline-size: var(--thumb-w, 4px);
  block-size: var(--thumb-h, 44px);
  pointer-events: none;
  z-index: 1;
}
.kima-slider .thumb-bar {
  inline-size: 100%;
  block-size: 100%;
  margin-inline: auto;
  border-radius: 999px;
  background-color: var(--kima-slider-thumb-color, var(--kima-primary));
  transition: inline-size 100ms var(--kima-ease-standard, ease);
}
.kima-slider .hit-lower:is(:active, :focus-visible) ~ .thumb-lower .thumb-bar,
.kima-slider .hit-upper:is(:active, :focus-visible) ~ .thumb-upper .thumb-bar {
  inline-size: 2px;
}
.kima-slider .hit-lower:focus-visible ~ .thumb-lower .thumb-bar,
.kima-slider .hit-upper:focus-visible ~ .thumb-upper .thumb-bar {
  outline: 3px solid var(--kima-primary);
  outline-offset: 2px;
}

/* ---- 数值气泡：inverse 深底、14/20、min 48 撑宽、离拇指 4；仅对应拇指命中带亮 ---- */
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
.kima-slider .hit-lower:is(:hover, :active, :focus-visible) ~ .thumb-lower .thumb-label,
.kima-slider .hit-upper:is(:hover, :active, :focus-visible) ~ .thumb-upper .thumb-label {
  opacity: 1;
  transform: scale(1);
}
.kima-slider--vertical .thumb-label {
  writing-mode: horizontal-tb;
  direction: ltr;
  inset-block-end: auto;
  inset-inline-end: calc(100% + 4px);
  inset-inline-start: auto;
  inset-block-start: 50%;
  translate: 0 -50%;
  transform-origin: right center;
}

/* ---- 刻度尺（KIMA 自加层）：刻线对齐拇指中心行程，默认格主题色加粗 ---- */
.kima-slider .ruler {
  position: relative;
  margin-top: 2px;
  block-size: 38px;
  line-height: 1.2;
}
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

/* ---- 禁用：活动段 38%、未选段 12%、拇指与点 38%（gb 同浓度）---- */
.kima-slider--disabled .track-active {
  background-color: color-mix(in srgb, var(--kima-on-surface) 38%, transparent);
  --dot: color-mix(in srgb, var(--kima-inverse-on-surface) 38%, transparent);
}
.kima-slider--disabled .track-lead,
.kima-slider--disabled .track-trail {
  background-color: color-mix(in srgb, var(--kima-on-surface) 12%, transparent);
  --dot: color-mix(in srgb, var(--kima-on-surface) 38%, transparent);
}
.kima-slider--disabled .thumb-bar,
.kima-slider--disabled .tick-dot {
  background-color: color-mix(in srgb, var(--kima-on-surface) 38%, transparent);
}
</style>
