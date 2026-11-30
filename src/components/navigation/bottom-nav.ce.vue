<!-- Bottom Nav 底部导航栏：M3E 官方复刻。
     官方几何（NavBarElement + NavItemElement）：
     条高 64（--m3e-nav-bar-height）；容器色 surfaceContainer；
     竖排条目：选中指示 56×32 药丸（secondaryContainer）、图标 24、上下 margin 6；
     标签 label.medium；未选中 onSurfaceVariant、选中 onSecondaryContainer。
     调用示例：<kima-bottom-nav v-model="value" :items="[{ value, label }]" /> -->
<script setup>
import { computed } from "vue";
import KimaIcon from "../core/icon.ce.vue";

const props = defineProps({
  // 条目：{ value, label, icon?, disabled? }。
  items: {
    type: Array,
    default: () => [],
  },
});
const model = defineModel({ type: [String, Number, null], default: null });

const activeItem = computed(() => props.items.find((item) => item.value === model.value) || null);
function select(item) {
  if (item.disabled) return;
  model.value = item.value;
}
</script>

<template>
  <nav class="kima-bottom-nav" role="navigation" :aria-label="activeItem ? `当前在${activeItem.label}` : '底部导航'">
    <button
      v-for="item in items"
      :key="item.value"
      class="kima-bottom-nav__item"
      :class="{ 'kima-bottom-nav__item--active': item.value === model }"
      :disabled="item.disabled"
      :aria-current="item.value === model ? 'page' : undefined"
      @click="select(item)"
    >
      <span class="kima-bottom-nav__indicator">
        <span class="kima-bottom-nav__icon">
          <slot name="icon" :item="item">
            <kima-icon v-if="item.icon" :icon="item.icon" :size="24" />
          </slot>
        </span>
      </span>
      <span class="kima-bottom-nav__label">{{ item.label }}</span>
    </button>
  </nav>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-bottom-nav {
  @include kima-block-host;
  display: flex;
  align-items: stretch;
  justify-content: center;
  min-height: 64px;
  background: var(--kima-color-surface-container);
  overflow-x: auto;
  overflow-y: hidden;
}

.kima-bottom-nav__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: var(--kima-space-1);
  flex: 1 1 0;
  min-width: 64px;
  max-width: 200px;
  padding: var(--kima-space-1) 0;
  margin: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  user-select: none;
  font-family: var(--kima-font-family);
  color: var(--kima-color-on-surface-variant);
  @include kima-focus-ring;
  @include kima-disabled;
}

/* 官方：竖排条目选中指示——56×32 药丸，图标 24 居中。 */
.kima-bottom-nav__indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 32px;
  border-radius: var(--kima-radius-full);
  transition: background-color var(--kima-duration-effects) var(--kima-curve-standard);
}

.kima-bottom-nav__item--active {
  color: var(--kima-color-on-accent-secondary);

  .kima-bottom-nav__indicator {
    background: var(--kima-color-accent-secondary);
  }
}

.kima-bottom-nav__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
}

.kima-bottom-nav__label {
  font-size: var(--kima-font-size-label-medium);
  line-height: 1;
  white-space: nowrap;
}
</style>
