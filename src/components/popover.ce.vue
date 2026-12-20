<!-- popover：弹层——触发件 + 锚定面板。只负责三件事：被交互弹出、控制开关（v-model:open +
     close/toggle）、外点与 Esc 关闭；面板内容完全归宿主（默认插槽填什么就行：菜单行、表单、
     提示文本……激活后收不收面板也由宿主自己接（watch 模型 / 按钮 @click 调 close））。
     面板是元素里的普通 div（fixed 定位跟触发件走、下方装不下翻上方），插槽内容常驻 innerHTML；
     打开时焦点移入面板首个可聚焦元素、关闭还给触发件。
     触发件默认 text 变体图标按钮（hugeicons:more 三点），trigger 插槽可换任何按钮。
     调用示例：<kima-popover label="更多操作">…面板内容…</kima-popover> -->
<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import KimaButton from "./button.ce.vue";
import KimaIcon from "./icon.ce.vue";

const openModel = defineModel<boolean>("open", { default: false });

withDefaults(defineProps<{
  /** 触发件文字；空着就是纯图标钮。 */
  label?: string;
  /** 触发件图标名，默认 hugeicons:more（三点）。 */
  icon?: string;
  /** 触发件样式变体，默认 text（行尾更多操作的惯例）。 */
  variant?: "filled" | "tonal" | "elevated" | "outlined" | "text";
  /** 触发件高度（像素）。 */
  height?: number;
  disabled?: boolean;
}>(), {
  label: "",
  icon: "hugeicons:more",
  variant: "text",
  height: 40,
  disabled: false,
});

const rootRef = ref<HTMLElement | null>(null);
const triggerRef = ref<HTMLElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);
/** 打开前的焦点元素：关闭后还回去，键盘焦点不丢。 */
let restoreFocus: HTMLElement | null = null;

/* 面板定位：fixed 跟触发件下沿（间隙 4），下方装不下翻到上方；打开后量面板高度再定 top。 */
function placePanel() {
  const trigger = triggerRef.value;
  const panel = panelRef.value;
  if (!trigger || !panel) return;
  const rect = trigger.getBoundingClientRect();
  const gap = 4;
  const margin = 12;
  panel.style.left = `${Math.max(margin, Math.min(rect.left, window.innerWidth - panel.offsetWidth - margin))}px`;
  const below = rect.bottom + gap;
  const fitsBelow = below + panel.offsetHeight <= window.innerHeight - margin;
  panel.style.top = fitsBelow ? `${below}px` : `${Math.max(margin, rect.top - panel.offsetHeight - gap)}px`;
}

function onOpen() {
  restoreFocus = document.activeElement as HTMLElement | null;
  /* 定位同步做：入场动画起播前面板就在正确位置，不会中途一跳。 */
  placePanel();
  nextTick(() => panelRef.value?.querySelector<HTMLElement>("input, button")?.focus());
  document.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("keydown", onKeydown);
}

function onClose() {
  document.removeEventListener("pointerdown", onPointerDown);
  document.removeEventListener("keydown", onKeydown);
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

/* 退场也播完再收（m3e AnimatePresence exit 同时长 160ms）：关闭先播退场动画，
 * 播完才切 visibility 收起。 */
const exiting = ref(false);
let closeTimer = 0;

watch(openModel, (isOpen) => {
  window.clearTimeout(closeTimer);
  if (isOpen) {
    exiting.value = false;
    onOpen();
    return;
  }
  exiting.value = true;
  closeTimer = window.setTimeout(() => (exiting.value = false), 160);
  onClose();
});

onBeforeUnmount(() => {
  window.clearTimeout(closeTimer);
  document.removeEventListener("pointerdown", onPointerDown);
  document.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <div ref="rootRef" class="kima-popover">
    <!-- 触发件即锚点：面板 fixed 跟它的 rect 走。 -->
    <div ref="triggerRef" class="kima-popover__trigger" @click="toggleTrigger">
      <slot name="trigger">
        <KimaButton :variant="variant" :height="height" :disabled="disabled" :aria-label="label || '更多操作'">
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
      :class="{
        'kima-popover__panel--closed': !openModel && !exiting,
        'kima-popover__panel--open': openModel,
        'kima-popover__panel--exiting': exiting,
      }"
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
  position: fixed;
  z-index: 1000;
  /* 缩放原点取锚定角：面板左对齐触发件下沿，故 top left。 */
  transform-origin: top left;
  box-sizing: border-box;
  width: max-content;
  min-width: 160px;
  max-width: calc(100vw - 24px);
  padding: 6px;
  border-radius: 18px;
  background: var(--kima-surface-container-low);
  box-shadow: 0 6px 20px rgb(0 0 0 / 0.16), 0 0 0 1px rgb(0 0 0 / 0.04);
}

/* 面板里的 tabs 竖排行是弹层行不是壳：去掉行自带的壳底与内边距——面板底（high）和行壳底
 * （highest）差一档，暗色下行成一块块补丁；透明后选中行交给滑动胶囊、悬停挂状态层。 */
.kima-popover__panel :deep(.kima-choice--tabs) {
  padding: 0;
  background: transparent;
}

/* 关闭用 visibility 不用 display：布局常驻，choice 的滑动胶囊挂载时就算得对几何
 * （display:none 时 offsetHeight 是 0，首开会是一根零高细条）。 */
.kima-popover__panel--closed {
  visibility: hidden;
}

/* 进/退场照 m3e Popover：160ms、隐藏态 opacity 0 + y -6 + scale 0.96、ease standard。 */
.kima-popover__panel--open {
  animation: kima-popover-in 160ms var(--kima-ease-standard);
}

.kima-popover__panel--exiting {
  animation: kima-popover-out 160ms var(--kima-ease-standard);
}

@keyframes kima-popover-in {
  from {
    opacity: 0;
    transform: translateY(-6px) scale(0.96);
  }
}

@keyframes kima-popover-out {
  to {
    opacity: 0;
    transform: translateY(-6px) scale(0.96);
  }
}

@media (prefers-reduced-motion: reduce) {
  .kima-popover__panel--open,
  .kima-popover__panel--exiting {
    animation: none;
  }
}
</style>
