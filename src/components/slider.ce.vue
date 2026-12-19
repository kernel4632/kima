<!-- 滑块：M3E Slider 造型 + nouislider 交互机器。
     官方 M3E（github.com/matraic/m3e packages/web/src/slider）的造型与语义照抄：
     SliderElement.ts / SliderThumbElement.ts / SliderSize.ts / SliderOrientation.ts / FocusRingElement.ts。
     交互机器（指针捕获、中点选择、键盘十二键、值换算、RTL 命中）交 nouislider@15：
     它负责把值映射到像素位置并驱动 handle；我们负责 M3E 的全部外观与语义壳。

     分工（nouislider DOM → M3E 结构映射）：
       .noUi-target      = 官方 :host（.kima-slider）
       .noUi-base        = .base（轨道容器，背景透明）
       .noUi-connect     = 活动段（primary，单拇指左圆右方、双拇指方角）
       .noUi-origin/.noUi-handle = 官方 thumb（16px 包裹 + 4px 竖条 handle）
       自建 .kima-slider__holes 两段 = 官方 track-inactive.start/end（留白槽由 handle 覆盖区自然露出）
       自建 .kima-slider__ticks    = 官方 .ticks（discrete&&step>1 全量刻度，否则 min +（跨零 0）+ max）
       handle 内注入 ring（焦点环）与 label（数值气泡）两个 span
     气泡可见性 = 悬停 / handle 按下 / handle 键盘聚焦（:focus-visible）；
     鼠标拖完移开不残留——修掉旧版 focus-within 拖后气泡不退的 bug。

     几何（与官方逐位恒等）：
       ratio r = (v − min) / (max − min)；span = 轨长 − 拇指宽（16px）
       活动段 = nouislider connect（handle 间）；留白两段 = calc(r × span)
       单拇指：尾段偏移 r×span+拇指；双拇指：首段 rL×span、活动 (rU−rL)×span−拇指、尾段 (1−rU)×span
       刻度 = 6px + r×span；垂直方向同一组变量换 bottom/height（自底向上）

     官方键盘语义映射到 nouislider：箭头 = step；PageUp/PageDown = step × keyboardPageMultiplier
     （step>1 时 multiplier=1 即一页一步，否则 10）；Home/End = min/max；nouislider 原生支持。
     官方 step=0 回落 1、beforeinput 可取消：step 选项传 null 即不取整；取消语义由 slide 事件宿主自决。

     KIMA API 适配：
       modelValue：Number → 单 thumb；[下限, 上限] → 双 thumb（nouislider range 同构）
       show-value（旧名）与 labelled（官方名）等价；label → handle 的 aria-label 由 nouislider 写 valuemin/max/now
       name → 隐藏 input 提交表单值；form reset 恢复默认值并清 dirty/touched
       displayWith：数值气泡格式化函数（程序接口）
       radius：感知圆角归一到拇指（测量第一个 handle）

     调用示例：
       <kima-slider v-model="volume" label="音量" show-value></kima-slider>
       <kima-slider :model-value="[20, 80]" label="区间" discrete :step="10" labelled></kima-slider>
       <kima-slider orientation="vertical" size="medium" :model-value="30" label="亮度"></kima-slider>
     效果：
     {
       "默认": { "modelValue": 40, "label": "音量" },
       "区间双拇指": { "modelValue": [20, 80], "label": "区间" },
       "离散刻度": { "modelValue": 30, "discrete": true, "step": 10, "label": "刻度" },
       "数值气泡": { "modelValue": 60, "labelled": true, "label": "亮度" },
       "垂直": { "modelValue": 30, "orientation": "vertical", "label": "亮度" },
       "大尺寸": { "modelValue": 50, "size": "large", "label": "大滑块" },
       "负值域": { "modelValue": -20, "min": -50, "max": 50, "label": "温度" },
       "禁用": { "modelValue": 40, "disabled": true, "label": "禁用" }
     }
-->
<script setup lang="ts">
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref, useAttrs, watch } from "vue";
import { useElementBounding, useEventListener, useMutationObserver } from "@vueuse/core";
import nouislider from "nouislider";
import { useNormalizedRadius } from "../utils/radius.ts";

defineOptions({ inheritAttrs: false });

/* SliderSize.ts / SliderOrientation.ts 逐行照抄。 */
function isSliderSize(value: string): boolean {
  return (
    value === "extra-small" || value === "small" || value === "medium" || value === "large" || value === "extra-large"
  );
}
function isSliderOrientation(value: string): boolean {
  return value === "horizontal" || value === "vertical";
}

const props = withDefaults(defineProps<{
  /** 单 thumb = 数字；双 thumb = [下限, 上限]。 */
  modelValue?: number | number[];
  /** 最小值。 */
  min?: number;
  /** 最大值。 */
  max?: number;
  /** 步长。 */
  step?: number;
  /** 尺寸档。 */
  size?: "extra-small" | "small" | "medium" | "large" | "extra-large";
  /** 轴向。 */
  orientation?: "horizontal" | "vertical";
  /** 离散刻度（step>1 才画全量刻度）。 */
  discrete?: boolean;
  /** 悬停/聚焦显示数值气泡（官方名）。 */
  labelled?: boolean;
  /** labelled 的旧 KIMA 名，等价。 */
  showValue?: boolean;
  /** 禁用。 */
  disabled?: boolean;
  /** handle 的可访问名（nouislider 写 valuemin/max/now）。 */
  label?: string;
  /** 隐藏 input 的表单名。 */
  name?: string;
  /** 官方 displayWith：数值气泡的格式化函数（程序接口）。 */
  displayWith?: (value: number) => string;
  /** 感知圆角：归一到拇指；不传时保持官方全圆。 */
  radius?: string | number | null;
}>(), {
  modelValue: 0,
  min: 0,
  max: 100,
  step: 1,
  size: "extra-small",
  orientation: "horizontal",
  discrete: false,
  labelled: false,
  showValue: false,
  disabled: false,
  label: "",
  name: undefined,
  displayWith: undefined,
  radius: null,
});

const emit = defineEmits<{
  "update:modelValue": [value: number | number[]];
  input: [value: number | number[]];
  change: [value: number | number[]];
}>();
const attrs = useAttrs();
const isCustomElement = Boolean((getCurrentInstance() as unknown as { ce?: boolean } | null)?.ce);
const forwardedAttrs = computed(() => (isCustomElement ? { ...attrs, id: undefined } : attrs));

/* #applySize / #applyOrientation（willUpdate）：非法值回落官方默认。 */
const size = computed(() => (isSliderSize(props.size) ? props.size : "extra-small"));
const orientation = computed(() => (isSliderOrientation(props.orientation) ? props.orientation : "horizontal"));
const labelled = computed(() => props.labelled || props.showValue);
const vertical = computed(() => orientation.value === "vertical");

/* SupportsDirectionality 懒版（观测器交 VueUse）：--rtl 类镜像轨道圆角；
 * 命中与键盘方向 nouislider 按文档 dir 自处理。 */
const RTL_LOCALES =
  /^(ar|ckb|dv|he|iw|fa|nqo|ps|sd|ug|ur|yi|.*[-_](Adlm|Arab|Hebr|Nkoo|Rohg|Thaa))(?!.*[-_](Latn|Cyrl)($|-|_))($|-|_)/i;

function currentDir(): "ltr" | "rtl" {
  const dir = (document.body?.dir || document.documentElement?.dir)?.toLowerCase() || "auto";
  if (dir === "rtl") return "rtl";
  if (dir === "ltr") return "ltr";
  return navigator.language && RTL_LOCALES.test(navigator.language) ? "rtl" : "ltr";
}

const direction = ref(currentDir());
const syncDirection = (): void => {
  direction.value = currentDir();
};
useMutationObserver(document.documentElement, syncDirection, { attributeFilter: ["dir"] });
useMutationObserver(document.body, syncDirection, { attributeFilter: ["dir"] });
useEventListener(window, "languagechange", syncDirection);

/* ============ thumb 状态镜像（官方 SliderThumbElement 的 dirty/touched 语义） ============ */
interface ThumbState {
  value: number | null;
  dirty: boolean;
  touched: boolean;
}

function makeThumb(value: number | undefined): ThumbState {
  return { value: value ?? null, dirty: false, touched: false };
}

/* #handleSlotChange 的 modelValue 映射：数组 → 双 thumb（上限 2，官方截断）。 */
function thumbsFromModel(model: number | number[]): ThumbState[] {
  if (Array.isArray(model)) {
    return [makeThumb(model[0]), makeThumb(model[1])].slice(0, 2);
  }
  return [makeThumb(model)];
}

const thumbs = ref<ThumbState[]>(thumbsFromModel(props.modelValue));
const lowerThumb = computed<ThumbState | null>(() => thumbs.value[0] ?? null);
const upperThumb = computed<ThumbState | null>(() => thumbs.value[1] ?? null);
const isRange = computed(() => thumbs.value.length > 1);

function syncThumbsFromModel(model: number | number[]): void {
  const next = thumbsFromModel(model);
  if (next.length === thumbs.value.length) {
    thumbs.value.forEach((thumb, i) => {
      thumb.value = next[i].value;
    });
  } else {
    thumbs.value = next;
  }
}

function modelFromThumbs(): number | number[] {
  if (isRange.value) return [thumbs.value[0].value!, thumbs.value[1].value!];
  return thumbs.value[0].value!;
}

/* ============ 比例几何（官方 #pointFromValue 折进 ratio，位置由 SCSS calc 推导） ============ */
const root = ref<HTMLElement | null>(null); /* .kima-slider = 官方 :host */
const target = ref<HTMLElement | null>(null); /* nouislider .noUi-target */
const firstHandle = ref<HTMLElement | null>(null);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(firstHandle, () => props.radius, { writeTo: root });

/* 刻度重叠隐藏要像素 span：nouislider 不管刻度，这里量 target 宽度（响应式）。 */
const bounding = useElementBounding(target);
const axisSpan = computed(() => (vertical.value ? bounding.height.value : bounding.width.value));

/* #pointFromValue 逐行折进比例：pos = r × (W − t)。 */
function ratioOf(value: number): number {
  return (value - props.min) / (props.max - props.min);
}

/* 留白两段的 CSS 变量：单 thumb 一个 ratio，双 thumb 上下两个（与旧版轨道同源）。 */
const ratioStyle = computed<Record<string, string>>(() => {
  const lower = lowerThumb.value;
  if (!lower) return {};
  const lowerValue = lower.value ?? props.min;
  const upper = upperThumb.value;
  const style: Record<string, string> = {};
  if (upper) {
    style["--_slider-ratio-l"] = `${ratioOf(lowerValue)}`;
    style["--_slider-ratio-u"] = `${ratioOf(upper.value ?? lowerValue)}`;
  } else {
    style["--_slider-ratio"] = `${ratioOf(lowerValue)}`;
  }
  return style;
});

/* #updateTicks / #updateTickOverlap 逐行 → 派生。 */
const ticks = computed(() => {
  const values: number[] = [];
  if (props.discrete && props.step > 1) {
    for (let i = props.min; i <= props.max; i += props.step) values.push(i);
  } else {
    values.push(props.min);
    if (props.min < 0 && props.max > 0) values.push(0);
    values.push(props.max);
  }

  const lowerValue = lowerThumb.value?.value ?? props.min;
  const upper = upperThumb.value;
  const upperValue = upper?.value ?? lowerValue;
  const thumb = 16; /* 拇指包裹宽 = width token + padding×2，SCSS 同源 */
  const span = axisSpan.value - thumb;

  return values.map((value) => {
    const tickRatio = ratioOf(value);
    return {
      value,
      active: upper ? value > lowerValue && value < upperValue : value < lowerValue,
      hidden:
        axisSpan.value > 0 &&
        thumbs.value.some(
          (t) => t.value != null && Math.abs(tickRatio - ratioOf(t.value!)) * span < thumb / 2,
        ),
    };
  });
});

/* 官方 #labelText：气泡文本 = displayWith(值) ?? 值字符串。 */
function labelText(value: number | null): string {
  const format = props.displayWith;
  if (typeof format === "function") return format(value!);
  return value?.toString() ?? "";
}

/* ============ nouislider 生命周期 ============ */
let slider: ReturnType<typeof nouislider.create> | null = null;
let defaultValue: number | number[] | null = null;
let ownerForm: HTMLFormElement | null = null;
/* 父级推值与内部拖拽的回环抑制。 */
let suppressSet = false;

function handleElements(): HTMLElement[] {
  return [...target.value!.querySelectorAll<HTMLElement>(".noUi-handle")];
}

/* handle 内注入焦点环与气泡（官方 thumb 的 focus-ring / label 结构）。 */
function decorateHandles(): void {
  handleElements().forEach((handle, i) => {
    if (i === 0) firstHandle.value = handle;
    handle.innerHTML =
      '<span class="kima-slider-ring" aria-hidden="true"></span>' +
      '<span class="kima-slider-label" aria-hidden="true"></span>';
    handle.setAttribute("aria-label", props.label || "");
  });
  syncLabels();
}

function syncLabels(): void {
  handleElements().forEach((handle, i) => {
    const label = handle.querySelector<HTMLElement>(".kima-slider-label");
    if (label) label.textContent = labelText(thumbs.value[i]?.value ?? null);
  });
}

function currentValues(): number[] {
  return thumbs.value.map((thumb) => thumb.value ?? props.min);
}

function createSlider(): void {
  slider?.destroy();
  slider = nouislider.create(target.value!, {
    start: currentValues(),
    connect: true,
    /* nouislider 的 range = 值域 [min, max]；handle 个数由 start 长度决定。 */
    range: { min: props.min, max: props.max },
    step: props.step > 0 ? props.step : undefined,
    orientation: vertical.value ? "vertical" : "horizontal",
    /* 官方 PageUp/PageDown：step>1 一页一步，否则十步。 */
    keyboardPageMultiplier: props.step > 1 ? 1 : 10,
    /* 官方 tap 行为：点轨道取最近拇指（双拇指按中点二分语义等价）。 */
    behaviour: "tap",
  });

  slider.on("slide", (values) => {
    const list = ([] as number[]).concat(values as number | number[]);
    list.forEach((value, i) => {
      if (!thumbs.value[i]) return;
      thumbs.value[i].value = value;
      thumbs.value[i].dirty = true; /* markAsDirty */
      thumbs.value[i].touched = true; /* markAsTouched */
    });
    suppressSet = true;
    emit("update:modelValue", modelFromThumbs());
    emit("input", modelFromThumbs());
    suppressSet = false;
    syncLabels();
  });

  slider.on("change", () => {
    emit("change", modelFromThumbs());
    syncLabels();
  });

  slider.on("update", () => {
    syncLabels();
  });

  decorateHandles();
  if (props.disabled) slider.disable();
}

/* 值镜像同步：nouislider 是位置权威，thumbs 是语义权威（dirty/touched/气泡/刻度）。 */
function pushToSlider(values: number[]): void {
  if (!slider) return;
  suppressSet = true;
  slider.set(values, false);
  suppressSet = false;
  syncLabels();
}

watch(
  () => props.modelValue,
  (model) => {
    const previousLength = thumbs.value.length;
    syncThumbsFromModel(model);
    if (thumbs.value.length !== previousLength) {
      createSlider();
      return;
    }
    pushToSlider(currentValues());
  },
);

/* 轴向/步长/值域/双拇指切换 → 重建 nouislider（start/range/step/orientation 都是创建期选项）。 */
watch([orientation, () => props.step, () => props.min, () => props.max, isRange], () => {
  createSlider();
});

watch(
  () => props.disabled,
  (disabled) => {
    if (!slider) return;
    if (disabled) slider.disable();
    else slider.enable();
  },
);

/* formResetCallback 逐行：恢复默认值 + pristine/untouched + 回发 v-model。 */
function handleFormReset(): void {
  syncThumbsFromModel(defaultValue!);
  thumbs.value.forEach((thumb) => {
    thumb.dirty = false;
    thumb.touched = false;
  });
  pushToSlider(currentValues());
  emit("update:modelValue", modelFromThumbs());
}

/* 官方 #valueFromPoint 的 tap 折回：nouislider tap 落原始比例，M3E 官方落折叠值
 * （thumbRatio 折叠 + 步进取整），click 后事后校正到官方值。 */
let tapRecord: { x: number; y: number; values: number[] } | null = null;

useEventListener(target, "pointerdown", (e: PointerEvent) => {
  tapRecord = slider ? { x: e.clientX, y: e.clientY, values: [...(slider.get() as number[])] } : null;
});

useEventListener(target, "click", (e: MouseEvent) => {
  if (!slider || props.disabled || !tapRecord) return;
  const record = tapRecord;
  tapRecord = null;

  const verticalNow = vertical.value;
  const rect = root.value!.getBoundingClientRect();
  const pos = verticalNow || direction.value === "rtl"
    ? (verticalNow ? rect.bottom : rect.right) - (verticalNow ? e.clientY : e.clientX)
    : (verticalNow ? e.clientY : e.clientX) - (verticalNow ? rect.top : rect.left);
  const len = verticalNow ? rect.height : rect.width;
  const size = verticalNow ? root.value!.clientHeight : root.value!.clientWidth;
  const thumb = 16;
  const step = props.step > 0 ? props.step : 1;
  const numSteps = Math.floor((props.max - props.min) / step);
  const thumbRatio = size ? thumb / size : 0;
  const percentage = (pos / len - thumbRatio / 2) / (1 - thumbRatio || 1);
  const fixedPercentage = Math.round(percentage * numSteps) / numSteps;
  const impreciseValue = fixedPercentage * (props.max - props.min) + props.min;
  const folded = Math.round(impreciseValue / step) * step;

  /* tap 动了哪个 handle（双拇指最近拇指语义）就折回哪个。 */
  const now = ([] as number[]).concat(slider.get() as number | number[]);
  const index = now.findIndex((value, i) => value !== record.values[i]);
  if (index < 0) return;
  const clamped = Math.min(props.max, Math.max(props.min, folded));
  if (Math.abs(now[index] - clamped) < 1e-6) return;

  now[index] = clamped;
  suppressSet = true;
  slider.set(now, false);
  suppressSet = false;
  thumbs.value[index].value = clamped;
  thumbs.value[index].dirty = true;
  thumbs.value[index].touched = true;
  emit("update:modelValue", modelFromThumbs());
  emit("input", modelFromThumbs());
  emit("change", modelFromThumbs());
  syncLabels();
});

/* ============ 拖拽自管 ============
 * nouislider 的垂直拖拽模型 min 在顶，base 翻转后与手指反向；水平拖拽量也不合官方折回。
 * capture 阶段在 target 拦截 handle 的 pointerdown（先于 nouislider 的 handle 监听），
 * 杀它的拖拽，值由指针直算：官方 #valueFromPoint 折回 + 步进取整 + 双拇指夹取域。 */
function axisFromPoint(clientX: number, clientY: number): { pos: number; len: number; size: number } | null {
  const el = root.value;
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  const verticalNow = vertical.value;
  const rtl = direction.value === "rtl";
  const len = verticalNow ? rect.height : rect.width;
  const size = verticalNow ? el.clientHeight : el.clientWidth;
  const pos = verticalNow || rtl
    ? (verticalNow ? rect.bottom - clientY : rect.right - clientX)
    : (verticalNow ? clientY - rect.top : clientX - rect.left);
  return { pos, len, size };
}

/* 官方 #valueFromPoint 逐行：thumbRatio 折叠 + 步进取整。 */
function foldedValue(pos: number, len: number, size: number): number {
  const step = props.step > 0 ? props.step : 1;
  const numSteps = Math.floor((props.max - props.min) / step);
  const thumb = 16;
  const thumbRatio = size ? thumb / size : 0;
  const percentage = (pos / len - thumbRatio / 2) / (1 - thumbRatio || 1);
  const fixedPercentage = Math.round(percentage * numSteps) / numSteps;
  return Math.round((fixedPercentage * (props.max - props.min) + props.min) / step) * step;
}

/* 双拇指夹取域：上拇指受下拇指限、下拇指受上拇指限（官方 #handlePointerMove 同）。 */
function boundsFor(index: number): { min: number; max: number } {
  const values = thumbs.value.map((t) => t.value ?? props.min);
  const min = index === 1 ? Math.max(props.min, values[0]) : props.min;
  const max = index === 0 && thumbs.value.length > 1 ? Math.min(props.max, values[1]) : props.max;
  return { min, max };
}

useEventListener(
  target,
  "pointerdown",
  (e: PointerEvent) => {
    if (!slider || props.disabled) return;
    const handleEl = (e.target as HTMLElement).closest<HTMLElement>(".noUi-handle");
    if (!handleEl) return; /* 轨道 tap 走 nouislider tap + click 折回 */
    e.stopPropagation();

    const index = handleElements().indexOf(handleEl);
    if (index < 0) return;
    const pid = e.pointerId;
    handleEl.setPointerCapture(pid);

    const apply = (clientX: number, clientY: number): void => {
      const a = axisFromPoint(clientX, clientY);
      if (!a) return;
      const { min, max } = boundsFor(index);
      const value = Math.min(max, Math.max(min, foldedValue(a.pos, a.len, a.size)));
      const now = thumbs.value.map((t) => t.value ?? props.min);
      now[index] = value;
      suppressSet = true;
      slider!.set(now, false);
      suppressSet = false;
      thumbs.value[index].value = value;
      thumbs.value[index].dirty = true; /* markAsDirty */
      thumbs.value[index].touched = true; /* markAsTouched */
      emit("update:modelValue", modelFromThumbs());
      emit("input", modelFromThumbs());
      syncLabels();
    };

    apply(e.clientX, e.clientY);
    const move = (ev: PointerEvent): void => {
      if (ev.pointerId === pid) apply(ev.clientX, ev.clientY);
    };
    const up = (ev: PointerEvent): void => {
      if (ev.pointerId !== pid) return;
      handleEl.removeEventListener("pointermove", move);
      handleEl.removeEventListener("pointerup", up);
      handleEl.removeEventListener("pointercancel", up);
      emit("change", modelFromThumbs());
    };
    handleEl.addEventListener("pointermove", move);
    handleEl.addEventListener("pointerup", up);
    handleEl.addEventListener("pointercancel", up);
  },
  { capture: true },
);

onMounted(() => {
  createSlider();
  defaultValue = props.modelValue;
  ownerForm = root.value?.closest("form") ?? null;
  ownerForm?.addEventListener("reset", handleFormReset);
});

onBeforeUnmount(() => {
  slider?.destroy();
  ownerForm?.removeEventListener("reset", handleFormReset);
});
</script>

<template>
  <div
    ref="root"
    v-bind="{ ...forwardedAttrs, ...radiusAttrs }"
    :style="[radiusStyle, ratioStyle]"
    class="kima-slider"
    :class="[
      `kima-slider--${size}`,
      {
        'kima-slider--disabled': disabled,
        'kima-slider--discrete': discrete,
        'kima-slider--labelled': labelled,
        'kima-slider--vertical': vertical,
        'kima-slider--range': isRange,
        'kima-slider--rtl': direction === 'rtl',
      },
    ]"
  >
    <div ref="target" class="kima-slider__target"></div>

    <!-- 留白两段（官方 track-inactive.start/end）：handle 覆盖区自然露出页面底色成留白槽。 -->
    <div class="kima-slider__holes" aria-hidden="true">
      <div class="kima-slider__hole-start"></div>
      <div class="kima-slider__hole-active"></div>
      <div class="kima-slider__hole-end"></div>
    </div>

    <!-- 刻度（官方 .ticks）：thumb 盖住的隐藏由 computed 判定。 -->
    <div class="kima-slider__ticks" aria-hidden="true">
      <div
        v-for="(tick, index) in ticks"
        :key="index"
        class="kima-slider__tick"
        :class="[tick.active ? 'active' : 'inactive', { hidden: tick.hidden }]"
        :style="{ '--_tick-ratio': ratioOf(tick.value) }"
      ></div>
    </div>

    <!-- 表单值（官方 thumb 的 formAssociated setFormValue；type=hidden 不参与校验）。 -->
    <div v-if="name !== undefined && !disabled" hidden aria-hidden="true">
      <input v-for="(thumb, index) in thumbs" :key="index" type="hidden" :name="name" :value="thumb.value ?? ''" />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "sass:map";
@use "../styles/mixins" as *;

/* ============ M3E SliderElement / SliderThumbElement / FocusRingElement 造型 ============
 * nouislider DOM 映射见头注释；:host → .kima-slider；nouislider 节点用 :deep。 */

/* ---- :host（181-190）+ 尺寸档 ---- */
.kima-slider {
  display: inline-block;
  vertical-align: middle;
  position: relative;
  min-inline-size: var(--kima-slider-min-width, 200px);
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0);
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
  line-height: 0;
  /* 拇指包裹宽（4+6×2）：留白两段与刻度的 span 同源。 */
  --kima-slider-thumb-size: calc(var(--kima-slider-thumb-width, 4px) + calc(var(--kima-slider-thumb-padding, 6px) * 2));
  @include kima-radius-vars;
}
.kima-slider[hidden] {
  display: none;
}
.kima-slider:not(.kima-slider--disabled) {
  cursor: pointer;
}

/* 五档编译值：root 根高 / track 轨道高 / corner 轨道圆角。 */
$slider-metrics: (
  "extra-small": (root: 44px, track: 16px, corner: 8px),
  "small": (root: 44px, track: 24px, corner: 8px),
  "medium": (root: 52px, track: 40px, corner: 12px),
  "large": (root: 68px, track: 56px, corner: 16px),
  "extra-large": (root: 108px, track: 96px, corner: 28px),
);
$slider-shape-groups: (
  "small": ("extra-small", "small"),
  "medium": ("medium",),
  "large": ("large",),
  "extra-large": ("extra-large",),
);

@function kima-slider-is-selector($sizes) {
  $sel: "";
  @each $size in $sizes {
    $sel: $sel + if($sel == "", "", ", ") + ".kima-slider--#{$size}";
  }
  @return $sel;
}

@each $token, $sizes in $slider-shape-groups {
  $first: nth($sizes, 1);
  $is: kima-slider-is-selector($sizes);
  /* Sass 自定义属性只认花括号插值，函数与变量都不求值。 */
  $cfg: map.get($slider-metrics, $first);
  $root-h: map.get($cfg, "root");
  $track-h: map.get($cfg, "track");

  .kima-slider:is(#{$is}) {
    height: var(--kima-slider-#{$token}-height, #{$root-h});
    --_track-h: #{$track-h};
  }
}

/* 垂直各档：宽 = 根高 token（extra-small 共用 small 组）。 */
@each $size, $metrics in $slider-metrics {
  $track-h: map.get($metrics, "track");
  $root-h: map.get($metrics, "root");

  .kima-slider--#{$size} {
    --_track-h: #{$track-h};
  }
  .kima-slider.kima-slider--vertical.kima-slider--#{$size} {
    width: var(--kima-slider-#{if($size == "extra-small", "small", $size)}-height, #{$root-h});
  }
}
.kima-slider.kima-slider--vertical {
  min-inline-size: auto;
  /* 显式高度：min-block-size 不给子元素百分比当基准（auto 链全塌成 0）。 */
  height: var(--kima-slider-min-width, 200px);
}

/* 轨道圆角（ltr / rtl 镜像）：官方 ShapeToken.corner.*Start/End 展开值。 */
@each $token, $sizes in $slider-shape-groups {
  $corner: map.get(map.get($slider-metrics, nth($sizes, 1)), "corner");
  $is: kima-slider-is-selector($sizes);

  .kima-slider:not(.kima-slider--rtl):is(#{$is}) {
    --_slider-active-track-shape: #{$corner} 0 0 #{$corner};
    --_slider-inactive-track-start-shape: #{$corner} 0 0 #{$corner};
    --_slider-inactive-track-end-shape: 0 #{$corner} #{$corner} 0;
  }
  .kima-slider.kima-slider--rtl:is(#{$is}) {
    --_slider-active-track-shape: 0 #{$corner} #{$corner} 0;
    --_slider-inactive-track-start-shape: 0 #{$corner} #{$corner} 0;
    --_slider-inactive-track-end-shape: #{$corner} 0 0 #{$corner};
  }
  /* 垂直圆角 = 对称角值组合。 */
  .kima-slider.kima-slider--vertical:is(#{$is}) {
    --_slider-active-track-shape: 0 0 #{$corner} #{$corner};
    --_slider-inactive-track-start-shape: 0 0 #{$corner} #{$corner};
    --_slider-inactive-track-end-shape: #{$corner} #{$corner} 0 0;
  }
}

/* ---- nouislider 骨架定位 ----
 * nouislider 模型：origin 是满宽/满高层 + translate(-(100−v)%) 定位，handle 钉在 origin 边缘；
 * connect 用 translate + scale 内联驱动（这里只取颜色不取几何）。
 * handle 中心锚点 C(v) = v% × 轴长 − 8：留白两段、活动段、刻度全部对齐这个锚点。 */
.kima-slider__target {
  position: relative;
  width: 100%;
  height: 100%;
}
.kima-slider :deep(.noUi-base) {
  position: relative;
  width: 100%;
  height: 100%;
}
/* 垂直 min 在顶（nouislider），M3E min 在底：base 翻转，handle 内容再翻回来保持文字正立。 */
.kima-slider--vertical :deep(.noUi-base) {
  transform: scaleY(-1);
}
/* handle 位移补偿：nouislider 的 thumb 中心 = v%×W−8，M3E 官方 bar 中心 = r×span+8，
 * 差 16(1−r) 随值变化；lower/upper 各自的 ratio 变量补回去，两者逐位重合。 */
.kima-slider :deep(.noUi-handle-lower) {
  transform: translateX(calc((1 - var(--_slider-ratio-l, var(--_slider-ratio, 0))) * var(--kima-slider-thumb-size, 16px)));
}
.kima-slider :deep(.noUi-handle-upper) {
  transform: translateX(calc((1 - var(--_slider-ratio-u, 1)) * var(--kima-slider-thumb-size, 16px)));
}
.kima-slider--vertical :deep(.noUi-handle-lower) {
  /* base 已翻转：scaleY(-1) 会反 translateY 符号，故取正 r，净局部位移 -16r。 */
  transform: scaleY(-1) translateY(calc(var(--_slider-ratio-l, var(--_slider-ratio, 0)) * var(--kima-slider-thumb-size, 16px)));
}
.kima-slider--vertical :deep(.noUi-handle-upper) {
  transform: scaleY(-1) translateY(calc(var(--_slider-ratio-u, 1) * var(--kima-slider-thumb-size, 16px)));
}
.kima-slider :deep(.noUi-connects) {
  position: absolute;
  inset: 0;
}
/* 活动段几何交自建 hole-active（锚点对齐 nouislider），connect 只留元素不画。 */
.kima-slider :deep(.noUi-connect) {
  position: absolute;
  inset: 0;
  background-color: transparent;
}

/* ---- handle = 官方 thumb：16px 包裹 + 4px 竖条 + 48px 命中区 ---- */
.kima-slider :deep(.noUi-origin) {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  right: 0;
}
.kima-slider :deep(.noUi-handle) {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 0;
  width: calc(var(--kima-slider-thumb-width, 4px) + calc(var(--kima-slider-thumb-padding, 6px) * 2));
  outline: none;
  border-radius: var(--kima-radius-resolved, var(--kima-slider-thumb-shape, var(--kima-radius-full)));
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0);
  -webkit-user-select: none;
  user-select: none;
}
.kima-slider--vertical :deep(.noUi-handle) {
  /* nouislider 垂直：origin 局部顶缘 = v%（translate +v%），base 翻转后视觉 min 在底；
   * handle 钉 origin 顶缘、满宽，横条由 ::before 画。 */
  top: 0;
  bottom: auto;
  right: auto;
  left: 0;
  width: 100%;
  height: calc(var(--kima-slider-thumb-width, 4px) + calc(var(--kima-slider-thumb-padding, 6px) * 2));
}
/* 竖条 handle（横）/ 横条 handle（垂直）。 */
.kima-slider :deep(.noUi-handle)::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  translate: -50% 0;
  width: var(--kima-slider-thumb-width, 4px);
  border-radius: inherit;
  background-color: var(--kima-slider-thumb-color, var(--kima-primary));
  transition: width var(--kima-slider-motion-short2, 100ms) var(--kima-ease-standard);
}
.kima-slider--vertical :deep(.noUi-handle)::before {
  top: 50%;
  bottom: auto;
  left: 0;
  right: 0;
  translate: 0 -50%;
  width: auto;
  height: var(--kima-slider-thumb-width, 4px);
  transition: height var(--kima-slider-motion-short2, 100ms) var(--kima-ease-standard);
}
/* 按压/聚焦/拖动态 → 2px（官方 164-166）。 */
.kima-slider :deep(.noUi-handle:active)::before,
.kima-slider :deep(.noUi-handle:focus-visible)::before,
.kima-slider--dragging :deep(.noUi-handle::before) {
  width: var(--kima-slider-thumb-pressed-width, 2px);
}
.kima-slider--vertical :deep(.noUi-handle:active)::before,
.kima-slider--vertical :deep(.noUi-handle:focus-visible)::before {
  width: auto;
  height: var(--kima-slider-thumb-pressed-width, 2px);
}
.kima-slider--disabled :deep(.noUi-handle::before) {
  opacity: var(--kima-slider-thumb-disabled-opacity, 38%);
  background-color: var(--kima-slider-thumb-disabled-color, var(--kima-on-surface));
}
/* 48px 命中区（官方 .touch）。 */
.kima-slider :deep(.noUi-handle)::after {
  content: "";
  position: absolute;
  inset: -16px;
}

/* ---- 焦点环（FocusRingElement 原语 + grow-shrink 动画） ---- */
.kima-slider :deep(.kima-slider-ring) {
  position: absolute;
  top: calc(0px - var(--kima-slider-focus-ring-thickness, 3px));
  bottom: calc(0px - var(--kima-slider-focus-ring-thickness, 3px));
  left: var(--kima-slider-focus-ring-thickness, 3px);
  right: var(--kima-slider-focus-ring-thickness, 3px);
  pointer-events: none;
  border-radius: inherit;
  corner-shape: inherit;
}
.kima-slider :deep(.noUi-handle:focus-visible .kima-slider-ring) {
  outline: var(--kima-slider-focus-ring-thickness, 3px) solid var(--kima-slider-focus-ring-color, var(--kima-primary));
  outline-offset: var(--kima-slider-focus-ring-outward-offset, 2px);
  animation: kima-slider-ring-grow-shrink var(--kima-slider-focus-ring-duration, 500ms);
}
@keyframes kima-slider-ring-grow-shrink {
  50% {
    outline-width: calc(var(--kima-slider-focus-ring-thickness, 3px) * var(--kima-slider-focus-ring-growth-factor, 2));
  }
}
@media (prefers-reduced-motion) {
  .kima-slider :deep(.noUi-handle:focus-visible .kima-slider-ring) {
    animation: none;
  }
}

/* ---- 数值气泡（官方 .label）：悬停 / 按下 / 键盘聚焦可见 ---- */
.kima-slider :deep(.kima-slider-label) {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  visibility: var(--_slider-label-visibility, hidden);
  opacity: var(--_slider-label-opacity, 0);
  transform: var(--_slider-label-transform, scale(0));
  transition:
    opacity var(--kima-slider-motion-short3, 150ms) var(--kima-ease-standard),
    transform var(--kima-slider-motion-short3, 150ms) var(--kima-ease-standard),
    visibility var(--kima-slider-motion-short3, 150ms) var(--kima-ease-standard) allow-discrete;
  width: var(--kima-slider-label-width, 48px);
  height: var(--kima-slider-label-height, 44px);
  top: calc(0px - var(--kima-slider-label-height, 44px) - var(--kima-slider-label-margin, 4px));
  left: calc(0px - var(--kima-slider-thumb-width, 4px) - calc(var(--kima-slider-thumb-padding, 6px) * 2));
  border-radius: var(--kima-slider-label-shape, var(--kima-radius-full));
  background-color: var(--kima-slider-label-container-color, var(--kima-inverse-surface, var(--kima-primary)));
  color: var(--kima-slider-label-color, var(--kima-inverse-on-surface, var(--kima-on-primary)));
  font-size: var(--kima-slider-label-font-size, 12px);
  font-weight: var(--kima-slider-label-font-weight, 500);
  line-height: var(--kima-slider-label-line-height, 16px);
  letter-spacing: var(--kima-slider-label-tracking, 0.5px);
}
@starting-style {
  .kima-slider :deep(.kima-slider-label) {
    opacity: 0;
    transform: scale(0);
  }
}
.kima-slider--labelled:hover :deep(.kima-slider-label),
.kima-slider--labelled:has(.noUi-handle:active) :deep(.kima-slider-label),
.kima-slider--labelled:has(.noUi-handle:focus-visible) :deep(.kima-slider-label) {
  --_slider-label-visibility: visible;
  --_slider-label-opacity: 1;
  --_slider-label-transform: scale(1);
}
/* 垂直：气泡挂 handle 左侧。 */
.kima-slider--vertical :deep(.kima-slider-label) {
  top: calc(50% - calc(var(--kima-slider-label-height, 44px) / 2));
  left: calc(0px - var(--kima-slider-label-width, 48px) - var(--kima-slider-label-margin, 4px));
}

/* ---- 留白两段（官方 track-inactive）：ratio × span 推导 ---- */
.kima-slider__holes {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.kima-slider__hole-start,
.kima-slider__hole-active,
.kima-slider__hole-end {
  position: absolute;
  background-color: var(--kima-slider-inactive-track-color, var(--kima-secondary-container));
}
.kima-slider--disabled .kima-slider__hole-start,
.kima-slider--disabled .kima-slider__hole-end {
  background-color: color-mix(
    in srgb,
    var(--kima-slider-disabled-inactive-track-color, var(--kima-on-surface))
      var(--kima-slider-disabled-inactive-track-opacity, 12%),
    transparent
  );
}
/* 水平：轨道高居中；几何 = 官方 M3E 公式 pos = r × span（span = W − 拇指宽）。
 * 留白首段 [0, posL]、活动段 [posL, posU]、留白尾段 [posU, W]；
 * 单 thumb 活动段由 hole-start 改画活动色（nouislider 单 thumb 不产 connect）。 */
.kima-slider__hole-start,
.kima-slider__hole-active,
.kima-slider__hole-end {
  top: 50%;
  translate: 0 -50%;
  height: var(--_track-h);
}
.kima-slider__hole-start {
  left: 0;
  width: calc(var(--_slider-ratio-l, var(--_slider-ratio, 0)) * (100% - var(--kima-slider-thumb-size, 16px)));
  border-radius: var(--_slider-inactive-track-start-shape);
}
.kima-slider__hole-active {
  inset-inline-start: calc(var(--_slider-ratio-l, var(--_slider-ratio, 0)) * (100% - var(--kima-slider-thumb-size, 16px)));
  width: calc(
    (var(--_slider-ratio-u, var(--_slider-ratio, 0)) - var(--_slider-ratio-l, var(--_slider-ratio, 0))) *
      (100% - var(--kima-slider-thumb-size, 16px))
  );
  background-color: var(--kima-slider-active-track-color, var(--kima-primary));
}
.kima-slider__hole-end {
  inset-inline-start: calc(
    var(--_slider-ratio-u, var(--_slider-ratio, 0)) * (100% - var(--kima-slider-thumb-size, 16px)) +
      var(--kima-slider-thumb-size, 16px)
  );
  width: calc((1 - var(--_slider-ratio-u, var(--_slider-ratio, 0))) * (100% - var(--kima-slider-thumb-size, 16px)));
  border-radius: var(--_slider-inactive-track-end-shape);
}
.kima-slider:not(.kima-slider--range) .kima-slider__hole-start {
  background-color: var(--kima-slider-active-track-color, var(--kima-primary));
  border-radius: var(--_slider-active-track-shape);
}
.kima-slider--disabled:not(.kima-slider--range) .kima-slider__hole-start {
  background-color: color-mix(
    in srgb,
    var(--kima-slider-disabled-active-track-color, var(--kima-on-surface))
      var(--kima-slider-disabled-active-track-opacity, 38%),
    transparent
  );
}
/* 垂直：自底向上，同一组 span 公式。 */
.kima-slider--vertical .kima-slider__hole-start,
.kima-slider--vertical .kima-slider__hole-active,
.kima-slider--vertical .kima-slider__hole-end {
  top: auto;
  height: auto;
  left: 50%;
  translate: -50% 0;
  width: var(--_track-h);
}
.kima-slider--vertical .kima-slider__hole-start {
  bottom: 0;
  height: calc(var(--_slider-ratio-l, var(--_slider-ratio, 0)) * (100% - var(--kima-slider-thumb-size, 16px)));
}
.kima-slider--vertical .kima-slider__hole-active {
  bottom: calc(var(--_slider-ratio-l, var(--_slider-ratio, 0)) * (100% - var(--kima-slider-thumb-size, 16px)));
  height: calc(
    (var(--_slider-ratio-u, var(--_slider-ratio, 0)) - var(--_slider-ratio-l, var(--_slider-ratio, 0))) *
      (100% - var(--kima-slider-thumb-size, 16px))
  );
  background-color: var(--kima-slider-active-track-color, var(--kima-primary));
}
.kima-slider--vertical .kima-slider__hole-end {
  inset-inline-start: 50%;
  translate: -50% 0;
  bottom: calc(
    var(--_slider-ratio-u, var(--_slider-ratio, 0)) * (100% - var(--kima-slider-thumb-size, 16px)) +
      var(--kima-slider-thumb-size, 16px)
  );
  height: calc((1 - var(--_slider-ratio-u, var(--_slider-ratio, 0))) * (100% - var(--kima-slider-thumb-size, 16px)));
}

/* ---- 刻度（官方 .ticks / .tick）---- */
.kima-slider__ticks {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.kima-slider__tick {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  /* 官方刻度公式：6px + r × span，中心 = r × span + 8 = handle bar 中心。 */
  inset-inline-start: calc(
    var(--kima-slider-tick-size, 4px) + calc(var(--kima-slider-tick-size, 4px) / 2) +
      var(--_tick-ratio, 0) * (100% - var(--kima-slider-thumb-size, 16px))
  );
  width: var(--kima-slider-tick-size, 4px);
  height: var(--kima-slider-tick-size, 4px);
  border-radius: var(--kima-slider-tick-shape, var(--kima-radius-full));
}
.kima-slider__tick.hidden {
  visibility: hidden;
}
.kima-slider__tick.inactive {
  background-color: var(--kima-slider-tick-inactive-color, var(--kima-on-secondary-container));
}
.kima-slider__tick.active {
  background-color: var(--kima-slider-tick-active-color, var(--kima-on-primary));
}
.kima-slider--disabled .kima-slider__tick.inactive {
  background-color: var(--kima-slider-disabled-tick-inactive-color, var(--kima-on-surface));
}
.kima-slider--disabled .kima-slider__tick.active {
  background-color: var(--kima-slider-disabled-tick-active-color, var(--kima-inverse-on-surface));
}
.kima-slider:not(.kima-slider--discrete) .kima-slider__tick.active {
  display: none;
}
/* 垂直刻度：自底向上，官方公式 6px + r × span；水平居中到轨道列（根 44 宽、轨道 16 居中）。 */
.kima-slider--vertical .kima-slider__tick {
  top: auto;
  translate: none;
  inset-inline-start: calc(50% - var(--kima-slider-tick-size, 4px) / 2);
  bottom: calc(
    var(--kima-slider-tick-size, 4px) + calc(var(--kima-slider-tick-size, 4px) / 2) +
      var(--_tick-ratio, 0) * (100% - var(--kima-slider-thumb-size, 16px))
  );
}

/* ---- 强制对比色（官方 430-462）---- */
@media (forced-colors: active) {
  .kima-slider__hole-start,
  .kima-slider__hole-end {
    background-color: unset;
    border: 1px solid CanvasText;
    box-sizing: border-box;
  }
  .kima-slider :deep(.noUi-connect) {
    background-color: CanvasText;
  }
  .kima-slider__tick.inactive {
    background-color: CanvasText;
  }
  .kima-slider__tick.active {
    background-color: Canvas;
  }
  .kima-slider--disabled .kima-slider__hole-start,
  .kima-slider--disabled .kima-slider__hole-end {
    border-color: GrayText;
  }
  .kima-slider--disabled :deep(.noUi-connect) {
    background-color: GrayText;
  }
  .kima-slider--disabled .kima-slider__tick.inactive {
    background-color: GrayText;
  }
  .kima-slider--disabled .kima-slider__tick.active {
    background-color: Canvas;
  }
  .kima-slider :deep(.kima-slider-label) {
    forced-color-adjust: none;
    background-color: CanvasText;
    color: Canvas;
  }
  .kima-slider :deep(.noUi-handle::before) {
    background-color: CanvasText;
  }
}
@media (prefers-reduced-motion) {
  .kima-slider :deep(.kima-slider-label) {
    transition: none;
  }
}
</style>