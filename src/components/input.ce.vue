<!-- 输入框：填充胶囊样式，单行/多行、前置图标、左侧控件、右侧操作、清除按钮都在一个组件里。
效果：
{
  "默认": { "placeholder": "输入内容" },
  "带图标": { "placeholder": "搜索", "icon": "search", "height": 40 },
  "有内容可清除": { "modelValue": "已输入的内容" },
  "密码": { "type": "password", "placeholder": "密码", "icon": "lock" },
  "多行": { "multiline": true, "rows": 3, "placeholder": "写点什么…" },
  "自动增高": { "multiline": true, "grow": true, "rows": 2, "placeholder": "随内容增高" },
  "错误": { "modelValue": "不接受的输入", "invalid": true },
  "禁用": { "modelValue": "禁用状态", "disabled": true }
}
-->
<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { AnimatePresence, motion } from "motion-v";
import {
  Calendar03Icon,
  CallIcon,
  Cancel01Icon,
  EyeIcon,
  Link01Icon,
  LockIcon,
  Mail01Icon,
  Search01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { KimaIcon } from "../utils/icon.js";

const ICONS = {
  search: Search01Icon,
  close: Cancel01Icon,
  mail: Mail01Icon,
  lock: LockIcon,
  user: UserIcon,
  link: Link01Icon,
  phone: CallIcon,
  calendar: Calendar03Icon,
  eye: EyeIcon,
};

const props = defineProps({
  modelValue: { type: [String, Number], default: "" },
  type: { type: String, default: "text" },
  placeholder: { type: String, default: "" },
  icon: { type: String, default: "" },
  multiline: { type: Boolean, default: false },
  rows: { type: Number, default: 3 },
  grow: { type: Boolean, default: false },
  maxHeight: { type: Number, default: 0 },
  height: { type: Number, default: 44 },
  clearable: { type: Boolean, default: true },
  disabled: { type: Boolean, default: false },
  readonly: { type: Boolean, default: false },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: "" },
  name: { type: String, default: "" },
  maxlength: { type: Number, default: 0 },
  autocomplete: { type: String, default: "" },
});

const emit = defineEmits(["update:modelValue", "focus", "blur", "clear", "enter"]);

const fieldRef = ref(null);
const toText = (v) => (v === undefined || v === null ? "" : String(v));
// 受控/非受控兼容：绑定 v-model 时跟随外部值；没绑定时组件自己记住输入，直接可用。
const value = ref(toText(props.modelValue));
watch(() => props.modelValue, (next) => { value.value = toText(next); });
const filled = computed(() => value.value.length > 0);
const iconData = computed(() => ICONS[props.icon] || null);
const canClear = computed(() => props.clearable && filled.value && !props.disabled && !props.readonly);

const rootStyle = computed(() => (props.multiline ? {} : { height: `${props.height}px` }));

const clearMotion = {
  initial: { opacity: 0, scale: 0.6 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.6 },
  transition: { duration: 0.16, ease: [0.2, 0, 0, 1] },
};

function onInput(event) {
  value.value = event.target.value;
  emit("update:modelValue", value.value);
}
function onClear() {
  value.value = "";
  emit("update:modelValue", "");
  emit("clear");
  nextTick(() => fieldRef.value?.focus?.());
}
function onKeydown(event) {
  if (event.key === "Enter") emit("enter", event);
}
function focus() {
  fieldRef.value?.focus?.();
}
function blur() {
  fieldRef.value?.blur?.();
}
defineExpose({ focus, blur });

/* 多行自动增高：最少 rows 行，超过 maxHeight 后内部滚动；高度变化走 CSS 过渡。 */
let growLock = null;
function releaseGrowLock(el) {
  if (!growLock) return;
  el.removeEventListener("scroll", growLock);
  growLock = null;
}
function resize() {
  const el = fieldRef.value;
  if (!el || !props.multiline || !props.grow || typeof window === "undefined") return;
  // 记录当前实际渲染高度（可能正处在过渡中途），作为新的过渡起点。
  const before = el.getBoundingClientRect().height;
  // 先量出新高度：临时设为 auto 读取内容高度。
  el.style.height = "auto";
  const line = parseFloat(getComputedStyle(el).lineHeight) || 21;
  const least = Math.round(props.rows * line + 24);
  const full = Math.max(el.scrollHeight, least);
  const capped = props.maxHeight ? Math.min(full, props.maxHeight) : full;
  if (Math.abs(before - capped) < 0.5) {
    el.style.height = `${capped}px`;
    el.style.overflowY = full > capped ? "auto" : "hidden";
    return;
  }
  // 恢复当前高度并强制重排，这样新高度与旧高度之间才有可过渡的起点。
  el.style.height = `${before}px`;
  void el.offsetHeight;
  el.style.height = `${capped}px`;
  el.style.overflowY = full > capped ? "auto" : "hidden";
  // 增高过程中内容比旧高度多，浏览器会为了显示光标临时把内容往上滚；锁住滚动位置，等长高完再放开。
  if (capped > before) {
    releaseGrowLock(el);
    growLock = () => { if (el.scrollTop !== 0) el.scrollTop = 0; };
    el.addEventListener("scroll", growLock, { passive: true });
    el.scrollTop = 0;
    const unlock = () => releaseGrowLock(el);
    el.addEventListener("transitionend", unlock, { once: true });
    setTimeout(unlock, 400);
  }
}
watch(() => [value.value, props.multiline, props.grow, props.rows, props.maxHeight], () => nextTick(resize), { immediate: true });
onBeforeUnmount(() => { if (fieldRef.value) releaseGrowLock(fieldRef.value); });
</script>

<template>
  <div
    class="kima-input"
    :class="[
      multiline ? 'kima-input--multiline' : 'kima-input--single',
      {
        'kima-input--disabled': disabled,
        'kima-input--invalid': invalid,
      },
    ]"
    :style="rootStyle"
  >
    <span class="kima-input__icon" aria-hidden="true">
      <slot name="icon">
        <KimaIcon v-if="iconData" :icon="iconData" :size="20" />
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
          <KimaIcon :icon="Cancel01Icon" :size="16" />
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
              <KimaIcon :icon="Cancel01Icon" :size="16" />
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

.kima-input:focus-within {
  outline: 2px solid var(--kima-primary);
  outline-offset: 1px;
}

.kima-input--invalid {
  box-shadow: inset 0 0 0 1.5px var(--kima-error);
}

.kima-input--invalid:focus-within {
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
}

.kima-input__field--grow {
  transition: height var(--kima-duration-standard) var(--kima-ease-standard), color var(--kima-duration-standard) var(--kima-ease-standard);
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

.kima-input:focus-within .kima-input__icon {
  color: var(--kima-primary);
}

.kima-input--invalid:focus-within .kima-input__icon {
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
