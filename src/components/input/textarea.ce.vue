<!-- 多行输入：即时输入与输入法提交，错误/说明、清除、自动高度及原生表单重置。 -->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import KimaIcon from "../core/icon.ce.vue";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { useContentMotion } from "../../utils/content-motion.js";
import { collapseTransition, presenceTransition, prefersReducedMotion } from "../../utils/motion.js";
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
  rows: { type: Number, default: 3 },
  minlength: Number,
  maxlength: Number,
  showCount: Boolean,
  error: { type: String, default: "" },
  hint: { type: String, default: "" },
  clearable: Boolean,
  // 默认随内容增高：多行输入里手动拖拽手柄是干扰项，业界（Linear / Vercel / composer）
  // 都把高度交给运行时。需要原生手柄时给 resize="vertical" 即切回手动模式。
  autoResize: { type: Boolean, default: true },
  resize: { type: String, default: "none" },
});
const emit = defineEmits(["update:modelValue", "change"]);
const root = ref(null);
const input = ref(null);
const id = `kima-textarea-${useId()}`;
let composing = false;
let resizeFrame = 0;
let sizedValue;
const { attrs, controlAttrs } = useInputAttrs();
const { local, update } = useInputState(props, emit, root, (v) => v ?? "", (value) => {
  composing = false;
  if (input.value) input.value.value = value;
  nextTick(scheduleResize);
});
useRipple(root);
// resize 是声明式开关：默认 none 走自动增高；显式给 vertical/horizontal/both
// 就交回原生手柄（自定义元素上 auto-resize="false" 表达不了，字符串属性可以）。
// autoResize 显式关掉而 resize 没指定时，退到原生 vertical 手柄——关掉自动增高
// 又没手柄，用户就再也没法调整高度了。
const shouldAutoResize = computed(() => props.autoResize && props.resize === "none");
const resizeMode = computed(() => {
  if (shouldAutoResize.value) return "none";
  if (["vertical", "horizontal", "both"].includes(props.resize)) return props.resize;
  return props.autoResize ? "none" : "vertical";
});
const canClear = computed(() => props.clearable && !!local.value && !props.readonly);
const describedBy = computed(() => [props.error ? `${id}-error` : props.hint ? `${id}-hint` : "", controlAttrs.value["aria-describedby"]].filter(Boolean).join(" ") || undefined);
// 自动增高：先归零拿回 rows 决定的下限，再把高度写成内容高（max-height 封顶、内部滚动）。
// 读一次 scrollHeight、写一次 height，由 rAF 合并，不轮询。
// 增长（打字换行）必须瞬时，否则光标永远落后半拍；收缩（清空、重置）走一段
// 高度过渡——内容在原位消失不能一帧塌陷。过渡用 WAAPI 播在 height 上，
// 不占 CSS 规则的优先级，也不影响打字路径。
function applyResize(force = false) {
  resizeFrame = 0;
  const element = input.value;
  if (!element) return;
  if (!shouldAutoResize.value) {
    element.style.height = "";
    sizedValue = undefined;
    return;
  }
  // 输入 → 本地值更新 → 父组件回写 modelValue：同一段文字会触发两轮重算。
  // 值没变就不再量第二次，否则会把刚起的收缩动画当场取消。
  if (!force && sizedValue === local.value) return;
  sizedValue = local.value;
  // 上次收缩动画还没播完时，动画值会盖住 style.height，量出来的是被拉高的高度。
  // 先取消，再按真实内容量一次。
  element.getAnimations().forEach((animation) => animation.cancel());
  const before = element.getBoundingClientRect().height;
  element.style.height = "auto";
  const minimum = element.clientHeight;
  // 宿主把它藏在 display:none 里时量不到内容；保持现状，等 ResizeObserver 在现身时重算。
  if (!minimum && !element.scrollHeight) {
    element.style.height = before ? `${before}px` : "";
    return;
  }
  const next = Math.max(minimum, element.scrollHeight);
  element.style.height = `${next}px`;
  const view = element.ownerDocument.defaultView;
  if (!view || Math.abs(before - next) <= 8) return;
  if (prefersReducedMotion(element)) return;
  // 只有收缩走过渡：内容在原地消失，不能一帧塌陷。增长必须瞬时，光标才跟得上。
  if (before < next) return;
  element.animate(
    [{ height: `${before}px` }, { height: `${next}px` }],
    { duration: 150, easing: "cubic-bezier(0.2, 0, 0, 1)" },
  );
}
function scheduleResize(force = false) {
  const element = input.value;
  // 手动模式不碰用户拖出来的高度；只有切回自动模式时才由 watch 清掉行内高。
  if (!element || !shouldAutoResize.value) return;
  const view = element.ownerDocument.defaultView;
  if (!view?.requestAnimationFrame) {
    applyResize(force);
    return;
  }
  if (resizeFrame) view.cancelAnimationFrame(resizeFrame);
  resizeFrame = view.requestAnimationFrame(() => applyResize(force));
}
// 外部赋值、rows / autoResize 切换后重算；输入路径自己调度，避免同帧算两次。
watch([() => props.rows, () => props.autoResize, () => props.resize], () => nextTick(() => applyResize(true)));
watch(() => props.modelValue, () => nextTick(applyResize), { immediate: true, flush: "post" });
let sizeObserver;
onMounted(() => {
  applyResize(true);
  const Observer = input.value.ownerDocument.defaultView.ResizeObserver;
  if (!Observer) return;
  let width = input.value.getBoundingClientRect().width;
  sizeObserver = new Observer(() => {
    const nextWidth = input.value?.getBoundingClientRect().width;
    if (nextWidth == null || Math.abs(nextWidth - width) < 0.5) return;
    width = nextWidth;
    scheduleResize(true);
  });
  sizeObserver.observe(input.value);
});
onBeforeUnmount(() => {
  sizeObserver?.disconnect();
  const view = input.value?.ownerDocument.defaultView;
  if (resizeFrame) view?.cancelAnimationFrame(resizeFrame);
});
function onInput(event) {
  if (!composing && !event.isComposing && event.target.value !== local.value) update(event.target.value, false);
  scheduleResize();
}
function clearValue() {
  if (props.disabled || props.readonly || !local.value) return;
  update("");
  nextTick(() => { applyResize(); input.value?.focus(); });
}
const messageWrap = ref(null);
useContentMotion(messageWrap, () => [props.error || props.hint, Boolean(props.error)]);
defineExpose({ focus: () => input.value?.focus() });
</script>
<template>
  <div :class="['kima-textarea', { 'kima-textarea--error': !!error, 'kima-textarea--clearable': clearable }, attrs.class]" :style="attrs.style" :aria-disabled="disabled || undefined">
    <div ref="root" class="kima-textarea__surface" :aria-disabled="disabled || undefined">
      <textarea ref="input" class="kima-textarea__input" v-bind="controlAttrs" :value="local" :aria-label="controlAttrs['aria-label'] || label" :aria-invalid="!!error || controlAttrs['aria-invalid']" :aria-describedby="describedBy" :name="name" :disabled="disabled" :readonly="readonly" :required="required" :placeholder="placeholder" :rows="rows" :minlength="minlength" :maxlength="maxlength" :style="{ resize: resizeMode }" @input.stop="onInput" @change.stop="emit('change', local)" @compositionstart="composing = true" @compositionend="composing = false; onInput($event)" />
      <!-- 清除钮浮在首行右端：不参与文字排版宽度，按钮出现/消失不会让正文重排。 -->
      <Transition name="kima-fade" v-bind="presenceTransition">
        <button v-if="canClear" class="kima-textarea__clear" type="button" aria-label="清除内容" :disabled="disabled" @click="clearValue"><KimaIcon :icon="Cancel01Icon" :size="18" aria-hidden="true" /></button>
      </Transition>
    </div>
    <div class="kima-textarea__footer">
      <Transition :css="false" v-bind="{ ...collapseTransition, ...presenceTransition }">
        <div ref="messageWrap" v-show="error || hint" class="kima-textarea__message-wrap" :inert="!(error || hint)" :aria-hidden="!(error || hint) || undefined">
          <p v-if="error || hint" :id="`${id}-${error ? 'error' : 'hint'}`" :key="`${error ? 'error' : 'hint'}:${error || hint}`" class="kima-textarea__message" :class="{ 'kima-textarea__message--error': !!error }" :role="error ? 'alert' : undefined">{{ error || hint }}</p>
        </div>
      </Transition>
      <p v-if="showCount" class="kima-textarea__count">{{ local.length }}<template v-if="maxlength != null"> / {{ maxlength }}</template></p>
    </div>
  </div>
</template>
<style scoped lang="scss">
@use "../../styles/mixins" as *;
.kima-textarea {
  /* 官方 composer 的输入上限：--grok-composer-max-input-height: 176px。
   * 超过后不再拔高，内部滚动（细圆棒滚动条由库内全局规则接管）。 */
  --kima-textarea-max-height: 176px;
  box-sizing: border-box;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-chrome);
  /* 长文是正文，用常规字重；此前强制 650 让整块字发黑发糊。 */
  font-weight: var(--kima-font-weight-regular);
  &[aria-disabled="true"] { opacity: var(--kima-opacity-disabled); }

  /* 与 text-field 同构：皮肤只画框和底，内边距由内部件自己持有，单层不叠加。
   * 上下 12 是呼吸位（不是双层叠加）：3 行 × 21 + 24 + 2 描边 = 89 高。
   * 聚焦用内描边加粗到 2px 的视觉（官方双层焦点模式），几何不变、不跳高。 */
  &__surface {
    @include kima-field-skin;
    padding: 0;
    display: flex;
    align-items: stretch;
    transition:
      background-color var(--kima-duration-effects) var(--kima-curve-standard),
      border-color var(--kima-duration-effects) var(--kima-curve-standard),
      box-shadow var(--kima-duration-effects) var(--kima-curve-standard);

    &:focus-within {
      border-color: var(--kima-color-input-border-focus);
      box-shadow: inset 0 0 0 var(--kima-outline-width) var(--kima-color-input-border-focus);
    }
  }

  /* 收缩过渡由 WAAPI 播在 height 上（见脚本 applyResize）：不进 CSS 过渡表，
   * 打字时的高度写入就不会被延迟，光标始终贴着文字。 */

  &__input {
    @include kima-motion-colors;
    box-sizing: border-box;
    display: block;
    flex: 1 1 auto;
    width: 100%;
    min-width: 0;
    /* 单行件的高度档作为下限；rows（默认 3）决定初始高度。 */
    min-height: var(--kima-field-height);
    max-height: var(--kima-textarea-max-height);
    /* 行高与 text-field 同值（--kima-line-height-normal = 1.5 → 21px）。 */
    padding: var(--kima-space-3) var(--kima-field-padding);
    border: 0;
    outline: 0;
    border-radius: inherit;
    color: inherit;
    background: transparent;
    font: inherit;
    line-height: var(--kima-line-height-normal);
    /* 自动增高时高度等于内容，不会出滚动条；封顶后才有内部滚动。
     * class 让库内细圆棒滚动条规则命中（textarea 自己就是滚动容器）。 */
    overflow-y: auto;

    &::placeholder {
      color: var(--kima-color-on-surface-variant);
      opacity: 1;
    }

    &:disabled { cursor: not-allowed; }
  }

  &__clear {
    @include kima-state-layer;
    @include kima-focus-ring;
    @include kima-motion-colors;
    position: absolute;
    top: var(--kima-space-2);
    right: var(--kima-space-2);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    border-radius: var(--kima-radius-full);
    color: var(--kima-color-on-surface-variant);
    background: transparent;
    cursor: pointer;
  }

  /* 清除钮浮在首行右端，文字提前收边让位；只在 clearable 时有这条，输入过程不变。 */
  &--clearable &__input {
    padding-right: calc(var(--kima-field-padding) + 32px);
  }

  &__message-wrap { display: grid; min-width: 0; }
  &__message {
    grid-area: 1 / 1;
    margin: var(--kima-space-2) 0 0;
    color: var(--kima-color-on-surface-variant);
    font-size: var(--kima-font-size-label-small);
    &[role="alert"] { color: var(--kima-color-error); }
    &--error { color: var(--kima-color-error); }
  }
  /* 提示与字数同排：字数贴右端，提示占剩下的宽度。两者都缺席时整排不占高。 */
  &__footer {
    display: flex;
    align-items: flex-start;
    gap: var(--kima-space-3);
    min-width: 0;

    &:empty { display: none; }
  }
  &__count {
    flex: 0 0 auto;
    margin: var(--kima-space-2) 0 0 auto;
    color: var(--kima-color-on-surface-variant);
    font-size: var(--kima-font-size-label-small);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  /* 出错：危险色薄叠底 + danger 描边；聚焦时内描边 1→2 仍不占布局。 */
  &--error &__surface {
    background: var(--kima-color-error-secondary);
    color: var(--kima-color-on-surface);
    border-color: var(--kima-color-error);
    &:focus-within {
      border-color: var(--kima-color-error);
      box-shadow: inset 0 0 0 var(--kima-outline-width) var(--kima-color-error);
    }
  }
  &--error &__input::placeholder { color: var(--kima-color-on-surface-variant); }
}
</style>
