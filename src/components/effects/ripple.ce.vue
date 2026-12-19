<!-- 涟漪层：放进任何 position: relative 的表面里，按下时从触点扩开一圈光，
     颜色取表面的文字色（currentColor），松开淡出。参数与 m3e-canvas 一致：
     扩散 0.42s、透明度 0.16 → 0.12、松开淡出 0.3s、圆直径按触点到最远角的距离算。
调用示例：
<div style="position:relative">
  <kima-ripple />
  <button>按钮</button>
</div>
效果：
{
  "按表面试试": {}
}
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { AnimatePresence, motion } from "motion-v";

const RIPPLE_GROW = 0.42;
const RIPPLE_FADE = 0.3;
const EASE = [0.2, 0, 0, 1] as const;

type Ripple = { id: number; x: number; y: number; d: number };

const rootRef = ref<HTMLElement | null>(null);
const ripples = ref<Ripple[]>([]);
const reduced = ref(false);
let nextId = 0;
let endWait: (() => void) | null = null;
let surface: HTMLElement | null = null;

/* 圆要长到盖住整个表面：触点离最远的角有多远，直径就是它的两倍。 */
function rippleSize(w: number, h: number, x: number, y: number) {
  return 2 * Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));
}

function onDown(e: PointerEvent) {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  if (!surface) return;
  const r = surface.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  ripples.value = [{ id: ++nextId, x, y, d: rippleSize(r.width, r.height, x, y) }];
  endWait?.();
  const done = () => {
    endWait = null;
    window.removeEventListener("pointerup", done);
    window.removeEventListener("pointercancel", done);
    ripples.value = [];
  };
  endWait = done;
  window.addEventListener("pointerup", done);
  window.addEventListener("pointercancel", done);
}

/* 层自己不吃指针事件，按下监听挂在父表面上。 */
onMounted(() => {
  surface = rootRef.value?.parentElement ?? null;
  surface?.addEventListener("pointerdown", onDown);
  reduced.value = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
});
onBeforeUnmount(() => {
  endWait?.();
  surface?.removeEventListener("pointerdown", onDown);
});
</script>

<template>
  <span ref="rootRef" class="kima-ripple" aria-hidden="true">
    <AnimatePresence>
      <motion.span
        v-for="r in ripples"
        :key="r.id"
        class="kima-ripple__circle"
        :initial="{ opacity: 0.16, scale: 0 }"
        :animate="{ opacity: 0.12, scale: 1 }"
        :exit="{ opacity: 0 }"
        :transition="{
          scale: { duration: reduced ? 0 : RIPPLE_GROW, ease: EASE },
          opacity: { duration: reduced ? 0 : RIPPLE_FADE, ease: EASE },
        }"
        :style="{ left: `${r.x - r.d / 2}px`, top: `${r.y - r.d / 2}px`, width: `${r.d}px`, height: `${r.d}px` }"
      />
    </AnimatePresence>
  </span>
</template>

<style scoped lang="scss">
/* 层本身不吃指针事件，也不占布局：铺满表面、继承表面的圆角、裁掉溢出。 */
.kima-ripple {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;

  &__circle {
    position: absolute;
    border-radius: 50%;
    background: currentColor;
  }
}
</style>