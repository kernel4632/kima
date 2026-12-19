<!-- list：列表行——图标块、标题、副文本、右箭头一行的设置列表项（M3E ListItem 几何）。
     几何取 main/M3E 官方：单行 56 / 两行 72、左右 padding 8、列间距 8、leading 列最小 48；
     文字层级取 main 官方档：标题 14/20/600 on-surface，副文本 12/16 on-surface-variant。
     行自带涟漪（触点即整行）；多行叠在一起即成卡片组：行间细分隔线，
     首尾行圆角由行自身给出，卡片底色 surface-container 由行容器给。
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
    :class="{ 'kima-list--two-line': !!supporting, 'kima-list--disabled': disabled }"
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
/* 行高按内容行数走（M3E 官方档位）；图标块 40 圆角 12，颜色用户可用 --kima-icon 覆盖。 */
.kima-list {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  min-height: 56px;
  padding: 4px 8px;
  color: var(--kima-on-surface);
  cursor: pointer;
  user-select: none;
  transition: background var(--kima-duration-fast) var(--kima-ease-standard);

  &:hover:not(.kima-list--disabled) {
    background: color-mix(in srgb, var(--kima-on-surface) 8%, transparent);
  }

  /* 两行 72（M3E 官方）。 */
  &--two-line {
    min-height: 72px;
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
    background: var(--kima-secondary-container);
    color: var(--kima-on-secondary-container);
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

/* 卡片组：叠放的两行之间出细分隔线，两端内缩让出头尾；
 * 首尾行给出圆角，整叠行自己就是卡片，行容器只需给底色。 */
.kima-list + .kima-list {
  border-top: 1px solid var(--kima-outline-variant);
}

.kima-list:first-child {
  border-start-start-radius: 16px;
  border-end-start-radius: 16px;
}

.kima-list:last-child {
  border-start-end-radius: 16px;
  border-end-end-radius: 16px;
}
</style>