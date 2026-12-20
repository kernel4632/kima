<!-- 按钮：填充/色调/浮起/描边/文字五种样式变体，前置图标、加载、禁用都在一个组件里。
     变体只换背景、文字色和边框；度量（高、内边距、图标、字号）全跟 M3 Expressive 的档位走。
     danger 属性把配色换成 error 角色（破坏性操作，与 input 的 invalid 同源），五种变体通用。
     首页展示全靠头注释效果 JSON：每属性一行摆全部取值。
效果：
{
  "填充": { "slots": { "default": "主要操作" } },
  "色调": { "variant": "tonal", "slots": { "default": "次要操作" } },
  "浮起": { "variant": "elevated", "slots": { "default": "浮起按钮" } },
  "描边": { "variant": "outlined", "slots": { "default": "描边按钮" } },
  "文字": { "variant": "text", "slots": { "default": "文字按钮" } },
  "破坏性": { "danger": true, "slots": { "default": "删除服务" } },
  "破坏性描边": { "variant": "outlined", "danger": true, "slots": { "default": "停止任务" } },
  "带图标": { "icon": "hugeicons:add-01", "slots": { "default": "添加" } },
  "纯图标": { "icon": "hugeicons:favourite" },
  "后置槽": { "slots": { "default": "后置槽", "trailing": "→" } },
  "加载中": { "loading": true, "slots": { "default": "加载中" } },
  "禁用": { "disabled": true, "slots": { "default": "禁用" } },
  "高32": { "height": 32, "slots": { "default": "32" } },
  "高40": { "height": 40, "slots": { "default": "40" } },
  "高56": { "height": 56, "slots": { "default": "56" } },
  "圆角8": { "radius": 8, "slots": { "default": "8" } },
  "圆角0": { "radius": 0, "slots": { "default": "0 直角" } },
  "圆角full": { "radius": "full", "slots": { "default": "full" } },
  "type-submit": { "type": "submit", "slots": { "default": "submit" } },
  "type-reset": { "type": "reset", "slots": { "default": "reset" } },
  "type-button": { "type": "button", "slots": { "default": "button" } }
}
-->
<script setup lang="ts">
import { ref } from "vue";
import KimaIcon from "./icon.ce.vue";
import { useRadius } from "../utils/radius.ts";

const props = withDefaults(defineProps<{
  /** 样式变体：filled 填充、tonal 色调、elevated 浮起、outlined 描边、text 文字。 */
  variant?: "filled" | "tonal" | "elevated" | "outlined" | "text";
  /** 原生类型：button 普通、submit 提交、reset 重置。 */
  type?: "button" | "submit" | "reset";
  /** 前置图标名：「图标库:图标名」，默认用 hugeicons 的描边图标。 */
  icon?: string;
  /** 按钮高度（像素），M3 Expressive 的 s 档为 40。 */
  height?: number;
  /** 加载中：显示转圈并禁用点击。 */
  loading?: boolean;
  disabled?: boolean;
  /** 破坏性操作语义：配色换 error 角色（文字/描边用 error，悬停低透明度混色）。 */
  danger?: boolean;
  /** 圆角：数字 px / full 药丸 / none 直角；不传走归一公式（0.3 × 短边）。 */
  radius?: string | number | null;
}>(), {
  variant: "filled",
  type: "button",
  icon: "",
  height: 40,
  loading: false,
  disabled: false,
  danger: false,
});

const rootRef = ref<HTMLElement | null>(null);
const { radiusStyle } = useRadius(() => props.radius);
</script>

<template>
  <button
    ref="rootRef"
    class="kima-button"
    ripple
    press-scale
    :class="[`kima-button--${variant}`, { 'kima-button--loading': loading, 'kima-button--danger': danger }]"
    :type="type"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
    :style="[radiusStyle, { '--kima-button-h': `${height}px` }]"
  >
    <span v-if="loading" class="kima-button__spinner" aria-hidden="true" />
    <span class="kima-button__icon">
      <slot name="icon">
        <KimaIcon v-if="icon" :icon="icon" :size="20" />
      </slot>
    </span>
    <span class="kima-button__label"><slot /></span>
    <span class="kima-button__trailing"><slot name="trailing" /></span>
  </button>
</template>

<style scoped lang="scss">
.kima-button {
  /* 涟漪层等叠加层要进来裁形状，按钮得是定位父级。 */
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: var(--kima-button-h, 40px);
  /* 高 40 落在 M3 Expressive 的 s 档：左右 16、图标文字间距 8、图标 20、字 14。 */
  padding: 0 16px;
  border: none;
  border-radius: 999px;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.1px;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;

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

  &--elevated {
    background: var(--kima-surface-container-low);
    color: var(--kima-primary);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2), 0 4px 8px rgba(0, 0, 0, 0.1);
  }

  &--outlined {
    background: transparent;
    color: var(--kima-primary);
    border: 1px solid var(--kima-outline);
  }

  &--text {
    background: transparent;
    color: var(--kima-primary);
  }

  /* 破坏性：配色换 error 角色；悬停是 error 的低透明度混色，与 input 的 invalid 同源。 */
  &--danger {
    &.kima-button--filled {
      background: var(--kima-error);
      color: var(--kima-on-error);

      &:hover {
        background: color-mix(in srgb, var(--kima-on-error) 8%, var(--kima-error));
      }
    }

    &.kima-button--tonal,
    &.kima-button--elevated {
      background: var(--kima-error-container);
      color: var(--kima-on-error-container);

      &:hover {
        background: color-mix(in srgb, var(--kima-on-error-container) 8%, var(--kima-error-container));
      }
    }

    &.kima-button--outlined {
      border-color: var(--kima-error);
      color: var(--kima-error);

      &:hover {
        background: color-mix(in srgb, var(--kima-error) 8%, transparent);
      }
    }

    &.kima-button--text {
      color: var(--kima-error);

      &:hover {
        background: color-mix(in srgb, var(--kima-error) 8%, transparent);
      }
    }

    &:focus-visible {
      outline-color: var(--kima-error);
    }
  }

  /* 纯图标（没有标签文字）：正方形，边长跟高度走。 */
  &:has(> .kima-button__label:empty) {
    width: var(--kima-button-h, 40px);
    padding: 0;
  }

  &__icon,
  &__trailing {
    display: inline-flex;
    flex: 0 0 auto;
  }

  /* 加载时转圈取代前置图标，自定义图标插槽也让位。 */
  &--loading .kima-button__icon {
    display: none;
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
</style>