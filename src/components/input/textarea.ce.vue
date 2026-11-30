<!-- 多行输入：即时输入与输入法提交，错误/说明、清除、自动高度及原生表单重置。 -->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import KimaIcon from "../core/icon.ce.vue";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { useContentMotion } from "../../utils/content-motion.js";
import { collapseTransition, presenceTransition } from "../../utils/motion.js";
import { useInputAttrs, useInputState } from "../../utils/input-state.js";
import { useRipple } from "../../utils/ripple.js";
defineOptions({ inheritAttrs: false });
const props = defineProps({
  modelValue: { type: String, default: "" },
  label: String,
  name: String,
  disabled: Boolean,
  readonly: Boolean,
  required: Boolean,
  placeholder: String,
  rows: { type: Number, default: 4 },
  minlength: Number,
  maxlength: Number,
  showCount: Boolean,
  error: { type: String, default: "" },
  hint: { type: String, default: "" },
  clearable: Boolean,
  autoResize: Boolean,
  resize: { type: String, default: "vertical" },
});
const emit = defineEmits(["update:modelValue", "change"]);
const root = ref(null);
const input = ref(null);
const id = `kima-textarea-${useId()}`;
let composing = false;
const { attrs, controlAttrs } = useInputAttrs();
const { local, update } = useInputState(props, emit, root, (v) => v ?? "", (value) => {
  composing = false;
  if (input.value) input.value.value = value;
  nextTick(resizeInput);
});
useRipple(root);
const resizeMode = computed(() => props.autoResize ? "none" : ["none", "vertical", "horizontal", "both"].includes(props.resize) ? props.resize : "vertical");
const canClear = computed(() => props.clearable && !!local.value && !props.readonly);
const describedBy = computed(() => [props.error ? `${id}-error` : props.hint ? `${id}-hint` : "", controlAttrs.value["aria-describedby"]].filter(Boolean).join(" ") || undefined);
function resizeInput() {
  const element = input.value;
  if (!element) return;
  element.style.height = "";
  if (!props.autoResize) return;
  // Layout is synchronous with typing, never animated. Respect the native rows minimum.
  const minimum = element.clientHeight;
  const style = element.ownerDocument.defaultView.getComputedStyle(element);
  const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
  element.style.height = `${Math.max(minimum, element.scrollHeight) + border}px`;
}
watch([local, () => props.rows, () => props.autoResize], () => nextTick(resizeInput), { immediate: true, flush: "post" });
let sizeObserver;
onMounted(() => {
  const Observer = input.value.ownerDocument.defaultView.ResizeObserver;
  if (!Observer) return;
  let width = input.value.getBoundingClientRect().width;
  sizeObserver = new Observer(() => {
    const nextWidth = input.value?.getBoundingClientRect().width;
    if (nextWidth == null || Math.abs(nextWidth - width) < 0.5) return;
    width = nextWidth;
    resizeInput();
  });
  sizeObserver.observe(input.value);
});
onBeforeUnmount(() => sizeObserver?.disconnect());
function onInput(event) {
  if (!composing && !event.isComposing && event.target.value !== local.value) update(event.target.value, false);
  resizeInput();
}
function clearValue() {
  if (props.disabled || props.readonly || !local.value) return;
  update("");
  nextTick(() => { resizeInput(); input.value?.focus(); });
}
const messageWrap = ref(null);
useContentMotion(messageWrap, () => [props.error || props.hint, Boolean(props.error)]);
defineExpose({ focus: () => input.value?.focus() });
</script>
<template>
  <div :class="['kima-textarea', { 'kima-textarea--error': !!error }, attrs.class]" :style="attrs.style" :aria-disabled="disabled || undefined">
    <div ref="root" class="kima-textarea__surface" :aria-disabled="disabled || undefined">
      <textarea ref="input" v-bind="controlAttrs" :value="local" :aria-label="controlAttrs['aria-label'] || label" :aria-invalid="!!error || controlAttrs['aria-invalid']" :aria-describedby="describedBy" :name="name" :disabled="disabled" :readonly="readonly" :required="required" :placeholder="placeholder" :rows="rows" :minlength="minlength" :maxlength="maxlength" :style="{ resize: resizeMode }" @input.stop="onInput" @change.stop="emit('change', local)" @compositionstart="composing = true" @compositionend="composing = false; onInput($event)" />
      <Transition name="kima-fade" v-bind="presenceTransition">
        <button v-if="canClear" class="kima-textarea__clear" type="button" aria-label="清除内容" :disabled="disabled" @click="clearValue"><KimaIcon :icon="Cancel01Icon" :size="18" aria-hidden="true" /></button>
      </Transition>
    </div>
    <Transition :css="false" v-bind="{ ...collapseTransition, ...presenceTransition }">
      <div ref="messageWrap" v-show="error || hint" class="kima-textarea__message-wrap" :inert="!(error || hint)" :aria-hidden="!(error || hint) || undefined">
        <p v-if="error || hint" :id="`${id}-${error ? 'error' : 'hint'}`" :key="`${error ? 'error' : 'hint'}:${error || hint}`" class="kima-textarea__message" :class="{ 'kima-textarea__message--error': !!error }" :role="error ? 'alert' : undefined">{{ error || hint }}</p>
      </div>
    </Transition>
    <p v-if="showCount" class="kima-textarea__count">{{ local.length }}<template v-if="maxlength != null"> / {{ maxlength }}</template></p>
  </div>
</template>
<style scoped lang="scss">
@use "../../styles/mixins" as *;
.kima-textarea {
  box-sizing: border-box;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-chrome);
  font-weight: var(--kima-font-weight-semi-bold);
  &[aria-disabled="true"] { opacity: var(--kima-opacity-disabled); }
  /* 与 text-field 同构：皮肤只画框和底，内边距由内部件自己持有，单层不叠加。
   * surface 归零 → 只剩 textarea 自己的一圈留白。
   * 此前 surface 12/20 + textarea 12/20 双层叠加（视觉 24/40）是「填充太多」的来源。
   * 上下归零后首行由行盒自身的半行留白呼吸（21 行高 − 14 字身 ≈ 3.5/边），
   * 与 text-field 单行件同构；要更松只调 rows，不再堆 padding。 */
  &__surface { @include kima-field-skin; padding: 0; display: flex; align-items: stretch; }
  textarea { box-sizing: border-box;
  min-width: 0;
  min-height: var(--kima-field-height);
  /* 行高与 text-field 同值（--kima-line-height-normal = 1.5 → 21px），
   * 此前 1.6（22.4px）每行比同族高 1.4px，三行叠出 4.2px 的额外「填充」。 */
  padding: 0 var(--kima-field-padding);
  border: 0;
  outline: 0;
  border-radius: inherit;
  color: inherit;
  background: transparent;
  font: inherit;
  &::placeholder { color: var(--kima-color-on-surface-variant); }
  &:disabled { cursor: not-allowed; } @include kima-motion-colors; display: block; flex: 1 1 auto; width: 100%; line-height: 1.5; }
 &__clear  {
  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-motion-colors;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 32px;
  width: 32px;
  height: 32px;
  /* 清除钮贴首行：首行行盒中心约 14px，按钮 32 高，向上提到 margin 4 就不会压住文字。 */
  margin: var(--kima-space-1) var(--kima-space-2) 0 0;
  padding: 0;
  border: 0;
  border-radius: var(--kima-radius-full);
  color: inherit;
  background: transparent;
  cursor: pointer;

}
  &__message-wrap { display: grid; }
  &__message { margin: var(--kima-space-2) 0 0;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-small);
  &[role="alert"] { color: var(--kima-color-error); } grid-area: 1 / 1; &--error { color: var(--kima-color-error); } }
  &__count { margin: var(--kima-space-2) 0 0;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-small);
  &[role="alert"] { color: var(--kima-color-error); } text-align: end; }
  &--error &__surface { background: var(--kima-color-error-secondary); color: var(--kima-color-on-surface); box-shadow: inset 0 0 0 var(--kima-outline-width) var(--kima-color-error); &:focus-within { box-shadow: inset 0 0 0 var(--kima-outline-width-focused) var(--kima-color-error); } }
  &--error textarea::placeholder { color: var(--kima-color-on-surface-variant); }
}
</style>
