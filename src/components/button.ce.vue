<!-- 按钮：填充/色调/描边/文字四种样式变体，前置图标、加载、禁用都在一个组件里。
     所有变体共用一个壳和一层状态层：variant 只换背景、文字色和边框，悬停/按下/聚焦的覆盖层只写一次。
效果：
{
  "填充": { "slots": { "default": "主要操作" } },
  "色调": { "variant": "tonal", "slots": { "default": "次要操作" } },
  "描边": { "variant": "outlined", "slots": { "default": "描边按钮" } },
  "文字": { "variant": "text", "slots": { "default": "文字按钮" } },
  "带图标": { "icon": "material-symbols:send", "slots": { "default": "发送" } },
  "纯图标": { "icon": "material-symbols:favorite" },
  "加载中": { "loading": true, "slots": { "default": "加载中" } },
  "禁用": { "disabled": true, "slots": { "default": "禁用" } }
}
-->
<script setup lang="ts">
import KimaIcon from "./icon.ce.vue";

withDefaults(defineProps<{
  /** 样式变体：filled 填充、tonal 色调、outlined 描边、text 文字。 */
  variant?: "filled" | "tonal" | "outlined" | "text";
  /** 原生类型：button 普通、submit 提交、reset 重置。 */
  type?: "button" | "submit" | "reset";
  /** 前置图标名：「图标库:图标名」。Material Symbols 每个图标默认风格不同：
   *  填充变体配默认填充的图标（如 material-symbols:send），其余变体配默认描边的（如 material-symbols:search）。 */
  icon?: string;
  /** 加载中：显示转圈并禁用点击。 */
  loading?: boolean;
  disabled?: boolean;
}>(), {
  variant: "filled",
  type: "button",
  icon: "",
  loading: false,
  disabled: false,
});
</script>

<template>
  <button
    class="kima-button"
    :class="`kima-button--${variant}`"
    :type="type"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
  >
    <span class="kima-button__icon">
      <slot name="icon">
        <span v-if="loading" class="kima-button__spinner" aria-hidden="true" />
        <KimaIcon v-else-if="icon" :icon="icon" :size="20" />
      </slot>
    </span>
    <span class="kima-button__label"><slot /></span>
    <span class="kima-button__trailing"><slot name="trailing" /></span>
  </button>
</template>

<style scoped lang="scss">
/* 缓动 token 收在一处，组件里只写过渡哪个属性。 */
$motion: var(--kima-duration-standard) var(--kima-ease-standard);
$motion-fast: var(--kima-duration-fast) var(--kima-ease-standard);

.kima-button {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-sizing: border-box;
  height: 40px;
  /* 高 40 落在 M3 Expressive 的 s 档：左右 16、图标文字间距 8、图标 20、字 14。 */
  padding: 0 16px;
  border: none;
  border-radius: 999px;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.1px;
  line-height: 1;
  cursor: pointer;
  user-select: none;
  transition: opacity $motion;

  /* 状态层：所有变体共用一层覆盖层，颜色取当前文字色，悬停/聚焦/按下只改透明度。 */
  &::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: currentColor;
    opacity: 0;
    pointer-events: none;
    transition: opacity $motion-fast;
  }

  &:hover::before { opacity: 0.08; }
  &:focus-visible::before,
  &:active::before { opacity: 0.12; }

  &:focus-visible {
    outline: 2px solid var(--kima-primary);
    outline-offset: 1px;
  }

  &:disabled {
    opacity: 0.5;
    pointer-events: none;
  }

  &--filled {
    background: var(--kima-primary);
    color: var(--kima-on-primary);
  }

  &--tonal {
    background: var(--kima-secondary-container);
    color: var(--kima-on-secondary-container);
  }

  &--outlined {
    background: transparent;
    color: var(--kima-primary);
    box-shadow: inset 0 0 0 1px var(--kima-outline);
  }

  &--text {
    background: transparent;
    color: var(--kima-primary);
  }

  /* 纯图标（没有标签文字）：正方形 40。 */
  &:has(> .kima-button__label:empty) {
    width: 40px;
    padding: 0;
  }

  &__icon,
  &__trailing {
    display: inline-flex;
    flex: 0 0 auto;
  }

  &__icon:empty,
  &__label:empty,
  &__trailing:empty {
    display: none;
  }

  &__spinner {
    width: 20px;
    height: 20px;
    box-sizing: border-box;
    border: 2px solid currentColor;
    border-top-color: transparent;
    border-radius: 50%;
    animation: kima-button-spin 0.8s linear infinite;
  }
}

@keyframes kima-button-spin {
  to { transform: rotate(1turn); }
}

@media (prefers-reduced-motion: reduce) {
  .kima-button,
  .kima-button::before {
    transition: none;
  }
}
</style>