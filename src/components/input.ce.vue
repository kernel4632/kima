<!-- 输入框：填充胶囊样式，单行/多行、前置图标、左侧控件、右侧操作、清除按钮、AI 写入光环都在一个组件里。
效果：
{
  "默认": { "placeholder": "输入内容" },
  "带图标": { "placeholder": "搜索", "icon": "search", "height": 40 },
  "有内容可清除": { "modelValue": "已输入的内容" },
  "密码": { "type": "password", "placeholder": "密码", "icon": "lock" },
  "多行": { "multiline": true, "rows": 3, "placeholder": "写点什么…" },
  "自动增高": { "multiline": true, "grow": true, "rows": 2, "placeholder": "随内容增高" },
  "错误": { "modelValue": "不接受的输入", "invalid": true },
  "禁用": { "modelValue": "禁用状态", "disabled": true },
  "AI 写入": { "aiBusy": true, "placeholder": "AI 正在写入…" }
}
-->
<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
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
  aiBusy: { type: Boolean, default: false },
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
const ringRadius = computed(() => `${(props.multiline ? 18 : props.height / 2) + 3}px`);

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

/* 多行自动增高：最少 rows 行，超过 maxHeight 后内部滚动。 */
function resize() {
  const el = fieldRef.value;
  if (!el || !props.multiline || !props.grow || typeof window === "undefined") return;
  el.style.height = "auto";
  const line = parseFloat(getComputedStyle(el).lineHeight) || 21;
  const least = Math.round(props.rows * line + 24);
  const full = Math.max(el.scrollHeight, least);
  const capped = props.maxHeight ? Math.min(full, props.maxHeight) : full;
  el.style.height = `${capped}px`;
  el.style.overflowY = full > capped ? "auto" : "hidden";
}
watch(() => [value.value, props.multiline, props.grow, props.rows, props.maxHeight], () => nextTick(resize), { immediate: true });

/* AI 写入光环：出现时淡入，结束后延迟 320ms 卸载，淡出才自然。 */
const ring = ref(false);
const ringOn = ref(false);
let ringTimer = 0;
let ringFrame = 0;
watch(() => props.aiBusy, (busy) => {
  if (typeof window === "undefined") return;
  cancelAnimationFrame(ringFrame);
  clearTimeout(ringTimer);
  if (busy) {
    ring.value = true;
    ringFrame = requestAnimationFrame(() => {
      ringFrame = requestAnimationFrame(() => { ringOn.value = true; });
    });
    return;
  }
  ringOn.value = false;
  ringTimer = setTimeout(() => { ring.value = false; }, 320);
}, { immediate: true });
onBeforeUnmount(() => {
  if (typeof window === "undefined") return;
  cancelAnimationFrame(ringFrame);
  clearTimeout(ringTimer);
});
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
    <div
      v-if="ring"
      class="kima-input__ring"
      :class="{ 'kima-input__ring--on': ringOn }"
      :style="{ borderRadius: ringRadius }"
      aria-hidden="true"
    />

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
      <button v-if="canClear" type="button" class="kima-input__clear" aria-label="清除" title="清除" @click="onClear">
        <KimaIcon :icon="Cancel01Icon" :size="16" />
      </button>
    </span>

    <template v-if="multiline">
      <div class="kima-input__fade" aria-hidden="true" />
      <div class="kima-input__run">
        <span v-if="canClear" class="kima-input__run-cell kima-input__run-cell--first">
          <button type="button" class="kima-input__clear" aria-label="清除" title="清除" @click="onClear">
            <KimaIcon :icon="Cancel01Icon" :size="16" />
          </button>
        </span>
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
  transition: outline-color var(--kima-duration-fast) ease;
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

.kima-input__field::placeholder {
  color: var(--kima-on-surface-variant);
  opacity: 0.72;
}

.kima-input__field:disabled {
  color: var(--kima-on-surface-variant);
}

.kima-input--invalid {
  box-shadow: inset 0 0 0 1.5px var(--kima-error);
}

.kima-input__icon {
  flex: 0 0 auto;
  display: inline-flex;
  color: var(--kima-on-surface-variant);
  line-height: 1;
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
  transition: background var(--kima-duration-fast) ease, transform var(--kima-duration-fast) var(--kima-ease-standard);
}

.kima-input__clear:hover {
  background: var(--kima-surface-container-highest);
}

.kima-input__clear:active {
  transform: scale(0.94);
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

.kima-input__ring {
  position: absolute;
  inset: -3px;
  background-image: linear-gradient(
    120deg,
    var(--kima-primary-container),
    var(--kima-tertiary-container),
    var(--kima-primary),
    var(--kima-secondary-container),
    var(--kima-primary-container)
  );
  background-size: 300% 300%;
  animation: kima-input-drift 3s ease-in-out infinite;
  opacity: 0;
  transition: opacity 300ms ease;
  pointer-events: none;
  z-index: 0;
}

.kima-input__ring--on {
  opacity: 1;
}

@keyframes kima-input-drift {
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}

@media (prefers-reduced-motion: reduce) {
  .kima-input__ring {
    animation: none;
  }
  .kima-input__clear {
    transition: none;
  }
}
</style>
