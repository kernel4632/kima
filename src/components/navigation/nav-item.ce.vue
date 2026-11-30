<!--
导航项：M3 导航条竖排条目——图标胶囊在上、文字在下。
图标专属胶囊 56×32（M3 NavItem 指示几何），承载选中/悬停底色；
未选中胶囊透明、图标与文字 onSurfaceVariant；选中胶囊 accent-secondary、
图标与文字 on-accent-secondary（KIMA 选中态梯子 = M3 secondaryContainer 角色）。
容器高度由 padding + 胶囊 + 间距 + 文字行高自然撑起，不写死总高。
交互反馈的唯一响应体是胶囊：涟漪/按下回弹/状态层/焦点环都落在 56×32 药丸上，
外框只负责排版与 ≥44×44 命中区，自身恒定透明、无任何可见反馈。
showLabel=false 时文字高度/宽度收拢（interpolate-size 已全局开），胶囊保持居中。
调用示例：
  <kima-nav-item :icon="Home01Icon" label="首页" :active="tab === 'home'" @click="tab = 'home'" />
  <kima-nav-item :icon="Mail01Icon" label="收件箱" :show-label="railExpanded" />
-->
<script setup>
import { computed, ref } from "vue";
import KimaIcon from "../core/icon.ce.vue";
import { useNormalizedRadius } from "../../utils/radius.js";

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
  // 感知圆角：作用在图标胶囊（唯一反馈场地）上；不传时保持药丸。
  radius: {
    type: [String, Number],
    default: null,
  },
});

const emit = defineEmits(["click"]);
const slots = defineSlots();

const indicator = ref(null);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(indicator, () => props.radius);

/* 涟漪：唯一落点是胶囊，外框不亮。
 * 监听挂在根按钮上——整条命中区（图标、文字、内边距）按下都算数；
 * 亮层插进胶囊，由胶囊的 kima-ripple-host 裁进药丸圆角。
 * utils/ripple.js 的落点是「事件目标最近的 host，没有就回到监听宿主」，
 * 这里是「整条都落到胶囊」，所以按同一套亮层类名与清理时序在组件内接一下：
 * 样式与关键帧仍来自 mixin（.kima-ripple / kima-ripple-glow），不另立数值。 */
function onPointerDown(event) {
  // 禁用判定看按钮自身（:disabled / aria-disabled），和 utils/ripple.js 同一口径。
  if (event.button !== 0 || !indicator.value) return;
  if (event.currentTarget.matches(":disabled, [aria-disabled='true']")) return;

  const ripple = document.createElement("span");
  ripple.className = "kima-ripple";

  // 动画播完自己摘掉；长按跨过整个动画时 animationend 不会再触发，补定时器兜底。
  const remove = () => {
    if (ripple.getAnimations().some((animation) => animation.playState === "running")) return;
    ripple.remove();
  };
  ripple.addEventListener("animationend", remove);
  setTimeout(remove, 700);

  indicator.value.append(ripple);
}

const hasLabel = computed(() => Boolean(props.label || slots.label));

function handleClick(event) {
  if (props.disabled) return;
  emit("click", event);
}
</script>

<template>
  <button
    type="button"
    class="kima-nav-item"
    :class="{
      'kima-nav-item--active': active,
      'kima-nav-item--icon-only': !hasLabel || !showLabel,
    }"
    :disabled="disabled"
    :aria-current="active ? 'page' : undefined"
    :aria-label="hasLabel && !showLabel ? label : undefined"
    @pointerdown="onPointerDown"
    @click="handleClick"
  >
    <span ref="indicator" v-bind="radiusAttrs" :style="radiusStyle" class="kima-nav-item__indicator">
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

  /* 反馈只落胶囊（见下方 __indicator 与根按钮三态规则）。
   * 外框：无状态层、无涟漪、无按下回弹，background 任何状态都是 transparent；
   * 命中区由 padding 撑到触摸下限（图标态 6 + 32 + 6 = 44，宽 56 + 8×2 = 72）。 */
  @include kima-disabled;

  /* 键盘焦点环移到胶囊上，根按钮不留 UA 环。 */
  &:focus-visible {
    outline: none;
  }
}

/* 图标胶囊：底色只属于图标，未选中透明；选中/悬停由状态层上色。
 * 唯一反馈场地：涟漪、按下回弹、状态层全部挂在这里。 */
.kima-nav-item__indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: var(--nav-item-pill-width);
  height: var(--nav-item-pill-height);
  /* 圆角归一到图标胶囊；不传 radius 时就是药丸。 */
  @include kima-radius(var(--kima-radius-full));
  background: transparent;
  transition:
    transform var(--kima-duration-spring) var(--kima-ease-spring),
    background-color var(--kima-duration-effects) var(--kima-curve-standard);

  @include kima-state-layer;
  /* 涟漪宿主：亮层由 JS 塞进来，overflow:hidden 把它裁进药丸圆角，不外溢。 */
  @include kima-ripple-host;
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

/* 键盘焦点：环贴药丸，不贴整条外框。 */
.kima-nav-item:focus-visible .kima-nav-item__indicator {
  outline: var(--kima-focus-ring-width) solid var(--kima-color-focus-ring);
  outline-offset: var(--kima-focus-ring-offset);
}

/* 按下回弹只缩胶囊。kima-press 的 :active 只认宿主自己，胶囊是子元素、
 * 指针落在文字/内边距时收不到，所以把根按钮的按压接到胶囊上；
 * 时长/曲线/幅度照抄 kima-press（按下 60ms accelerate，松开 spring 400ms，
 * 幅度 --kima-press-scale-sm = 0.96），不另立数值。 */
.kima-nav-item:active:not(:disabled):not([aria-disabled="true"]) .kima-nav-item__indicator {
  transform: scale(var(--kima-press-scale-sm));
  transition:
    transform 60ms var(--kima-curve-accelerate),
    background-color var(--kima-duration-effects) var(--kima-curve-standard);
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
  .kima-nav-item__indicator,
  .kima-nav-item:active:not(:disabled):not([aria-disabled="true"]) .kima-nav-item__indicator {
    transform: none;
    transition-duration: 1ms;
  }

  .kima-nav-item__label {
    transition-duration: 1ms;
  }
}
</style>
