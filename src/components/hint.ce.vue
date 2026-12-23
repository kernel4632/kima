<!-- hint：锚定浮面板——默认槽包触发件（任意组件），content 插槽装浮出内容（不传回落 text 纯文字）。
     trigger 属性切手感：hover（默认，悬停/聚焦出、离开延迟收）/ click（点击开关、外点与 Esc 关、
     开时焦点移入面板、关时还焦点）/ both 两套都生效。内建：按下不消失、打开期间每帧重定位（跟手）、
     没内容不开空气泡；v-model:open 双向（宿主可反向开关），anchor 属性接外部元素当锚点。
     属性 doc：text 提示文字 / trigger 触发方式 / placement 方向（bottom/top/left/right，默认 bottom）/
     delay 出现延迟毫秒 / radius 气泡圆角（默认 8）/ background 气泡底色（默认 inverse-surface）/
     padding 气泡内边距（默认 4px 8px）/ anchor 锚点元素 / hideTrigger 不渲染触发件。
     调用示例：<kima-hint text="保存"><kima-button>保存</kima-button></kima-hint> -->
<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, useId, useSlots, watch } from "vue";
import { useRadius } from "../utils/radius.ts";

const props = withDefaults(
  defineProps<{
    text?: string;
    trigger?: "hover" | "click" | "both";
    placement?: "bottom" | "top" | "left" | "right";
    delay?: number;
    radius?: string | number | null;
    background?: string;
    padding?: string;
    anchor?: HTMLElement | null;
    hideTrigger?: boolean;
  }>(),
  {
    text: "",
    trigger: "hover",
    placement: "bottom",
    delay: 150,
    radius: null,
    background: undefined,
    padding: undefined,
    anchor: null,
    hideTrigger: false,
  },
);

const openModel = defineModel<boolean>("open", { default: false });

const rootRef = ref<HTMLElement | null>(null);
const bubbleRef = ref<HTMLElement | null>(null);
const bubbleId = useId();
const { radiusStyle } = useRadius(() => props.radius);
/** 消失延迟固定：鼠标离开等 150ms 再收，斜着划过触发件不闪。 */
const CLOSE_DELAY = 150;
let openTimer: ReturnType<typeof setTimeout> | null = null;
let closeTimer: ReturnType<typeof setTimeout> | null = null;
/** 打开前的焦点元素：click 模式关闭后还回去，键盘焦点不丢。 */
let restoreFocus: HTMLElement | null = null;

const slots = useSlots();
const instance = getCurrentInstance();

/** 触发方式开关：hover 套悬停/聚焦机械，click 套点击/外点/Esc/焦点机械。 */
const hoverOn = computed(() => props.trigger === "hover" || props.trigger === "both");
const clickOn = computed(() => props.trigger === "click" || props.trigger === "both");

/** content 插槽有没有内容：Vue SFC 模式看 $slots；原生自定义元素（CE）模式 $slots 是空的，
 *  轻 DOM 子节点被元素收进 ce._slots（按 slot 属性分组），看那里。
 *  有内容 = 可交互气泡，没内容 = 只读气泡。 */
const interactive = computed(() => {
  if (slots.content) return true;
  const ce = (instance as { ce?: { _slots?: Record<string, unknown[]> } } | null)?.ce;
  return !!(ce && ce._slots && ce._slots.content);
});

/* 面板定位：fixed 跟锚点（anchor 属性或触发件包装）rect 走，间隙 4、边距 12；首选方向装不下翻对面。 */
function place() {
  const anchorEl = props.anchor ?? rootRef.value;
  const bubble = bubbleRef.value;
  if (!anchorEl || !bubble) return;
  const rect = anchorEl.getBoundingClientRect();
  const gap = 4;
  const margin = 12;
  /* 给了锚点：面板宽不小于锚点宽（下拉字段选项列表跟字段同宽）。 */
  if (props.anchor) bubble.style.minWidth = `${rect.width}px`;
  const w = bubble.offsetWidth;
  const h = bubble.offsetHeight;
  let placement = props.placement;
  if (placement === "bottom" && rect.bottom + gap + h > window.innerHeight - margin) placement = "top";
  else if (placement === "top" && rect.top - gap - h < margin) placement = "bottom";
  else if (placement === "left" && rect.left - gap - w < margin) placement = "right";
  else if (placement === "right" && rect.right + gap + w > window.innerWidth - margin) placement = "left";
  let left: number;
  let top: number;
  if (placement === "bottom" || placement === "top") {
    left = Math.max(margin, Math.min(rect.left + rect.width / 2 - w / 2, window.innerWidth - margin - w));
    top = placement === "bottom" ? rect.bottom + gap : rect.top - gap - h;
  } else {
    top = Math.max(margin, Math.min(rect.top + rect.height / 2 - h / 2, window.innerHeight - margin - h));
    left = placement === "right" ? rect.right + gap : rect.left - gap - w;
  }
  /* 压缩原点取朝触发件的那边（m3e menu：--bottom → top、--top → bottom）。 */
  bubble.style.transformOrigin =
    placement === "bottom" ? "top" : placement === "top" ? "bottom" : "center";
  bubble.style.left = `${left}px`;
  bubble.style.top = `${top}px`;
}

function show() {
  /* 没内容可显（text 空且没给 content 插槽）不开：宿主关着显示时悬停触发件不出空气泡。 */
  if (!props.text && !interactive.value) return;
  /* 鼠标从缝里跨回面板（或从面板回触发件）时取消收起，不重新走出现延迟。 */
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  if (openTimer || openModel.value) return;
  openTimer = setTimeout(() => {
    openTimer = null;
    place();
    openModel.value = true;
  }, hoverOn.value ? props.delay : 0);
}

function hide() {
  /* 按下期间不消失：拖拽/长按中触发件带着面板走，松手再按悬停状态决定收不收。 */
  if (pressed.value) return;
  if (openTimer) {
    clearTimeout(openTimer);
    openTimer = null;
  }
  if (closeTimer) return;
  closeTimer = setTimeout(() => {
    closeTimer = null;
    openModel.value = false;
  }, CLOSE_DELAY);
}

function onEnter() {
  if (hoverOn.value) show();
}

/* click 模式：点触发件开关；点面板内部不算（面板是触发件包装的孩子，click 会冒上来）。 */
function onTriggerClick(event: MouseEvent) {
  if (!clickOn.value) return;
  if (bubbleRef.value && event.target instanceof Node && bubbleRef.value.contains(event.target)) return;
  openModel.value = !openModel.value;
}

/* click 模式：鼠标离开触发件不收面板（外点才收），悬停模式才走延迟收起。 */
function onLeave() {
  if (hoverOn.value) hide();
}

/* ---- 按下不消失：按下挂起收起，松手时（hover 系且）鼠标已不在触发件上才收。
 * 纯 click 模式松手不挂收起定时器：触屏「松手 → 合成 click」序下，松手挂的 150ms
 * 收起定时器会在 click 打开面板后到期，把刚开的面板又收回去（issue #35）。 ---- */
const pressed = ref(false);
function onPointerUp() {
  if (!pressed.value) return;
  pressed.value = false;
  if (hoverOn.value && !rootRef.value?.matches(":hover")) hide();
}

/* ---- 跟手：打开期间每帧重定位，触发件移动（拖拽）面板跟着走 ---- */
let followRaf = 0;
function followLoop() {
  place();
  followRaf = requestAnimationFrame(followLoop);
}

/* ---- click 模式机械：外点关、Esc 关、开时焦点移入面板、关时还焦点、滚动窗口重定位 ---- */
function onPointerDown(event: PointerEvent) {
  const path = event.composedPath();
  if (rootRef.value && path.includes(rootRef.value)) return;
  openModel.value = false;
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") openModel.value = false;
}
function bindCloseListeners() {
  document.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("keydown", onKeydown);
  /* 自动跟随：滚动/窗口变化时锚点 moved，面板重定位；scroll 用捕获层收内层容器滚动。 */
  window.addEventListener("scroll", place, true);
  window.addEventListener("resize", place);
}
function unbindCloseListeners() {
  document.removeEventListener("pointerdown", onPointerDown);
  document.removeEventListener("keydown", onKeydown);
  window.removeEventListener("scroll", place, true);
  window.removeEventListener("resize", place);
}

watch(openModel, (isOpen) => {
  cancelAnimationFrame(followRaf);
  if (isOpen) {
    /* 定位同步做：入场动画起播前面板就在正确位置，不会中途一跳。 */
    place();
    if (clickOn.value) {
      restoreFocus = document.activeElement as HTMLElement | null;
      nextTick(() => bubbleRef.value?.querySelector<HTMLElement>("input, button")?.focus());
      bindCloseListeners();
    }
    followRaf = requestAnimationFrame(followLoop);
  } else {
    unbindCloseListeners();
    /* 还焦点推迟到下一个宏任务：外点关闭时 pointerdown 先收面板，随后的 click 会把焦点抢去 body。 */
    const restore = restoreFocus;
    restoreFocus = null;
    if (restore) setTimeout(() => restore.focus(), 0);
  }
});

/** 命令式 API：宿主不开 v-model 也能直接收/翻面板。 */
function close() {
  openModel.value = false;
}
function toggle() {
  openModel.value = !openModel.value;
}
defineExpose({ close, toggle });

onMounted(() => {
  const root = rootRef.value;
  const bubble = bubbleRef.value;
  if (root && bubble) {
    [...root.children]
      .filter((el) => el !== bubble)
      .forEach((el) => el.setAttribute("aria-describedby", bubble.id));
  }
  /* 松手可能发生在触发件外（拖拽甩出去）：window 上收 pointerup 才能解挂起。 */
  window.addEventListener("pointerup", onPointerUp);
});

onBeforeUnmount(() => {
  if (openTimer) clearTimeout(openTimer);
  if (closeTimer) clearTimeout(closeTimer);
  cancelAnimationFrame(followRaf);
  unbindCloseListeners();
  window.removeEventListener("pointerup", onPointerUp);
});
</script>

<template>
  <div
    v-show="!hideTrigger"
    ref="rootRef"
    class="kima-hint"
    @mouseenter="onEnter"
    @mouseleave="onLeave"
    @focusin="onEnter"
    @focusout="onLeave"
    @pointerdown="pressed = true"
    @click="onTriggerClick"
  >
    <slot />
    <div
      :id="bubbleId"
      ref="bubbleRef"
      class="kima-hint__bubble"
      :class="{ 'kima-hint__bubble--open': openModel, 'kima-hint__bubble--interactive': interactive }"
      :style="[radiusStyle, background ? { background } : null, padding ? { padding } : null]"
      role="tooltip"
    >
      <slot name="content">{{ text }}</slot>
    </div>
  </div>
</template>

<style scoped lang="scss">
.kima-hint {
  position: relative;
  display: inline-flex;
}

/* 气泡默认圆角 8：小气泡柔角不完全 pill；宿主传 radius 覆盖。 */
.kima-hint__bubble {
  position: fixed;
  z-index: 1000;
  width: max-content;
  min-height: 24px;
  max-width: 320px;
  max-height: 56px;
  overflow: hidden;
  padding: 4px 8px;
  border-radius: 8px;
  background: var(--kima-inverse-surface);
  color: var(--kima-inverse-on-surface);
  font-size: var(--kima-hint-font, 12px);
  font-weight: 400;
  line-height: 16px;
  box-shadow: 0 2px 6px rgb(0 0 0 / 0.15);
  /* 只读气泡不接鼠标，鼠标直接穿过；content 插槽给了内容才接（见 --interactive）。 */
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  /* 静息态收起压扁 scaleY(0.8)；原点由 place() 按翻向设（下→top、上→bottom）。 */
  transform: scaleY(0.8);
  transition:
    opacity var(--kima-duration-fast) var(--kima-ease-standard),
    transform var(--kima-duration-fast) var(--kima-ease-standard),
    visibility var(--kima-duration-fast) allow-discrete;
}

/* 菜单面（content 插槽有内容）：不裁高度、吃宿主内边距与底色。 */
.kima-hint__bubble--interactive {
  pointer-events: auto;
  max-height: none;
}

.kima-hint__bubble--open {
  opacity: 1;
  visibility: visible;
  transform: scaleY(1);
  /* 打开带一点过冲弹簧竖直展开（scaleY 0→1），关闭反向收。 */
  animation: kima-hint-bounce var(--kima-spring-spatial);
}

@keyframes kima-hint-bounce {
  from {
    transform: scaleY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .kima-hint__bubble {
    transition: none;
    animation: none;
  }
}
</style>
