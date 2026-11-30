<!--
导航项胶囊按钮：bottom-nav / nav-rail 裁员后抽出的核心形态原语。
图标 + 可选文字的药丸钮，选中态 accent-secondary 药丸指示（M3E NavItem 56×32 血统）；
单件可独立用，也可由宿主自己排成导航条（原 bottom-nav / nav-rail 的组合自由归宿主）。
showLabel=false 时只显图标：文字宽度走 morph-field 的让位写法
（width 0 ↔ auto + 负 margin 对冲 gap，interpolate-size 已全局开），
内容增减有宽度过渡，不瞬跳。
调用示例：
  <kima-nav-item :icon="Home01Icon" label="首页" :active="tab === 'home'" @click="tab = 'home'" />
  <kima-nav-item :icon="Mail01Icon" label="收件箱" :show-label="railExpanded" />
-->
<script setup>
import { computed, ref } from "vue";
import KimaIcon from "../core/icon.ce.vue";
import { useRipple } from "../../utils/ripple.js";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  // Hugeicons 图标对象。
  icon: {
    type: [Object, Array],
    default: null,
  },
  // 文字。不传且无默认插槽时就是纯图标形态。
  label: {
    type: String,
    default: "",
  },
  // 选中态：宿主自己管一组 nav-item 的选中归属（v-model 组合自由）。
  active: Boolean,
  disabled: Boolean,
  // 文字显隐：false 时胶囊收窄为图标宽，宽度平滑过渡。
  showLabel: {
    type: Boolean,
    default: true,
  },
});

const emit = defineEmits(["click"]);
const slots = defineSlots();

const root = ref(null);
// 点击时整块亮一下。
useRipple(root);

const hasLabel = computed(() => Boolean(props.label || slots.label));

function handleClick(event) {
  if (props.disabled) return;
  emit("click", event);
}
</script>

<template>
  <button
    ref="root"
    type="button"
    class="kima-nav-item"
    :class="{
      'kima-nav-item--active': active,
      'kima-nav-item--icon-only': !hasLabel || !showLabel,
    }"
    :disabled="disabled"
    :aria-current="active ? 'page' : undefined"
    :aria-label="hasLabel && !showLabel ? label : undefined"
    @click="handleClick"
  >
    <span class="kima-nav-item__icon" aria-hidden="true">
      <slot name="icon">
        <KimaIcon v-if="icon" :icon="icon" :size="24" />
      </slot>
    </span>
    <span v-if="hasLabel" class="kima-nav-item__label">
      <slot name="label">{{ label }}</slot>
    </span>
  </button>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-nav-item {
  /* 官方选中指示几何：56×32 药丸，图标 24 居中（M3E NavItem 血统）。
   * 容器纪律：壳不固定宽，padding 撑；高度走 control 档 40。 */
  --nav-item-pill-width: 56px;
  --nav-item-pill-height: 32px;

  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  min-height: var(--kima-button-height-s);
  padding: 0 var(--kima-space-3);
  border: 0;
  border-radius: var(--kima-radius-full);
  background: transparent;
  color: var(--kima-color-on-surface-variant);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-label-medium);
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;

  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-ripple-host;
  @include kima-press(var(--kima-press-scale-sm));
  @include kima-disabled;
}

.kima-nav-item__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  /* 图标是展示件：24 是造型值，退出空间分配。 */
  width: 24px;
  height: 24px;
  flex: none;
}

/* 文字标签：morph-field 让位写法——width 0 ↔ auto + 负 margin 对冲 gap。
 * interpolate-size: allow-keywords 已全局开，width: auto 可插值。 */
.kima-nav-item__label {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  width: auto;
  margin-inline: 0;
  opacity: 1;
  overflow: hidden;
  transition:
    width var(--kima-duration-morph) var(--kima-curve-standard),
    margin var(--kima-duration-morph) var(--kima-curve-standard),
    opacity var(--kima-duration-fast) var(--kima-curve-standard);
}

/* 只显图标：文字收起来——宽度归零 + margin 负值对冲两侧 gap，
 * 布局彻底归零，胶囊随内容收窄（无瞬跳）。 */
.kima-nav-item--icon-only {
  .kima-nav-item__label {
    width: 0;
    margin-inline: calc(-1 * var(--kima-space-2));
    opacity: 0;
    /* 收起方向：文字先淡出（快），宽度同步收。 */
    transition:
      width var(--kima-duration-morph) var(--kima-curve-standard),
      margin var(--kima-duration-morph) var(--kima-curve-standard),
      opacity var(--kima-duration-fast) var(--kima-curve-standard);
  }
}

/* 选中态：accent-secondary 药丸梯子（AGENTS.md 选中态配色）。
 * 未选 onSurfaceVariant，选中 on-accent-secondary。 */
.kima-nav-item--active {
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-accent-secondary);

  &:hover:not(:disabled):not([aria-disabled="true"]) {
    background: var(--kima-color-accent-secondary-hover);
  }

  &:active:not(:disabled):not([aria-disabled="true"]) {
    background: var(--kima-color-accent-secondary-active);
  }
}

@media (prefers-reduced-motion: reduce) {
  .kima-nav-item,
  .kima-nav-item:active:not(:disabled) {
    transform: none;
    transition-duration: 1ms;
  }
}
</style>
