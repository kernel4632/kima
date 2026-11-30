<!--
抽屉：Vaul（emilkowalski/vaul）官方复刻。拖拽物理、snap 判定、背景缩放逐行翻译 vaul 源码；
模态行为（焦点陷阱、Esc、滚锁、aria、点击遮罩关闭）由 reka Dialog 承担——vaul 用 Radix
Dialog 做同一件事，Vue 侧的对等物就是 reka Dialog。

PORTING 映射表（vaul 源文件 → KIMA 落点）：
  constants.ts          → utils/drawer-constants.js（7 值逐字照抄）
  helpers.ts（数学）     → utils/drawer-physics.js（纯函数）
  use-snap-points.ts     → utils/drawer-snap.js（纯函数）+ 本组件 onSnapDrag/onSnapRelease
  use-scale-background.ts→ 本组件 scaleBackground + .kima-drawer-wrapper 样式
  index.tsx Root 手势    → 本组件 onPress/onDrag/onRelease/shouldDrag
  index.tsx Overlay/Content/Handle → reka DialogOverlay/DialogContent + 本组件模板
  use-prevent-scroll / use-position-fixed → 不移植：分别是 react-spectrum 的 iOS 软键盘
    滚锁与 iOS 弹性滚动补丁，reka DialogOverlay 的滚锁 + 面板 overscroll-behavior 已覆盖。

title 沿用原生属性，作为 attrs 读取，不声明同名组件 prop。

调用示例：
  <kima-drawer v-model:open="open" title="操作">…</kima-drawer>
  <kima-drawer v-model:open="open" placement="right" title="详情">…</kima-drawer>
  <kima-drawer v-model:open="open" title="操作" :snap-points="[0.4, 0.9]">…</kima-drawer>

placement：bottom（默认）| left | right
背景缩放：给宿主页面容器标 drawer-wrapper 属性（同 vaul data-vaul-drawer-wrapper），
打开时该容器缩到 (vw-26)/vw、圆角 8px，vaul 招牌体验。
-->
<script setup>
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, useId, watch } from "vue";
import {
  DialogRoot, DialogPortal, DialogOverlay, DialogContent, DialogTitle, DialogDescription,
} from "reka-ui";
import { useNativeSlots } from "../../utils/native-slots.js";
import {
  VAUL_TRANSITION, VAUL_BORDER_RADIUS, VAUL_WINDOW_TOP_OFFSET, VAUL_SCROLL_LOCK_TIMEOUT,
  VAUL_DRAG_CLASS, VAUL_CLOSE_THRESHOLD, VAUL_DOUBLE_TAP_TIMEOUT, VAUL_LONG_HANDLE_PRESS_TIMEOUT,
} from "../../utils/drawer-constants.js";
import {
  isVerticalDirection, directionMultiplier, dampenValue, dragVelocity,
  isVelocityClose, isDistanceClose, overDragTranslate, dismissTranslate,
  snapPointsToOffsets, getTranslate,
} from "../../utils/drawer-physics.js";
import {
  activeSnapIndex, shouldFadeOverlay, dragWithinSnap, resolveSnapRelease, snapDragPercentage,
} from "../../utils/drawer-snap.js";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  open: { type: Boolean, default: false },
  // 抽屉从哪侧滑入。bottom 适合操作菜单，left/right 适合导航和详情。
  placement: { type: String, default: "bottom" },
  description: { type: String, default: "" },
  closeOnEscape: { type: Boolean, default: true },
  // 点击背景遮罩是否关闭。底部抽屉默认 true，重要的确认操作可以设 false。
  closeOnBackdrop: { type: Boolean, default: true },
  // 底部抽屉的多档高度，按视口高度的比例给，例如 [0.4, 0.9]。
  snapPoints: { type: Array, default: () => [] },
  // 当前档位（比例值）。不传就自己管；传了就听调用方的，配合 v-model:active-snap-point。
  activeSnapPoint: { type: [Number, String], default: null },
  // 从第几档起遮罩渐显（vaul fadeFromIndex，缺省末档）。
  fadeFromIndex: { type: Number, default: null },
});

const emit = defineEmits(["update:open", "close", "update:activeSnapPoint"]);
const attrs = useAttrs();
const { hasNativeSlot } = useNativeSlots(null);

const placement = computed(() => {
  const valid = ["bottom", "left", "right"];
  return valid.includes(props.placement) ? props.placement : "bottom";
});
const isSnap = computed(() => placement.value === "bottom" && props.snapPoints.length > 0);
const fadeIndex = computed(() => props.fadeFromIndex ?? (isSnap.value ? props.snapPoints.length - 1 : undefined));

/* ---- DOM 锚点（vaul：drawerRef / overlayRef）----
 * reka 组件的模板 ref 是组件实例，取 DOM 走 $el（Presence 包裹后仍是元素）。 */
const drawerRef = ref(null);   // 面板本体，拖拽位移写在这里
const overlayRef = ref(null);  // 遮罩，snap 渐隐写在这里
const drawerEl = computed(() => drawerRef.value?.$el ?? drawerRef.value);
const overlayEl = computed(() => overlayRef.value?.$el ?? overlayRef.value);
const bodyPrevCss = { background: null };

/* ---- 受控档位（vaul useControllableState → Vue 双向绑定天然覆盖）---- */
const localSnap = ref(props.activeSnapPoint ?? props.snapPoints[0]);
watch(() => props.activeSnapPoint, (v) => { if (v != null) localSnap.value = v; });

function emitSnap(point) {
  localSnap.value = point;
  emit("update:activeSnapPoint", point);
}

/* vaul use-snap-points.ts：snap 偏移 = 视口 − 露出高（resize 随读随算，不缓存）。 */
const offsets = computed(() => isSnap.value
  ? snapPointsToOffsets(props.snapPoints, { height: window.innerHeight, width: window.innerWidth }, "bottom")
  : []);
const snapIndex = computed(() => activeSnapIndex(props.snapPoints, localSnap.value));

/* ---- 背景缩放（vaul use-scale-background.ts 逐行翻译）---- */
function backgroundScale() {
  return (window.innerWidth - VAUL_WINDOW_TOP_OFFSET) / window.innerWidth;
}
let bodyRestoreTimer = null;
function scaleBackground(open) {
  if (typeof document === "undefined") return;
  const wrapper = document.querySelector("[drawer-wrapper], [data-vaul-drawer-wrapper]");
  if (!wrapper) return;
  if (open) {
    if (bodyRestoreTimer) { clearTimeout(bodyRestoreTimer); bodyRestoreTimer = null; }
    bodyPrevCss.background = document.body.style.background || null;
    document.body.style.background = "black";
    Object.assign(wrapper.style, {
      transformOrigin: "top",
      /* 大页面 wrapper 逐帧光栅是拖拽卡顿主因——will-change 提前提升合成层（纯提示，无视觉差异）。 */
      willChange: "transform",
      transitionProperty: "transform, border-radius",
      transitionDuration: VAUL_TRANSITION.split(" ")[0],
      transitionTimingFunction: VAUL_TRANSITION.split(" ").slice(1).join(" "),
      borderRadius: `${VAUL_BORDER_RADIUS}px`,
      overflow: "hidden",
      // 位移方向跟抽屉来向（「推开后让出的空间」语义）：
      // bottom→+Y、right→+X、left→-X。vaul 源码恒正——但其官方 demo 只有
      // bottom 抽屉，left 的正值是未验证代码路径（照抄实测错，背景右窜）。
      // top→-Y 同理（KIMA 未发布 top 档，预防性补齐）。
      transform: placement.value === "bottom"
        ? `scale(${backgroundScale()}) translate3d(0, calc(env(safe-area-inset-top) + 14px), 0)`
        : placement.value === "left"
          ? `scale(${backgroundScale()}) translate3d(calc(-1 * (env(safe-area-inset-top) + 14px)), 0, 0)`
          : placement.value === "top"
            ? `scale(${backgroundScale()}) translate3d(0, calc(-1 * (env(safe-area-inset-top) + 14px)), 0)`
            : `scale(${backgroundScale()}) translate3d(calc(env(safe-area-inset-top) + 14px), 0, 0)`,
    });
  } else {
    // vaul cleanup：等 500ms 退场动画结束再还原 body 背景
    Object.assign(wrapper.style, { borderRadius: "", overflow: "", transform: "", willChange: "" });
    if (bodyRestoreTimer) clearTimeout(bodyRestoreTimer);
    bodyRestoreTimer = setTimeout(() => {
      bodyRestoreTimer = null;
      if (bodyPrevCss.background) document.body.style.background = bodyPrevCss.background;
      else document.body.style.removeProperty("background");
    }, 500);
  }
}

/* ---- 拖拽状态（vaul Root refs）---- */
const isDragging = ref(false);
let pointerStart = 0;
let dragStartTime = 0;
let drawerSize = 0;           // 按下时面板可视尺寸（vaul drawerHeightRef/WidthRef）
let lastTimeDragPrevented = 0;
let openTime = 0;             // 打开/满档时间戳，500ms 内禁拖（vaul openTime）
let isAllowedToDrag = false;  // shouldDrag 放行一次后整程放行（vaul isAllowedToDrag）

/* vaul shouldDrag 行 281-355：滚动仲裁——内容滚过就别拖、SELECT/选中文字/禁区不放行。 */
function shouldDrag(target, isDraggingInDirection) {
  let element = target;
  if (element.tagName === "SELECT") return false;
  if (element.closest?.("[data-kima-no-drag]")) return false;
  if (Date.now() - openTime < 500) return false;
  const swipeAmount = getTranslate(drawerEl.value, placement.value);
  if (swipeAmount !== null && placement.value === "bottom" && swipeAmount > 0) return true;
  const highlighted = window.getSelection()?.toString();
  if (highlighted && highlighted.length > 0) return false;
  if (Date.now() - lastTimeDragPrevented < VAUL_SCROLL_LOCK_TIMEOUT && swipeAmount === 0) {
    lastTimeDragPrevented = Date.now();
    return false;
  }
  if (isDraggingInDirection) {
    lastTimeDragPrevented = Date.now();
    return false;
  }
  while (element) {
    if (element.scrollHeight > element.clientHeight) {
      if (element.scrollTop !== 0) {
        lastTimeDragPrevented = Date.now();
        return false;
      }
      if (element.getAttribute("role") === "dialog") return true;
    }
    element = element.parentNode;
  }
  return true;
}

/* vaul onPress 行 262-279。 */
function onPress(event) {
  if (!drawerEl.value || !drawerEl.value.contains(event.target)) return;
  drawerSize = isVerticalDirection(placement.value)
    ? drawerEl.value.getBoundingClientRect().height
    : drawerEl.value.getBoundingClientRect().width;
  isDragging.value = true;
  dragStartTime = Date.now();
  // vaul：维持指针捕获，拖出抽屉也不断流。合成事件无活动指针，捕获失败不阻断按压。
  try { event.target.setPointerCapture?.(event.pointerId); } catch { /* noop */ }
  pointerStart = isVerticalDirection(placement.value) ? event.pageY : event.pageX;
}

/* vaul onDrag 行 357-468：跟手位移。draggedDistance > 0 = 朝展开（vaul isDraggingInDirection）。
 * snap 模式 dragWithinSnap 出值；无 snap：朝展开 dampenValue 阻尼，朝关闭直跟。 */
function onDrag(event) {
  if (!isDragging.value || !drawerEl.value) return;
  const multiplier = directionMultiplier(placement.value);
  const draggedDistance = (pointerStart - (isVerticalDirection(placement.value) ? event.pageY : event.pageX)) * multiplier;
  const towardOpen = draggedDistance > 0;
  if (!isAllowedToDrag && !shouldDrag(event.target, towardOpen)) return;
  isAllowedToDrag = true;
  drawerEl.value.classList.add(VAUL_DRAG_CLASS);
  drawerEl.value.style.transition = "none";
  if (overlayEl.value) overlayEl.value.style.transition = "none";

  const absDragged = Math.abs(draggedDistance);
  const writeTransform = (value) => {
    drawerEl.value.style.transform = isVerticalDirection(placement.value)
      ? `translate3d(0, ${value}px, 0)` : `translate3d(${value}px, 0, 0)`;
  };

  if (isSnap.value) {
    const activeOffset = offsets.value[snapIndex.value] ?? 0;
    const next = dragWithinSnap(activeOffset, draggedDistance, offsets.value, "bottom");
    if (next !== null) writeTransform(next);
    // vaul 行 383+423+425：snapDragPercentage 出「遮罩可见度」，写 opacity 直接用；
    // 仅 fade 路径上（shouldFade 或 overlay 前一档）才写。
    const percentage = snapDragPercentage({
      offsets: offsets.value, activeIndex: snapIndex.value, fadeFromIndex: fadeIndex.value,
      absDraggedDistance: absDragged, towardOpen,
    });
    const onFadePath = shouldFadeOverlay(props.snapPoints, fadeIndex.value, localSnap.value)
      || snapIndex.value === fadeIndex.value - 1;
    if (percentage !== null && onFadePath && overlayEl.value) {
      overlayEl.value.style.opacity = String(percentage);
    }
  } else if (towardOpen) {
    // vaul 行 411-421：朝展开过冲 → 阻尼平移（dampenValue）
    writeTransform(overDragTranslate(dampenValue(draggedDistance), multiplier));
  } else {
    // vaul 行 458-466：朝关闭直跟
    writeTransform(dismissTranslate(absDragged, multiplier));
  }
  syncScaledBackground(absDragged / drawerSize);
}

/* vaul onDrag 行 438-456：拖动时背景同步从缩放态往 1 插值。 */
function syncScaledBackground(percentageDragged) {
  const wrapper = document.querySelector("[drawer-wrapper], [data-vaul-drawer-wrapper]");
  if (!wrapper) return;
  const scale = Math.min(backgroundScale() + percentageDragged * (1 - backgroundScale()), 1);
  const radius = VAUL_BORDER_RADIUS - percentageDragged * VAUL_BORDER_RADIUS;
  const translate = Math.max(0, 14 - percentageDragged * 14);
  // 拖拽跟手位移方向化：left/top 负向回归 0（「让出的空间」跟抽屉来向一致）。
  const sign = placement.value === "left" || placement.value === "top" ? -1 : 1;
  const vertical = isVerticalDirection(placement.value);
  Object.assign(wrapper.style, {
    borderRadius: `${radius}px`,
    transform: vertical
      ? `scale(${scale}) translate3d(0, ${sign * translate}px, 0)`
      : `scale(${scale}) translate3d(${sign * translate}px, 0, 0)`,
    transition: "none",
  });
}

/* vaul onRelease 行 600-663：先速度后位置；snap 模式交 resolveSnapRelease。 */
function onRelease(event) {
  if (!isDragging.value || !drawerEl.value) return;
  isDragging.value = false;
  isAllowedToDrag = false;
  drawerEl.value.classList.remove(VAUL_DRAG_CLASS);
  const swipeAmount = getTranslate(drawerEl.value, placement.value);
  if (!event || swipeAmount === null || Number.isNaN(swipeAmount)) return;

  const timeTaken = Date.now() - dragStartTime;
  const multiplier = directionMultiplier(placement.value);
  // vaul 行 614：distMoved 未乘方向系数，snap 判定前再乘（vaul 行 627-629 同式）
  const distMoved = (pointerStart - (isVerticalDirection(placement.value) ? event.pageY : event.pageX));
  const velocity = dragVelocity(distMoved, timeTaken);

  if (isSnap.value) {
    const decision = resolveSnapRelease({
      snapPoints: props.snapPoints, offsets: offsets.value, activeIndex: snapIndex.value,
      draggedDistance: distMoved * multiplier, velocity, dismissible: props.closeOnBackdrop, dim: window.innerHeight,
    });
    if (decision.close) { requestClose("swipe"); return; }
    snapToOffset(decision.offset, decision.index);
    return;
  }

  const towardOpen = distMoved * multiplier > 0;
  // vaul 行 639：朝展开松手 → 直接复位
  if (towardOpen) { resetDrawer(); return; }
  // vaul 行 645：快甩关闭
  if (isVelocityClose(velocity)) { requestClose("swipe"); return; }
  // vaul 行 651-659：慢拖过 25%
  const visibleSize = Math.min(drawerSize, isVerticalDirection(placement.value) ? window.innerHeight : window.innerWidth);
  if (isDistanceClose(swipeAmount, visibleSize, VAUL_CLOSE_THRESHOLD)) { requestClose("swipe"); return; }
  resetDrawer();
}

/* vaul resetDrawer 行 551-589：弹回原位（0.5s 曲线）。 */
function resetDrawer() {
  if (!drawerEl.value) return;
  drawerEl.value.style.transition = `transform ${VAUL_TRANSITION}`;
  drawerEl.value.style.transform = "translate3d(0, 0, 0)";
  if (overlayEl.value) {
    overlayEl.value.style.transition = `opacity ${VAUL_TRANSITION}`;
    overlayEl.value.style.opacity = "1";
  }
  restoreScaledBackground();
}

/* vaul use-snap-points.ts snapToPoint 行 116-147。 */
function snapToOffset(offset, index) {
  drawerEl.value.style.transition = `transform ${VAUL_TRANSITION}`;
  drawerEl.value.style.transform = `translate3d(0, ${offset}px, 0)`;
  if (overlayEl.value) {
    overlayEl.value.style.transition = `opacity ${VAUL_TRANSITION}`;
    // vaul：fadeFromIndex 之下的档遮罩保持透明，之上渐显
    overlayEl.value.style.opacity = index >= fadeIndex.value ? "1" : "0";
  }
  emitSnap(props.snapPoints[index]);
}

/* vaul resetDrawer 的背景分支（行 567-588）：未关抽屉时背景保持缩放。 */
function restoreScaledBackground() {
  const wrapper = document.querySelector("[drawer-wrapper], [data-vaul-drawer-wrapper]");
  if (!wrapper) return;
  Object.assign(wrapper.style, {
    borderRadius: `${VAUL_BORDER_RADIUS}px`,
    // 方向化同 scaleBackground（left 负位移）。
    transform: placement.value === "bottom"
      ? `scale(${backgroundScale()}) translate3d(0, calc(env(safe-area-inset-top) + 14px), 0)`
      : placement.value === "left"
        ? `scale(${backgroundScale()}) translate3d(calc(-1 * (env(safe-area-inset-top) + 14px)), 0, 0)`
        : placement.value === "top"
          ? `scale(${backgroundScale()}) translate3d(0, calc(-1 * (env(safe-area-inset-top) + 14px)), 0)`
          : `scale(${backgroundScale()}) translate3d(calc(env(safe-area-inset-top) + 14px), 0, 0)`,
    transitionProperty: "transform, border-radius",
    transitionDuration: VAUL_TRANSITION.split(" ")[0],
    transitionTimingFunction: VAUL_TRANSITION.split(" ").slice(1).join(" "),
  });
}

/* ---- handle 单击循环 snap（vaul index.tsx Handle.handleStartCycle 逐行翻译）----
 * 单击把手 = 升一档；已在末档再点 = 关闭；120ms 内二次点击 = 取消（双击豁免）；
 * 长按 250ms = 判定为拖拽前奏，取消本次单击。无 snap 的抽屉单击不动作。 */
let handleTapTimer = null;
let handleLongPressTimer = null;
let shouldCancelHandleInteraction = false;

function handleCancelInteraction() {
  if (handleLongPressTimer) { clearTimeout(handleLongPressTimer); handleLongPressTimer = null; }
  shouldCancelHandleInteraction = false;
}

function handleCycleSnapPoints() {
  // 拖拽中或长按已取消 = 不响应单击
  if (isDragging.value || shouldCancelHandleInteraction) {
    handleCancelInteraction();
    return;
  }
  handleCancelInteraction();
  if (!isSnap.value) {
    // vaul 行 1701-1705：无 snap 且不可关（dismissible=false）时点把手才关；默认可关走拖拽/Esc。
    if (!props.closeOnBackdrop) requestClose("handle");
    return;
  }
  const lastIndex = props.snapPoints.length - 1;
  // 末档再点 = 关闭（dismissible 时）
  if (snapIndex.value === lastIndex) {
    if (props.closeOnBackdrop) requestClose("handle");
    return;
  }
  const next = snapIndex.value + 1;
  snapToOffset(offsets.value[next], next);
}

function onHandleClick() {
  // vaul handleStartCycle：双击的第二次点击取消挂起的第一次循环
  if (shouldCancelHandleInteraction) {
    handleCancelInteraction();
    return;
  }
  if (handleTapTimer) {
    clearTimeout(handleTapTimer);
    handleTapTimer = null;
    handleCancelInteraction();
    return;
  }
  handleTapTimer = setTimeout(() => {
    handleTapTimer = null;
    handleCycleSnapPoints();
  }, VAUL_DOUBLE_TAP_TIMEOUT);
}

function onHandlePointerDown() {
  handleLongPressTimer = setTimeout(() => {
    shouldCancelHandleInteraction = true;
  }, VAUL_LONG_HANDLE_PRESS_TIMEOUT);
}

/* ---- 开合编排 ---- */
const localOpen = ref(props.open);
watch(() => props.open, (v) => { localOpen.value = v; });

function requestClose(reason) {
  localOpen.value = false;
  emit("update:open", false);
  emit("close", reason);
  // vaul closeDrawer 行 508-513：退场动画结束后活动档复位到首档
  if (isSnap.value) setTimeout(() => emitSnap(props.snapPoints[0]), 500);
  nextTick(() => { if (props.open) resetDrawer(); }); // 受控拒绝时弹回
}

function onOpenChange(open) {
  if (!open) { requestClose("close"); return; }
  localOpen.value = open;
  emit("update:open", open);
}

watch(localOpen, (open) => {
  scaleBackground(open);
  if (open) openTime = Date.now();
});

/* reka Dialog 的 Esc / 遮罩点击在这里还原 KIMA close 原因。 */
function onEscapeKeydown(event) {
  if (!props.closeOnEscape) event.preventDefault();
  else requestClose("escape");
}
function onPointerDownOutside(event) {
  if (!props.closeOnBackdrop) event.preventDefault();
  else requestClose("backdrop");
}

/* vaul Overlay onMouseUp→onRelease：reka 的 pointer-down-outside 不把
 * overlay 自身当「外部」（它是 Dialog 一部分），点遮罩必须 overlay 自己接——
 * 否则遮罩点击永远不关（用户实测报障）。closeOnBackdrop=false 时不关。 */
function onBackdropPointerUp() {
  if (props.closeOnBackdrop) requestClose("backdrop");
}

onBeforeUnmount(() => {
  if (localOpen.value) scaleBackground(false);
  if (handleTapTimer) clearTimeout(handleTapTimer);
  if (handleLongPressTimer) clearTimeout(handleLongPressTimer);
  if (bodyRestoreTimer) clearTimeout(bodyRestoreTimer);
});

const dialogId = useId();
const titleId = `kima-drawer-title-${dialogId}`;
const descriptionId = `kima-drawer-description-${dialogId}`;
</script>

<template>
  <DialogRoot :open="localOpen" :modal="true" @update:open="onOpenChange">
    <DialogPortal>
      <DialogOverlay
        ref="overlayRef"
        class="kima-drawer__backdrop"
        :data-vaul-snap-points="isSnap ? 'true' : 'false'"
        :data-vaul-snap-points-overlay="isSnap && shouldFadeOverlay(snapPoints, fadeIndex, localSnap) ? 'true' : 'false'"
        @pointerup="onBackdropPointerUp"
      />
      <DialogContent
        ref="drawerRef"
        class="kima-drawer"
        :class="`kima-drawer--${placement}`"
        :data-vaul-drawer-direction="placement"
        :data-vaul-snap-points="isSnap ? 'true' : 'false'"
        :style="isSnap ? { '--snap-point-height': `${offsets[snapIndex] ?? 0}px` } : undefined"
        :aria-labelledby="attrs.title ? titleId : attrs['aria-labelledby']"
        :aria-describedby="[attrs['aria-describedby'], description ? descriptionId : undefined].filter(Boolean).join(' ') || undefined"
        @escape-key-down="onEscapeKeydown"
        @pointer-down-outside="onPointerDownOutside"
        @pointerdown="onPress"
        @pointermove="onDrag"
        @pointerup="onRelease"
        @pointerup.outside="onBackdropPointerUp"
        @pointercancel="onRelease"
      >
        <div class="kima-drawer__panel" v-bind="{ ...attrs, title: undefined, id: undefined }">
          <div v-if="placement === 'bottom'" class="kima-drawer__handle" aria-hidden="true"
            @click="onHandleClick" @pointerdown="onHandlePointerDown" @pointercancel="handleCancelInteraction"
          >
            <span class="kima-drawer__handle-bar"></span>
          </div>
          <header
            v-if="attrs.title || $slots.header || hasNativeSlot('header')"
            class="kima-drawer__header"
          >
            <div class="kima-drawer__heading">
              <DialogTitle v-if="attrs.title" :id="titleId" class="kima-drawer__title">{{ attrs.title }}</DialogTitle>
              <div v-if="$slots.header || hasNativeSlot('header')" class="kima-drawer__header-slot">
                <slot name="header" />
              </div>
            </div>
          </header>

          <div v-if="description || $slots.default || hasNativeSlot('default')" class="kima-drawer__body">
            <DialogDescription v-if="description" :id="descriptionId" class="kima-drawer__description">{{ description }}</DialogDescription>
            <slot />
          </div>
          <footer v-if="$slots.footer || hasNativeSlot('footer')" class="kima-drawer__footer">
            <slot name="footer" />
          </footer>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

/* ---- 遮罩 ---- vaul style.css [data-vaul-overlay]：进场 fadeIn/退场 fadeOut 0.5s；
 * snap 模式退场透明度交 JS（snapToOffset 写 opacity），transition 常驻。 */
.kima-drawer__backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  border: 0;
  /* vaul 官方：遮罩纯变暗 rgba(0,0,0,0.4)，无模糊——backdrop-filter 是 Grok 弹层通用样式，
   * 与背景缩放(整页已缩放让位)语义冲突，用户裁决：抽屉遮罩只变暗（vaul overlay 实测 backdropFilter none）。 */
  /* vaul 官方：纯变暗遮罩。scrim 整色 token（light-dark 拆层，见 _tokens 注释）。 */
  background: var(--kima-scrim-color);
  animation-duration: 0.5s;
  animation-timing-function: cubic-bezier(0.32, 0.72, 0, 1);

  &[data-state="open"] { animation-name: kima-drawer-fade-in; }
  &[data-state="closed"] { animation-name: kima-drawer-fade-out; }
}

/* ---- 面板 ---- vaul style.css [data-vaul-drawer]。 */
.kima-drawer {
  position: fixed;
  inset: 0;
  z-index: 51;
  display: grid;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
  overflow: clip;
  touch-action: none;
  will-change: transform;
  transition: transform 0.5s cubic-bezier(0.32, 0.72, 0, 1);
  animation-duration: 0.5s;
  animation-timing-function: cubic-bezier(0.32, 0.72, 0, 1);

  &.kima-drawer--bottom {
    &[data-state="open"][data-vaul-snap-points="false"] { animation-name: kima-drawer-from-bottom; }
    &[data-state="closed"][data-vaul-snap-points="false"] { animation-name: kima-drawer-to-bottom; }
    &[data-vaul-snap-points="true"] {
      /* 打开前先把面板摆到首档外（vaul --snap-point-height 初始 100%），进场即从屏外滑到首档 */
      transform: translate3d(0, var(--snap-point-height, var(--initial-transform, 100%)), 0);
    }
  }

  &.kima-drawer--right {
    &[data-state="open"][data-vaul-snap-points="false"] { animation-name: kima-drawer-from-right; }
    &[data-state="closed"][data-vaul-snap-points="false"] { animation-name: kima-drawer-to-right; }
  }

  &.kima-drawer--left {
    &[data-state="open"][data-vaul-snap-points="false"] { animation-name: kima-drawer-from-left; }
    &[data-state="closed"][data-vaul-snap-points="false"] { animation-name: kima-drawer-to-left; }
  }

  /* vaul style.css ::after：面板出屏侧的同色延伸，挡住 overscroll 露出的背景。 */
  &.kima-drawer--bottom::after {
    content: "";
    position: absolute;
    top: 100%;
    bottom: initial;
    left: 0;
    right: 0;
    height: 200%;
    background: var(--kima-color-popup-large);
  }
}

.kima-drawer__panel {
  --kima-drawer-max-width: 420px;

  box-sizing: border-box;
  display: flex;
  width: 100%;
  min-width: 0;
  flex-direction: column;
  background: var(--kima-color-popup-large);
  box-shadow: var(--kima-elevation-4);
  corner-shape: var(--kima-shape-mode);
}

.kima-drawer--bottom .kima-drawer__panel {
  /* Vaul 官方形态：底部抽屉全宽贴边（官方 demo 实测 l=0 w=vw 满宽，
   * 圆角只在上沿）——居中限宽卡片是 M3 bottom sheet 的样式，非 vaul。
   * 官方 max-h-[96%]（实测 595/620），高度由内容自然撑。 */
  justify-self: stretch;
  align-self: end;
  max-height: 96vh;
  border-radius: var(--kima-radius-island) var(--kima-radius-island) 0 0;
}

.kima-drawer--right .kima-drawer__panel {
  justify-self: end;
  height: 100%;
  width: min(var(--kima-drawer-max-width), 90vw);
  border-radius: var(--kima-radius-island) 0 0 var(--kima-radius-island);
}

.kima-drawer--left .kima-drawer__panel {
  justify-self: start;
  height: 100%;
  width: min(var(--kima-drawer-max-width), 90vw);
  border-radius: 0 var(--kima-radius-island) var(--kima-radius-island) 0;
}

/* 拖拽把手：官方 demo 实测 48×6 圆棒（w-12 h-1.5）+ 下缘 32px；
 * 命中区外扩 44×44（vaul data-vaul-handle-hitarea）。
 * 官方 vaul Handle 是独立元素，单击循环 snap；这里容器即把手，点击行为在模板上。 */
.kima-drawer__handle {
  position: relative;
  display: flex;
  /* 手柄条居中（vaul demo w-12 mx-auto 居中形态；flex 独子默认靠左是手柄偏位根因）。 */
  justify-content: center;
  padding: 12px 0 4px;
  cursor: grab;
  touch-action: none;

  &::before {
    content: "";
    width: 48px;
    height: 6px;
    border-radius: var(--kima-radius-full);
    /* 细圆棒把手豁免 squircle（shape-mode-full）。 */
    corner-shape: var(--kima-shape-mode-full);
    background: var(--kima-color-outline);
  }

  /* vaul hitarea：视觉件外扩到 44×44 触摸命中（官方 data-vaul-handle-hitarea）。 */
  &::after {
    content: "";
    position: absolute;
    inset: 50% auto auto 50%;
    transform: translate(-50%, -50%);
    width: max(100%, 44px);
    height: max(100%, 44px);
  }
}

.kima-drawer__handle-bar { display: none; }

.kima-drawer__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--kima-space-3);
  padding: var(--kima-space-2) var(--kima-space-6) 0;
}

.kima-drawer__heading {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: var(--kima-space-1);
}

.kima-drawer__title {
  margin: 0;
  font-size: var(--kima-font-size-title-medium);
  line-height: var(--kima-line-height-tight);
}

.kima-drawer__body {
  display: flex;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
  gap: var(--kima-space-3);
  padding: var(--kima-space-4) var(--kima-space-6);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.kima-drawer__description {
  margin: 0;
  color: var(--kima-color-on-surface-variant);
}

.kima-drawer__footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--kima-space-2);
  padding: var(--kima-space-3) var(--kima-space-6) var(--kima-space-5);
}

/* vaul style.css keyframes：闭区间到 0，退场不挂 after-transition（Presence 靠 animationend 驻留）。 */
@keyframes kima-drawer-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes kima-drawer-fade-out { to { opacity: 0; } }
@keyframes kima-drawer-from-bottom { from { transform: translate3d(0, 100%, 0); } to { transform: translate3d(0, 0, 0); } }
@keyframes kima-drawer-to-bottom { to { transform: translate3d(0, 100%, 0); } }
@keyframes kima-drawer-from-right { from { transform: translate3d(100%, 0, 0); } to { transform: translate3d(0, 0, 0); } }
@keyframes kima-drawer-to-right { to { transform: translate3d(100%, 0, 0); } }
@keyframes kima-drawer-from-left { from { transform: translate3d(-100%, 0, 0); } to { transform: translate3d(0, 0, 0); } }
@keyframes kima-drawer-to-left { to { transform: translate3d(-100%, 0, 0); } }
</style>
