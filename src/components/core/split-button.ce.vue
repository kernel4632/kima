<!-- Split Button 拆分按钮：M3E 官方复刻。
     官方几何（SplitButtonElement + m3e-canvas splitMetrics）：
     两段共享按钮高度，中间 2px 发丝缝（--m3e-split-button-*-between-spacing 2px）；
     尾段是图标钮：unselected 左右 13/17px（medium 档）、selected 对称 15px；
     hover 时内角从 extraSmall(4) 展到 medium(12)，箭头展开时旋转 180°。
     调用示例：<kima-split-button v-model:open="open" label="发送" :items="menuItems" /> -->
<script setup>
import { computed, ref, useAttrs } from "vue";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import KimaIcon from "./icon.ce.vue";
import { useRipple } from "../../utils/ripple.js";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  label: {
    type: String,
    default: "",
  },
  // M3E SplitButtonVariant: filled | tonal | outlined | elevated。
  variant: {
    type: String,
    default: "filled",
  },
  // 菜单条目：{ value, label, disabled? }。
  items: {
    type: Array,
    default: () => [],
  },
  disabled: Boolean,
});

const emit = defineEmits(["update:open", "select", "click"]);
const open = defineModel("open", { type: Boolean, default: false });
const attrs = useAttrs();
const mainButton = ref(null);
const trailButton = ref(null);
useRipple(mainButton);
useRipple(trailButton);

const splitVariant = computed(() => ["filled", "tonal", "outlined", "elevated"].includes(props.variant) ? props.variant : "filled");

function toggleMenu() {
  if (props.disabled || !props.items.length) return;
  open.value = !open.value;
}

function selectItem(item) {
  if (item.disabled) return;
  open.value = false;
  emit("select", item.value);
}
</script>

<template>
  <div class="kima-split-button" :class="`kima-split-button--${splitVariant}`">
    <button
      ref="mainButton"
      class="kima-split-button__main"
      :disabled="disabled"
      v-bind="attrs"
      @click="emit('click', $event)"
    >
      <span>{{ label }}</span>
    </button>
    <button
      ref="trailButton"
      class="kima-split-button__trail"
      :class="{ 'kima-split-button__trail--open': open }"
      :disabled="disabled"
      :aria-expanded="open"
      aria-haspopup="menu"
      :aria-label="`${label} 更多选项`"
      @click="toggleMenu"
    >
      <kima-icon :icon="ArrowDown01Icon" :size="20" />
    </button>
    <Transition name="kima-popup">
      <div v-if="open" class="kima-split-button__menu" role="menu" :aria-label="`${label} 菜单`">
        <button
          v-for="item in items"
          :key="item.value"
          class="kima-split-button__menu-item"
          role="menuitem"
          :disabled="item.disabled"
          @click="selectItem(item)"
        >
          {{ item.label }}
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-split-button {
  position: relative;
  display: inline-flex;
  align-items: stretch;
  /* 官方发丝缝：2px。 */
  gap: 2px;
}

%split-skin {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  box-sizing: border-box;
  min-height: var(--kima-button-height-s);
  cursor: pointer;
  user-select: none;
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-label-large);
  font-weight: var(--kima-font-weight-semi-bold);
  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-ripple-host;
  @include kima-disabled;
}

/* 主段：外端全圆，内端官方 extraSmall(4)；hover 展到 medium(12)。 */
.kima-split-button__main {
  @extend %split-skin;

  padding: 0 var(--kima-space-4);
  border-radius: var(--kima-radius-lg) var(--kima-radius-xs) var(--kima-radius-xs) var(--kima-radius-lg);
  background: var(--kima-color-primary);
  color: var(--kima-color-on-primary);

  &:hover:not(:disabled) {
    border-radius: var(--kima-radius-lg) var(--kima-radius-md) var(--kima-radius-md) var(--kima-radius-lg);
  }
}

/* 尾段：正方图标钮，内端 4 外端全圆；hover 内角同展。 */
.kima-split-button__trail {
  @extend %split-skin;

  flex: none;
  width: var(--kima-space-6);
  padding: 0 var(--kima-space-2);
  border-radius: var(--kima-radius-xs) var(--kima-radius-lg) var(--kima-radius-lg) var(--kima-radius-xs);
  background: var(--kima-color-primary);
  color: var(--kima-color-on-primary);

  &:hover:not(:disabled) {
    border-radius: var(--kima-radius-md) var(--kima-radius-lg) var(--kima-radius-lg) var(--kima-radius-md);
  }

  /* 官方：菜单展开时箭头旋转 180°。 */
  .kima-split-button__trail--open &,
  &.kima-split-button__trail--open {
    :deep(svg) {
      transform: rotate(180deg);
    }
  }
}

.kima-split-button--tonal {
  .kima-split-button__main,
  .kima-split-button__trail {
    background: var(--kima-color-accent-secondary);
    color: var(--kima-color-on-accent-secondary);
  }
}

.kima-split-button--outlined {
  .kima-split-button__main,
  .kima-split-button__trail {
    background: transparent;
    color: var(--kima-color-on-surface);
    border: var(--kima-outline-width) solid var(--kima-color-outline);
  }
}

.kima-split-button--elevated {
  .kima-split-button__main,
  .kima-split-button__trail {
    background: var(--kima-color-surface-container-low);
    color: var(--kima-color-on-surface);
    box-shadow: var(--kima-elevation-1);
  }
}

/* 菜单弹层：弹层实色规则（kima-popup mixin）。 */
.kima-split-button__menu {
  position: absolute;
  top: calc(100% + var(--kima-space-1));
  left: 0;
  z-index: 60;
  min-width: 100%;
  display: flex;
  flex-direction: column;
  padding: var(--kima-space-2);
  @include kima-popup;
  border-radius: var(--kima-radius-lg);
}

.kima-split-button__menu-item {
  display: flex;
  align-items: center;
  min-height: 40px;
  padding: 0 var(--kima-space-3);
  border: 0;
  border-radius: var(--kima-radius-md);
  background: transparent;
  color: var(--kima-color-on-surface);
  font-size: var(--kima-font-size-label-large);
  text-align: start;
  cursor: pointer;
  @include kima-state-layer;
  @include kima-disabled;

  &:disabled {
    opacity: var(--kima-opacity-disabled);
  }
}
</style>
