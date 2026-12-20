<!-- menu：下拉菜单——触发件 + 锚定弹层面板。面板里放动作条目（默认插槽，通常用 KimaChoice
     tabs 竖排条目同组 radio：方向键漫游是原生 radio 组免费送的、选中行垫滑动胶囊）；
     面板是元素里的普通 div（fixed 定位跟触发件走），插槽内容常驻 innerHTML，原生宿主直接可用；
     打开时面板贴触发件下沿、空间不够翻到上方；Esc 与外点关闭；打开时焦点移入面板首项、关闭还给触发件。
     单选条目（radio）选中即执行：面板收起；多选条目（checkbox）保持展开等下一个。
     触发件默认 text 变体图标按钮（hugeicons:more 三点），trigger 插槽可换任何按钮。
     分组标题、分隔线、破坏性红字行由宿主在面板里摆。
     调用示例：<kima-menu label="更多操作">…条目…</kima-menu> -->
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
  nextTick(() => {
    placePanel();
    panelRef.value?.querySelector<HTMLElement>("input")?.focus();
  });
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

/* 方向键漫游时选中的移动不发「激活」：面板 keydown 记一笔，change 里见到就跳过收起。 */
let navViaKeys = false;

function onPanelKeydown(event: KeyboardEvent) {
  if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) navViaKeys = true;
  /* Enter 是激活：单选行直接收面板（选中态已由方向键/空格就位）。 */
  if (event.key === "Enter") openModel.value = false;
}

/* 单选条目激活即执行：面板收起——没选中的行靠 change（值变了），已选中的行不发 change，
 * 靠 pointerdown 认（鼠标按 radio 行就收，多选 checkbox 行不收）；方向键漫游引起的 change 不算激活。 */
function onPanelChange(event: Event) {
  const target = event.target as HTMLInputElement;
  if (navViaKeys) {
    navViaKeys = false;
    return;
  }
  if (target.type === "radio") openModel.value = false;
}

function toggleTrigger() {
  openModel.value = !openModel.value;
}

/* 面板内任意按钮（动作行：重复/删除/移动这类条目）激活即收面板——M3 menu 的 menuitem 语义。 */
function onPanelClick(event: MouseEvent) {
  if ((event.target as Element).closest("button")) openModel.value = false;
}

/* 命令式 API：宿主不开 v-model 也能直接收/翻面板（#33）。 */
function close() {
  openModel.value = false;
}

function toggle() {
  openModel.value = !openModel.value;
}

defineExpose({ close, toggle });

/* 鼠标/触摸按下 radio 行即激活：面板当场收起（pointerdown 先于 change）。
 * 键盘方向键/空格不产生 pointerdown，不会误收；键盘选中靠 change 收。 */
function onPanelPointerDown(event: PointerEvent) {
  const choice = (event.target as Element).closest(".kima-choice");
  const input = choice?.querySelector("input");
  if (input?.type === "radio") openModel.value = false;
}

watch(openModel, (isOpen) => (isOpen ? onOpen() : onClose()));
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onPointerDown);
  document.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <div ref="rootRef" class="kima-menu">
    <!-- 触发件即锚点：面板 fixed 跟它的 rect 走。 -->
    <div ref="triggerRef" class="kima-menu__trigger" @click="toggleTrigger">
      <slot name="trigger">
        <KimaButton :variant="variant" :height="height" :disabled="disabled" :aria-label="label || '更多操作'">
          <template #icon><KimaIcon :icon="icon" :size="20" /></template>
          {{ label }}
        </KimaButton>
      </slot>
    </div>

    <!-- 面板常驻 DOM：关闭时 CSS 收起，插槽内容留在 innerHTML 里（原生宿主的插槽契约）。 -->
    <div
      ref="panelRef"
      class="kima-menu__panel"
      :class="{ 'kima-menu__panel--closed': !openModel }"
      @change="onPanelChange"
      @pointerdown="onPanelPointerDown"
      @click="onPanelClick"
      @keydown="onPanelKeydown"
    >
      <slot />
    </div>
  </div>
</template>

<style scoped lang="scss">
.kima-menu {
  position: relative;
  display: inline-flex;
}

.kima-menu__trigger {
  display: inline-flex;
}

/* 弹面：圆角实色 + 投影；fixed 跟触发件走、跳出文档流不受父级裁切。底色与 choice 壳同档
 * （surface-container-high）：宿主塞进来的 tabs 竖排行壳色自然融合，菜单不替宿主改条目样式。 */
.kima-menu__panel {
  position: fixed;
  z-index: 1000;
  box-sizing: border-box;
  width: max-content;
  min-width: 160px;
  max-width: calc(100vw - 24px);
  padding: 8px;
  border-radius: 12px;
  background: var(--kima-surface-container-high);
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.18);
}

/* 面板里的行是菜单行不是壳：去掉 tabs 竖排自带的壳底与内边距——面板底（high）和行壳底
 * （highest）差一档，暗色下行成一块块补丁；透明后选中行交给滑动胶囊、悬停挂状态层。 */
.kima-menu__panel :deep(.kima-choice--tabs) {
  padding: 0;
  background: transparent;
}

/* 关闭用 visibility 不用 display：布局常驻，choice 的滑动胶囊挂载时就算得对几何
 * （display:none 时 offsetHeight 是 0，首开会是一根零高细条）。 */
.kima-menu__panel--closed {
  visibility: hidden;
}
</style>
