<!-- list：列表行——图标块、标题、副文本、右箭头一行的设置列表项。
     几何：高度自动（内容加 padding，不设死行高）、上下左右 padding 16 对称、列间距 8；
     文字层级取 main 官方档：标题 14/20/600 on-surface，副文本 12/16 on-surface-variant。
     行不带底色和圆角：多行叠放即拼成一张连续卡片（无缝、无分隔线），
     卡片底色 surface-container-high 与 16 圆角由行容器（kima-list-card 类）给；
     行自带涟漪（触点即整行）。
     调用示例：<kima-list icon="hugeicons:settings-01" label="标题" supporting="副文本" arrow></kima-list> -->
<script setup lang="ts">
import KimaIcon from "./icon.ce.vue";

withDefaults(defineProps<{
  /** 前置图标名：「图标库:图标名」，画在行首的圆角图标块里。 */
  icon?: string;
  /** 主标题。 */
  label?: string;
  /** 副文本（标题下方的小字）。 */
  supporting?: string;
  /** 右侧箭头：行是可进入的下一级。 */
  arrow?: boolean;
  disabled?: boolean;
}>(), {
  icon: "",
  label: "",
  supporting: "",
  arrow: false,
  disabled: false,
});
</script>

<template>
  <div
    class="kima-list"
    :class="{ 'kima-list--disabled': disabled }"
    role="listitem"
    ripple
    :aria-disabled="disabled || undefined"
  >
    <span class="kima-list__leading"><slot name="leading"><KimaIcon v-if="icon" :icon="icon" :size="20" /></slot></span>
    <span class="kima-list__content">
      <slot><span class="kima-list__headline">{{ label }}</span></slot>
      <span v-if="supporting" class="kima-list__supporting">{{ supporting }}</span>
    </span>
    <span class="kima-list__trailing">
      <slot name="trailing"><KimaIcon v-if="arrow" icon="hugeicons:arrow-right-01" :size="20" /></slot>
    </span>
  </div>
</template>

<style scoped lang="scss">
/* 行高自动：内容（图标块 40 / 两行文字）加 padding；图标块 40 圆角 12。 */
.kima-list {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  /* 上下左右 16 对称。 */
  padding: 16px;
  color: var(--kima-on-surface);
  cursor: pointer;
  user-select: none;
  transition: background var(--kima-duration-fast) var(--kima-ease-standard);

  &:hover:not(.kima-list--disabled) {
    background: color-mix(in srgb, var(--kima-on-surface) 8%, transparent);
  }

  &--disabled {
    opacity: 0.5;
    cursor: default;
  }

  &__leading {
    display: grid;
    place-items: center;
    flex: 0 0 auto;
    width: 40px;
    height: 40px;
    border-radius: 12px;
    /* 颜色可覆盖：宿主在行上设 --kima-list-icon-bg / --kima-list-icon-color 即可换图标块配色。 */
    background: var(--kima-list-icon-bg, var(--kima-secondary-container));
    color: var(--kima-list-icon-color, var(--kima-on-secondary-container));

    /* 没图标就不占位，行高纯随内容。 */
    &:empty {
      display: none;
    }
  }

  &__content {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__trailing {
    display: inline-flex;
    flex: 0 0 auto;
    color: var(--kima-on-surface-variant);

    &:empty {
      display: none;
    }
  }

  /* 标题/副文本层级同 main 官方档：字号、字重、颜色三处拉开。 */
  &__headline {
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__supporting {
    font-size: 12px;
    line-height: 16px;
    color: var(--kima-on-surface-variant);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

/* 连续卡片：行容器给底色与整组圆角（scoped 属性挂不到容器上，走 :global）；
 * 行自身无圆角无底色，悬停高亮通到行缘，整组首尾由容器裁圆。 */
:global(.kima-list-card) {
  background: var(--kima-surface-container-high);
  border-radius: 16px;
  overflow: hidden;
}
</style>