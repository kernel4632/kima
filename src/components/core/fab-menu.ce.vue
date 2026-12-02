<!-- FAB Menu FAB 展开菜单：M3E 官方复刻。
     官方几何（FabMenuElement + FabMenuItemElement）：
     触发钮 56px 圆；条目 min-height 56、全圆角药丸、label.large 字号；
     条目间 4px（--m3e-fab-menu-spacing space50）；
     展开方向：条目向上堆叠（viewportMargin 8 / menuOffset 8）；
     错峰：staggerDelays 按弹簧衰减错开条目出现时间。
     布局（FabMenuElement.ts:159 官方同构）：条目层绝对定位叠在触发钮上方，
     不占文档流——容器尺寸展开前后不变，触发钮纹丝不动，瞬移从结构上消失。
     调用示例：<kima-fab-menu v-model:open="open" label="操作" :items="items" /> -->
<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import KimaIcon from "./icon.ce.vue";
import { useNormalizedRadius } from "../../utils/radius.js";
import { useRipple } from "../../utils/ripple.js";
import { dismissInteraction } from "../../utils/interaction.js";
import { useModelState } from "../../utils/model.js";
import { register, unregister } from "../../utils/popup-manager.js";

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
  // 感知圆角：作用在触发钮上（菜单条目保持药丸）；不传时保持 20px 原值。
  radius: {
    type: [String, Number],
    default: null,
  },
  // 受控开关：显式传入（含 false）即以调用方为准，内部只发 update:open。
  open: Boolean,
});

const emit = defineEmits(["update:open", "select"]);
const [open, setOpen] = useModelState(props, "open", emit);
const root = ref(null);
const trigger = ref(null);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(trigger, () => props.radius);
useRipple(root);

const menuVariant = computed(() => ["primary", "secondary", "tertiary"].includes(props.variant) ? props.variant : "primary");

function toggle() {
  if (props.disabled) return;
  setOpen(!open.value);
}

function selectItem(item) {
  if (item.disabled) return;
  setOpen(false);
  emit("select", item.value);
}

/* Esc 关闭 + 外点关闭。菜单开着时 Esc 在 window 捕获层接住并
 * preventDefault（官方 dismissInteraction：阻止浏览器同时取消外层原生 dialog）；
 * 外点判定用 composedPath 包含关系，自定义元素/Shadow DOM 下不误伤。 */
function onGlobalKeydown(event) {
  if (open.value && event.key === "Escape") dismissInteraction(event, () => setOpen(false));
}

/* 小弹层登记：打开进全局互斥表，关闭/卸载注销；外点由 popup-manager 统一判
 * （原先自挂的 window pointerdown 已删除——同一份逻辑收归单点）。
 * 条目层不占文档流但也生在 root 里，composedPath 命中 root 即内部。 */
const popupId = `kima-fab-menu-${useId()}`;
let popupMounted = false;
const popupInside = (path) => path.includes(root.value);
function syncPopup(value) {
  if (!popupMounted) return;
  if (value) register(popupId, { close: () => setOpen(false), isInside: popupInside });
  else unregister(popupId);
}
watch(open, syncPopup);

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

watch(() => props.disabled, (value) => { if (value) setOpen(false); });
</script>

<template>
  <div ref="root" class="kima-fab-menu" :class="[`kima-fab-menu--${menuVariant}`, { 'kima-fab-menu--open': open }]">
    <!-- 官方同构（FabMenuElement.ts:159）：条目层绝对定位叠在触发钮上方，
         不占文档流——容器尺寸展开前后不变，触发钮位置恒定。
         本 demo 视觉居中对齐 trigger（官方是 top-end，这里取居中）。 -->
    <TransitionGroup name="kima-fab-menu-item" tag="div" class="kima-fab-menu__items">
      <button
        v-for="(item, index) in (open ? items : [])"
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
      ref="trigger"
      v-bind="radiusAttrs"
      :style="radiusStyle"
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
  /* 容器只含触发钮的占地：尺寸不随展开变，触发钮纹丝不动。 */
  display: inline-flex;
  position: relative;
}

/* 条目层：绝对定位叠在触发钮上方（官方 FabMenuElement.ts:159
 * position: absolute + positionAnchor "top-end" offset menuOffset=8 的居中变体），
 * 不占文档流——展开/收起全程零布局位移。列容器倒序堆叠：
 * 第一个条目贴 trigger 顶，后续依次向上。 */
.kima-fab-menu__items {
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  gap: var(--kima-space-1);
  /* 官方 menuOffset = 8（m3e fab-menu.js 常量），不是条目间的 space50=4。 */
  margin-bottom: var(--kima-space-2);
  pointer-events: none;
}

.kima-fab-menu__items > * {
  pointer-events: auto;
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
  /* 圆角归一到触发钮自身；不传 radius 时就是这一档。 */
  @include kima-radius;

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

/* 提高一级特异性：禁用条目的 `--disabled` opacity 0.38 会压过普通单类选择器，
 * 让它在进入时直接亮着出现；挂上 .kima-fab-menu__item 后从 0 起始，
 * 淡到 0.38 的目标值，错峰对禁用条目也成立。 */
.kima-fab-menu__item.kima-fab-menu-item-enter-from,
.kima-fab-menu__item.kima-fab-menu-item-leave-to {
  opacity: 0;
  /* 从 trigger 上方浮出：起点压回 trigger 位置、微缩。 */
  transform: translateY(12px) scale(0.8);
}
</style>
