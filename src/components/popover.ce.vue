<!-- popover：弹层——触发件 + 锚定面板。只负责三件事：被交互弹出、控制开关（v-model:open +
     close/toggle）、外点与 Esc 关闭；面板内容完全归宿主（默认插槽填什么就行：菜单行、表单、
     提示文本……激活后收不收面板也由宿主自己接（watch 模型 / 按钮 @click 调 close））。
     面板是元素里的普通 div（fixed 定位跟触发件走、下方装不下翻上方），插槽内容常驻 innerHTML；
     打开时焦点移入面板首个可聚焦元素、关闭还给触发件。
     触发件默认 text 变体图标按钮（hugeicons:more 三点），trigger 插槽可换任何按钮。
     属性 doc：label 触发件文字 / icon 触发件图标 / variant 触发件变体 / height 触发件高度 /
     disabled 禁用 / radius 弹面圆角 / anchor 锚点元素 / hideTrigger 不渲染触发件。
     调用示例：<kima-popover label="更多操作">…面板内容…</kima-popover> -->
<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import KimaButton from "./button.ce.vue";
import KimaIcon from "./icon.ce.vue";
import { useRadius } from "../utils/radius.ts";

const openModel = defineModel<boolean>("open", { default: false });

/* ---- props 与默认值（逐属性 doc 见头注释） ---- */
const props = withDefaults(
  defineProps<{
    label?: string;
    icon?: string;
    variant?: "filled" | "tonal" | "elevated" | "outlined" | "text";
    height?: number;
    disabled?: boolean;
    radius?: string | number | null;
    anchor?: HTMLElement | null;
    hideTrigger?: boolean;
  }>(),
  {
    label: "",
    icon: "hugeicons:more",
    variant: "text",
    height: 40,
    disabled: false,
    anchor: null,
    hideTrigger: false,
  },
);

const rootRef = ref<HTMLElement | null>(null);
const triggerRef = ref<HTMLElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);
const { radiusStyle } = useRadius(() => props.radius);
/** 打开前的焦点元素：关闭后还回去，键盘焦点不丢。 */
let restoreFocus: HTMLElement | null = null;

/* 面板定位：absolute 挂 .kima-popover（relative）下跟触发件下沿（间隙 4），下方装不下翻到上方；
   打开后量面板高度再定 top。不用 fixed：fixed 面板开关时跳位置，m3e 滑杆等锚点缓存组件
   的 clientStart 会停在旧位置，值与拖拽全错；absolute 下面板视口位置开关前后不变。 */
function placePanel() {
  const anchorEl = props.anchor ?? triggerRef.value;
  const panel = panelRef.value;
  const root = rootRef.value;
  if (!anchorEl || !panel || !root) return;
  const rect = anchorEl.getBoundingClientRect();
  const rootRect = root.getBoundingClientRect();
  const gap = 4;
  const margin = 12;
  /* 给了锚点：面板宽不小于锚点宽（下拉字段选项列表跟字段同宽）。 */
  if (props.anchor) panel.style.minWidth = `${rect.width}px`;
  panel.style.left = `${Math.max(margin, Math.min(rect.left, window.innerWidth - panel.offsetWidth - margin)) - rootRect.left}px`;
  const below = rect.bottom + gap;
  const fitsBelow = below + panel.offsetHeight <= window.innerHeight - margin;
  const topViewport = fitsBelow
    ? below
    : Math.max(margin, rect.top - panel.offsetHeight - gap);
  panel.style.top = `${topViewport - rootRect.top}px`;
  /* 缩放原点取朝触发件的那边（m3e menu：--bottom → top、--top → bottom）。 */
  panel.style.transformOrigin = fitsBelow ? "top" : "bottom";
}

function onOpen() {
  restoreFocus = document.activeElement as HTMLElement | null;
  /* 定位同步做：入场动画起播前面板就在正确位置，不会中途一跳。 */
  placePanel();
  nextTick(() =>
    panelRef.value?.querySelector<HTMLElement>("input, button")?.focus(),
  );
  document.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("keydown", onKeydown);
  /* 自动跟随（m3e positionAnchor 同款语义）：滚动/窗口变化时锚点 moved，面板重定位。
   * scroll 用捕获层：内层容器滚动也收得到。 */
  window.addEventListener("scroll", placePanel, true);
  window.addEventListener("resize", placePanel);
}

function onClose() {
  document.removeEventListener("pointerdown", onPointerDown);
  document.removeEventListener("keydown", onKeydown);
  window.removeEventListener("scroll", placePanel, true);
  window.removeEventListener("resize", placePanel);
  /* 还焦点推迟到下一个宏任务：外点关闭时 pointerdown 先收面板，随后的 click 会把焦点
   * 抢去 body；等 click 派完再还，触发件才留得住焦点。 */
  const restore = restoreFocus;
  restoreFocus = null;
  setTimeout(() => restore?.focus(), 0);
}

/* 外点关闭：点触发件与面板内部都不算外点。 */
function onPointerDown(event: PointerEvent) {
  const path = event.composedPath();
  if (rootRef.value && path.includes(rootRef.value)) return;
  openModel.value = false;
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") openModel.value = false;
}

function toggleTrigger() {
  openModel.value = !openModel.value;
}

/* 命令式 API：宿主不开 v-model 也能直接收/翻面板（#33）。 */
function close() {
  openModel.value = false;
}

function toggle() {
  openModel.value = !openModel.value;
}

defineExpose({ close, toggle });

watch(openModel, (isOpen) => (isOpen ? onOpen() : onClose()));

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onPointerDown);
  document.removeEventListener("keydown", onKeydown);
  window.removeEventListener("scroll", placePanel, true);
  window.removeEventListener("resize", placePanel);
});
</script>

<template>
  <div ref="rootRef" class="kima-popover">
    <!-- 触发件即锚点：面板 fixed 跟它的 rect 走；hideTrigger 用 v-show 收起（开关归宿主），
         插槽内容留在 DOM 里——原生宿主的插槽契约（v-if 会把 slot-trigger 内容整个删掉）。 -->
    <div
      v-show="!hideTrigger"
      ref="triggerRef"
      class="kima-popover__trigger"
      @click="toggleTrigger"
    >
      <slot name="trigger">
        <KimaButton
          :variant="variant"
          :height="height"
          :disabled="disabled"
          :aria-label="label || '更多操作'"
        >
          <template #icon><KimaIcon :icon="icon" :size="20" /></template>
          {{ label }}
        </KimaButton>
      </slot>
    </div>

    <!-- 面板常驻 DOM：关闭时 CSS 收起，插槽内容留在 innerHTML 里（原生宿主的插槽契约）。
         面板内激活语义归宿主：radio 行选中、按钮条目点击收不收面板由宿主接。 -->
    <div
      ref="panelRef"
      class="kima-popover__panel"
      :class="{ 'kima-popover__panel--open': openModel }"
      :style="radiusStyle"
    >
      <slot />
    </div>
  </div>
</template>

<style scoped lang="scss">
.kima-popover {
  position: relative;
  display: inline-flex;
}

.kima-popover__trigger {
  display: inline-flex;
}

/* 弹面：圆角实色 + 投影；fixed 跟触发件走、跳出文档流不受父级裁切。底色与 choice 壳同档
 * （surface-container-high）：宿主塞进来的 tabs 竖排行壳色自然融合。 */
/* 弹面照 m3e Popover：圆角 18、内边距 6、surfaceContainerLow 底、双层投影；
 * fixed 跟触发件走、跳出文档流不受父级裁切。 */
.kima-popover__panel {
  position: absolute;
  z-index: 1000;
  width: max-content;
  min-width: 160px;
  max-width: calc(100vw - 24px);
  padding: 6px;
  border-radius: 18px;
  background: var(--kima-surface-container-low);
  box-shadow:
    0 6px 20px rgb(0 0 0 / 0.16),
    0 0 0 1px rgb(0 0 0 / 0.04);
  /* 静息态照 m3e menu：收起 scaleY(0.8) + 透明；原点由 placePanel 按翻向设（top/bottom）。 */
  transform: scaleY(0.8);
  opacity: 0;
  visibility: hidden;
  transition:
    opacity var(--kima-duration-fast) var(--kima-ease-standard),
    transform var(--kima-duration-fast) var(--kima-ease-standard),
    visibility var(--kima-duration-fast) allow-discrete;
}

/* 打开照 m3e web menu：scaleY(1) + bounce-open 弹簧竖直展开（scaleY 0→1），
 * opacity 淡入走 transition；关闭反向收（transition 播完 visibility 离散切隐）。 */
.kima-popover__panel--open {
  transform: scaleY(1);
  opacity: 1;
  visibility: visible;
  animation: kima-popover-bounce var(--kima-spring-spatial);
}

@keyframes kima-popover-bounce {
  from {
    transform: scaleY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .kima-popover__panel,
  .kima-popover__panel--open {
    transition: none;
    animation: none;
  }
}
</style>
