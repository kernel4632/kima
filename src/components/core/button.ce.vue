<!--
按钮：KIMA 最小交互原语。默认药丸形；内容随意组合——空按钮、纯文字、
纯图标（icon-only 方形）、图文（leading/trailing slot）都是它的形态，
不设独立的图标按钮组件（原语组合）。
调用示例：
  <kima-button variant="filled" type="submit">保存</kima-button>
  <kima-button variant="tonal" :loading="saving">继续</kima-button>
  <kima-button variant="standard" icon-only label="设置"><KimaIcon :icon="Settings01Icon" /></kima-button>
  <kima-button shape="square"><template #leading>...</template>添加</kima-button>
-->
<script setup>
import { computed, onBeforeUnmount, ref, useAttrs } from "vue";
import { useNativeSlots } from "../../utils/native-slots.js";
import { useNormalizedRadius } from "../../utils/radius.js";
import { useRipple } from "../../utils/ripple.js";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  variant: {
    type: String,
    default: "filled",
  },
  // 默认形状 round（药丸），square 为方形。
  shape: {
    type: String,
    default: "round",
  },
  // 旧属性，等价于 shape="round"。
  round: Boolean,
  disabled: Boolean,
  loading: Boolean,
  type: {
    type: String,
    default: "button",
  },
  // 可访问名：不画可见标签（最小原语不给组件配文案排版），落到 aria-label。
  label: {
    type: String,
    default: "",
  },
  // 内容只有图标时给 true：按钮收缩成方形（宽=高=尺寸档），图标居中。
  // 纯图标按钮由「button + icon-only」组合表达，不再有独立图标按钮组件。
  iconOnly: Boolean,
  // 感知圆角：数字按 40px 参考短边折算成 px（如 12 → 0.3），语义名走
  // --kima-radius-ratio-*；full = 药丸。不传时保持组件原圆角（shape 语义不变）。
  radius: {
    type: [String, Number],
    default: null,
  },
});

const attrs = useAttrs();
const root = ref(null);
const { hasNativeSlot, isCustomElement } = useNativeSlots(root);
const forwardedAttrs = computed(() => isCustomElement ? { ...attrs, id: undefined } : attrs);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(root, () => props.radius);

// 点击时整块亮一下。
useRipple(root);

/* ---- 按下不丢命中区（Issue #14）----
 * kima-press 的 scale 会等比缩小整个边框盒（40px 高按到 0.97 时上下各少 0.6px）。
 * 指针正好压在下缘那几个像素上时，pointerup 的命中测试已经落到垫底元素，
 * 浏览器于是把 click 重定向到两者的公共祖先——弹层触发钮就表现成「点了不开」。
 *
 * 按下时用浏览器原生的指针捕获把整个按压手势锁在本按钮上：pointerup 仍归本按钮，
 * click 的归属随之正确。指针一移出「未缩放的布局盒」就立刻释放捕获，交回原生语义——
 * 按下后拖出去再松开，跟原生按钮一样不产生 click。
 * 捕获只改指针归属：缩放、涟漪、状态层、焦点环、视觉几何一个都不动。
 *
 * 不选「加不缩放覆盖层」：覆盖层是按钮的子元素，父级的 transform 照样作用在它身上，
 * 反缩放只能抵消静止档的 0.97，中间帧（0.995…0.97）对不上，还会被 overflow 裁掉。
 * 布局盒取 offsetWidth/offsetHeight（布局尺寸，不受 transform 影响），
 * 中心取按下瞬间的 rect 中心——缩放原点居中，两者一致。 */
let pressPointer = null;
let pressBox = null;

function releasePressPointer() {
  const pointerId = pressPointer;
  const node = root.value;
  pressPointer = null;
  pressBox = null;
  if (pointerId !== null && node?.hasPointerCapture?.(pointerId)) node.releasePointerCapture(pointerId);
}

function onPressStart(event) {
  // 只跟主指针：多指同时按下一个按钮时，先按的那根负责这个手势。
  if (event.button !== 0 || !event.isPrimary || pressPointer !== null) return;
  if (props.disabled || props.loading) return;
  const node = root.value;
  if (!node?.setPointerCapture) return;
  const rect = node.getBoundingClientRect();
  pressPointer = event.pointerId;
  // 半像素容差：命中图按设备像素取整，边缘带不能因为取整抖一下就提前放掉。
  pressBox = {
    left: (rect.left + rect.right - node.offsetWidth) / 2 - 0.5,
    right: (rect.left + rect.right + node.offsetWidth) / 2 + 0.5,
    top: (rect.top + rect.bottom - node.offsetHeight) / 2 - 0.5,
    bottom: (rect.top + rect.bottom + node.offsetHeight) / 2 + 0.5,
  };
  try {
    node.setPointerCapture(event.pointerId);
  } catch {
    pressPointer = null;
    pressBox = null;
  }
}

function onPressMove(event) {
  if (event.pointerId !== pressPointer || !pressBox) return;
  const { left, right, top, bottom } = pressBox;
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) releasePressPointer();
}

/* 松开交给浏览器隐式释放捕获：在 pointerup 里主动 release 会让 click
 * 重新按命中测试选目标，正好把这里要修的 bug 放回来。 */
function onPressEnd(event) {
  if (event.pointerId !== pressPointer) return;
  pressPointer = null;
  pressBox = null;
}

// 卸载时把还握在手上的捕获交回去，否则捕获会跟着已移除的节点悬着。
onBeforeUnmount(releasePressPointer);

const buttonVariant = computed(() => {
  // standard：透明底 + hover wash——纯图标钮的默认肤（原 icon-button 的 standard）。
  const variants = ["filled", "tonal", "outlined", "text", "standard"];
  return variants.includes(props.variant) ? props.variant : "filled";
});

const isRound = computed(() => props.round || props.shape !== "square");

</script>

<template>
  <button
    ref="root"
    v-bind="{ ...forwardedAttrs, ...radiusAttrs }"
    :style="radiusStyle"
    class="kima-button"
    :class="[
      `kima-button--${buttonVariant}`,
      { 'kima-button--round': isRound, 'kima-button--icon-only': iconOnly },
    ]"
    :type="type"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
    :aria-label="label || undefined"
    @pointerdown="onPressStart"
    @pointermove="onPressMove"
    @pointerup="onPressEnd"
    @pointercancel="onPressEnd"
    @lostpointercapture="onPressEnd"
  >
    <Transition name="kima-fade" mode="out-in">
      <span v-if="loading" key="loading" class="kima-button__indicator" aria-hidden="true"><span class="kima-button__spinner" /></span>
      <span v-else-if="$slots.leading || hasNativeSlot('leading')" key="leading" class="kima-button__slot kima-button__slot--leading"><slot name="leading" /></span>
    </Transition>
    <span v-if="$slots.default || hasNativeSlot('default')" class="kima-button__label"><slot /></span>
    <span v-if="$slots.trailing || hasNativeSlot('trailing')" class="kima-button__slot kima-button__slot--trailing">
      <slot name="trailing" />
    </span>
  </button>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-button {
  /* 官方 Button CVA 对齐（docs/grok-component-reference.md 七）：
   * 尺寸 h-10(40) 主力档、圆角 rounded-xl(12)（lg/xl/2xl 档统一 12）、
   * 过渡 transition-colors duration-100、行高 1.4。 */
  min-width: var(--kima-button-min-width);
  min-height: var(--kima-button-height-s);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--kima-space-2);
  padding: 0 var(--kima-space-4);
  border: 0;
  /* 官方按钮圆角档：sm/md 档 rounded-lg(8)、lg+ 档 rounded-xl(12)——radius-control(10) 是菜单项/输入框档。 */
  border-radius: var(--kima-radius-lg);
  box-sizing: border-box;
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-label-large);
  font-weight: var(--kima-font-weight-semi-bold);
  line-height: 1.4;
  color: var(--kima-color-on-primary);
  background: var(--kima-color-primary);
  cursor: pointer;
  user-select: none;

  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-ripple-host;
  @include kima-press(var(--kima-press-scale-md));
  /* 官方按钮过渡：transition-colors duration-100（覆盖 motion-colors 的 150ms 通用档）。 */
  transition:
    transform var(--kima-duration-spring) var(--kima-ease-spring),
    background-color 100ms var(--kima-curve-standard),
    color 100ms var(--kima-curve-standard);

  &--round {
    border-radius: var(--kima-radius-full);
  }

  /* 显式 radius 覆盖 shape：归一后的圆角优先于药丸/方形默认值。 */
  @include kima-radius;

  /* 官方 primary：hover/active 用 bg-primary-hover/active 档（token 已备）。 */
  &:hover:not(:disabled):not([aria-disabled="true"]) {
    background: var(--kima-color-primary-hover);
  }

  &:active:not(:disabled):not([aria-disabled="true"]) {
    background: var(--kima-color-primary-active);
  }

  /* 禁用：填充分支用 onSurface 12% 底 + 38% 字。 */
  &:disabled {
    cursor: not-allowed;
  }

  &--filled:disabled,
  &--tonal:disabled {
    color: color-mix(in srgb, var(--kima-color-on-surface) 38%, transparent);
    background: color-mix(in srgb, var(--kima-color-on-surface) 12%, transparent);
  }

  /* 柔和按钮 = 官方 muted 变体：secondary 填充底 + base 文字 + hover/active 洗色档。 */
  &--tonal {
    color: var(--kima-color-primary);
    background: var(--kima-color-primary-soft);

    &:hover:not(:disabled):not([aria-disabled="true"]) {
      background: var(--kima-color-wash-active);
    }

    &:active:not(:disabled):not([aria-disabled="true"]) {
      background: var(--kima-color-wash-selected);
    }
  }

  /* 描边按钮：透明底 + border-l2 一圈描边 + hover 洗色（官方 outline）。 */
  &--outlined {
    color: var(--kima-color-primary);
    background: transparent;
    border: var(--kima-outline-width) solid var(--kima-color-outline);

    &:hover:not(:disabled):not([aria-disabled="true"]) {
      background: var(--kima-color-wash-hover);
    }

    &:active:not(:disabled):not([aria-disabled="true"]) {
      background: var(--kima-color-wash-active);
    }
  }

  /* 文字按钮 = 官方 ghost：次级文字 + hover 洗色 + hover 文字提亮 base。 */
  &--text {
    color: var(--kima-color-on-surface-variant);
    background: transparent;

    &:hover:not(:disabled):not([aria-disabled="true"]) {
      color: var(--kima-color-on-surface);
      background: var(--kima-color-wash-hover);
    }

    &:active:not(:disabled):not([aria-disabled="true"]) {
      background: var(--kima-color-wash-active);
    }
  }

  /* standard：透明底图标钮肤（原 icon-button 默认）——与 text 的差别是
   * 文字/图标用次级色、hover 同 wash；作为图标容器时无 padding 药丸感。 */
  &--standard {
    color: var(--kima-color-on-surface-variant);
    background: transparent;

    &:hover:not(:disabled):not([aria-disabled="true"]) {
      color: var(--kima-color-on-surface);
      background: var(--kima-color-wash-hover);
    }

    &:active:not(:disabled):not([aria-disabled="true"]) {
      background: var(--kima-color-wash-active);
    }
  }

  &--outlined:disabled,
  &--text:disabled,
  &--standard:disabled {
    color: color-mix(in srgb, var(--kima-color-on-surface) 38%, transparent);
  }

  /* 纯图标几何：方形（宽=高），min-width 收掉，图标居中。
   * 「button + 图标 + icon-only」组合替代独立的图标按钮组件。 */
  &--icon-only {
    min-width: 0;
    aspect-ratio: 1;
    padding-inline: var(--kima-space-2);
    justify-content: center;
  }

  &__label,
  &__slot {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    /* default slot 里可以混排 icon 和文字（如"搜索 / Ctrl K"触发器）：
     * inline-flex 无 gap 时它们会贴叠，这里统一给出行内间距。 */
    gap: var(--kima-space-2);
  }

  &__label {
    min-width: 0;
    white-space: nowrap;
  }

  &__indicator { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 20px; }

  /* 淡入作用于外壳，旋转作用于内圈，避免两个动效抢同一属性。 */
  &__spinner {
    width: 20px;
    height: 20px;
    flex: 0 0 20px;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: var(--kima-radius-full);
    animation: kima-button-spin var(--kima-spinner-duration) linear infinite;
  }
}

@keyframes kima-button-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .kima-button, .kima-button:active:not(:disabled) { transform: none; transition-duration: 1ms; }
  .kima-button__spinner { animation: none; }
}
</style>
