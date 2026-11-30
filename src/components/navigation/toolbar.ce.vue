<!-- Toolbar 工具栏：M3E 官方复刻。
     官方几何（ToolbarToken + ToolbarShapeToken + m3e-canvas toolbarWidth）：
     尺寸 64（--m3e-toolbar-size）；条目 48px 图标钮、间距 4px（space50）；
     square 形：圆角 0、左右 padding 16、上下 8；rounded 形：全圆、四边 8；
     standard 底 surfaceContainer、选中钮底 secondaryContainer。
     调用示例：<kima-toolbar v-model="value" :items="items" shape="rounded" /> -->
<script setup>
import { computed } from "vue";
import KimaIcon from "../core/icon.ce.vue";

const props = defineProps({
  // 条目：{ value, label, icon?, disabled? }。
  items: {
    type: Array,
    default: () => [],
  },
  // M3E ToolbarShape: square | rounded。
  shape: {
    type: String,
    default: "square",
  },
  // M3E ToolbarVariant: standard | vibrant。
  variant: {
    type: String,
    default: "standard",
  },
});
const model = defineModel({ type: [String, Number, null], default: null });

const toolbarShape = computed(() => ["square", "rounded"].includes(props.shape) ? props.shape : "square");
const toolbarVariant = computed(() => ["standard", "vibrant"].includes(props.variant) ? props.variant : "standard");
const multiSelect = computed(() => new Set([model.value].flat()));
function toggle(item) {
  if (item.disabled) return;
  const current = new Set([model.value].flat().filter(Boolean));
  if (current.has(item.value)) current.delete(item.value);
  else current.add(item.value);
  model.value = current.size ? [...current] : null;
}
</script>

<template>
  <div
    class="kima-toolbar"
    :class="[`kima-toolbar--${toolbarShape}`, `kima-toolbar--${toolbarVariant}`]"
    role="toolbar"
  >
    <button
      v-for="item in items"
      :key="item.value"
      class="kima-toolbar__button"
      :class="{ 'kima-toolbar__button--active': multiSelect.has(item.value) }"
      :disabled="item.disabled"
      :aria-pressed="multiSelect.has(item.value)"
      :aria-label="item.label"
      :title="item.label"
      @click="toggle(item)"
    >
      <slot name="icon" :item="item">
        <kima-icon v-if="item.icon" :icon="item.icon" :size="24" />
      </slot>
    </button>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-toolbar {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  gap: var(--kima-space-1);
  min-height: 64px;
  padding: var(--kima-space-2) var(--kima-space-4);
  background: var(--kima-color-surface-container);
  @include kima-state-layer;
  border-radius: 0;
}

.kima-toolbar--rounded {
  padding: var(--kima-space-2);
  border-radius: var(--kima-radius-full);
}

/* 官方：48px 图标钮、4px 间距由容器 gap 承担。 */
.kima-toolbar__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: var(--kima-radius-full);
  background: transparent;
  color: var(--kima-color-on-surface-variant);
  cursor: pointer;
  user-select: none;
  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-disabled;
}

.kima-toolbar__button--active {
  background: var(--kima-color-accent-secondary);
  color: var(--kima-color-on-accent-secondary);
}

.kima-toolbar--vibrant {
  background: var(--kima-color-accent-secondary);

  .kima-toolbar__button {
    color: var(--kima-color-on-accent-secondary);
  }

  .kima-toolbar__button--active {
    background: var(--kima-color-surface-container-high);
    color: var(--kima-color-on-surface);
  }
}
</style>
