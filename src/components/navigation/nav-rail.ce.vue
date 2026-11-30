<!-- Nav Rail 侧导航栏：M3E 官方复刻。
     官方几何（NavRailElement + m3e-canvas railMetrics）：
     折叠 96px / 展开 220px；块内 padding 上 24（space300）、下 8、左右 12（space150）；
     竖排条目：选中指示 56×32 药丸、图标 24、上下 margin 6；
     官方弹簧 defaultSpatial 过渡宽度。
     调用示例：<kima-nav-rail v-model="value" v-model:expanded="open" :items="items" /> -->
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
const expanded = defineModel("expanded", { type: Boolean, default: false });

const activeItem = computed(() => props.items.find((item) => item.value === model.value) || null);
function select(item) {
  if (item.disabled) return;
  model.value = item.value;
}
</script>

<template>
  <nav
    class="kima-nav-rail"
    :class="{ 'kima-nav-rail--expanded': expanded }"
    role="navigation"
    :aria-label="activeItem ? `当前在${activeItem.label}` : '侧导航'"
  >
    <button
      v-for="item in items"
      :key="item.value"
      class="kima-nav-rail__item"
      :class="{ 'kima-nav-rail__item--active': item.value === model }"
      :disabled="item.disabled"
      :aria-current="item.value === model ? 'page' : undefined"
      @click="select(item)"
    >
      <span class="kima-nav-rail__indicator">
        <span class="kima-nav-rail__icon">
          <slot name="icon" :item="item">
            <kima-icon v-if="item.icon" :icon="item.icon" :size="24" />
          </slot>
        </span>
      </span>
      <span class="kima-nav-rail__label">{{ item.label }}</span>
    </button>
  </nav>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-nav-rail {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--kima-space-1);
  box-sizing: border-box;
  /* 官方折叠 96px / 展开 220px；defaultSpatial 弹簧过渡。 */
  width: 96px;
  padding: var(--kima-space-6) var(--kima-space-3) var(--kima-space-2);
  background: var(--kima-color-surface-container);
  transition: width var(--kima-duration-spring) var(--kima-ease-spring);
  overflow: hidden;
}

.kima-nav-rail--expanded {
  width: 220px;
}

.kima-nav-rail__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--kima-space-1);
  padding: var(--kima-space-1) 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  user-select: none;
  color: var(--kima-color-on-surface-variant);
  font-family: var(--kima-font-family);
  @include kima-focus-ring;
  @include kima-disabled;
}

.kima-nav-rail__indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 32px;
  border-radius: var(--kima-radius-full);
  transition: background-color var(--kima-duration-effects) var(--kima-curve-standard);
}

.kima-nav-rail__item--active {
  color: var(--kima-color-on-accent-secondary);

  .kima-nav-rail__indicator {
    background: var(--kima-color-accent-secondary);
  }
}

.kima-nav-rail__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
}

.kima-nav-rail__label {
  font-size: var(--kima-font-size-label-small);
  line-height: 1.2;
  text-align: center;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-clamp: 2;
}
</style>
