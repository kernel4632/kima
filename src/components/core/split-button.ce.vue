<!-- Split Button 拆分按钮：M3E 官方复刻。
     官方几何（SplitButtonElement + m3e-canvas splitMetrics）：
     两段共享按钮高度，中间 2px 发丝缝（--m3e-split-button-*-between-spacing 2px）；
     尾段是图标钮：unselected 左右 13/17px（medium 档）、selected 对称 15px；
     hover 时内角从 extraSmall(4) 展到 medium(12)，箭头展开时旋转 180°。
     调用示例：<kima-split-button v-model:open="open" label="发送" :items="menuItems" /> -->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, useAttrs, watch } from "vue";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { PopoverRoot, PopoverContent } from "reka-ui";
import KimaIcon from "./icon.ce.vue";
import { useNormalizedRadius } from "../../utils/radius.js";
import { useRipple } from "../../utils/ripple.js";
import { dismissInteraction } from "../../utils/interaction.js";
import { useModelState } from "../../utils/model.js";
import { register, unregister } from "../../utils/popup-manager.js";
import { cancelPopupLeave, playPopupLeave } from "../../utils/popup-motion.js";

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
  // 感知圆角：作用在组合按钮的外端圆角上（内端保持发丝缝）；不传时保持原值。
  radius: {
    type: [String, Number],
    default: null,
  },
  // 受控开关：显式传入（含 false）即以调用方为准，内部只发 update:open。
  open: Boolean,
});

const emit = defineEmits(["update:open", "select", "click"]);
const [open, setOpen] = useModelState(props, "open", emit);
const attrs = useAttrs();
const mainButton = ref(null);
const trailButton = ref(null);
const root = ref(null);
const menu = ref(null);
/* 组合体是一个造型：外端圆角归一到整体短边（= 按钮高），内端保持官方 extraSmall(4)
 * 发丝缝关系。观察目标是外层组合体，两个分段共享同一个 --kima-radius-resolved。 */
const { radiusAttrs, radiusStyle } = useNormalizedRadius(root, () => props.radius);
useRipple(mainButton);
useRipple(trailButton);

const splitVariant = computed(() => ["filled", "tonal", "outlined", "elevated"].includes(props.variant) ? props.variant : "filled");

function toggleMenu() {
  if (props.disabled || !props.items.length) return;
  setOpen(!open.value);
}

function selectItem(item) {
  if (item.disabled) return;
  setOpen(false);
  emit("select", item.value);
}

/* 小弹层登记：打开进全局互斥表，关闭/卸载注销；外点由 popup-manager 统一判。
 * 菜单生在 root 内（Reka Popper 包装层也是 root 的子节点），composedPath 命中
 * root 即内部。 */
const popupId = `kima-split-button-${useId()}`;
let popupMounted = false;
const popupInside = (path) => path.includes(root.value) || path.includes(menu.value);
function syncPopup(value) {
  if (!popupMounted) return;
  if (value) register(popupId, { close: () => setOpen(false), isInside: popupInside });
  else unregister(popupId);
}
watch(open, syncPopup);

/* 小浮层进出（实现见 utils/popup-motion.js）：
 * 菜单只在打开 / 退场期间挂载——包装层每次打开都是新的，flip 才能按自然
 * 高度决定上下。进场由 @starting-style 自播，退场类由 watcher 手动挂。
 * leaving 必须同步置位：放 nextTick 里的话 v-if 同一帧已把菜单卸掉。 */
const leaving = ref(false);
let leaveSeq = 0;
watch(open, (value) => {
  if (value) {
    leaveSeq += 1;
    leaving.value = false;
    /* 退场途中重新打开：立刻摘掉 leave 相位，从当前帧反向。 */
    cancelPopupLeave(menu.value);
    return;
  }
  if (!menu.value) return;
  leaving.value = true; // 同步置位：渲染前保住菜单，退场播完再卸
  nextTick(() => {
    if (!menu.value || open.value) return;
    const seq = ++leaveSeq;
    playPopupLeave(menu.value, () => {
      if (seq !== leaveSeq) return;
      leaving.value = false;
    });
  });
});

/* Esc 关闭：菜单开着时在 window 捕获层接住，和 fab-menu / menu 同一种 dismiss 语义
 * （preventDefault 阻止浏览器同时取消外层原生 dialog）。 */
function onGlobalKeydown(event) {
  if (open.value && event.key === "Escape") dismissInteraction(event, () => setOpen(false));
}

onMounted(() => {
  popupMounted = true;
  syncPopup(open.value);
  window.addEventListener("keydown", onGlobalKeydown, true);
});
onBeforeUnmount(() => {
  popupMounted = false;
  unregister(popupId);
  window.removeEventListener("keydown", onGlobalKeydown, true);
});
</script>

<template>
  <div
    ref="root"
    v-bind="radiusAttrs"
    :style="radiusStyle"
    class="kima-split-button"
    :class="`kima-split-button--${splitVariant}`"
  >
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
    <PopoverRoot :open="open && !disabled" :modal="false">
      <!-- 定位交给 Reka Popper（reference = 组合体本身）：视口下方不够时自动翻到
           上方，data-side 写真实方向。菜单只在打开/退场期间挂载，包装层每次都是
           新的，flip 才能按自然高度决策。进场 @starting-style 自播，退场手动挂类。 -->
      <PopoverContent
        v-if="open || leaving"
        as-child
        :reference="root"
        side="bottom"
        align="start"
        :side-offset="4"
        :collision-padding="12"
        position-strategy="fixed"
        avoid-collisions
        hide-when-detached
        force-mount
      >
        <div ref="menu" class="kima-split-button__menu" role="menu" :aria-label="`${label} 菜单`">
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
      </PopoverContent>
    </PopoverRoot>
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
  /* 圆角数据挂在组合体上（外端两段共享同一个归一值）。 */
  @include kima-radius-vars;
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

/* 主段：外端胶囊（用户裁决），内端官方 extraSmall(4) 发丝缝。 */
.kima-split-button__main {
  @extend %split-skin;

  padding: 0 var(--kima-space-4);
  /* 20px = 高 40（--kima-button-height-s）的一半，饱和且不触发角缩放；官方实测同值。
     不能写 radius-full(999px)：宽 24 的尾段上 20+20 双外角和超边长，浏览器等比缩放全部四角，
     内角 4px 被连带压没（圆角和约束：任意边两角之和 ≤ 该边长度）。
     显式 radius：外端换归一值，内端保持发丝缝的 extraSmall（组合关系不拆）。 */
  border-radius: 20px var(--kima-radius-xs) var(--kima-radius-xs) 20px;
  background: var(--kima-color-primary);
  color: var(--kima-color-on-primary);

  .kima-split-button[data-kima-radius] > & {
    border-start-start-radius: var(--kima-radius-resolved);
    border-end-start-radius: var(--kima-radius-resolved);
  }
}

/* 尾段：正方图标钮，内端 4，外端胶囊同主段。 */
.kima-split-button__trail {
  @extend %split-skin;

  flex: none;
  /* M3E trailing-button 官方实测宽 48（图标钮自身 48 尺寸档）。 */
  width: var(--kima-touch-target);
  padding: 0 var(--kima-space-2);
  border-radius: var(--kima-radius-xs) 20px 20px var(--kima-radius-xs);
  background: var(--kima-color-primary);
  color: var(--kima-color-on-primary);

  /* 显式 radius：外端（右）换归一值，内端保持发丝缝的 extraSmall。 */
  .kima-split-button[data-kima-radius] > & {
    border-start-end-radius: var(--kima-radius-resolved);
    border-end-end-radius: var(--kima-radius-resolved);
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

/* 菜单弹层：弹层实色规则（kima-popup mixin）。
 * 定位由 Reka Popper 的 fixed 包装层接管，这里不再绝对定位——
 * 宽度保底 = 组合体宽（锚宽变量由 Popper 写在外层包装上，内层继承）。
 * transform-origin / 高度伸缩由 _tokens.scss 的小浮层选择器组统一管。 */
.kima-split-button__menu {
  z-index: 60;
  box-sizing: border-box;
  min-width: var(--reka-popper-anchor-width, max-content);
  max-width: calc(100vw - 24px);
  max-height: min(70vh, var(--reka-popper-available-height, 70vh));
  overflow: auto;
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
