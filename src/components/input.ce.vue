<!-- 输入框：填充胶囊样式，单行/多行、前置图标、左侧控件、右侧操作、清除按钮都在一个组件里。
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
const value = computed(() => model.value ?? "");
const filled = computed(() => value.value.length > 0);
const canClear = computed(() => props.clearable && filled.value && !props.disabled && !props.readonly);

const rootStyle = computed(() => {
  if (!props.multiline) return { height: `${props.height}px` };
  if (!props.grow) return { "--kima-input-rows": props.rows };
  return {
    "--kima-input-rows": props.rows,
    "--kima-input-max-height": props.maxHeight ? `${props.maxHeight}px` : "none",
  };
});

/* 自动增高：内层输入框立即达到目标高度，外层容器用 motion-v 过渡高度并裁剪溢出，
 * 内容始终从顶部开始，不会被输入框滚动带跑。 */
let heightAnimation: ReturnType<typeof animate> | null = null;
function resizeGrow() {
  const el = fieldRef.value;
  const root = rootRef.value;
  if (!el || !root || !props.multiline || !props.grow || typeof window === "undefined") return;
  const from = root.getBoundingClientRect().height;
  heightAnimation?.stop();
  root.style.height = "";
  root.style.overflow = "";
  el.style.height = "auto";
  const line = parseFloat(getComputedStyle(el).lineHeight) || 21;
  const min = Math.round(props.rows * line + 24);
  const full = el.scrollHeight;
  const target = Math.max(min, props.maxHeight ? Math.min(full, props.maxHeight) : full);
  el.style.height = `${target}px`;
  el.style.overflowY = full > target ? "auto" : "hidden";
  if (Math.abs(from - target) < 0.5) return;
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
  () => [value.value, props.multiline, props.grow, props.rows, props.maxHeight],
  () => nextTick(resizeGrow),
  { immediate: true },
);
onBeforeUnmount(() => heightAnimation?.stop());

const clearMotion = {
  initial: { opacity: 0, scale: 0.6 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.6 },
  transition: { duration: 0.16, ease: [0.2, 0, 0, 1] },
} as const;

function onInput(event: Event) {
  model.value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
}
function onClear() {
  model.value = "";
  emit("clear");
  nextTick(() => fieldRef.value?.focus());
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === "Enter") emit("enter", event);
}
function focus() {
  fieldRef.value?.focus();
}
function blur() {
  fieldRef.value?.blur();
}
defineExpose({ focus, blur });
</script>

<template>
  <div
    ref="rootRef"
    class="kima-input"
    :class="[
      multiline ? 'kima-input--multiline' : 'kima-input--single',
      {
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

    <textarea
      v-if="multiline"
      ref="fieldRef"
      class="kima-input__field"
      :class="{ 'kima-input__field--grow': grow }"
      :value="value"
      :rows="rows"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :name="name || undefined"
      :maxlength="maxlength || undefined"
      :aria-invalid="invalid || undefined"
      :aria-describedby="describedBy || undefined"
      @input="onInput"
      @focus="emit('focus', $event)"
      @blur="emit('blur', $event)"
      @keydown="onKeydown"
    />
    <input
      v-else
      ref="fieldRef"
      class="kima-input__field"
      :type="type"
      :value="value"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :name="name || undefined"
      :maxlength="maxlength || undefined"
      :autocomplete="autocomplete || undefined"
      :aria-invalid="invalid || undefined"
      :aria-describedby="describedBy || undefined"
      @input="onInput"
      @focus="emit('focus', $event)"
      @blur="emit('blur', $event)"
      @keydown="onKeydown"
    />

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
    </span>

    <template v-if="multiline">
      <div class="kima-input__fade" aria-hidden="true" />
      <div class="kima-input__run">
        <AnimatePresence>
          <motion.span
            v-if="canClear"
            key="run-clear"
            class="kima-input__run-cell kima-input__run-cell--first"
            v-bind="clearMotion"
          >
            <button type="button" class="kima-input__clear" aria-label="清除" title="清除" @click="onClear">
              <KimaIcon icon="hugeicons:multiplication-sign" :size="16" />
            </button>
          </motion.span>
        </AnimatePresence>
        <span class="kima-input__run-cell kima-input__run-cell--last">
          <span class="kima-input__action">
            <slot name="action" />
          </span>
        </span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.kima-input {
  position: relative;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  border-radius: 18px;
  background: var(--kima-surface-container-high);
  color: var(--kima-on-surface);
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
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 6px 0 14px;
  border-radius: 999px;
}

.kima-input--single:has(> .kima-input__icon:not(:empty)) {
  padding-left: 12px;
}

.kima-input--single:has(> .kima-input__leading:not(:empty)) {
  padding-left: 6px;
}

.kima-input--focus-ring {
  outline: 2px solid transparent;
  outline-offset: 1px;
}

.kima-input--focus-ring:focus-within {
  outline-color: var(--kima-primary);
}

.kima-input--invalid {
  box-shadow: inset 0 0 0 1.5px var(--kima-error);
}

.kima-input--invalid.kima-input--focus-ring:focus-within {
  outline-color: var(--kima-error);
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
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 14px;
  line-height: 1.55;
  font-family: inherit;
  resize: none;
  appearance: none;
  transition: color var(--kima-duration-standard) var(--kima-ease-standard);
}

.kima-input--single .kima-input__field {
  height: 100%;
  padding: 0;
}

.kima-input--multiline .kima-input__field {
  display: block;
  width: 100%;
  padding: 12px 14px;
  overflow-y: auto;
  transition: color var(--kima-duration-standard) var(--kima-ease-standard);
}

.kima-input--multiline .kima-input__field--grow {
  min-height: calc(var(--kima-input-rows, 3) * 1.55em + 24px);
  max-height: var(--kima-input-max-height, none);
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
  color: var(--kima-on-surface-variant);
  line-height: 1;
  transition: color var(--kima-duration-standard) var(--kima-ease-standard), transform var(--kima-duration-standard) var(--kima-ease-standard);
}

.kima-input--focus-ring:focus-within .kima-input__icon {
  color: var(--kima-primary);
}

.kima-input--invalid.kima-input--focus-ring:focus-within .kima-input__icon {
  color: var(--kima-error);
}

.kima-input--single .kima-input__icon {
  margin-right: 8px;
}

.kima-input__leading {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
}

.kima-input--single .kima-input__leading {
  margin-right: 2px;
}

.kima-input__icon:empty,
.kima-input__leading:empty,
.kima-input__trailing:empty {
  display: none;
}

.kima-input--multiline .kima-input__icon {
  position: absolute;
  left: 12px;
  top: 12px;
  z-index: 1;
  pointer-events: none;
}

.kima-input--multiline .kima-input__leading {
  position: absolute;
  left: 6px;
  top: 6px;
  z-index: 1;
}

.kima-input--multiline:has(> .kima-input__icon:not(:empty)) .kima-input__leading {
  left: 36px;
}

.kima-input--multiline:has(> .kima-input__icon:not(:empty)) .kima-input__field {
  padding-left: 42px;
}

.kima-input--multiline:has(> .kima-input__leading:not(:empty)) .kima-input__field {
  padding-left: 46px;
}

.kima-input--multiline:has(> .kima-input__icon:not(:empty)):has(> .kima-input__leading:not(:empty)) .kima-input__field {
  padding-left: 74px;
}

.kima-input--multiline:has(.kima-input__clear) .kima-input__field,
.kima-input--multiline:has(> .kima-input__end > .kima-input__trailing:not(:empty)) .kima-input__field {
  padding-right: 42px;
}

.kima-input__end {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.kima-input--multiline .kima-input__end {
  position: absolute;
  right: 6px;
  top: 8px;
  z-index: 1;
}

.kima-input--multiline:has(.kima-input__action:not(:empty)) .kima-input__end {
  display: none;
}

.kima-input__trailing {
  display: inline-flex;
  align-items: center;
}

.kima-input__clear {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: 15px;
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

.kima-input__run {
  display: none;
  position: absolute;
  right: 6px;
  bottom: 6px;
  gap: 2px;
  z-index: 1;
}

.kima-input--multiline:has(.kima-input__action:not(:empty)) .kima-input__run {
  display: flex;
}

.kima-input--multiline:has(.kima-input__action:not(:empty)) .kima-input__fade {
  display: block;
}

.kima-input--multiline:has(.kima-input__action:not(:empty)) .kima-input__field {
  padding-bottom: 40px;
}

.kima-input__run-cell {
  display: inline-flex;
  overflow: hidden;
  background: var(--kima-surface-container-highest);
  transition: background-color var(--kima-duration-standard) var(--kima-ease-standard);
}

.kima-input__run-cell--first {
  border-top-left-radius: 15px;
  border-bottom-left-radius: 15px;
}

.kima-input__run-cell--last {
  border-top-right-radius: 15px;
  border-bottom-right-radius: 15px;
}

.kima-input__action {
  display: inline-flex;
  align-items: center;
}

@media (prefers-reduced-motion: reduce) {
  .kima-input,
  .kima-input__field,
  .kima-input__field--grow,
  .kima-input__icon,
  .kima-input__clear,
  .kima-input__run-cell {
    transition: none;
  }
}
</style>
