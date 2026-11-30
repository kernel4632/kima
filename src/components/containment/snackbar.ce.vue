<!-- Snackbar 底部提示条：按 Sonner / Radix Toast / Geist Toast 的成熟做法重做，
     不沿用 M3 snackbar 的反色条框架（inverseSurface 是 M3 独有的翻面色，
     在 Grok 复刻里是风格孤儿，底色不再走它）。
     视觉：弹层实色（kima-popup，与 menu / dialog / popover 同族）+ radius-alert 14 + menu 阴影；
     圆角、字号、间距、时长全部取库内 token，组件内不写死颜色与时序。
     动效：@starting-style + transition（插入即播，零 JS 帧机）。
     中断：进出场都是 transition，中途改主意时浏览器把当前计算值当起点，可以从当前帧接上。
     堆叠：同屏最多 3 条，超出挤掉最旧的（utils/snackbar-stack.js）。
     调用示例：
       <kima-snackbar v-model:open="open" variant="success" action="撤销" dismissible>文件已保存</kima-snackbar>
       <kima-snackbar v-model:open="open" fab>已归档</kima-snackbar> -->
<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  Alert02Icon,
  AlertCircleIcon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  InformationCircleIcon,
} from "@hugeicons/core-free-icons";
import KimaIcon from "../core/icon.ce.vue";
import { useNormalizedRadius } from "../../utils/radius.js";
import {
  announceSnackbar,
  isFrontSnackbar,
  joinSnackbar,
  leaveSnackbar,
  relayoutSnackbars,
} from "../../utils/snackbar-stack.js";

/* 四档语义的图标。变体语义同时写在文案里（调用方给），图标是装饰件，
 * 读屏不重复播报。 */
const VARIANTS = {
  info: InformationCircleIcon,
  success: CheckmarkCircle02Icon,
  warning: Alert02Icon,
  error: AlertCircleIcon,
};

/* 与 --kima-popup-exit 同步（140ms）。JS 只用来决定"什么时候把 DOM 摘掉"和
 * "什么时候释放堆叠槽位"，动画本身全在 CSS。 */
const EXIT_MS = 140;

const props = defineProps({
  // 受控开关。原生元素里直接 el.open = true 也能工作；有 v-model 时由父层回写。
  open: {
    type: Boolean,
    default: false,
  },
  // 自动关闭毫秒数；0 = 常驻不自动关（需 dismissible 或 action 才能收起）。
  // 4000 是 Sonner / Grok 官方 Toast 的默认值，也落在 Radix 5000 与 Ant 3000 之间。
  duration: {
    type: Number,
    default: 4000,
  },
  // 语义变体：""（纯文字）| info | success | warning | error。
  variant: {
    type: String,
    default: "",
  },
  // 动作钮文案（空 = 无动作钮）。最多一个，右贴正文。
  action: {
    type: String,
    default: "",
  },
  // 是否给关闭钮。
  dismissible: Boolean,
  // 关闭钮可访问名。
  closeLabel: {
    type: String,
    default: "关闭提示",
  },
  // 底部有 FAB 时抬到 88px（FAB medium 56 + 底距 16 + 间隙 16）避让。
  fab: Boolean,
  // 自定义底部定距（任意 CSS 长度），优先于默认值与 fab。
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

/* 三个状态分开记（dialog 同款受控同步）：
 *   localOpen —— 语义上的开关，自动关闭只改它，不会被父层未变的 open prop 拉回来；
 *   rendered  —— 是否在 DOM 里（退场播完才摘，否则没有退场可言）；
 *   leaving   —— 是否正在退场（决定过渡方向与指针行为）。 */
const localOpen = ref(props.open);
const rendered = ref(false);
const leaving = ref(false);
const root = ref(null);
const textEl = ref(null);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(root, () => props.radius);

const variantIcon = computed(() => VARIANTS[props.variant] || null);
const isError = computed(() => props.variant === "error");

let timer = null;
let deadline = 0;
let remaining = 0;
let exitTimer = null;
// 暂停原因按来源分开记：指针悬停、键盘聚焦、页面切到后台可能同时成立，全部退出才恢复。
const pausedBy = new Set();

/* 堆叠登记：一个元素 = 一条提示，谁在第几层由 utils/snackbar-stack.js 算。
 * stackId 只在浏览器端存在（SSR 为 null）。 */
let stackId = null;
let observer = null;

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

function clearExit() {
  if (exitTimer) {
    clearTimeout(exitTimer);
    exitTimer = null;
  }
}

function schedule(ms) {
  clearTimer();
  if (ms <= 0) return;
  deadline = Date.now() + ms;
  timer = setTimeout(fireTimer, ms);
}

function isHovered() {
  const el = root.value;
  return Boolean(el && el.matches(":hover"));
}

function isFocused() {
  const el = root.value;
  return Boolean(el && document.activeElement && el.contains(document.activeElement) && document.activeElement !== document.body);
}

/* 截止时先复核指针/焦点：命中就把这次到期改记成暂停，等真正的离开事件恢复。
 * 这是"光标已经压在将来的位置"那条漏网的兜底；离开后按剩下的时长接着走，
 * 指针一直压着的时候用户读得到全文。 */
function fireTimer() {
  timer = null;
  if (isHovered() || isFocused()) {
    pause(isHovered() ? "hover" : "focus");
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
 * 插入后先探一次；真到截止时刻再用 CSS 命中状态复核一次，
 * 因为 :hover 在刚插入的那一帧还没刷新，一次探测不够。 */
function syncHoverPause() {
  if (!localOpen.value) return;
  if (isHovered()) pause("hover");
  else if (isFocused()) pause("focus");
  if (typeof document !== "undefined" && document.hidden) pause("hidden");
}

function handleVisibility() {
  if (document.hidden) pause("hidden");
  else resume("hidden");
}

function handleKeydown(event) {
  if (event.key !== "Escape" || !localOpen.value) return;
  // 上面压着模态（原生 dialog 打开时）先让模态吃 Esc，不越层关闭。
  if (document.querySelector("dialog[open]")) return;
  // 只关最贴底、最新的一条：一次 Esc 清掉一屏不合常理。
  if (stackId !== null && !isFrontSnackbar(stackId)) return;
  event.stopPropagation();
  closeSelf();
}

function takeAction() {
  emit("action");
  setOpen(false);
}

function dismiss() {
  setOpen(false);
  emit("close");
}

/* 被后来的提示挤掉：走和自动关闭同一条路径，宿主照样收到 update:open / close。 */
function evict() {
  if (localOpen.value) closeSelf();
}

function closeSelf() {
  setOpen(false);
  emit("close");
}

function measure() {
  return root.value ? root.value.offsetHeight : 0;
}

/* 底距读 computed value：fab / offset 最终都落在 --kima-snackbar-offset 上，
 * 由 CSS 负责解释，这里只取解析后的像素。 */
function offsetPx() {
  if (!root.value) return 0;
  return Number.parseFloat(getComputedStyle(root.value).bottom) || 0;
}

function applyLift(lift, anchor = 0) {
  root.value?.style.setProperty("--kima-snackbar-lift", `${Math.round(lift)}px`);
  root.value?.style.setProperty("--kima-snackbar-anchor", `${Math.round(anchor)}px`);
}

function unobserve() {
  observer?.disconnect();
  observer = null;
}

function observeSize() {
  if (typeof ResizeObserver === "undefined" || !root.value) return;
  unobserve();
  // 内容换行、窄屏折行、字体加载都会改高度：量到真值再重排，不估算。
  observer = new ResizeObserver(() => relayoutSnackbars());
  observer.observe(root.value);
}

/* 进 DOM 之后才能量高度，也才有槽位可言：布局一帧后登记。
 * 读屏播报也在这里发起：提示条本身不挂 aria-live（带着内容一起插入的
 * live region 不会被播报），文案交给常驻容器，见 snackbar-stack.js。 */
function registerStack() {
  if (stackId !== null || !root.value) return;
  stackId = joinSnackbar({ height: measure, offset: offsetPx, apply: applyLift, evict });
  observeSize();
  announceSnackbar(textEl.value?.textContent?.trim() || "", isError.value);
  syncHoverPause();
}

/* 布局一帧后执行；SSR（无 rAF）直接跳过，服务端本就没有布局可量。 */
function afterLayout(fn) {
  if (typeof requestAnimationFrame === "undefined") return;
  requestAnimationFrame(fn);
}

/* 退场播完：摘 DOM。堆叠槽位在退场开始时就已经让出，这里只收尾巴。 */
function finishLeave() {
  if (!leaving.value) return;
  clearExit();
  leaving.value = false;
  rendered.value = false;
  unobserve();
}

/* 退场落点由 CSS 决定，这里只需要知道"什么时候播完"。
 * transitionend 优先（真实时长）；超时兜底（元素被 display:none、
 * 或标签页在后台时动画事件不来）。 */
function handleTransitionEnd(event) {
  if (event.target !== root.value || !leaving.value) return;
  if (event.propertyName !== "opacity") return;
  finishLeave();
}

watch(() => props.open, (value) => { localOpen.value = value; });

watch(localOpen, (value) => {
  clearTimer();
  clearExit();
  pausedBy.clear();
  remaining = 0;

  if (typeof window !== "undefined") {
    if (value) window.addEventListener("keydown", handleKeydown);
    else window.removeEventListener("keydown", handleKeydown);
  }

  if (!value) {
    if (!rendered.value) return;
    /* 进入退场：立刻出表（Sonner 同款），空位当场让给上面的条；
     * 自己带着冻结的 lift 变量淡出下沉。中途重开时 leaving 归 false，
     * transition 从当前计算值往回接。 */
    leaving.value = true;
    if (stackId !== null) {
      leaveSnackbar(stackId);
      stackId = null;
    }
    exitTimer = setTimeout(finishLeave, EXIT_MS + 80);
    return;
  }

  /* 打开：rendered 让元素进 DOM，@starting-style 给首帧起点，
   * 之后一帧内把 leaving 摘掉让它归位——两段值都是 CSS 里的常数，
   * JS 不逐帧写样式。 */
  leaving.value = false;
  rendered.value = true;
  if (props.duration > 0) schedule(props.duration);
  afterLayout(() => { if (localOpen.value) registerStack(); });
}, { immediate: true });

onMounted(() => {
  /* immediate 的 watcher 在挂载前跑过：默认打开时要补登记。
   * 高度必须等布局，所以放到下一帧。 */
  if (localOpen.value) afterLayout(() => { if (localOpen.value) registerStack(); });
  document.addEventListener("visibilitychange", handleVisibility);
});

onBeforeUnmount(() => {
  clearTimer();
  clearExit();
  unobserve();
  if (stackId !== null) {
    leaveSnackbar(stackId);
    stackId = null;
  }
  if (typeof window !== "undefined") window.removeEventListener("keydown", handleKeydown);
  document.removeEventListener("visibilitychange", handleVisibility);
});
</script>

<template>
  <div
    v-if="rendered"
    ref="root"
    v-bind="radiusAttrs"
    class="kima-snackbar"
    :class="[
      `kima-snackbar--${variant || 'plain'}`,
      { 'kima-snackbar--fab': fab, 'kima-snackbar--leaving': leaving },
    ]"
    :style="[{ '--kima-snackbar-offset': offset || null }, radiusStyle]"
    @transitionend="handleTransitionEnd"
    @pointerenter="pause('hover')"
    @pointerleave="resume('hover')"
    @focusin="pause('focus')"
    @focusout="handleFocusOut"
  >
    <KimaIcon v-if="variantIcon" class="kima-snackbar__icon" :icon="variantIcon" :size="20" aria-hidden="true" />
    <span ref="textEl" class="kima-snackbar__text"><slot /></span>
    <button v-if="action" class="kima-snackbar__action" type="button" @click="takeAction">{{ action }}</button>
    <button v-if="dismissible" class="kima-snackbar__close" type="button" :aria-label="closeLabel" @click="dismiss">
      <KimaIcon :icon="Cancel01Icon" :size="18" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

/* 单层结构：位置、皮肤、进出场都在这一个盒子上。
 * 上一版把"定位层"和"皮肤层"拆成嵌套两件，结果两层同时用 translate，
 * 位移互相抵消、进出场和堆叠抢同一个属性。合成一件之后每个通道只有一个主人：
 *   --kima-snackbar-lift  —— 堆叠抬升（utils/snackbar-stack.js 写入）
 *   --kima-snackbar-shift —— 进出场的垂直位移（CSS 按状态给值）
 * 两者在 translate 里相加，互不覆盖。 */
.kima-snackbar {
  /* 底部定距：桌面 24（Sonner VIEWPORT_OFFSET）/ 窄屏 16（Sonner MOBILE_VIEWPORT_OFFSET）。 */
  --kima-snackbar-offset: 24px;
  --kima-snackbar-lift: 0px;
  /* 同组内比最大的底距少掉的那一截（fab 与普通条同屏时整组一起让开）。 */
  --kima-snackbar-anchor: 0px;
  --kima-snackbar-shift: 0px;

  position: fixed;
  left: 50%;
  bottom: var(--kima-snackbar-offset);
  z-index: 70;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: var(--kima-space-3);
  /* 宽度跟着内容走，上限 420（Geist toast 的宽度档，比 Sonner 的 356 宽一档，
   * 中文一行能多放两个字）；窄屏用 100vw − 32 收住，避免 360 视口被撑出屏幕。 */
  width: fit-content;
  min-width: 0;
  max-width: min(420px, calc(100vw - 32px));
  /* 单行 52 = 上下 10 + 32 控件行。纯文字条也保持同一高度：
   * 堆叠时高低不齐，抬升量按各自高度算，看起来就是散架。 */
  min-height: 52px;
  padding: var(--kima-space-2-5) var(--kima-space-3) var(--kima-space-2-5) var(--kima-space-4);
  /* 弹层实色 + menu 阴影：与 dialog / menu / popover 同族，不再是反色条。 */
  @include kima-popup;
  @include kima-radius(var(--kima-radius-alert));
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
  /* 居中用 translate 的 x 分量；y 分量 = 进出场位移 − 堆叠抬升 − 组内底距差。 */
  translate: -50% calc(var(--kima-snackbar-shift) - var(--kima-snackbar-lift) - var(--kima-snackbar-anchor));
  /* 常驻 transition：进场、退场、堆叠抬升共用一条通道。
   * 进场减速 240ms（东西出现要看得见过程），退场加速 140ms（只要让开），
   * 抬升沿用进场时长——两者本来就相邻（240 vs 260），合一条不浪费通道。 */
  transition:
    opacity var(--kima-popup-enter),
    translate var(--kima-popup-enter);

  &--fab {
    --kima-snackbar-offset: 88px;
  }
}

/* 插入首帧的起点：元素一进 DOM 就自己从下面浮上来，不挂类、不跑 rAF。
 * 首屏文档级首次样式不吃 @starting-style（过渡规范如此），所以刷新页面不会整屏乱动。 */
@starting-style {
  .kima-snackbar {
    --kima-snackbar-shift: 16px;

    opacity: 0;
  }
}

/* 退场：往回收 8px（不是继续上抬）——方向上是"收起来"，不是"飘走了"。 */
.kima-snackbar--leaving {
  --kima-snackbar-shift: 8px;

  opacity: 0;
  pointer-events: none;
  transition:
    opacity var(--kima-popup-exit),
    translate var(--kima-popup-exit);
}

/* 图标是变体唯一的着色点：正文保持中性色，读起来仍然是"一条提示"。 */
.kima-snackbar__icon {
  flex: none;
  color: var(--kima-color-on-surface-variant);
}

.kima-snackbar--info .kima-snackbar__icon { color: var(--kima-color-fg-accent); }
/* 语义色单值（不跟主题翻）：交通灯的含义固定，深浅主题下是同一个绿/橙/红。 */
.kima-snackbar--success .kima-snackbar__icon { color: var(--kima-color-success); }
.kima-snackbar--warning .kima-snackbar__icon { color: var(--kima-color-warning); }
.kima-snackbar--error .kima-snackbar__icon { color: var(--kima-color-error); }

.kima-snackbar__text {
  flex: 1 1 auto;
  min-width: 0;
  font-size: var(--kima-font-size-chrome);
  font-weight: var(--kima-font-weight-regular);
  line-height: 1.45;
  /* 长文案自然换行（堆叠高度由 ResizeObserver 量），不截断——提示条的字数本来就该少，
   * 截断只会让用户看不到结论。 */
  overflow-wrap: anywhere;
}

.kima-snackbar__action,
.kima-snackbar__close {
  @include kima-state-layer;
  @include kima-focus-ring;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  /* 视觉 32（Grok 紧凑行档），命中靠伪元素外扩到 44（官方 data-touch-target 模式）。 */
  min-width: 32px;
  min-height: 32px;
  border: 0;
  background: transparent;
  cursor: pointer;
  font-family: inherit;

  &::before {
    content: "";
    position: absolute;
    inset-block: calc((var(--kima-touch-target) - 32px) / -2);
    inset-inline: calc(-1 * var(--kima-space-1));
    z-index: 0;
  }
}

/* 动作钮：右贴正文，accent 文字（官方 fg-accent 双主题值）。最多一个。 */
.kima-snackbar__action {
  padding: 0 var(--kima-space-2-5);
  border-radius: var(--kima-radius-control);
  color: var(--kima-color-fg-accent);
  font-size: var(--kima-font-size-chrome);
  font-weight: var(--kima-font-weight-medium);
  line-height: 1.4;
}

/* 关闭钮：圆形 + 次级色图标，与 dialog 的关闭入口同款。 */
.kima-snackbar__close {
  width: 32px;
  padding: 0;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
  margin-inline-start: calc(-1 * var(--kima-space-1));
}

@media (max-width: 600px) {
  .kima-snackbar {
    --kima-snackbar-offset: 16px;
  }

  .kima-snackbar--fab {
    --kima-snackbar-offset: 88px;
  }
}

/* 减速动效兜底：通道压到 1ms，不留半帧。退场仍由 JS 的 140ms 定时器收尾，
 * 只是这里已经没有可看的过渡。 */
@media (prefers-reduced-motion: reduce) {
  .kima-snackbar,
  .kima-snackbar--leaving {
    transition-duration: 1ms;
  }

  @starting-style {
    .kima-snackbar {
      --kima-snackbar-shift: 0px;
    }
  }
}
</style>
