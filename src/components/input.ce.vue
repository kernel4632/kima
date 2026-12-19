<!-- 输入框：填充胶囊样式，单行/多行、前置图标、左侧控件、右侧操作、清除按钮都在一个组件里。
     单行多行共用一套 flex 布局：图标、控件、清除、操作全在普通流里，间距全靠 gap；
     字段属性只有一份绑定，清除按钮全组件只有一个。
效果：
{
  "默认": { "placeholder": "输入内容" },
  "带图标": { "placeholder": "搜索", "icon": "hugeicons:search-01", "height": 40 },
  "有内容可清除": { "modelValue": "已输入的内容", "clearable": true },
  "密码": { "type": "password", "placeholder": "密码", "icon": "hugeicons:lock-password" },
  "多行": { "multiline": true, "rows": 2, "modelValue": "固定两行高度，超出内部滚动", "placeholder": "写点什么…" },
  "自动增高": { "multiline": true, "grow": true, "rows": 2, "placeholder": "随内容自动增高" },
  "自动增高限高": { "multiline": true, "grow": true, "rows": 2, "maxHeight": 120, "placeholder": "超过高度内部滚动" },
  "聚焦高亮": { "placeholder": "聚焦时外圈高亮", "focusRing": true },
  "错误": { "modelValue": "不接受的输入", "invalid": true },
  "禁用": { "modelValue": "禁用状态", "disabled": true }
}
-->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { AnimatePresence, animate, motion } from "motion-v";
import KimaIcon from "./icon.ce.vue";

const model = defineModel<string>({ default: "" });

const props = withDefaults(defineProps<{
  /** 原生 input 类型，如 text / password / email。 */
  type?: string;
  placeholder?: string;
  /** 左侧图标名：「图标库:图标名」。 */
  icon?: string;
  /** 多行文本框。 */
  multiline?: boolean;
  /** 多行时显示的行数。 */
  rows?: number;
  /** 多行时随内容自动增高。 */
  grow?: boolean;
  /** 自动增高的最大高度（像素），0 为不限。 */
  maxHeight?: number;
  /** 单行高度（像素）。 */
  height?: number;
  /** 有内容时显示清除按钮。 */
  clearable?: boolean;
  /** 聚焦时外圈高亮。 */
  focusRing?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  /** 错误状态。 */
  invalid?: boolean;
  describedBy?: string;
  name?: string;
  maxlength?: number;
  autocomplete?: string;
}>(), {
  type: "text",
  placeholder: "",
  icon: "",
  multiline: false,
  rows: 3,
  grow: false,
  maxHeight: 0,
  height: 44,
  clearable: false,
  focusRing: false,
  disabled: false,
  readonly: false,
  invalid: false,
  describedBy: "",
  name: "",
  maxlength: 0,
  autocomplete: "",
});

const emit = defineEmits<{
  focus: [event: FocusEvent];
  blur: [event: FocusEvent];
  clear: [];
  enter: [event: KeyboardEvent];
}>();

const rootRef = ref<HTMLElement | null>(null);
const fieldRef = ref<HTMLInputElement | HTMLTextAreaElement | null>(null);
const canClear = computed(() => props.clearable && model.value.length > 0 && !props.disabled && !props.readonly);

/* 单行高度直接给；多行把行数和限高交给 CSS 变量，几何归 CSS 管。 */
const rootStyle = computed(() => (props.multiline
  ? {
      "--kima-input-rows": props.rows,
      "--kima-input-max": props.maxHeight ? `${props.maxHeight}px` : "none",
    }
  : { height: `${props.height}px` }));

/* 自动增高：field-sizing: content 让输入框高度瞬间跟内容走（min-height 按行数保底、max-height 限高），
 * 输入框始终全高、内容贴顶不滚动；外层容器用 motion-v 过渡高度并裁剪溢出，
 * 视觉上就是内容从旧高度平滑长到新高度。高度跳变是瞬间的，旧高度由 JS 记录：
 * 起点 = 上次记录的高度；若上次动画还没跑完（容器带内联高度），起点 = 当前过渡中的高度。 */
let heightAnimation: ReturnType<typeof animate> | null = null;
let prevHeight = 0;
function resizeGrow() {
  const el = fieldRef.value;
  const root = rootRef.value;
  if (!el || !root || !props.multiline || !props.grow) return;
  const from = root.style.height ? root.getBoundingClientRect().height : prevHeight;
  heightAnimation?.stop();
  root.style.height = "";
  root.style.overflow = "";
  const target = el.getBoundingClientRect().height;
  prevHeight = target;
  if (!from || Math.abs(from - target) < 0.5) return;
  root.style.overflow = "clip";
  root.style.height = `${from}px`;
  heightAnimation = animate(root, { height: `${target}px` }, {
    duration: 0.22,
    ease: [0.2, 0, 0, 1],
    onComplete: () => {
      root.style.height = "";
      root.style.overflow = "";
    },
  });
}
watch(
  () => [model.value, props.multiline, props.grow, props.rows, props.maxHeight],
  () => nextTick(resizeGrow),
  { immediate: true },
);
onBeforeUnmount(() => heightAnimation?.stop());

const clearMotion = {
  initial: { opacity: 0, scale: 0.6 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.6 },
  transition: { duration: 0.22, ease: [0.2, 0, 0, 1] },
} as const;

function onInput(event: Event) {
  model.value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
}
function onFocus(event: FocusEvent) {
  emit("focus", event);
}
function onBlur(event: FocusEvent) {
  emit("blur", event);
}
function onClear() {
  model.value = "";
  emit("clear");
  nextTick(() => fieldRef.value?.focus());
}
function onKeydown(event: KeyboardEvent) {
  // 单行回车是提交；多行回车是换行，不发 enter。
  if (event.key === "Enter" && !props.multiline) emit("enter", event);
}
function focus() {
  fieldRef.value?.focus();
}
function blur() {
  fieldRef.value?.blur();
}
defineExpose({ focus, blur });

/* 单行多行共用一份字段属性与事件，两个元素只差 rows / type / autocomplete。 */
const fieldBindings = computed(() => ({
  class: "kima-input__field",
  value: model.value,
  placeholder: props.placeholder,
  disabled: props.disabled,
  readonly: props.readonly,
  name: props.name || undefined,
  maxlength: props.maxlength || undefined,
  "aria-invalid": props.invalid || undefined,
  "aria-describedby": props.describedBy || undefined,
  onInput,
  onFocus,
  onBlur,
  onKeydown,
}));
</script>

<template>
  <div
    ref="rootRef"
    class="kima-input"
    :class="[
      multiline ? 'kima-input--multiline' : 'kima-input--single',
      {
        'kima-input--grow': grow,
        'kima-input--disabled': disabled,
        'kima-input--invalid': invalid,
        'kima-input--focus-ring': focusRing,
      },
    ]"
    :style="rootStyle"
  >
    <span class="kima-input__icon" aria-hidden="true">
      <slot name="icon">
        <KimaIcon v-if="icon" :icon="icon" :size="20" />
      </slot>
    </span>
    <span class="kima-input__leading">
      <slot name="leading" />
    </span>

    <textarea v-if="multiline" ref="fieldRef" v-bind="fieldBindings" :rows="rows" />
    <input v-else ref="fieldRef" v-bind="fieldBindings" :type="type" :autocomplete="autocomplete || undefined" />

    <div class="kima-input__fade" aria-hidden="true" />

    <span class="kima-input__end">
      <span class="kima-input__trailing">
        <slot name="trailing" />
      </span>
      <AnimatePresence>
        <motion.button
          v-if="canClear"
          key="clear"
          type="button"
          class="kima-input__clear"
          aria-label="清除"
          title="清除"
          v-bind="clearMotion"
          @click="onClear"
        >
          <KimaIcon icon="hugeicons:multiplication-sign" :size="16" />
        </motion.button>
      </AnimatePresence>
      <span class="kima-input__action">
        <slot name="action" />
      </span>
    </span>
  </div>
</template>

<style scoped>
.kima-input {
  position: relative;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border-radius: 18px;
  background: var(--kima-surface-container-high);
  color: var(--kima-on-surface);
  --accent: var(--kima-on-surface-variant);
  transition:
    background-color var(--kima-duration-standard) var(--kima-ease-standard),
    color var(--kima-duration-standard) var(--kima-ease-standard),
    box-shadow var(--kima-duration-standard) var(--kima-ease-standard),
    outline-color var(--kima-duration-fast) var(--kima-ease-standard),
    opacity var(--kima-duration-standard) var(--kima-ease-standard),
    border-radius var(--kima-duration-standard) var(--kima-ease-standard),
    padding var(--kima-duration-standard) var(--kima-ease-standard);
}

.kima-input--single {
  border-radius: 999px;
}

.kima-input--focus-ring {
  outline: 2px solid transparent;
  outline-offset: 1px;
}

/* 强调色一个变量管两处：聚焦环外圈和图标颜色，状态切换只改 --accent。 */
.kima-input--focus-ring:focus-within {
  --accent: var(--kima-primary);
  outline-color: var(--accent);
}

.kima-input--invalid {
  box-shadow: inset 0 0 0 1.5px var(--kima-error);
}

.kima-input--invalid.kima-input--focus-ring:focus-within {
  --accent: var(--kima-error);
}

.kima-input--disabled {
  opacity: 0.5;
  pointer-events: none;
}

.kima-input__field {
  flex: 1;
  min-width: 0;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 14px;
  --kima-input-line: 1.55;
  line-height: var(--kima-input-line);
  resize: none;
  appearance: none;
  transition: color var(--kima-duration-standard) var(--kima-ease-standard);
}

.kima-input--single .kima-input__field {
  height: 100%;
}

/* 多行：侧项对齐第一行——文字顶 12、行高 1.55em ≈ 22px；
 * 图标贴 line 顶，32px 控件和 16px 清除相对 line 居中。间距全靠容器 gap 8。 */
.kima-input--multiline {
  align-items: flex-start;
  --kima-input-pad: 12px;
  --kima-input-run: var(--kima-input-pad);
}

.kima-input--multiline .kima-input__field {
  padding: var(--kima-input-pad) 0;
}

/* 自动增高：高度跟内容走，min-height 按行数保底（行高 × 行数 + 上下内边距），max-height 限高。 */
.kima-input--grow .kima-input__field {
  field-sizing: content;
  min-height: calc(var(--kima-input-rows, 3) * var(--kima-input-line, 1.55) * 1em + var(--kima-input-pad, 12px) + var(--kima-input-run, 12px));
  max-height: var(--kima-input-max, none);
}

.kima-input--multiline .kima-input__icon {
  margin-top: var(--kima-input-pad);
}

.kima-input--multiline .kima-input__leading {
  margin-top: 6px;
}

.kima-input--multiline .kima-input__end {
  margin-top: 15px;
}

.kima-input__field::placeholder {
  color: var(--kima-on-surface-variant);
  opacity: 0.72;
}

.kima-input__field:disabled {
  color: var(--kima-on-surface-variant);
}

.kima-input__icon {
  flex: 0 0 auto;
  display: inline-flex;
  color: var(--accent);
  line-height: 1;
  transition: color var(--kima-duration-standard) var(--kima-ease-standard), transform var(--kima-duration-standard) var(--kima-ease-standard);
}

.kima-input__leading {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
}

.kima-input__icon:empty,
.kima-input__leading:empty,
.kima-input__trailing:empty,
.kima-input__action:empty {
  display: none;
}

/* 尾簇默认隐藏，有 trailing / 清除 / action 任一项才出现。 */
.kima-input__end {
  flex: 0 0 auto;
  display: none;
  align-items: center;
  gap: 2px;
}

.kima-input__end:has(.kima-input__clear),
.kima-input__end:has(> .kima-input__trailing:not(:empty)),
.kima-input__end:has(> .kima-input__action:not(:empty)) {
  display: inline-flex;
}

/* 多行有 action 插槽时，尾簇沉到右下成胶囊：清除和操作同处一个胶囊。 */
.kima-input--multiline:has(> .kima-input__end > .kima-input__action:not(:empty)) .kima-input__end {
  position: absolute;
  right: 6px;
  bottom: 6px;
  margin-top: 0;
  background: var(--kima-surface-container-highest);
  border-radius: 15px;
}

.kima-input__trailing {
  display: inline-flex;
  align-items: center;
}

.kima-input__action {
  display: inline-flex;
  align-items: center;
}

.kima-input__clear {
  display: inline-grid;
  place-items: center;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--kima-on-surface-variant);
  cursor: pointer;
  transition:
    background-color var(--kima-duration-fast) var(--kima-ease-standard),
    color var(--kima-duration-fast) var(--kima-ease-standard),
    transform var(--kima-duration-fast) var(--kima-ease-standard);
}

.kima-input__clear:hover {
  background: var(--kima-surface-container-highest);
  color: var(--kima-on-surface);
}

.kima-input__clear:active {
  transform: scale(0.9);
}

.kima-input__clear:focus-visible {
  outline: 2px solid var(--kima-primary);
  outline-offset: 1px;
}

.kima-input__fade {
  display: none;
  position: absolute;
  left: 2px;
  right: 2px;
  bottom: 2px;
  height: 40px;
  border-radius: 0 0 16px 16px;
  background: linear-gradient(to top, var(--kima-surface-container-high), transparent);
  pointer-events: none;
}

.kima-input--multiline:has(.kima-input__action:not(:empty)) .kima-input__fade {
  display: block;
}

.kima-input--multiline:has(.kima-input__action:not(:empty)) {
  --kima-input-run: 40px;
}

.kima-input--multiline:has(.kima-input__action:not(:empty)) .kima-input__field {
  padding-bottom: var(--kima-input-run);
}

@media (prefers-reduced-motion: reduce) {
  .kima-input,
  .kima-input__field,
  .kima-input__icon,
  .kima-input__clear {
    transition: none;
  }
}
</style>