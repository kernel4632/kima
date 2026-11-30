<!--
导航项：M3 导航条竖排条目——图标胶囊在上、文字在下。
图标专属胶囊 56×32（M3 NavItem 指示几何），承载选中/悬停底色；
未选中胶囊透明、图标与文字 onSurfaceVariant；选中胶囊 accent-secondary、
图标与文字 on-accent-secondary（KIMA 选中态梯子 = M3 secondaryContainer 角色）。
容器高度由 padding + 胶囊 + 间距 + 文字行高自然撑起，不写死总高。
showLabel=false 时文字高度/宽度收拢（interpolate-size 已全局开），胶囊保持居中。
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
  // 文字显隐：false 时文字收拢，胶囊保持（高度平滑过渡）。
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
    <span class="kima-nav-item__indicator">
      <span class="kima-nav-item__icon" aria-hidden="true">
        <slot name="icon">
          <KimaIcon v-if="icon" :icon="icon" :size="24" />
        </slot>
      </span>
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
   * 容器纪律：壳不固定宽高，padding + 内容撑；只显图标时 6+32+6 = 44（触摸下限）。 */
  --nav-item-pill-width: 56px;
  --nav-item-pill-height: 32px;
  --nav-item-gap: var(--kima-space-1);

  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--nav-item-gap);
  box-sizing: border-box;
  padding: var(--kima-space-1-5) var(--kima-space-2);
  border: 0;
  border-radius: var(--kima-radius-l);
  background: transparent;
  color: var(--kima-color-on-surface-variant);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-label-medium);
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;

  @include kima-focus-ring;
  @include kima-ripple-host;
  @include kima-press(var(--kima-press-scale-sm));
  @include kima-disabled;
}

/* 图标胶囊：底色只属于图标，未选中透明；选中/悬停由状态层上色。 */
.kima-nav-item__indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: var(--nav-item-pill-width);
  height: var(--nav-item-pill-height);
  border-radius: var(--kima-radius-full);
  background: transparent;
  transition: background-color var(--kima-duration-effects) var(--kima-curve-standard);

  @include kima-state-layer;
}

/* 命中区是整个条目：指针落在文字或内边距上时，胶囊照样亮状态层。
 * （mixin 的 :hover 只认胶囊自己；这里把根按钮的三态接到胶囊 ::after 上。） */
.kima-nav-item:hover:not(:disabled):not([aria-disabled="true"]) .kima-nav-item__indicator::after {
  opacity: var(--kima-state-hover);
}

.kima-nav-item:focus-visible .kima-nav-item__indicator::after {
  opacity: var(--kima-state-focus);
}

.kima-nav-item:active:not(:disabled):not([aria-disabled="true"]) .kima-nav-item__indicator::after {
  opacity: var(--kima-state-pressed);
}

/* 禁用时胶囊不吃悬停：mixin 挂在胶囊上，看不到根按钮的 :disabled。 */
.kima-nav-item:disabled .kima-nav-item__indicator,
.kima-nav-item[aria-disabled="true"] .kima-nav-item__indicator {
  pointer-events: none;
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

/* 文字标签：morph-field 让位写法——宽/高 0 ↔ auto + 负 margin 对冲 gap。
 * interpolate-size: allow-keywords 已全局开，auto 可插值。 */
.kima-nav-item__label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  width: auto;
  height: auto;
  margin-block-start: 0;
  opacity: 1;
  overflow: hidden;
  transition:
    width var(--kima-duration-morph) var(--kima-curve-standard),
    height var(--kima-duration-morph) var(--kima-curve-standard),
    margin var(--kima-duration-morph) var(--kima-curve-standard),
    opacity var(--kima-duration-fast) var(--kima-curve-standard);
}

/* 只显图标：文字宽高归零 + 负 margin 吃掉竖向 gap，布局彻底归零，
 * 胶囊保持在原位（无瞬跳）。 */
.kima-nav-item--icon-only {
  .kima-nav-item__label {
    width: 0;
    height: 0;
    margin-block-start: calc(-1 * var(--nav-item-gap));
    opacity: 0;
    /* 收起方向：文字先淡出（快），宽高同步收。 */
    transition:
      width var(--kima-duration-morph) var(--kima-curve-standard),
      height var(--kima-duration-morph) var(--kima-curve-standard),
      margin var(--kima-duration-morph) var(--kima-curve-standard),
      opacity var(--kima-duration-fast) var(--kima-curve-standard);
  }
}

/* 选中态：accent-secondary 药丸梯子（AGENTS.md 选中态配色，M3 secondaryContainer 角色）。
 * 未选 onSurfaceVariant，选中 on-accent-secondary；悬停/按下的加深由胶囊状态层承担。 */
.kima-nav-item--active {
  color: var(--kima-color-on-accent-secondary);

  .kima-nav-item__indicator {
    background: var(--kima-color-accent-secondary);
  }
}

@media (prefers-reduced-motion: reduce) {
  .kima-nav-item,
  .kima-nav-item:active:not(:disabled) {
    transform: none;
    transition-duration: 1ms;
  }

  .kima-nav-item__label {
    transition-duration: 1ms;
  }
}
</style>
