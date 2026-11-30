<!-- Snackbar 底部提示条：KIMA 弹层系，不是 M3 的反色条。
     底色改走 kima-popup（与 dialog / menu / popover 同一实色面 + menu 阴影）——
     inverseSurface 是 M3 独有的反色翻面，在 Grok 复刻里是风格孤儿，已弃用。
     证据（docs/grok-component-reference.md 五）：官方 Toast 用 Sonner，`data-sonner-toast`
     + radius-alert；KIMA 取 radius-alert(14) + 弹层实色 + 底部居中。
     几何：min 344 / max min(672px, 100vw - 32px)；单行高 48 上下；底部定距 24（窄屏 16），
     FAB 场景给 fab 属性让到 88；进出场 translateY + fade；悬停/聚焦暂停倒计时；Esc 关闭。
     调用示例：<kima-snackbar v-model:open="open" action="撤销" dismissible>文件已保存</kima-snackbar>
               <kima-snackbar v-model:open="open" fab>已归档</kima-snackbar> -->
<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import KimaIcon from "../core/icon.ce.vue";
import { useNormalizedRadius } from "../../utils/radius.js";

const props = defineProps({
  // 受控开关。原生元素里直接 el.open = true 也能工作；有 v-model 时由父层回写。
  open: {
    type: Boolean,
    default: false,
  },
  // 自动关闭毫秒数；0 = 不自动关。
  // 4000 对齐 Grok 官方 Toast（Sonner 默认 duration 4000）与 M3「4–10 秒」窗口。
  duration: {
    type: Number,
    default: 4000,
  },
  // 动作钮文案（空 = 无动作钮）。
  action: {
    type: String,
    default: "",
  },
  // 是否给关闭钮。
  dismissible: Boolean,
  // 关闭钮可访问名。
  closeLabel: {
    type: String,
    default: "关闭",
  },
  // 底部有 FAB 时抬到 88px（FAB medium 56 + 底距 16 + 间隙 16）避让。
  fab: Boolean,
  // 自定义底部定距（任意 CSS 长度），优先于默认值。
  offset: {
    type: String,
    default: "",
  },
  // 感知圆角：作用在提示条面板上；不传时保持 14px 原值。
  radius: {
    type: [String, Number],
    default: null,
  },
});

const emit = defineEmits(["update:open", "action", "close"]);
/* 内部开关 + 受控同步（dialog 同款）：自定义元素没有 v-model 监听时，
 * 自动关闭只改 localOpen，不会被父层未变的 open prop 拉回来。 */
const localOpen = ref(props.open);
const root = ref(null);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(root, () => props.radius);
let timer = null;
let deadline = 0;
let remaining = 0;
// 暂停原因按来源分开记：指针悬停与键盘聚焦同时成立时，只有全部退出才恢复倒计时。
const pausedBy = new Set();

function setOpen(value) {
  if (localOpen.value === value) return;
  localOpen.value = value;
  emit("update:open", value);
}

function clearTimer() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}

function closeSelf() {
  setOpen(false);
  emit("close");
}

function schedule(ms) {
  clearTimer();
  if (ms <= 0) return;
  deadline = Date.now() + ms;
  timer = setTimeout(fireTimer, ms);
}

/* 截止时先复核指针/焦点：命中就把这次到期改记成暂停，等真正的离开事件恢复。
 * 这是"光标已经压在将来的位置"那条漏网的兜底；离开后按完整时长再走一轮，
 * 指针一直压着的时候用户读得到全文。 */
function fireTimer() {
  timer = null;
  const el = root.value;
  const focused = Boolean(el && document.activeElement && el.contains(document.activeElement) && document.activeElement !== document.body);
  const hovered = Boolean(el && el.matches(":hover"));
  if (hovered || focused) {
    pause(hovered ? "hover" : "focus");
    remaining = props.duration;
    return;
  }
  closeSelf();
}

function pause(reason) {
  if (pausedBy.has(reason) || !localOpen.value || props.duration <= 0) return;
  pausedBy.add(reason);
  if (pausedBy.size === 1) {
    remaining = Math.max(0, deadline - Date.now());
    clearTimer();
  }
}

function resume(reason) {
  if (!pausedBy.delete(reason)) return;
  if (pausedBy.size || !localOpen.value || props.duration <= 0) return;
  schedule(remaining > 0 ? remaining : props.duration);
}

function handleFocusOut(event) {
  // 焦点在条内换位置时不算离开。
  if (!event.currentTarget.contains(event.relatedTarget)) resume("focus");
}

/* 任务消息常从指针所在的位置弹出：光标本来就压在提示条将来出现的区域，
 * 浏览器不会再补一次 pointerenter，倒计时就永远不会暂停。
 * 挂载后先探一次；真到截止时刻再用 CSS 命中状态复核一次，
 * 因为 :hover 在刚插入的那一帧还没刷新，一次探测不够。 */
function syncHoverPause() {
  const el = root.value;
  if (!el) return;
  if (el.matches(":hover")) pause("hover");
  else if (el.contains(document.activeElement)) pause("focus");
}

function handleKeydown(event) {
  if (event.key !== "Escape" || !localOpen.value) return;
  // 上面压着模态（原生 dialog 打开时）先让模态吃 Esc，不越层关闭。
  const modal = document.querySelector("dialog[open]");
  if (modal) return;
  event.stopPropagation();
  dismiss();
}

function takeAction() {
  emit("action");
  setOpen(false);
}

function dismiss() {
  setOpen(false);
  emit("close");
}

watch(() => props.open, (value) => { localOpen.value = value; });

watch(localOpen, (value) => {
  clearTimer();
  pausedBy.clear();
  remaining = 0;
  // SSR 无 window：只在浏览器端挂全局 Esc 监听。
  if (typeof window !== "undefined") {
    if (value) window.addEventListener("keydown", handleKeydown);
    else window.removeEventListener("keydown", handleKeydown);
  }
  if (!value) return;
  if (props.duration > 0) schedule(props.duration);
  // 挂载后先探一次指针是否已压在将来的位置上；命中就先暂停，等真正的离开事件恢复。
  nextTick(syncHoverPause);
}, { immediate: true });

onBeforeUnmount(() => {
  clearTimer();
  if (typeof window !== "undefined") window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <Transition name="kima-snackbar">
    <div
      v-if="localOpen"
      ref="root"
      v-bind="radiusAttrs"
      class="kima-snackbar"
      :class="{ 'kima-snackbar--fab': fab }"
      :style="[{ '--kima-snackbar-offset': offset || null }, radiusStyle]"
      role="status"
      aria-live="polite"
      @pointerenter="pause('hover')"
      @pointerleave="resume('hover')"
      @focusin="pause('focus')"
      @focusout="handleFocusOut"
    >
      <span class="kima-snackbar__text"><slot /></span>
      <button v-if="action" class="kima-snackbar__action" type="button" @click="takeAction">{{ action }}</button>
      <button v-if="dismissible" class="kima-snackbar__close" type="button" :aria-label="closeLabel" @click="dismiss">
        <kima-icon :icon="Cancel01Icon" :size="20" />
      </button>
    </div>
  </Transition>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-snackbar {
  /* 组件专属参数：底部定距（桌面 24 / 窄屏 16，同 Sonner VIEWPORT_OFFSET），
   * FAB 场景 88（FAB medium 56 + 底距 16 + 间隙 16）。 */
  --kima-snackbar-offset: 24px;
  /* 进出场时长走 _tokens.scss 的 Walkthroughs 校准区块
   * （--kima-snackbar-enter / --kima-snackbar-exit），组件里只留位移量：
   * 12px 在 48px 高的条上是 1/4 高度，方向可读而不夸张。 */
  --kima-snackbar-lift: 12px;

  position: fixed;
  left: 50%;
  bottom: var(--kima-snackbar-offset);
  z-index: 70;
  display: flex;
  align-items: center;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  /* 单行高 48（40 动作钮 + 上下 4）；纯文字条也保持同一高度，不塌成 29 的薄片。
   * 两行文字自然长到 50。 */
  min-height: calc(var(--kima-control-height-xl) + 2 * var(--kima-space-1));
  /* 344 是 M3 的最小宽度档；窄屏用 100vw − 32 收住，避免 360 视口被撑出屏幕。 */
  min-width: min(344px, calc(100vw - 32px));
  max-width: min(672px, calc(100vw - 32px));
  /* 单行 48（40 动作钮 + 上下 4）/ 两行 50：M3 的 48/64 节奏里取紧凑档，
   * 和 Sonner 的 toast 观感一致，不做 64 的厚条。 */
  padding: var(--kima-space-1) var(--kima-space-4);
  /* 弹层实色 + menu 阴影：与 dialog / menu / popover 同族，不再是反色条。 */
  @include kima-popup;
  @include kima-radius(var(--kima-radius-alert));
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
  /* 居中用 translate 的 x 分量，进场只改 y（transform 会连 x 一起动，退出重排）。 */
  translate: -50% 0;

  &--fab {
    --kima-snackbar-offset: 88px;
  }
}

.kima-snackbar__text {
  flex: 1 1 auto;
  min-width: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-clamp: 2;
  font-size: var(--kima-font-size-chrome);
  line-height: var(--kima-line-height-normal);
}

.kima-snackbar__action,
.kima-snackbar__close {
  @include kima-state-layer;
  @include kima-focus-ring;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  min-width: var(--kima-control-height-xl);
  min-height: var(--kima-control-height-xl);
  padding: 0 var(--kima-space-3);
  border: 0;
  background: transparent;
  cursor: pointer;
  font-family: inherit;
  font-size: var(--kima-font-size-chrome);
  font-weight: var(--kima-font-weight-medium);
  line-height: 1.4;
}

/* 动作钮右贴、accent 文字（官方 fg-accent 双主题值），与正文 base 色分开。 */
.kima-snackbar__action {
  margin-inline-start: var(--kima-space-2);
  border-radius: var(--kima-radius-control);
  color: var(--kima-color-fg-accent);
}

/* 关闭钮与 dialog 关闭入口同款：圆形 + 次级色图标。 */
.kima-snackbar__close {
  width: var(--kima-control-height-xl);
  padding: 0;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
}

/* 进出场用 transition 而不是 animation（Sonner 的做法，作者原话：
 * keyframes 不可中断，toast 快速连发时后面那些会「跳」到新位置；
 * transition 可以在第一条动画还没跑完时被重新定向）。
 * 基线用 animation 还有第二个问题：Vue 在 65ms 关闭时，animation 被瞬间取消，
 * 实测 opacity 从 0.82 单帧跳到 1.0（先补满再退场）——这就是"闪一下"。
 *
 * 通道与参考对齐：
 *   进场 240ms：Sonner 用 400ms 对称，但提示条只有 48px 高、位移 12px，
 *     同样的时长在这么小的行程上会显得拖（Emil #6 的 < 300ms）。
 *   退场 160ms：更快让开，不挡下一步。
 *   位移 12px：原实现只有 8px 进 / 4px 出，太浅，用户看不出「从下面升上来」；
 *     12px 在 48px 高的条上是 1/4 高度，方向可读而不夸张。
 *
 * 常驻的 translate 由 .kima-snackbar 的 `translate: -50% 0` 提供（水平居中），
 * 下面只覆盖 y 分量。注意不要用 transform 做这件事——transform 会连 x 一起动，
 * 居中就跟着漂。 */
.kima-snackbar-enter-active {
  transition:
    opacity var(--kima-snackbar-enter) var(--kima-curve-decelerate),
    translate var(--kima-snackbar-enter) var(--kima-curve-decelerate);
}

/* 首帧只改 y，水平居中由基类钉住；这样进场全程 x 都是 -50%，不会横向漂。 */
.kima-snackbar-enter-from {
  opacity: 0;
  translate: -50% var(--kima-snackbar-lift);
}

.kima-snackbar-leave-active {
  transition:
    opacity var(--kima-snackbar-exit) var(--kima-curve-standard),
    translate var(--kima-snackbar-exit) var(--kima-curve-accelerate);
  pointer-events: none;
}

/* 退场往回收而不是继续上抬：收 1/4 行程（3px）即可。
 * 基线是反方向 +4px（往页面上方飘），看起来像"飘走了"而不是"收起来"。 */
.kima-snackbar-leave-to {
  opacity: 0;
  translate: -50% calc(var(--kima-snackbar-lift) / 4);
}

@media (max-width: 600px) {
  .kima-snackbar {
    --kima-snackbar-offset: 16px;
  }

  .kima-snackbar--fab {
    --kima-snackbar-offset: 88px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .kima-snackbar-enter-active,
  .kima-snackbar-leave-active {
    transition-duration: 1ms;
  }
}
</style>
