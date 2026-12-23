<!-- hint：悬停提示面板——默认槽包触发件，悬停/聚焦浮出面板。内容两种给法：
     text 属性给纯文字（只读 tooltip 手感，气泡不接鼠标）；content 插槽塞操作组件
     （hovercard 手感：气泡接鼠标，鼠标移进气泡不收，触发件与气泡之间 4px 的缝
     靠 150ms 消失延迟跨过去）。出现延迟归 delay 属性（默认 150ms），消失延迟固定 150ms；
     focusin/focusout 也触发，键盘可达。
     属性 doc：text 提示文字 / placement 方向（bottom/top/left/right，默认 bottom）/
     delay 出现延迟毫秒 / radius 气泡圆角 / background 气泡底色（默认 inverse-surface）。
     调用示例：<kima-hint text="保存"><kima-button>保存</kima-button></kima-hint> -->
<script setup lang="ts">
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref, useId, useSlots, watch } from "vue";
import { useRadius } from "../utils/radius.ts";

const props = withDefaults(
  defineProps<{
    text?: string;
    placement?: "bottom" | "top" | "left" | "right";
    delay?: number;
    radius?: string | number | null;
    background?: string;
  }>(),
  {
    text: "",
    placement: "bottom",
    delay: 150,
    radius: null,
    background: undefined,
  },
);

const rootRef = ref<HTMLElement | null>(null);
const bubbleRef = ref<HTMLElement | null>(null);
const visible = ref(false);
const bubbleId = useId();
const { radiusStyle } = useRadius(() => props.radius);
/** 消失延迟固定：鼠标离开等 150ms 再收，斜着划过触发件不闪。 */
const CLOSE_DELAY = 150;
let openTimer: ReturnType<typeof setTimeout> | null = null;
let closeTimer: ReturnType<typeof setTimeout> | null = null;

const slots = useSlots();
const instance = getCurrentInstance();

/** content 插槽有没有内容：Vue SFC 模式看 $slots；原生自定义元素（CE）模式 $slots 是空的，
 *  轻 DOM 子节点被元素收进 ce._slots（按 slot 属性分组），看那里。
 *  有内容 = 可交互气泡（hovercard 手感），没内容 = 只读气泡（tooltip 手感）。 */
const interactive = computed(() => {
  if (slots.content) return true;
  const ce = (instance as { ce?: { _slots?: Record<string, unknown[]> } } | null)?.ce;
  return !!(ce && ce._slots && ce._slots.content);
});

/* 气泡定位：fixed 跟触发件 rect 走，间隙 4、边距 12；首选方向装不下翻对面。 */
function place() {
  const root = rootRef.value;
  const bubble = bubbleRef.value;
  if (!root || !bubble) return;
  const rect = root.getBoundingClientRect();
  const gap = 4;
  const margin = 12;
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
  bubble.style.left = `${left}px`;
  bubble.style.top = `${top}px`;
}

function show() {
  /* 没内容可显（text 空且没给 content 插槽）不开：宿主关着显示时悬停触发件不出空气泡。 */
  if (!props.text && !interactive.value) return;
  /* 鼠标从缝里跨回气泡（或从气泡回触发件）时取消收起，不重新走出现延迟。 */
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  if (openTimer || visible.value) return;
  openTimer = setTimeout(() => {
    openTimer = null;
    place();
    visible.value = true;
  }, props.delay);
}

function hide() {
  /* 按下期间不消失：拖拽/长按中触发件带着气泡走，松手再按悬停状态决定收不收。 */
  if (pressed.value) return;
  if (openTimer) {
    clearTimeout(openTimer);
    openTimer = null;
  }
  if (closeTimer) return;
  closeTimer = setTimeout(() => {
    closeTimer = null;
    visible.value = false;
  }, CLOSE_DELAY);
}

/* ---- 按下不消失：按下挂起收起，松手时鼠标已不在触发件上才收 ---- */
const pressed = ref(false);
function onPointerUp() {
  if (!pressed.value) return;
  pressed.value = false;
  if (!rootRef.value?.matches(":hover")) hide();
}

/* ---- 跟手：打开期间每帧重定位，触发件移动（拖拽）气泡跟着走 ---- */
let followRaf = 0;
function followLoop() {
  place();
  followRaf = requestAnimationFrame(followLoop);
}
watch(visible, (isOpen) => {
  cancelAnimationFrame(followRaf);
  if (isOpen) followLoop();
});

/* 无障碍：aria-describedby 挂到槽里的触发件（除气泡外第一个元素孩子），
   焦点落到触发件时屏幕阅读器读得到提示文字。 */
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
  window.removeEventListener("pointerup", onPointerUp);
});
</script>

<template>
  <div
    ref="rootRef"
    class="kima-hint"
    @mouseenter="show"
    @mouseleave="hide"
    @focusin="show"
    @focusout="hide"
    @pointerdown="pressed = true"
  >
    <slot />
    <div
      :id="bubbleId"
      ref="bubbleRef"
      class="kima-hint__bubble"
      :class="{ 'kima-hint__bubble--open': visible, 'kima-hint__bubble--interactive': interactive }"
      :style="[radiusStyle, background ? { background } : null]"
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

/* 气泡照 M3 tooltip 规格：inverse-surface 底 / inverse-on-surface 字、圆角 4、
 * 内边距横 8 纵 4、body-small 12px、最小 40×24 最大 320×56、离触发件间隙 4；无箭头。 */
.kima-hint__bubble {
  position: fixed;
  z-index: 1000;
  width: max-content;
  min-height: 24px;
  max-width: 320px;
  max-height: 56px;
  overflow: hidden;
  padding: 4px 8px;
  border-radius: 4px;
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
  transition:
    opacity var(--kima-duration-fast) var(--kima-ease-standard),
    visibility var(--kima-duration-fast) allow-discrete;
}

.kima-hint__bubble--open {
  opacity: 1;
  visibility: visible;
}

/* 可交互气泡（content 插槽有内容）：接鼠标。气泡在 DOM 里是触发件容器的孩子，
   鼠标落在气泡上不算离开容器，面板就不收。 */
.kima-hint__bubble--interactive {
  pointer-events: auto;
}

@media (prefers-reduced-motion: reduce) {
  .kima-hint__bubble {
    transition: none;
  }
}
</style>
