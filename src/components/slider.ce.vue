<!-- 滑块：KIMA 壳 + Material Web labs/gb slider 官方源码原样搬运（src/components/slider-core/，
     标签 kima-slider-core，注册在 slider-core/md-gb-slider.ts，壳 import 它即完成注册）。
     壳只做三件事：契约 props → gb 属性映射、事件转发、gb 令牌变量绑到 core 元素 style；
     几何/轨道/拇指/气泡全由 gb 源码自己算，壳一行 clip/border 不碰。

     gb 属性映射（slider-element.ts 实际命名）：
       modelValue 数字 → value；[下, 上] → range + value-start + value-end；
       min・max・step・disabled 直通；size 档位映射 gb：extra-small→xs / small→sm /
         medium→md / large→lg / extra-large→xl；vertical → orientation="vertical"；
       label → aria-label；name → 表单 name（区间时 gb 自动派生 name-start/name-end）；
       ticks → gb ticks（离散刻度点）；show-value → gb labeled（数值气泡，gb 悬停/聚焦/按压常亮）；
       format → gb value-label / value-label-start / value-label-end（气泡文字格式化）；
       thumb-width → --handle-width；thumb-height → --handle-height；
       inner-radius → --active-track-inner-corner-size；outer-radius → --track-shape；
       thumb-radius → --handle-shape（不传 = 999px 全圆）。
     marks / ruler-padding：v3 暂接 gb 默认行为，确认效果后再接（刻度尺层先去掉）。

     属性 doc：modelValue 单值或 [下, 上] 双拇指 / min・max 值域 / step 步长 /
       size 尺寸档 / vertical 竖放 / ticks 轨道刻度点 / show-value 数值气泡 / disabled 禁用 /
       label thumb aria-label / name 表单名 / format 气泡文字格式化函数 /
       thumb-radius 拇指圆角 / inner-radius 靠拇指内角 / outer-radius 靠端外角帽 /
       thumb-width 拇指粗细 / thumb-height 拇指长度（不传跟尺寸档）/
       ruler-padding 刻度尺刻线两端附加内缩（v3 未接）/
       marks 刻度尺档位 [{ value, label?, note?, isDefault? }]（v3 未接）。
     事件：update:modelValue（v-model）/ input / change，值都是 number 或 [下, 上]。
     调用示例：
      <kima-slider v-model="volume" label="音量" show-value></kima-slider>
      <kima-slider :model-value="[20, 80]" label="区间" ticks :step="10"></kima-slider>
      <kima-slider :model-value="30" vertical label="亮度"></kima-slider>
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
import { computed, ref } from "vue";
import "./slider-core/md-gb-slider.ts";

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

/* ---- 契约值 → gb 属性：单拇指 value；区间 range + value-start/value-end ---- */
const isRange = computed(() => Array.isArray(props.modelValue));
const lo = computed(() =>
  isRange.value ? (props.modelValue as number[])[0] : (props.modelValue as number),
);
const hi = computed(() =>
  isRange.value ? (props.modelValue as number[])[1] : (props.modelValue as number),
);

/* KIMA 尺寸档 → gb size 令牌档（slider.scss 的 :host([size='xs']) 等选择器）。 */
const GB_SIZE = {
  "extra-small": "xs",
  small: "sm",
  medium: "md",
  large: "lg",
  "extra-large": "xl",
} as const;
const gbSize = computed<string>(() => GB_SIZE[props.size]);

/* ---- KIMA 尺寸/圆角 props → gb 自己的令牌变量，绑在 core 元素 style 上 ---- */
const tokenStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {
    "--handle-width": `${props.thumbWidth}px`,
    "--handle-shape":
      props.thumbRadius == null
        ? "999px"
        : typeof props.thumbRadius === "number"
          ? `${props.thumbRadius}px`
          : props.thumbRadius,
  };
  if (props.thumbHeight != null) style["--handle-height"] = `${props.thumbHeight}px`;
  if (props.innerRadius != null) {
    style["--active-track-inner-corner-size"] = `${props.innerRadius}px`;
  }
  if (props.outerRadius != null) style["--track-shape"] = `${props.outerRadius}px`;
  return style;
});

/* ---- core 元素回读：拖拽/键盘后 gb 把值写在自己的 value/value-start/value-end 上 ---- */
interface SliderCoreElement extends HTMLElement {
  value?: number;
  valueStart?: number;
  valueEnd?: number;
}
const core = ref<SliderCoreElement | null>(null);

function coreValue(): number | number[] {
  const el = core.value;
  if (!el) return props.modelValue;
  return isRange.value
    ? [el.valueStart ?? lo.value, el.valueEnd ?? hi.value]
    : (el.value ?? lo.value);
}

function onCoreInput(): void {
  const value = coreValue();
  emit("update:modelValue", value);
  emit("input", value);
}

function onCoreChange(): void {
  emit("change", coreValue());
}

/* format → gb 气泡文字（value-label 系列）；不传走 gb 自动数字格式化。 */
function labelOf(value: number): string | undefined {
  return typeof props.format === "function" ? props.format(value) : undefined;
}
</script>

<template>
  <div
    class="kima-slider"
    :class="[
      `kima-slider--${size}`,
      {
        'kima-slider--vertical': vertical,
        'kima-slider--disabled': disabled,
        'kima-slider--ticks': ticks,
        'kima-slider--range': isRange,
      },
    ]"
  >
    <kima-slider-core
      ref="core"
      :min="min"
      :max="max"
      :step="step"
      :size="gbSize"
      :orientation="vertical ? 'vertical' : 'horizontal'"
      :range="isRange"
      :ticks="ticks"
      :labeled="showValue"
      :disabled="disabled"
      :value="isRange ? undefined : lo"
      :value-start="isRange ? lo : undefined"
      :value-end="isRange ? hi : undefined"
      :value-label="isRange ? undefined : labelOf(lo)"
      :value-label-start="isRange ? labelOf(lo) : undefined"
      :value-label-end="isRange ? labelOf(hi) : undefined"
      :aria-label="label || undefined"
      :name="name || undefined"
      :style="tokenStyle"
      @input="onCoreInput"
      @change="onCoreChange"
    />
  </div>
</template>

<style scoped>
/* 壳只管布局：撑满行宽、垂直时收宽；几何全在 gb core 里。 */
.kima-slider {
  display: inline-flex;
  inline-size: 100%;
  line-height: 0;
}
.kima-slider kima-slider-core {
  inline-size: 100%;
}
.kima-slider--vertical {
  inline-size: auto;
}
.kima-slider--vertical kima-slider-core {
  inline-size: auto;
}
</style>