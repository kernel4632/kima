<!-- Extended FAB 扩展悬浮按钮：M3E 官方复刻（fab/extended 形态）。
     官方几何（FabSizeToken extended 值 + extendedFabMetrics）：
     高 56→96 随档，icon 24→32、字 14→20、间距 padX 20→28 插值；
     圆角与 FAB 同档（16/20/28）。
     调用示例：<kima-extended-fab><template #icon><KimaIcon :icon="Add01Icon" /></template>新建</kima-extended-fab> -->
<script setup>
import { computed, ref, useAttrs } from "vue";
import { useNormalizedRadius } from "../../utils/radius.js";
import { useRipple } from "../../utils/ripple.js";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  // M3E size2 档位名：medium(56) / large(96)。
  size: {
    type: String,
    default: "medium",
  },
  variant: {
    type: String,
    default: "primary-container",
  },
  disabled: Boolean,
  label: {
    type: String,
    default: "",
  },
  // 感知圆角：作用在悬浮按钮自身；不传时保持尺寸档原圆角。
  radius: {
    type: [String, Number],
    default: null,
  },
});

const attrs = useAttrs();
const root = ref(null);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(root, () => props.radius);
useRipple(root);

const fabSize = computed(() => ["medium", "large"].includes(props.size) ? props.size : "medium");
const fabVariant = computed(() =>
  ["primary", "secondary", "tertiary", "primary-container", "secondary-container", "tertiary-container", "surface"].includes(props.variant)
    ? props.variant
    : "primary-container",
);
</script>

<template>
  <button
    ref="root"
    v-bind="{ ...attrs, ...radiusAttrs }"
    :style="radiusStyle"
    class="kima-extended-fab"
    :class="[`kima-extended-fab--${fabSize}`, `kima-extended-fab--${fabVariant}`]"
    :aria-label="label || undefined"
    :disabled="disabled"
  >
    <span class="kima-extended-fab__icon"><slot name="icon" /></span>
    <span class="kima-extended-fab__label"><slot /></span>
  </button>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-extended-fab {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  border: 0;
  cursor: pointer;
  user-select: none;
  gap: var(--kima-space-3);
  padding: 0 var(--kima-space-5);
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-accent-secondary);
  border-radius: var(--kima-radius-overlay);
  font-family: var(--kima-font-family);
  font-weight: var(--kima-font-weight-semi-bold);
  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-ripple-host;
  @include kima-press(0.98);
  @include kima-disabled;
  /* 显式 radius 优先：属性选择器 (0,2,0) 高过下面尺寸档的 (0,1,0)。
   * 不传时命中不到，档位圆角原样生效。 */
  @include kima-radius;
}

.kima-extended-fab--medium {
  min-height: 56px;
  font-size: var(--kima-font-size-body);
  border-radius: var(--kima-radius-overlay);
}

.kima-extended-fab--large {
  min-height: 96px;
  padding: 0 var(--kima-space-6);
  gap: var(--kima-space-4);
  font-size: var(--kima-font-size-display);
  border-radius: var(--kima-radius-island);
}

.kima-extended-fab__icon {
  display: inline-flex;
  align-items: center;
  flex: none;
}

.kima-extended-fab__label {
  white-space: nowrap;
}

.kima-extended-fab--primary {
  background: var(--kima-color-primary);
  color: var(--kima-color-on-primary);
}

.kima-extended-fab--secondary,
.kima-extended-fab--secondary-container,
.kima-extended-fab--primary-container {
  background: var(--kima-color-accent-secondary);
  color: var(--kima-color-on-accent-secondary);
}

.kima-extended-fab--tertiary,
.kima-extended-fab--tertiary-container,
.kima-extended-fab--surface {
  background: var(--kima-color-surface-container-high);
  color: var(--kima-color-on-surface);
}
</style>
