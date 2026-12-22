<!-- 滑块：M3E Slider 全源码照抄（github.com/matraic/m3e packages/web/src/slider）。
     来源逐文件：SliderElement.ts（1286 行）/ SliderThumbElement.ts（312 行）/
     SliderSize.ts / SliderOrientation.ts / core 依赖（Directionality、ResizeController、
     FocusRingElement、Dirty/Touched/Disabled/Focusable/FormAssociated mixins）。

     翻译规则（唯一允许的改写）：
       Lit css`...` → SCSS：每行样式照抄；${DesignToken.*} → KIMA token；
       :host → .kima-slider（根元素）；:state(--x) → kima-slider--x 修饰类；
       thumb 的 :host → .kima-slider-thumb（官方 thumb 是独立 Web Component，
       KIMA 内联为主组件内的响应式值载体，value/disabled/dirty/touched/aria 全保留）；
       main 的 --kima-color-* → dev 的 --kima-*（无 color- 中缀）；
       --kima-curve-standard → --kima-ease-standard；焦点环颜色 → dev 种子主色
       （与 input 的聚焦环同源，官方 accent 蓝 alpha 处理不带入）。

     官方算法（逐行照抄，非近似）：
       #pointFromValue：pos = (size − thumbSize) × (v − min) / (max − min)
       #valueFromPoint：thumbRatio 折叠 + 步进取整（90ms 合并事件容忍关闭动画）
       #updateDimensions：单/双 thumb 两分支写 --_slider-* 像素变量（JS 量测，非 CSS 百分比）
       gb stop-indicator：圆点数 = discrete 档数或 min+max（跨零加 0）；圆点画在段盒子 radial-gradient
       上（pitch 等分、offset=拇指半宽+4px），活动段 selected 色双色
       #handlePointerDown：中点选择 activeThumb、指针捕获、步进吸附、--active 态
       键盘：Home/End/PageUp/PageDown/箭头（vertical 或 ltr 决定升序方向）

     KIMA API 适配（对官方机制的包装，不改行为）：
       modelValue：Number|null → 单 thumb；[下限, 上限] → 双 thumb（官方 slot 双 thumb 的同构）
       show-value（旧名）与 labelled（官方名）等价：悬停/聚焦显示数值气泡
       label → thumb 的 aria-label（组件不画可见标签）；name → 隐藏 input 提交表单值
       v-model 的 update:modelValue 在 input/change 官方事件点发出；beforeinput 原生可取消
       displayWith：CE 属性传进来可能是字符串（原生探针），调用前 typeof 守卫。

      属性 doc：modelValue 单/双 thumb / min・max 值域 / step 步长 / size 尺寸档 /
      orientation 轴向 / discrete 离散刻度 / labelled・showValue 数值气泡（等价）/ disabled 禁用 /
      label thumb aria-label / name 表单名 / displayWith 气泡格式化 / radius 拇指圆角 /
      marks 刻度尺档位 [{ value, label?, note?, isDefault? }]（value 任意值不绑 step，
      传了就在轨道下画档位尺）/ ruler-inset 尺子两端内缩 px（默认 8，与拇指端点对齐）/
      inner-radius 活动段靠拇指内角 px（默认 2px = gb 官方 --active-track-inner-corner-size；
      传轨道圆角值如 8 = Compose 全圆帽；0 = 直角）。
     调用示例：
       <kima-slider v-model="volume" label="音量" show-value></kima-slider>
       <kima-slider :model-value="[20, 80]" label="区间" discrete :step="10" labelled></kima-slider>
       <kima-slider orientation="vertical" size="medium" :model-value="30" label="亮度"></kima-slider>
       <kima-slider :model-value="28" :min="12" :max="44"
         :marks="[{ value: 12, label: '小' }, { value: 28, label: '默认', isDefault: true }]"></kima-slider>
     效果：
     {
       "默认": { "modelValue": 40, "label": "音量" },
       "区间双拇指": { "modelValue": [20, 80], "label": "区间" },
       "离散刻度": { "modelValue": 30, "discrete": true, "step": 10, "label": "刻度" },
       "数值气泡": { "modelValue": 60, "labelled": true, "label": "亮度" },
       "垂直": { "modelValue": 30, "orientation": "vertical", "label": "亮度" },
       "大尺寸": { "modelValue": 50, "size": "large", "label": "大滑块" },
       "负值域": { "modelValue": -20, "min": -50, "max": 50, "label": "温度" },
       "禁用": { "modelValue": 40, "disabled": true, "label": "禁用" },
       "刻度尺": { "modelValue": 28, "min": 12, "max": 44, "marks": [ { "value": 12, "label": "小" }, { "value": 28, "label": "默认", "note": "系统推荐", "isDefault": true }, { "value": 44, "label": "大" } ] },
       "内角 2px（默认）": { "modelValue": 60, "innerRadius": 2, "label": "接缝" },
       "内角 8 全圆帽": { "modelValue": 60, "innerRadius": 8, "label": "接缝" },
       "内角 0": { "modelValue": 60, "innerRadius": 0, "label": "接缝" }
     }
-->
<script lang="ts">
/* 导出给声明文件：react.ts 的 KimaSlider props 引用 SliderMark，不导出 TS4023 无法命名。 */
export interface SliderMark {
  value: number;
  label?: string;
  note?: string;
  isDefault?: boolean;
}
</script>

<script setup lang="ts">
import { computed, getCurrentInstance, markRaw, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, watch } from "vue";
import { useRadius } from "../utils/radius.ts";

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

/* ---- props 与默认值（逐属性 doc 见头注释）；SliderMark 见上方纯 script 块 ---- */
const props = withDefaults(defineProps<{
  modelValue?: number | number[];
  min?: number;
  max?: number;
  step?: number;
  size?: "extra-small" | "small" | "medium" | "large" | "extra-large";
  orientation?: "horizontal" | "vertical";
  discrete?: boolean;
  labelled?: boolean;
  showValue?: boolean;
  disabled?: boolean;
  label?: string;
  name?: string;
  displayWith?: (value: number) => string;
  radius?: string | number | null;
  marks?: SliderMark[];
  rulerInset?: number;
  innerRadius?: number | null;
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
  marks: () => [],
  rulerInset: 8,
  innerRadius: null,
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

/* SupportsDirectionality 懒版（官方 Directionality.ts 的观测器压缩成 15 行）：
 * 方向只用于 --rtl 类镜像、指针命中方向与键盘升序；dir 变化才重算，不订阅像素。 */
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
const dirObservers: MutationObserver[] = [];
if (typeof MutationObserver !== "undefined") {
  for (const node of [document.documentElement, document.body]) {
    if (!node) continue;
    const observer = new MutationObserver(syncDirection);
    observer.observe(node, { attributeFilter: ["dir"] });
    dirObservers.push(observer);
  }
}
window.addEventListener("languagechange", syncDirection);

/* ============ 官方 thumb 机制（SliderThumbElement.ts） ============
 * thumb 是独立值载体：value / dirty / touched 由 slider 写入；aria 与垂直态在模板派生。
 * el 用 markRaw 存（原生 API 不吃代理）。 */
interface ThumbState {
  value: number | null;
  dirty: boolean;
  touched: boolean;
  active: boolean;
  el: HTMLElement | null;
}

function makeThumb(value: number | undefined): ThumbState {
  return { value: value ?? null, dirty: false, touched: false, active: false, el: null };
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

/* ============ 比例几何（官方 #updateDimensions 像素变量 → SCSS calc 派生） ============
 * 官方 JS 量 root/thumb 后写五个 --_slider-* 像素变量；KIMA 只保留纯算术：
 * ratio r = (v − min) / (max − min) 写 --_slider-ratio[-l/-u]，
 * 轨道三段 / thumb / 刻度位置由 SCSS calc(r × span) 推导：
 * pos = r × (W − t) 就是官方 #pointFromValue；W − pos − t = (1 − r)(W − t)，恒等。 */
const root = ref<HTMLElement | null>(null); /* .kima-slider = 官方 :host */
/* 圆角归一到拇指（thumb 的 handle 是造型件）：测量第一个 thumb，
 * 数据写在根上让两个 thumb 共用同一个值。 */

const { radiusStyle } = useRadius(() => props.radius);

/* 轴量测（官方 #updateCachedDimensions）：RO 与 pointerdown 刷新；
 * 刻度重叠隐藏要像素 span，所以只留这一处量测。 */
const axis = ref({ start: 0, end: 0, size: 0, len: 0, thumb: 0 });
let lastThumbMoveTimestamp = 0;
let resizeObserver: ResizeObserver | null = null;
const animating = ref(false); /* 官方 --animating custom state */

function measureAxis(): typeof axis.value {
  const el = root.value;
  if (!el || !lowerThumb.value?.el) return axis.value;
  const rect = el.getBoundingClientRect();
  const verticalNow = vertical.value;
  const size = verticalNow ? el.clientHeight : el.clientWidth;
  const thumb = verticalNow ? lowerThumb.value.el.clientHeight : lowerThumb.value.el.clientWidth;
  return {
    start: verticalNow ? rect.top : rect.left,
    end: verticalNow ? rect.bottom : rect.right,
    size,
    len: verticalNow ? rect.height : rect.width,
    thumb,
  };
}

/* #pointFromValue 逐行折进比例：pos = r × (W − t)。 */
function ratioOf(value: number): number {
  return (value - props.min) / (props.max - props.min);
}

/* #updateDimensions 的 thumb 兜底链逐行：上拇指空值回落下拇指值。 */
function thumbRatioOf(thumb: ThumbState): number {
  const fallback = thumb === upperThumb.value ? lowerThumb.value?.value ?? props.min : props.min;
  return ratioOf(thumb.value ?? fallback);
}

/* #updateDimensions → 派生变量：单 thumb 一个 ratio，双 thumb 上下两个。 */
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
  style["--_tick-stops"] = `${tickStops.value}`;
  return style;
});

/* gb stop-indicator：渐变点只给离散滑杆（档数 = 步数档）；连续滑杆中间无点，
 * 端点交给 boundary-stop（gb ticks 抑制规则：步长密/any 时中间点全隐藏）。 */
const tickStops = computed(() => {
  if (!props.discrete || props.step <= 1) return 0;
  const stops = Math.floor((props.max - props.min) / props.step) + 1;
  /* gb 间距抑制：点中心间距 < 8px（stop-indicator-min-spacing）时全抑制，
   * 端点交 boundary-stop；量测没就绪（size 0）时不抑制。 */
  const travel = axis.value.size - 4;
  if (axis.value.size > 0 && travel / (stops - 1) < 8) return 0;
  return stops;
});

/* gb boundary-stop 隐藏规则：thumb 到某端时该端边界点隐藏（slider-selected）。
 * 单 thumb：start 恒隐藏（活动段恒从 0 起，gb activeStartF=0）；end 到 max 隐藏。
 * 区间：start 下拇指到 min 隐藏；end 上拇指到 max 隐藏。 */
const boundaryStartHidden = computed(
  () => !isRange.value || (lowerThumb.value?.value ?? props.min) <= props.min,
);
const boundaryEndHidden = computed(
  () => (upperThumb.value?.value ?? lowerThumb.value?.value ?? props.max) >= props.max,
);

/* 刻度尺档位：fraction 为值在值域里的比例（与轨道/拇指同坐标系）；marks 空则不渲染尺。 */
const rulerMarks = computed(() =>
  props.marks.map((mark) => ({
    ...mark,
    fraction: Math.min(1, Math.max(0, ratioOf(mark.value))),
  })),
);

/* inner-radius：传值就把内角写成像素变量；不传由 CSS 回退轨道圆角。 */
const innerRadiusStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {};
  if (props.innerRadius != null) style["--_slider-inner-r"] = `${props.innerRadius}px`;
  return style;
});

/* #updateThumbs 逐行 → 模板派生：valuemin/max 取邻拇指、valuenow 取自己（兜底链同官方）。 */
function ariaValueMin(index: number): string {
  return `${thumbs.value[index - 1]?.value ?? props.min}`;
}
function ariaValueMax(index: number): string {
  return `${thumbs.value[index + 1]?.value ?? props.max}`;
}
function ariaValueNow(index: number): string {
  return `${thumbs.value[index]?.value ?? thumbs.value[index - 1]?.value ?? props.min}`;
}

/* 官方 step=0 回落 1（#valueFromPoint 与 #handlePointerMove 共用）。 */
function effectiveStep(): number {
  return props.step === 0 ? 1 : props.step;
}

/* #valueFromPoint 逐行（含官方 `(1 - thumbRatio || 1)` 的原样优先级）。 */
function valueFromPoint(e: PointerEvent): number {
  const axisNow = axis.value;
  const pos =
    vertical.value || direction.value === "rtl"
      ? axisNow.end - (vertical.value ? e.clientY : e.clientX)
      : e.clientX - axisNow.start;

  const step = effectiveStep();
  const numSteps = Math.floor((props.max - props.min) / step);

  const thumbRatio = axisNow.size ? axisNow.thumb / axisNow.size : 0;
  const percentage = (pos / axisNow.len - thumbRatio / 2) / (1 - thumbRatio || 1);

  const fixedPercentage = Math.round(percentage * numSteps) / numSteps;
  const impreciseValue = fixedPercentage * (props.max - props.min) + props.min;
  return Math.round(impreciseValue / step) * step;
}

/* 官方 thumb.disabled 恒镜像 slider.disabled（updated() 同步），直接读 props.disabled。 */

/* prefersReducedMotion（core/shared/utils 逐行，仅交互路径调用）。 */
function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion)").matches;
}

/* 官方 e.composedPath().find(x => x instanceof M3eSliderThumbElement)。 */
function thumbStateFromEvent(e: Event): ThumbState | null {
  const el = (e.composedPath() || []).find(
    (x): x is HTMLElement => x instanceof HTMLElement && x.classList?.contains("kima-slider-thumb"),
  );
  return el ? thumbs.value.find((thumb) => thumb.el === el) ?? null : null;
}

let activeThumb: ThumbState | null = null;
const changedThumbs = new Set<ThumbState>();

/* #handlePointerDown / #handlePointerMove / #handleKeyDown 三处共用的夹取域：
 * 上拇指受下拇指限、下拇指（有上拇指时）受上拇指限；官方三段各自重复这段，抽一个出口。
 * 官方 move/keydown 的下限空值兜底写 0、pointerdown 写 props.min——默认 min=0 同值，统一为 props.min。 */
function thumbBounds(thumb: ThumbState): { min: number; max: number } {
  const upper = upperThumb.value;
  const min = thumb === upper ? Math.max(props.min, lowerThumb.value?.value ?? props.min) : props.min;
  const max = thumb === lowerThumb.value && upper ? Math.min(props.max, upper.value ?? props.max) : props.max;
  return { min, max };
}

/* #handlePointerDown 逐行。 */
function handlePointerDown(e: PointerEvent): void {
  if (e.pointerType === "mouse" && e.button > 1) return;
  if (!lowerThumb.value || props.disabled) return;

  axis.value = measureAxis();

  if (e.target instanceof HTMLElement) {
    e.target.setPointerCapture(e.pointerId);
  }

  changedThumbs.clear();
  lastThumbMoveTimestamp = e.timeStamp;

  activeThumb = thumbStateFromEvent(e);

  if (activeThumb) {
    return;
  }

  /* #handlePointerDown 选择逐行：区间外取最近拇指、区间内按中点取；
   * 禁用不可选由函数顶部的 disabled 早退覆盖（官方 thumb.disabled 恒镜像 slider.disabled）。 */
  const value = valueFromPoint(e);
  const lower = lowerThumb.value;
  const upper = upperThumb.value;
  const lowerValue = lower.value ?? props.min;

  if (!upper) {
    activeThumb = lower;
  } else {
    const upperValue = upper.value ?? lowerValue;
    const mid = (lowerValue + upperValue) / 2;
    const target = value < lowerValue ? lower : value > upperValue ? upper : value < mid ? lower : upper;
    activeThumb = target;
  }

  if (activeThumb) {
    const { min, max } = thumbBounds(activeThumb);
    changeThumb(activeThumb, Math.min(max, Math.max(min, value)), true);
    activeThumb.active = true; /* addCustomState(thumb, "--active") */
  }
}

/* #handlePointerMove 逐行：90ms 合并事件容忍关闭动画。 */
function handlePointerMove(e: PointerEvent): void {
  if (
    !(e.target instanceof HTMLElement) ||
    !e.target.hasPointerCapture(e.pointerId) ||
    !activeThumb ||
    props.disabled
  ) {
    return;
  }

  let value = valueFromPoint(e);
  const { min, max } = thumbBounds(activeThumb);

  value = Math.min(max, Math.max(min, value));
  if (value === activeThumb.value) {
    return;
  }

  let animate = effectiveStep() !== 1;

  if (animate) {
    for (const coalescedEvent of e.getCoalescedEvents()) {
      if (coalescedEvent.timeStamp - lastThumbMoveTimestamp < 90) {
        animate = false;
      }
      lastThumbMoveTimestamp = coalescedEvent.timeStamp;
    }
  }

  if (!animate) {
    if (animating.value) {
      animating.value = false; /* deleteCustomState(this, "--animating") */
      activeThumb.el!.style.transition = "";
    }
  }

  changeThumb(activeThumb, value, animate);
}

/* #handlePointerUp 逐行。 */
function handlePointerUp(e: PointerEvent): void {
  if (e.pointerType === "mouse" && e.button > 1) return;
  if (!lowerThumb.value || props.disabled) return;

  if (e.target instanceof HTMLElement) {
    e.target.releasePointerCapture(e.pointerId);
  }

  lastThumbMoveTimestamp = 0;

  if (activeThumb && !props.disabled) {
    commitThumb(activeThumb);
    activeThumb.el!.focus();
    activeThumb.active = false; /* deleteCustomState(thumb, "--active") */
  }
}

/* #handleKeyDown 逐行：垂直或 ltr 决定升序方向；space 仅吞默认。 */
function handleKeyDown(e: KeyboardEvent): void {
  activeThumb = thumbStateFromEvent(e);

  if (!activeThumb) return;

  const { min, max } = thumbBounds(activeThumb);

  const value = activeThumb.value ?? min;

  const ascending = vertical.value || direction.value === "ltr";

  /* 六键逐行压成映射：Home/End 到端点；PageUp/PageDown 步长 step>1 用 step 否则 10；
   * 箭头一步；升序方向由 vertical 或 ltr 决定，降序取负。space 仅吞默认。 */
  if (e.key === " ") {
    e.preventDefault();
    return;
  }

  const page = props.step > 1 ? props.step : 10;
  const moves: Record<string, number | "min" | "max"> = {
    Home: "min",
    End: "max",
    PageUp: ascending ? page : -page,
    PageDown: ascending ? -page : page,
    ArrowUp: ascending ? props.step : -props.step,
    ArrowRight: ascending ? props.step : -props.step,
    ArrowDown: ascending ? -props.step : props.step,
    ArrowLeft: ascending ? -props.step : props.step,
    Up: ascending ? props.step : -props.step,
    Right: ascending ? props.step : -props.step,
    Down: ascending ? -props.step : props.step,
    Left: ascending ? -props.step : props.step,
  };
  const move = moves[e.key];
  if (move === undefined) return;

  const target = move === "min" ? min : move === "max" ? max : value + move;
  changeThumb(activeThumb, Math.min(max, Math.max(min, target)));
  e.preventDefault();
}

/* #handleKeyUp 逐行：提交路径上经过的 thumb。 */
function handleKeyUp(e: KeyboardEvent): void {
  const activeThumbFromEvent = thumbStateFromEvent(e);
  if (activeThumbFromEvent) {
    commitThumb(activeThumbFromEvent);
  }
}

/* #handleThumbChange 的同步通道交给响应式：thumb.value 一变，ratio/tickCount/aria 全部自动重算。 */

/* #changeThumb 逐行：beforeinput 可取消；动画 = spring.fastEffects + --animating 态。 */
function changeThumb(thumb: ThumbState, value: number, animate = false): void {
  if (thumb.value === value) return;

  if (thumb.el!.dispatchEvent(new Event("beforeinput", { bubbles: true, cancelable: true }))) {
    if (animate && !prefersReducedMotion()) {
      animating.value = true; /* addCustomState(this, "--animating") */
      thumb.el!.addEventListener(
        "transitionend",
        () => {
          thumb.el!.style.transition = "";
          animating.value = false;
        },
        { once: true },
      );
      thumb.el!.style.transition = `${vertical.value ? "bottom" : "inset-inline-start"} 150ms cubic-bezier(0.31, 0.94, 0.34, 1)`;
    }
    changedThumbs.add(thumb);
    thumb.value = value;
    thumb.dirty = true; /* markAsDirty */
    thumb.touched = true; /* markAsTouched */
    emit("update:modelValue", modelFromThumbs());
    emit("input", modelFromThumbs());
  }
}

/* #commitThumb 逐行。 */
function commitThumb(thumb: ThumbState): void {
  if (changedThumbs.has(thumb)) {
    changedThumbs.delete(thumb);
    emit("change", modelFromThumbs());
  }
}

function modelFromThumbs(): number | number[] {
  if (isRange.value) return [thumbs.value[0].value!, thumbs.value[1].value!];
  return thumbs.value[0].value!;
}

/* gb formatValueIndicatorLabel：小数压到 ≤4 字符（73.625→73.6、0.25→0.25）；
 * 整数原样；displayWith 优先。CE 属性字符串守卫保留。 */
function formatValueLabel(value: number): string {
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

/* SliderThumbElement #labelText 逐行 + CE 属性字符串守卫。 */
function thumbLabelText(thumb: ThumbState): string {
  const format = props.displayWith;
  if (typeof format === "function") return format(thumb.value!);
  return thumb.value == null ? "" : formatValueLabel(thumb.value);
}

function setThumbEl(thumb: ThumbState, el: unknown): void {
  const node = (el as HTMLElement | null) ?? null;
  thumb.el = node ? markRaw(node) : null;
}

/* ============ 生命周期（connectedCallback / disconnectedCallback / updated） ============ */
let defaultValue: number | number[] | null = null;
let ownerForm: HTMLFormElement | null = null;

/* formResetCallback 逐行：恢复 connectedCallback 捕获的默认值 + pristine/untouched；
 * update:modelValue 的回发是 v-model 契约（防止父状态与表单脱钩）。 */
function handleFormReset(): void {
  syncThumbsFromModel(defaultValue!);
  thumbs.value.forEach((thumb) => {
    thumb.dirty = false;
    thumb.touched = false;
  });
  emit("update:modelValue", modelFromThumbs());
}

onMounted(() => {
  /* ResizeController：observe 自身 + 全部 thumb；轴量测刷新由 RO 首次回调完成。 */
  resizeObserver = new ResizeObserver(() => {
    axis.value = measureAxis();
  });
  resizeObserver.observe(root.value!);
  thumbs.value.forEach((thumb) => thumb.el && resizeObserver!.observe(thumb.el));

  defaultValue = props.modelValue;
  ownerForm = root.value?.closest("form") ?? null;
  ownerForm?.addEventListener("reset", handleFormReset);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  dirObservers.forEach((observer) => observer.disconnect());
  window.removeEventListener("languagechange", syncDirection);
  ownerForm?.removeEventListener("reset", handleFormReset);
});

/* updated() 的四个 watch（disabled 同步 / 轴向重测 / 值域重算 / modelValue 推送）压成一个：
 * aria、ratio、ticks 都是 computed，响应式自动覆盖；
 * 只剩 modelValue → thumb 镜像同步，单↔双切换（#handleSlotChange）重观察新 thumb。 */
watch(
  () => props.modelValue,
  (model) => {
    const previous = thumbs.value;
    syncThumbsFromModel(model);
    if (thumbs.value !== previous) {
      previous.forEach((thumb) => thumb.el && resizeObserver?.unobserve(thumb.el));
      nextTick(() => {
        thumbs.value.forEach((thumb) => thumb.el && resizeObserver?.observe(thumb.el));
        axis.value = measureAxis();
      });
    }
  },
);

/* SSR 也要带全套 aria：computed 在 SSR 渲染时同样求值，无需命令式兜底。 */
axis.value = measureAxis();
</script>

<template>
  <div
    ref="root"
    v-bind="forwardedAttrs"
    :style="[ratioStyle, innerRadiusStyle]"
    class="kima-slider"
    :class="[
      `kima-slider--${size}`,
      {
        'kima-slider--disabled': disabled,
        'kima-slider--discrete': discrete,
        'kima-slider--labelled': labelled,
        'kima-slider--vertical': vertical,
        'kima-slider--rtl': direction === 'rtl',
        'kima-slider--animating': animating,
        'kima-slider--ruler': !vertical && rulerMarks.length > 0,
        'kima-slider--ticks': tickStops > 1,
      },
    ]"
  >
    <!-- 官方 render() 同构：base > track 三段 + ticks + thumb。 -->
    <div
      class="base"
      :class="{ range: isRange }"
      :tabindex="!disabled ? '-1' : undefined"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
      @keydown="handleKeyDown"
      @keyup="handleKeyUp"
    >
      <div class="track" aria-hidden="true">
        <div class="track-inactive start"></div>
        <div class="track-active"></div>
        <div class="track-inactive end"></div>
        <div class="boundary-stop start" :class="{ hidden: boundaryStartHidden }"></div>
        <div class="boundary-stop end" :class="{ hidden: boundaryEndHidden }"></div>
      </div>

      <!-- 官方 thumb render() 同构：label + base(focus-ring + touch + wrapper(handle))。 -->
      <div
        v-for="(thumb, index) in thumbs"
        :key="index"
        :ref="(el) => setThumbEl(thumb, el)"
        class="kima-slider-thumb"
        :class="{
          'kima-slider-thumb--vertical': vertical,
          'kima-slider-thumb--active': thumb.active,
        }"
        role="slider"
        :tabindex="disabled ? undefined : 0"
        :aria-disabled="disabled ? 'true' : undefined"
        :aria-valuemin="ariaValueMin(index)"
        :aria-valuemax="ariaValueMax(index)"
        :aria-valuenow="ariaValueNow(index)"
        :aria-orientation="orientation"
        :aria-label="label || undefined"
        :data-dirty="thumb.dirty ? '' : undefined"
        :data-touched="thumb.touched ? '' : undefined"
        :style="[radiusStyle, { '--_thumb-ratio': thumbRatioOf(thumb) }]"
        @focusout="thumb.touched = true"
      >
        <div class="label" aria-hidden="true">{{ thumbLabelText(thumb) }}</div>
        <div class="base">
          <div class="focus-ring" aria-hidden="true">
            <div class="outline"></div>
          </div>
          <div class="touch" aria-hidden="true"></div>
          <div class="wrapper">
            <div class="handle"></div>
          </div>
        </div>
      </div>
    </div>
    <!-- 刻度尺：轨道下方档位刻线+标签+备注；#ruler 插槽每格给宿主 fraction/value 自绘。 -->
    <div
      v-if="!vertical && rulerMarks.length > 0"
      class="ruler"
      aria-hidden="true"
      :style="{ '--_ruler-inset': `${rulerInset}px` }"
    >
      <div
        v-for="(mark, index) in rulerMarks"
        :key="index"
        class="ruler-mark"
        :class="{ 'ruler-mark--default': mark.isDefault }"
        :style="{ '--_mark-fraction': mark.fraction }"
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
    <!-- 表单值（官方 thumb 的 formAssociated setFormValue；type=hidden 不参与校验）。 -->
    <div v-if="name !== undefined && !disabled" hidden aria-hidden="true">
      <input v-for="(thumb, index) in thumbs" :key="index" type="hidden" :name="name" :value="thumb.value ?? ''" />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "sass:map";

/* ============ M3E SliderElement.ts / SliderThumbElement.ts / FocusRingElement.ts 逐行照抄 ============
 * :host → .kima-slider；:state(--x) → .kima-slider--x；
 * ${DesignToken.*} → --kima-* token（_tokens.scss slider 块）；
 * 轨道形状 cssprop 的方向相关默认值按官方留 var() 回退（ltr/rtl/vertical 各自的编译值）。
 * slider 的 .base 用 > 直接子代选择器（thumb 内部还有同名 .base，不能串）。 */

/* ---- SliderElement.ts :host（181-190）---- */
.kima-slider {
  display: inline-block;
  vertical-align: middle;
  min-inline-size: 200px;
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0);
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
  line-height: 0;
}
.kima-slider[hidden] {
  display: none;
}
.kima-slider:not(.kima-slider--disabled) {
  cursor: pointer;
}

/* ---- 尺寸档（197-200 / 231-233 / 262-264 / 290-292）----
 * 官方五档的编译值排成映射循环生成，不逐档手抄：
 * root = 根高、track = 轨道高、corner = 轨道圆角（ShapeToken.corner.*Start/End 展开值）。 */
$slider-metrics: (
  "extra-small": (root: 44px, track: 16px, corner: 8px),
  "small": (root: 44px, track: 24px, corner: 8px),
  "medium": (root: 52px, track: 40px, corner: 12px),
  "large": (root: 68px, track: 56px, corner: 16px),
  "extra-large": (root: 108px, track: 96px, corner: 28px),
);
/* 形状 token 组：extra-small 与 small 官方共用 small 组 token。 */
$slider-shape-groups: (
  "small": ("extra-small", "small"),
  "medium": ("medium",),
  "large": ("large",),
  "extra-large": ("extra-large",),
);

/* :is() 选择器列表：把尺寸列表拼成 .kima-slider--a, .kima-slider--b。 */
@function kima-slider-is-selector($sizes) {
  $sel: "";
  @each $size in $sizes {
    $sel: $sel + if($sel == "", "", ", ") + ".kima-slider--#{$size}";
  }
  @return $sel;
}

@each $token, $sizes in $slider-shape-groups {
  $first: nth($sizes, 1);
  $corner: map.get($slider-metrics, $first, "corner");
  $root: map.get($slider-metrics, $first, "root");
  $is: kima-slider-is-selector($sizes);

  .kima-slider:is(#{$is}) {
    height: var(--kima-slider-#{$token}-height, $root);
  }
  /* ---- 轨道角（gb clip-path 结构）：corner=靠轨道端外角帽，inner=靠拇指内角（inner-radius prop）。 ---- */
  .kima-slider:is(#{$is}) > .base {
    --_slider-track-corner: #{$corner};
  }
}

/* ---- 轨道高（225-230 / 259-261 / 287-289 / 321-323）---- */
@each $size, $metrics in $slider-metrics {
  .kima-slider--#{$size} .track {
    height: var(--kima-slider-#{$size}-track-height, map.get($metrics, "track"));
  }
}

/* ---- 动画态（324-329）：spring.fastEffects。 ---- */
.kima-slider--animating .track-active,
.kima-slider--animating .track-inactive.start,
.kima-slider--animating .track-inactive.end {
  transition: clip-path 150ms cubic-bezier(0.31, 0.94, 0.34, 1);
}

/* ---- .base / .track / 轨道三段（330-367）---- */
.kima-slider > .base {
  contain: layout style;
  display: inline-flex;
  align-items: center;
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  outline: none;
  touch-action: none;
  /* gb 官方行程：travel = W − handle-width(4)，拇指中心 [2, W−2]，到头与轨道端齐平。
   * m3e 旧版包裹宽 16 的行程（W−16）到头会留 6px 空，gb 规格不收。 */
  --_slider-thumb-size: calc(4px + calc(6px * 2));
  --_slider-span: calc(100% - 4px);
}
.kima-slider .track {
  contain: layout style paint;
  position: relative;
  flex: 1 1 auto;
  touch-action: none;
  /* gb stop-indicator：圆点画在段盒子的 radial-gradient 背景上（抗锯齿、缩放不糊）。
   * pitch = 行程（宽 − 拇指 − 两端 4px）÷ 档数差；offset = 拇指半宽 + 4px。 */
  --_tick-dot: 4px;
  /* gb 官方：点偏移 = handle 半宽 2 + 4 = 6px；pitch = (W − 12) ÷ 档数间隔。 */
  --_stop-offset: 6px;
  --_stop-pitch: calc((100% - 12px) / max(var(--_tick-stops, 2) - 1, 1));
}
/* gb 段盒子：全宽绝对定位 + background-color + clip-path 裁段形与四角；
 * C = --_slider-track-corner（靠轨道端外角帽），I = inner-radius（靠拇指内角，不传回退 C）。 */
.kima-slider .track-inactive,
.kima-slider .track-active {
  contain: layout style paint;
  position: absolute;
  inset-inline: 0;
  height: 100%;
  touch-action: none;
}
/* gb ticks 抑制规则：连续滑杆（步长密或 any）中间不画点，端点交给 boundary-stop；
 * 离散滑杆才铺渐变点（含两端，pitch 等分）。 */
.kima-slider--ticks .track-inactive.start,
.kima-slider--ticks .track-inactive.end,
.kima-slider--ticks .track-active {
  background-image: radial-gradient(
    circle at var(--_stop-offset) center,
    var(--_dot-color) calc(var(--_tick-dot) / 2 - 0.25px),
    transparent calc(var(--_tick-dot) / 2 + 0.25px)
  );
  background-size: var(--_stop-pitch) 100%;
  background-repeat: repeat-x;
}

/* ---- 单 thumb 无 lead 段：空 clip 隐藏（m3e 旧版靠 width 0，gb 全宽盒子靠空 clip）---- */
.kima-slider > .base:not(.range) .track-inactive.start {
  clip-path: inset(0 100% 0 0);
}

/* ---- 水平 ltr 单 thumb：拇指中心 = r×span + 拇指半宽；段端裁到中心 ∓ 8px
 * （gb 官方 --_slider-gap = active-handle-leading-space 6 + handle-width/2 2 = 8），
 * 拇指浮在透明空槽上。active [0, r×span]，trail [r×span+16, W] ---- */
.kima-slider > .base:not(.range) .track-active {
  clip-path: inset(
    0 calc((1 - var(--_slider-ratio, 0)) * var(--_slider-span) + 6px) 0 0
      round var(--_slider-track-corner) var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px) var(--_slider-track-corner)
  );
}
.kima-slider > .base:not(.range) .track-inactive.end {
  clip-path: inset(
    0 0 0 calc(var(--_slider-ratio, 0) * var(--_slider-span) + 10px)
      round var(--_slider-inner-r, 2px) var(--_slider-track-corner)
        var(--_slider-track-corner) var(--_slider-inner-r, 2px)
  );
}

/* ---- 水平 ltr 双 thumb：lead [0, rl×span]，active [rl×span+thumb, ru×span+thumb]，trail [ru×span+thumb, W] ---- */
.kima-slider > .base.range .track-inactive.start {
  clip-path: inset(
    0 calc((1 - var(--_slider-ratio-l, 0)) * var(--_slider-span) + 6px) 0 0
      round var(--_slider-track-corner) var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px) var(--_slider-track-corner)
  );
}
.kima-slider > .base.range .track-active {
  clip-path: inset(
    0 calc((1 - var(--_slider-ratio-u, 1)) * var(--_slider-span) + 6px)
      0 calc(var(--_slider-ratio-l, 0) * var(--_slider-span) + 10px)
      round var(--_slider-inner-r, 2px) var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px) var(--_slider-inner-r, 2px)
  );
}
.kima-slider > .base.range .track-inactive.end {
  clip-path: inset(
    0 0 0 calc(var(--_slider-ratio-u, 1) * var(--_slider-span) + 10px)
      round var(--_slider-inner-r, 2px) var(--_slider-track-corner)
        var(--_slider-track-corner) var(--_slider-inner-r, 2px)
  );
}

/* ---- 水平 rtl 镜像（clip 左右互换、round 物理序镜像）---- */
.kima-slider.kima-slider--rtl > .base:not(.range) .track-active {
  clip-path: inset(
    0 0 0 calc((1 - var(--_slider-ratio, 0)) * var(--_slider-span) + 6px)
      round var(--_slider-inner-r, 2px) var(--_slider-track-corner)
        var(--_slider-track-corner) var(--_slider-inner-r, 2px)
  );
}
.kima-slider.kima-slider--rtl > .base:not(.range) .track-inactive.end {
  clip-path: inset(
    0 calc((1 - var(--_slider-ratio, 0)) * var(--_slider-span) - 6px) 0 0
      round var(--_slider-track-corner) var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px) var(--_slider-track-corner)
  );
}
.kima-slider.kima-slider--rtl > .base.range .track-inactive.start {
  clip-path: inset(
    0 0 0 calc((1 - var(--_slider-ratio-l, 0)) * var(--_slider-span) + 6px)
      round var(--_slider-inner-r, 2px) var(--_slider-track-corner)
        var(--_slider-track-corner) var(--_slider-inner-r, 2px)
  );
}
.kima-slider.kima-slider--rtl > .base.range .track-active {
  clip-path: inset(
    0 calc(var(--_slider-ratio-l, 0) * var(--_slider-span) + 10px)
      0 calc((1 - var(--_slider-ratio-u, 1)) * var(--_slider-span) + 6px)
      round var(--_slider-inner-r, 2px) var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px) var(--_slider-inner-r, 2px)
  );
}
.kima-slider.kima-slider--rtl > .base.range .track-inactive.end {
  clip-path: inset(
    0 calc((1 - var(--_slider-ratio-u, 1)) * var(--_slider-span) - 6px) 0 0
      round var(--_slider-track-corner) var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px) var(--_slider-track-corner)
  );
}

/* ---- 刻度尺（marks 层，CyIME SliderScaleMarks 同构）----
 * 刻线对齐拇指端点：left = inset + fraction × (100% − 2×inset)；
 * inset 默认 8 时与轨道坐标 8px + fraction × span（拇指中心）逐位恒等。 */
.kima-slider .ruler {
  position: relative;
  /* 刻线/标签/备注全 absolute，尺子自身零高：预留一档固定高（刻线 6 + 缝 2 + 标签 14 + 缝 2 + 备注 13）。 */
  height: 38px;
  margin-top: 2px;
  line-height: 1.2;
  --_slider-thumb-size: calc(4px + calc(6px * 2));
  --_slider-span: calc(100% - var(--_slider-thumb-size));
}
.kima-slider .ruler-mark {
  position: absolute;
  top: 0;
  left: calc(
    var(--_ruler-inset, 8px) +
      var(--_mark-fraction, 0) * (100% - 2 * var(--_ruler-inset, 8px))
  );
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transform: translateX(-50%);
  white-space: nowrap;
}
.kima-slider .ruler-tick {
  width: 2px;
  height: 6px;
  border-radius: 1px;
  background-color: var(
    --kima-slider-ruler-tick-color,
    var(--kima-on-surface-variant, var(--kima-on-surface))
  );
}
.kima-slider .ruler-label {
  font-size: 12px;
  font-weight: 400;
  color: var(--kima-slider-ruler-label-color, var(--kima-on-surface-variant, var(--kima-on-surface)));
}
.kima-slider .ruler-note {
  font-size: 11px;
  opacity: 0.7;
  color: var(--kima-slider-ruler-note-color, var(--kima-on-surface-variant, var(--kima-on-surface)));
}
.kima-slider .ruler-mark--default .ruler-tick {
  height: 8px;
  background-color: var(--kima-slider-ruler-default-color, var(--kima-primary));
}
.kima-slider .ruler-mark--default .ruler-label {
  font-weight: 600;
  color: var(--kima-slider-ruler-default-color, var(--kima-primary));
}
/* 备注降灰：盲审指「系统推荐紫字比滑杆本体还显眼」；默认高亮只留标签+刻线。 */
.kima-slider .ruler-mark--default .ruler-note {
  opacity: 1;
  color: var(--kima-slider-ruler-note-color, var(--kima-on-surface-variant, var(--kima-on-surface)));
}
/* 有尺时根改竖排：轨道区保持尺寸档高，尺子自占一行（垂直轴向不挂尺）。
 * 双类压过尺寸档的单类 :is() 高度规则（特异性 0-2-0 且源序在后）。 */
.kima-slider.kima-slider--ruler {
  display: inline-flex;
  flex-direction: column;
  height: auto;
}
@each $size, $metrics in $slider-metrics {
  $token: if($size == "extra-small", "small", $size);
  .kima-slider--ruler.kima-slider--#{$size} > .base {
    height: var(--kima-slider-#{$token}-height, map.get($metrics, "root"));
  }
}

/* ---- 轨道与刻度配色（387-420）---- */
.kima-slider:not(.kima-slider--disabled) .track-inactive {
  background-color: var(--kima-slider-inactive-track-color, var(--kima-secondary-container));
}
.kima-slider--disabled .track-inactive {
  background-color: color-mix(
    in srgb,
    var(--kima-slider-disabled-inactive-track-color, var(--kima-on-surface))
      var(--kima-slider-disabled-inactive-track-opacity, 12%),
    transparent
  );
}
.kima-slider:not(.kima-slider--disabled) .track-active {
  background-color: var(--kima-slider-active-track-color, var(--kima-primary));
}
.kima-slider--disabled .track-active {
  background-color: color-mix(
    in srgb,
    var(--kima-slider-disabled-active-track-color, var(--kima-on-surface))
      var(--kima-slider-disabled-active-track-opacity, 38%),
    transparent
  );
}
/* 圆点颜色随段：活动段 selected 色、未选段普通色（gb stop-indicator 双色）。 */
.kima-slider:not(.kima-slider--disabled) .track-active {
  --_dot-color: var(--kima-slider-tick-active-color, var(--kima-on-primary));
}
/* gb 禁用点色 = on-surface / inverse-on-surface 38%（跟禁用轨道同浓度）。 */
.kima-slider--disabled .track-active {
  --_dot-color: var(
    --kima-slider-disabled-tick-active-color,
    color-mix(in srgb, var(--kima-inverse-on-surface) 38%, transparent)
  );
}
.kima-slider:not(.kima-slider--disabled) .track-inactive.start,
.kima-slider:not(.kima-slider--disabled) .track-inactive.end {
  --_dot-color: var(--kima-slider-tick-inactive-color, var(--kima-on-secondary-container));
}
.kima-slider--disabled .track-inactive.start,
.kima-slider--disabled .track-inactive.end {
  --_dot-color: var(
    --kima-slider-disabled-tick-inactive-color,
    color-mix(in srgb, var(--kima-on-surface) 38%, transparent)
  );
}

/* ---- labelled：悬停/按下/键盘聚焦显示数值气泡（424-429）----
 * focus-within 会让拖完聚焦的 thumb 把气泡留在屏上（鼠标移走也不退），
 * 改 :active（拖拽中）与 :focus-visible（键盘聚焦）。 */
/* gb 触发范围：仅拇指 hover（命中带内）/按住/键盘聚焦；掠过空轨道不亮。 */
.kima-slider--labelled .kima-slider-thumb:hover,
.kima-slider--labelled:has(.kima-slider-thumb:active) > .base,
.kima-slider--labelled:has(.kima-slider-thumb:focus-visible) > .base {
  --_slider-label-visibility: visible;
  --_slider-label-opacity: 1;
  --_slider-label-transform: scale(1);
}

/* ---- 强制对比色（430-462）---- */
@media (forced-colors: active) {
  .kima-slider:not(.kima-slider--disabled) .track-inactive {
    background-color: unset;
  }
  .kima-slider:not(.kima-slider--disabled) > .base.range .track-inactive.start,
  .kima-slider:not(.kima-slider--disabled) .track-inactive.end {
    border: 1px solid CanvasText;
  }
  .kima-slider:not(.kima-slider--disabled) .track-inactive.start,
  .kima-slider:not(.kima-slider--disabled) .track-inactive.end {
    --_dot-color: CanvasText;
  }
  .kima-slider:not(.kima-slider--disabled) .track-active {
    --_dot-color: Canvas;
  }
  .kima-slider:not(.kima-slider--disabled) .track-active {
    background-color: CanvasText;
  }
  .kima-slider--disabled > .base.range .track-inactive.start,
  .kima-slider--disabled .track-inactive.end {
    border: 1px solid GrayText;
  }
  .kima-slider--disabled .track-active {
    background-color: GrayText;
  }
  .kima-slider--disabled .track-inactive.start,
  .kima-slider--disabled .track-inactive.end {
    --_dot-color: GrayText;
  }
  .kima-slider--disabled .track-active {
    --_dot-color: Canvas;
  }
}

/* ---- 垂直方向（477-636，官方在水平规则之后追加，源序即优先）----
 * 官方 vertical 段的 :host(:state(--vertical)) 带 :host 伪类，特异性压过横向
 * :host 规则；平移后横向规则是 .kima-slider <类>，vertical 必须双类起步才能
 * 保持官方的覆盖方向（vertical 覆盖横向，而不是反过来）。 */
.kima-slider.kima-slider--vertical {
  min-inline-size: auto;
  min-block-size: 200px;
  /* 根是 .base 的包含块。 */
  position: relative;
}
.kima-slider.kima-slider--vertical > .base {
  position: absolute;
  inset: 0;
  width: auto;
  height: auto;
  flex-direction: column;
}
/* 垂直各档：宽 = 根高 token、轨道宽 = 轨道高 token（extra-small 共用 small 组 token）。 */
@each $size, $metrics in $slider-metrics {
  $token: if($size == "extra-small", "small", $size);

  .kima-slider.kima-slider--vertical.kima-slider--#{$size} {
    height: auto;
    width: var(--kima-slider-#{$token}-height, map.get($metrics, "root"));
  }
  .kima-slider.kima-slider--vertical.kima-slider--#{$size} .track {
    height: auto;
    width: var(--kima-slider-#{$size}-track-height, map.get($metrics, "track"));
  }
}
/* 垂直段 clip：活动段自底向上，靠拇指侧=上角内角、靠端侧=下角外角帽（gb vertical round 序）。
 * 缝跟水平同一 gb 官方值 8px（中心∓8），横条（中心±2）浮在空槽里。 */
.kima-slider.kima-slider--vertical > .base:not(.range) .track-active {
  clip-path: inset(
    calc(100% - var(--_slider-ratio, 0) * var(--_slider-span) - 10px) 0 0 0
      round var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px) var(--_slider-track-corner)
        var(--_slider-track-corner)
  );
}
.kima-slider.kima-slider--vertical > .base:not(.range) .track-inactive.end {
  clip-path: inset(
    0 0 calc(var(--_slider-ratio, 0) * var(--_slider-span) - 6px) 0
      round var(--_slider-track-corner) var(--_slider-track-corner)
        var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px)
  );
}
.kima-slider.kima-slider--vertical > .base.range .track-inactive.start {
  clip-path: inset(
    calc(100% - var(--_slider-ratio-l, 0) * var(--_slider-span) - 10px) 0 0 0
      round var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px) var(--_slider-track-corner)
        var(--_slider-track-corner)
  );
}
.kima-slider.kima-slider--vertical > .base.range .track-active {
  clip-path: inset(
    calc(100% - var(--_slider-ratio-u, 1) * var(--_slider-span) + 6px)
      0 calc(var(--_slider-ratio-l, 0) * var(--_slider-span) + 10px) 0
      round var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px) var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px)
  );
}
.kima-slider.kima-slider--vertical > .base.range .track-inactive.end {
  clip-path: inset(
    0 0 calc(var(--_slider-ratio-u, 1) * var(--_slider-span) - 6px) 0
      round var(--_slider-track-corner) var(--_slider-track-corner)
        var(--_slider-inner-r, 2px)
        var(--_slider-inner-r, 2px)
  );
}
/* 垂直圆点：渐变轴转竖（circle at center offset、background-size 竖 pitch）。 */
.kima-slider.kima-slider--vertical.kima-slider--ticks .track-inactive.start,
.kima-slider.kima-slider--vertical.kima-slider--ticks .track-inactive.end,
.kima-slider.kima-slider--vertical.kima-slider--ticks .track-active {
  background-image: radial-gradient(
    circle at center var(--_stop-offset),
    var(--_dot-color) calc(var(--_tick-dot) / 2 - 0.25px),
    transparent calc(var(--_tick-dot) / 2 + 0.25px)
  );
  background-size: 100% var(--_stop-pitch);
}

/* ---- 边界点（gb boundary-stop）：轨道两端各一个独立点，离端 6px；
 * thumb 滑到某一端时该端隐藏（gb slider-selected 规则）。 ---- */
.kima-slider .boundary-stop {
  position: absolute;
  inset-block: 0;
  margin-block: auto;
  inline-size: 4px;
  block-size: 4px;
  border-radius: 999px;
  background-color: var(--kima-slider-tick-inactive-color, var(--kima-on-secondary-container));
  pointer-events: none;
}
.kima-slider--disabled .boundary-stop {
  background-color: var(
    --kima-slider-disabled-tick-inactive-color,
    color-mix(in srgb, var(--kima-on-surface) 38%, transparent)
  );
}
/* 点中心离端 6px（gb handle 半宽 2 + 4）：4px 点本体离端 4px。 */
.kima-slider .boundary-stop.start {
  inset-inline-start: 4px;
}
.kima-slider .boundary-stop.end {
  inset-inline-end: 4px;
}
.kima-slider .boundary-stop.hidden {
  visibility: hidden;
}
/* gb：画 ticks 时 boundary-stop 整体不渲染，离散端点由渐变点接管（防两端双点焊坨）。 */
.kima-slider--ticks .boundary-stop {
  visibility: hidden;
}
.kima-slider.kima-slider--vertical .boundary-stop {
  inset-inline: auto;
  inset-inline-start: 50%;
  translate: -50% 0;
}
.kima-slider.kima-slider--vertical .boundary-stop.start {
  inset-block: auto;
  inset-block-end: 4px;
}
.kima-slider.kima-slider--vertical .boundary-stop.end {
  inset-block: auto;
  inset-block-start: 4px;
}


/* ============ SliderThumbElement.ts（thumb :host 与内部结构） ============ */

/* :host（77-89）：绝对定位竖列，宽度由内容收缩（wrapper 4+6×2=16）。 */
.kima-slider-thumb {
  display: block;
  position: absolute;
  outline: none;
  top: 0;
  bottom: 0;
  /* 水平定位：拇指条左缘 = ratio × span（gb handle inset = travel × fraction；
   * 包裹 16 宽、条 4 居中 → 包裹左缘再退 6px）。rtl 由逻辑属性自动镜像。 */
  inset-inline-start: calc(var(--_thumb-ratio, 0) * var(--_slider-span) - 6px);
  /* 圆角归一到拇指自身；不传 radius 时就是官方全圆。
   * 归一值在根上算出（测量对象就是这个拇指），用 var 兜底读。
   * 胶囊拇指豁免 squircle：full 档保持圆弧。内部 base/touch/focus-ring 全部
   * border-radius/corner-shape: inherit，一处覆写全链生效。 */
  border-radius: 999px;
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0);
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
}
.kima-slider-thumb[hidden] {
  display: none;
}

/* thumb 内 .base（93-104）。 */
.kima-slider-thumb > .base {
  contain: layout style;
  vertical-align: middle;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: inherit;
}

/* .touch（105-111）：48px 命中区。 */
.kima-slider-thumb .touch {
  position: absolute;
  height: 48px;
  left: 0;
  right: 0;
  touch-action: none;
}

/* .wrapper（112-118）：handle 4px + padding 6×2。 */
.kima-slider-thumb .wrapper {
  display: inline-flex;
  justify-content: center;
  height: 100%;
  border-radius: inherit;
  width: calc(4px + calc(6px * 2));
}

/* ---- FocusRingElement.ts（焦点环原语，官方逐行）----
 * 定位直接取外扩厚度一圈（官方 thumb 119-124）：原语默认 inset 0 不保留，
 * 垂直方向的覆盖在文件尾部的 --vertical 块（源序在后）。 */
.kima-slider-thumb .focus-ring {
  display: block;
  position: absolute;
  top: calc(0px - 3px);
  bottom: calc(0px - 3px);
  left: 3px;
  right: 3px;
  pointer-events: none;
  border-radius: inherit;
  corner-shape: inherit;
  outline: none;
}
.kima-slider-thumb .focus-ring[hidden] {
  display: none;
}
.kima-slider-thumb .focus-ring .outline {
  contain: layout style;
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  border-radius: inherit;
  corner-shape: inherit;
  z-index: 1;
  outline-color: var(--kima-primary);
  outline-width: 3px;
  visibility: visible;
}
.kima-slider-thumb .focus-ring:not([inward]) .outline {
  outline-offset: 2px;
}
.kima-slider-thumb .focus-ring[inward] .outline {
  outline-offset: calc(0px - 3px);
}

/* .outline.visible：官方由 FocusController 驱动（键盘触发）；thumb 内等价 :focus-visible。 */
.kima-slider-thumb:focus-visible .outline {
  outline-style: solid;
}
.kima-slider-thumb:focus-visible .focus-ring:not([inward]) .outline {
  animation: kima-slider-ring-grow-shrink 500ms;
}
.kima-slider-thumb:focus-visible .focus-ring[inward] .outline {
  animation: kima-slider-ring-shrink-grow 500ms;
}
@keyframes kima-slider-ring-grow-shrink {
  50% {
    outline-width: calc(3px * 2);
  }
}
@keyframes kima-slider-ring-shrink-grow {
  50% {
    outline-offset: calc(
      0px -
        calc(3px * 2)
    );
    outline-width: calc(3px * 2);
  }
}
@media (prefers-reduced-motion) {
  .kima-slider-thumb:focus-visible .outline {
    animation: none;
  }
}
@media (forced-colors: active) {
  .kima-slider-thumb .focus-ring .outline {
    outline-color: Highlight;
  }
}

/* .label（125-151）：inverse 底气泡，label.medium 排版。 */
.kima-slider-thumb .label {
  -webkit-user-select: none;
  user-select: none;
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  visibility: var(--_slider-label-visibility, hidden);
  opacity: var(--_slider-label-opacity, 0);
  transform: var(--_slider-label-transform, scale(0));
  transition:
    opacity 150ms var(--kima-ease-standard),
    transform 150ms var(--kima-ease-standard),
    visibility 150ms var(--kima-ease-standard) allow-discrete;
  /* gb value-indicator：min 48 + 内容撑宽 nowrap、padding 12/16、离拇指 4、
   * label-large 14/20 字距 0.1。 */
  min-inline-size: var(--kima-slider-label-width, 48px);
  inline-size: max-content;
  padding-block: 12px;
  padding-inline: 16px;
  top: auto;
  inset-block-end: calc(100% + var(--kima-slider-label-margin, 4px));
  /* 水平居中于拇指：inset 百分比参照包含块（拇指 16 宽），-100% = -16 →
   * 48 宽气泡 [-16, 32] 中心 8 = 拇指中心。 */
  inset-inline-start: calc(0px - 100%);
  border-radius: 100px;
  background-color: var(--kima-slider-label-container-color, var(--kima-inverse-surface));
  color: var(--kima-slider-label-color, var(--kima-inverse-on-surface));
  font-size: var(--kima-slider-label-font-size, 14px);
  font-weight: var(--kima-slider-label-font-weight, 500);
  line-height: var(--kima-slider-label-line-height, 20px);
  letter-spacing: var(--kima-slider-label-tracking, 0.1px);
}
@starting-style {
  .kima-slider-thumb .label {
    opacity: 0;
    transform: scale(0);
  }
}

/* .handle（158-163）：4px 竖条，宽度 short2 过渡。 */
.kima-slider-thumb .handle {
  height: 100%;
  width: 4px;
  border-radius: inherit;
  transition: width 100ms var(--kima-ease-standard);
}

/* 按压/聚焦/拖动态 → 2px（164-166）。 */
.kima-slider-thumb:is(:active, :focus-visible, .kima-slider-thumb--active):not([aria-disabled="true"]) .handle {
  width: 2px;
}

/* handle 配色（167-173）。 */
.kima-slider-thumb:not([aria-disabled="true"]) .handle {
  background-color: var(--kima-slider-thumb-color, var(--kima-primary));
}
.kima-slider-thumb[aria-disabled="true"] .handle {
  opacity: var(--kima-slider-thumb-disabled-opacity, 38%);
  background-color: var(--kima-slider-thumb-disabled-color, var(--kima-on-surface));
}

@media (prefers-reduced-motion) {
  .kima-slider-thumb .label {
    transition: none;
  }
}

@media (forced-colors: active) {
  .kima-slider-thumb .label {
    forced-color-adjust: none;
    background-color: CanvasText;
    color: Canvas;
  }
  .kima-slider-thumb:not([aria-disabled="true"]) .handle {
    background-color: CanvasText;
  }
  .kima-slider-thumb[aria-disabled="true"] .handle {
    opacity: unset;
    background-color: GrayText;
  }
}

/* ---- thumb 垂直方向（203-245）---- */
.kima-slider-thumb--vertical {
  top: auto;
  /* 垂直定位：自底向上 ratio × span（横条中心 = ratio × span + 2，包裹 16 高底边退 6）。 */
  bottom: calc(var(--_thumb-ratio, 0) * var(--_slider-span) - 6px);
  inset-inline: 0;
  height: calc(4px + calc(6px * 2));
}
.kima-slider-thumb--vertical .touch {
  height: auto;
  width: 48px;
  top: 0;
  bottom: 0;
  inset-inline-start: 50%;
  translate: -50% 0;
}
.kima-slider-thumb--vertical .wrapper {
  width: 100%;
  height: 100%;
  align-items: center;
}
/* 垂直拇指横条 = handle-height 44（gb 官方竖态宽），比轨道 16 宽出一截保住滑杆感。 */
.kima-slider-thumb--vertical .handle {
  width: 100%;
  height: 4px;
  transition: height 100ms var(--kima-ease-standard);
}
.kima-slider-thumb--vertical:is(:active, :focus-visible, .kima-slider-thumb--active):not([aria-disabled="true"])
  .handle {
  width: 100%;
  height: 2px;
}
.kima-slider-thumb--vertical .focus-ring {
  top: 3px;
  bottom: 3px;
  left: calc(0px - 3px);
  right: calc(0px - 3px);
}
.kima-slider-thumb--vertical .label {
  top: calc(50% - calc(var(--kima-slider-label-height, 44px) / 2));
  inset-inline-start: calc(0px - var(--kima-slider-label-width, 48px) - var(--kima-slider-label-margin, 4px));
}
</style>