<!-- FAB Menu FAB 展开菜单：M3E 官方复刻。
     官方几何（FabMenuElement + FabMenuItemElement）：
     触发钮 56px 圆；条目 min-height 56、全圆角药丸、label.large 字号；
     条目间 4px（--m3e-fab-menu-spacing space50）；
     展开方向：条目向上堆叠（viewportMargin 8 / menuOffset 8）；
     错峰：staggerDelays 按弹簧衰减错开条目出现时间。
     调用示例：<kima-fab-menu v-model:open="open" label="操作" :items="items" /> -->
<script setup>
import { computed, ref, watch } from "vue";
import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import KimaIcon from "./icon.ce.vue";
import { useRipple } from "../../utils/ripple.js";

const props = defineProps({
  // M3E FabMenuVariant: primary | secondary | tertiary。
  variant: {
    type: String,
    default: "primary",
  },
  label: {
    type: String,
    default: "",
  },
  // 菜单条目：{ value, label, disabled? }。
  items: {
    type: Array,
    default: () => [],
  },
  disabled: Boolean,
});

const emit = defineEmits(["select"]);
const open = defineModel("open", { type: Boolean, default: false });
const root = ref(null);
useRipple(root);

const menuVariant = computed(() => ["primary", "secondary", "tertiary"].includes(props.variant) ? props.variant : "primary");

function toggle() {
  if (props.disabled) return;
  open.value = !open.value;
}

function selectItem(item) {
  if (item.disabled) return;
  open.value = false;
  emit("select", item.value);
}
</script>

<template>
  <div class="kima-fab-menu" :class="[`kima-fab-menu--${menuVariant}`, { 'kima-fab-menu--open': open }]">
    <TransitionGroup name="kima-fab-menu-item">
      <button
        v-for="(item, index) in items"
        v-show="open"
        :key="item.value"
        class="kima-fab-menu__item"
        :class="{ 'kima-fab-menu__item--disabled': item.disabled }"
        :style="{ '--kima-fab-menu-item-delay': `${index * 40}ms` }"
        role="menuitem"
        :disabled="item.disabled"
        @click="selectItem(item)"
      >
        <span>{{ item.label }}</span>
      </button>
    </TransitionGroup>
    <button
      ref="root"
      class="kima-fab-menu__trigger"
      :aria-expanded="open"
      aria-haspopup="menu"
      :aria-label="open ? `关闭${label}菜单` : `打开${label}菜单`"
      :disabled="disabled"
      @click="toggle"
    >
      <kima-icon :icon="open ? Cancel01Icon : Add01Icon" :size="24" />
    </button>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-fab-menu {
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  gap: var(--kima-space-1);
}

/* 触发钮：FAB medium 档 56px。 */
.kima-fab-menu__trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border: 0;
  border-radius: var(--kima-radius-overlay);
  cursor: pointer;
  user-select: none;
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-accent-secondary);
  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-ripple-host;
  @include kima-press(0.97);
  @include kima-disabled;

  /* 展开时官方同款旋转（icon: add → close）。 */
  :deep(svg) {
    transition: transform var(--kima-duration-base) var(--kima-curve-standard);
  }
}

.kima-fab-menu--open .kima-fab-menu__trigger :deep(svg) {
  transform: rotate(45deg);
}

/* 条目：56px 药丸，向上错峰浮出。 */
.kima-fab-menu__item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 56px;
  padding: var(--kima-space-2) var(--kima-space-6);
  border: 0;
  border-radius: var(--kima-radius-full);
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-label-large);
  font-weight: var(--kima-font-weight-medium);
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-accent-secondary);
  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-ripple-host;
  @include kima-disabled;
}

.kima-fab-menu__item--disabled {
  opacity: var(--kima-opacity-disabled);
  cursor: not-allowed;
}

/* 官方错峰（staggerDelays 简化为等差 40ms）：条目按序浮现。 */
.kima-fab-menu-item-enter-active {
  transition:
    transform var(--kima-duration-spring) var(--kima-ease-spring) var(--kima-fab-menu-item-delay, 0ms),
    opacity var(--kima-duration-base) var(--kima-curve-standard) var(--kima-fab-menu-item-delay, 0ms);
}

.kima-fab-menu-item-leave-active {
  transition:
    transform var(--kima-duration-fast) var(--kima-curve-standard),
    opacity var(--kima-duration-fast) var(--kima-curve-standard);
}

.kima-fab-menu-item-enter-from,
.kima-fab-menu-item-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.8);
}
</style>
