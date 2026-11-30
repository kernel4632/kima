<!-- FAB 悬浮操作按钮：M3E 官方复刻。
     官方几何（packages/web/src/fab/styles/FabSizeToken.ts + m3e-canvas FAB_CORNERS）：
     small 40px / medium 56px / large 96px；圆角 12/16/20/28 随尺寸插值；
     lowered 降一档海拔。结构：base(状态层+涟漪) > wrapper > icon + label 折叠区。
     调用示例：<kima-fab size="medium" label="新建"><KimaIcon :icon="Add01Icon" /></kima-fab> -->
<script setup>
import { computed, ref, useAttrs } from "vue";
import { useRipple } from "../../utils/ripple.js";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  // M3E FabSize: small(40) | medium(56) | large(96)。
  size: {
    type: String,
    default: "medium",
  },
  // M3E FabVariant 官方七态：primary / secondary / tertiary / primary-container /
  // secondary-container / tertiary-container / surface。
  variant: {
    type: String,
    default: "primary-container",
  },
  // 降低一档海拔（M3E lowered）。
  lowered: Boolean,
  disabled: Boolean,
  // 可访问名（图标按钮无可见标签）。
  label: {
    type: String,
    default: "",
  },
});

const attrs = useAttrs();
const root = ref(null);
useRipple(root);

const fabSize = computed(() => ["small", "medium", "large"].includes(props.size) ? props.size : "medium");
const fabVariant = computed(() =>
  ["primary", "secondary", "tertiary", "primary-container", "secondary-container", "tertiary-container", "surface"].includes(props.variant)
    ? props.variant
    : "primary-container",
);
</script>

<template>
  <button
    ref="root"
    v-bind="attrs"
    class="kima-fab"
    :class="[`kima-fab--${fabSize}`, `kima-fab--${fabVariant}`, { 'kima-fab--lowered': lowered }]"
    :aria-label="label || undefined"
    :disabled="disabled"
  >
    <slot />
  </button>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

/* 尺寸档（官方 FabSizeToken）：容器高 × 图标；密度 -3 由 min-height 承担。 */
.kima-fab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  box-sizing: border-box;
  border: 0;
  cursor: pointer;
  user-select: none;
  color: var(--kima-color-on-primary);
  background: var(--kima-color-primary);
  /* 圆角随尺寸档（m3e-canvas FAB_CORNERS 插值）。 */
  border-radius: var(--kima-radius-overlay);
  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-ripple-host;
  @include kima-press(0.97);
  @include kima-disabled;
}

.kima-fab--small {
  width: 40px;
  height: 40px;
  border-radius: var(--kima-radius-lg);
}

.kima-fab--medium {
  width: 56px;
  height: 56px;
  border-radius: var(--kima-radius-overlay);
}

.kima-fab--large {
  width: 96px;
  height: 96px;
  border-radius: var(--kima-radius-island);
}

.kima-fab--primary {
  background: var(--kima-color-primary);
  color: var(--kima-color-on-primary);
}

.kima-fab--secondary,
.kima-fab--secondary-container,
.kima-fab--primary-container {
  background: var(--kima-color-accent-secondary);
  color: var(--kima-color-on-accent-secondary);
}

.kima-fab--tertiary,
.kima-fab--tertiary-container {
  background: var(--kima-color-surface-container-high);
  color: var(--kima-color-on-surface);
}

.kima-fab--surface {
  background: var(--kima-color-surface-container-high);
  color: var(--kima-color-on-surface);
}

.kima-fab--lowered {
  background: var(--kima-color-surface-container);
  color: var(--kima-color-on-surface);
}
</style>
