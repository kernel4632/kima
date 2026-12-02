<!--
形变输入区：单行横排 ↔ 多行堆叠的布局过渡（聊天输入区外壳）。
宿主提供编辑器（默认插槽）与操作区（leading / actions 插槽），组件只协调排版：
  横排：正文两侧让出操作区实测宽度，操作区压在正文首行；
  堆叠：正文占满整行，操作区落到正文下方，外壳高度由正文与操作区自然撑起。
尺寸全部来自实际排版：操作区宽高由 ResizeObserver 实测写成通道变量，
正文自身高度由宿主编辑器决定，组件不接收两态宽高。
收起/展开由 expanded 受控（v-model:expanded）；不传时按编辑器实际行数
（含 Shift+Enter 空行）与 attachments 插槽内容自动切换。
插槽节点只改 CSS，不移动、不重建：焦点、光标、选区与输入法全程保持。
调用示例：
  <kima-morph-composer v-model:expanded="stacked">
    <textarea rows="1"></textarea>
    <template #leading><button>附件</button></template>
    <template #actions><button>发送</button></template>
  </kima-morph-composer>
-->
<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useNavigationModel, useNavigationRoot } from "../../utils/navigation.js";
import { useNormalizedRadius } from "../../utils/radius.js";
import { prefersReducedMotion } from "../../utils/motion.js";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  // 受控展开：true = 正文整行、操作区在下；false = 单行横排。
  // 不传（null）时按编辑器实际排版自动切换。
  expanded: {
    type: Boolean,
    default: null,
  },
  // 可访问名：外壳是 role="group"，编辑器自身的语义由宿主负责。
  label: {
    type: String,
    default: "",
  },
  // 感知圆角：作用在外壳；不传保持输入岛的 22px。
  radius: {
    type: [String, Number],
    default: null,
  },
});

const emit = defineEmits(["update:expanded", "change"]);

const { root, forwardedAttrs } = useNavigationRoot();
const { radiusAttrs, radiusStyle } = useNormalizedRadius(root, () => props.radius);
const [localExpanded, updateExpanded] = useNavigationModel(props, "expanded", emit);
const internalExpanded = ref(false);
const controlled = computed(() => props.expanded !== null && props.expanded !== undefined);
const isExpanded = computed(() => (controlled.value ? localExpanded.value : internalExpanded.value));

const attachmentsBox = ref(null);
const attachmentsContent = ref(null);
const field = ref(null);
const editorBox = ref(null);
const editorContent = ref(null);
const leadingBox = ref(null);
const actionsBox = ref(null);
const actionsRow = ref(null);

const hasLeading = ref(false);
const hasActions = ref(false);
const hasAttachments = ref(false);
const ready = ref(false);

let observer;
let readyFrame = 0;
let scheduled = 0;

/* 实测缓存：只写变化了的变量，ResizeObserver 回调里不做轮询。 */
const measured = { leading: -1, actions: -1, row: -1, inlineCenter: -1, editorWidth: -1 };

/* 高度通道上一次的自然高度：缩小时浏览器已先按新内容排版，
 * 只能用上一次的值当动画起点，从当前可见帧接续。 */
let editorNatural = 0;
let attachmentsNatural = 0;
let editorAnimation = null;
let attachmentAnimation = null;

function setExpanded(value) {
  if (controlled.value) {
    updateExpanded(value);
    return;
  }
  if (internalExpanded.value === value) return;
  internalExpanded.value = value;
  emit("update:expanded", value);
  emit("change", value);
}

function sizeOf(element) {
  if (!element) return { width: 0, height: 0 };
  const rect = element.getBoundingClientRect();
  return { width: rect.width, height: rect.height };
}

function milliseconds(style, name) {
  const raw = style.getPropertyValue(name).trim();
  if (!raw) return 0;
  const value = parseFloat(raw);
  return raw.endsWith("ms") ? value : value * 1000;
}

/* 高度通道只做一次性 WAAPI（内容消失/附件增减），不是逐帧驱动。
 * 与 CSS 通道共用同一颗 morph 弹簧：token 形如 "450ms linear(...)"，
 * 拆成时长 + linear() 采样串，和外壳内衬/按钮位置同一时钟。 */
function springTiming(element) {
  const view = element.ownerDocument.defaultView;
  const style = view.getComputedStyle(root.value || element);
  const token = style.getPropertyValue("--kima-spring-spatial-m3-close").trim();
  const match = token.match(/^([\d.]+)m?s\s+(.*)$/);
  if (!match) {
    return { duration: milliseconds(style, "--kima-duration-slow") || 320, easing: "ease-out" };
  }
  const value = parseFloat(match[1]);
  return { duration: token.startsWith(`${match[1]}ms`) ? value : value * 1000, easing: match[2] };
}

function animateHeight(element, from, to) {
  const { duration, easing } = springTiming(element);
  return element.animate([{ height: `${from}px` }, { height: `${to}px` }], {
    duration,
    easing,
    fill: "both",
  });
}

function finishHeightAnimation(animation) {
  animation.finished
    .then(() => animation.cancel())
    .catch(() => {});
}

function syncAttachmentsHeight(next) {
  const element = attachmentsBox.value;
  if (!element || Math.abs(next - attachmentsNatural) < 0.5) return;
  const from = attachmentAnimation ? element.getBoundingClientRect().height : attachmentsNatural;
  attachmentsNatural = next;
  attachmentAnimation?.cancel();
  attachmentAnimation = null;
  if (
    !ready.value ||
    prefersReducedMotion(element) ||
    !element.animate ||
    Math.abs(next - from) < 0.5
  ) {
    return;
  }
  // 附件增减是内容原位变化：出现和消失都走同一段高度过渡。
  attachmentAnimation = animateHeight(element, from, next);
  finishHeightAnimation(attachmentAnimation);
}

function syncEditorHeight(next, reflow) {
  const element = editorBox.value;
  if (!element || Math.abs(next - editorNatural) < 0.5) return;
  const from = editorAnimation ? element.getBoundingClientRect().height : editorNatural;
  editorNatural = next;
  // 增长必须瞬时（光标跟字）；只有“内容在原地消失”才补间。
  // 换宽重排（横排 ↔ 堆叠）也不是内容消失，补间会和宽度过渡互相打架。
  if (!ready.value || reflow || prefersReducedMotion(element) || !element.animate || next >= from - 0.5) {
    editorAnimation?.cancel();
    editorAnimation = null;
    return;
  }
  editorAnimation?.cancel();
  editorAnimation = animateHeight(element, from, next);
  finishHeightAnimation(editorAnimation);
}

function firstLineCenter(element) {
  const view = element?.ownerDocument?.defaultView;
  const fieldBox = field.value;
  if (!view || !fieldBox) return 0;
  const style = view.getComputedStyle(element);
  const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5 || 20;
  const px = (value) => parseFloat(value) || 0;
  // 相对 field（操作区的定位参照）计算：编辑器自己的 margin/padding 都不必特判。
  const offset = element.getBoundingClientRect().top - fieldBox.getBoundingClientRect().top;
  return offset + px(style.borderTopWidth) + px(style.paddingTop) + lineHeight / 2;
}

function editorControl() {
  return (
    editorContent.value?.querySelector(
      'textarea, input, [contenteditable]:not([contenteditable="false"])',
    ) || editorContent.value
  );
}

function editorValue(element) {
  if (!element) return "";
  if ("value" in element) return element.value ?? "";
  return element.isContentEditable ? element.innerText ?? "" : "";
}

/* 单行高度用编辑器自己的行高 + padding/border 求和，不依赖固定行高 token；
 * 宿主换字号、换内衬，触发线仍跟实际排版走。 */
function singleLineHeight(element) {
  const view = element?.ownerDocument?.defaultView;
  if (!view) return 0;
  const style = view.getComputedStyle(element);
  const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5;
  const px = (value) => parseFloat(value) || 0;
  return (
    lineHeight +
    px(style.paddingTop) +
    px(style.paddingBottom) +
    px(style.borderTopWidth) +
    px(style.borderBottomWidth)
  );
}

function editorNeedsMoreThanOneLine() {
  const element = editorControl();
  if (!element) return false;
  if (editorValue(element).includes("\n")) return true;
  return element.scrollHeight > singleLineHeight(element) + 1;
}

function editorIsEmpty() {
  const element = editorControl();
  return element ? editorValue(element) === "" : true;
}

/* 自动态只有两条规则：
 *   1) 附件在、正文实际超过一行 → 展开；
 *   2) 正文清空且无附件 → 收起。
 * 展开后不按新宽度回算行数：展开变宽、文字又回到一行时仍保持展开，
 * 否则会形成“展开→变宽→一行→收起→变窄→两行”的反馈回路。 */
function syncAuto() {
  if (controlled.value) return;
  if (hasAttachments.value) {
    if (!isExpanded.value) setExpanded(true);
    return;
  }
  if (!isExpanded.value && editorNeedsMoreThanOneLine()) {
    setExpanded(true);
    return;
  }
  if (isExpanded.value && editorIsEmpty()) {
    // 清空让正文自己先塌了（宿主编辑器 instant），这里用上一次自然高度补一段：
    // 和收起动作同一帧开始，首帧不会先塌再补。
    syncEditorHeight(sizeOf(editorContent.value).height, false);
    setExpanded(false);
  }
}

function measure() {
  scheduled = 0;
  const element = root.value;
  if (!element) return;
  const leading = sizeOf(leadingBox.value);
  const actions = sizeOf(actionsBox.value);
  const row = sizeOf(actionsRow.value);
  const attachments = sizeOf(attachmentsContent.value);
  const editor = sizeOf(editorContent.value);
  const reflow = measured.editorWidth > 0 && Math.abs(editor.width - measured.editorWidth) > 0.5;
  measured.editorWidth = editor.width;

  if (leading.width !== measured.leading) {
    measured.leading = leading.width;
    element.style.setProperty("--kima-morph-composer-leading", `${leading.width}px`);
  }
  if (actions.width !== measured.actions) {
    measured.actions = actions.width;
    element.style.setProperty("--kima-morph-composer-actions", `${actions.width}px`);
  }
  if (row.height !== measured.row) {
    measured.row = row.height;
    element.style.setProperty("--kima-morph-composer-row-height", `${row.height}px`);
  }

  const control = editorControl();
  const center = control ? firstLineCenter(control) : 0;
  if (center && Math.abs(center - measured.inlineCenter) > 0.1) {
    measured.inlineCenter = center;
    element.style.setProperty("--kima-morph-composer-inline-center", `${center}px`);
  }

  const nextLeading = leading.width > 0.5;
  const nextActions = row.height > 0.5;
  const nextAttachments = attachments.height > 0.5;
  if (hasLeading.value !== nextLeading) hasLeading.value = nextLeading;
  if (hasActions.value !== nextActions) hasActions.value = nextActions;
  if (hasAttachments.value !== nextAttachments) hasAttachments.value = nextAttachments;

  syncAttachmentsHeight(attachments.height);
  syncEditorHeight(editor.height, reflow);
  syncAuto();
}

/* 过渡期间正文宽度每帧都在变，RO 会连发；合并到一帧只量一次。 */
function scheduleMeasure() {
  const view = root.value?.ownerDocument?.defaultView;
  if (!view?.requestAnimationFrame) {
    measure();
    return;
  }
  if (scheduled) return;
  scheduled = view.requestAnimationFrame(measure);
}

function handleInput(event) {
  // 输入法组合中先不动布局，提交后再按实际排版收/展。
  if (event.isComposing) return;
  syncAuto();
}

function handleCompositionEnd() {
  syncAuto();
}

onMounted(() => {
  measure();
  const view = root.value?.ownerDocument?.defaultView;
  if (view?.ResizeObserver) {
    observer = new view.ResizeObserver(scheduleMeasure);
    [attachmentsContent.value, editorContent.value, leadingBox.value, actionsBox.value, actionsRow.value].forEach(
      (target) => target && observer.observe(target),
    );
  }
  // 首帧只做无动画落位，下一帧才放开过渡，避免挂载时从 0 内衬/高度动画进来。
  if (view?.requestAnimationFrame) {
    readyFrame = view.requestAnimationFrame(() => {
      readyFrame = view.requestAnimationFrame(() => {
        ready.value = true;
      });
    });
  } else {
    ready.value = true;
  }
});

onBeforeUnmount(() => {
  observer?.disconnect();
  const view = root.value?.ownerDocument?.defaultView;
  if (readyFrame) view?.cancelAnimationFrame(readyFrame);
  if (scheduled) view?.cancelAnimationFrame(scheduled);
  editorAnimation?.cancel();
  attachmentAnimation?.cancel();
});
</script>

<template>
  <div
    ref="root"
    v-bind="{ ...forwardedAttrs, ...radiusAttrs }"
    class="kima-morph-composer"
    :class="{ 'kima-morph-composer--expanded': isExpanded, 'kima-morph-composer--ready': ready }"
    :data-leading="hasLeading || undefined"
    :data-actions="hasActions || undefined"
    :data-attachments="hasAttachments || undefined"
    :style="radiusStyle"
    role="group"
    :aria-label="label || undefined"
  >
    <div ref="attachmentsBox" class="kima-morph-composer__attachments">
      <div ref="attachmentsContent" class="kima-morph-composer__attachments-content">
        <slot name="attachments" />
      </div>
    </div>
    <div ref="field" class="kima-morph-composer__field">
      <div ref="editorBox" class="kima-morph-composer__editor">
        <div
          ref="editorContent"
          class="kima-morph-composer__editor-content"
          @input="handleInput"
          @compositionend="handleCompositionEnd"
        >
          <slot />
        </div>
      </div>
      <div ref="actionsRow" class="kima-morph-composer__actions">
        <div ref="leadingBox" class="kima-morph-composer__leading">
          <slot name="leading" />
        </div>
        <div ref="actionsBox" class="kima-morph-composer__ending">
          <slot name="actions" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

/* 布局通道唯一：正文两侧 = 操作区实测宽度 + gap。
 * 宽度不是固定值，操作区内容变化时 ResizeObserver 重写 --kima-morph-composer-*；
 * 展开时两侧让位归零、底部让出操作区实测高度。 */
.kima-morph-composer {
  --kima-morph-composer-padding: var(--kima-space-3);
  --kima-morph-composer-gap: var(--kima-space-2);
  --kima-morph-composer-leading: 0px;
  --kima-morph-composer-actions: 0px;
  --kima-morph-composer-row-height: 0px;
  --kima-morph-composer-inline-center: 20px;

  @include kima-block-host;
  position: relative;
  padding: var(--kima-morph-composer-padding);
  border: var(--kima-outline-width) solid var(--kima-color-input-border);
  border-radius: var(--kima-radius-island);
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-2);
  font-family: var(--kima-font-family);
  /* 外壳高度不写：底部内衬让出操作区，正文自己撑。
   * 上下让位与按钮共用同一条 morph 弹簧，三个通道一个时钟。 */
  transition:
    padding-block-end var(--kima-spring-spatial-m3-close),
    border-color var(--kima-duration-effects) var(--kima-curve-standard),
    background-color var(--kima-duration-effects) var(--kima-curve-standard);

  @include kima-radius(var(--kima-radius-island));

  &:focus-within {
    border-color: var(--kima-color-input-border-focus);
  }

  /* 附件区：高度由宿主内容决定；出现/消失由脚本按实测高度播一次性过渡，
   * 这里只负责裁剪与让位间距。 */
  &__attachments {
    height: auto;
    overflow: clip;
    transition: margin-block-end var(--kima-duration-slow) var(--kima-curve-emphasized);
  }

  &__attachments-content {
    display: flex;
    flex-wrap: wrap;
    gap: var(--kima-morph-composer-gap);
    min-width: 0;
  }

  &[data-attachments] &__attachments {
    margin-block-end: var(--kima-morph-composer-gap);
  }

  &__field {
    position: relative;
    min-width: 0;
  }

  /* 正文的左右让位就是这里的 margin；margin 走 CSS 过渡，
   * 文本逐帧按新宽度换行——不是先把盒子跳到终点再补动画。 */
  &__editor {
    min-width: 0;
    margin-inline: 0;
    transition:
      margin-inline-start var(--kima-spring-spatial-m3-close),
      margin-inline-end var(--kima-spring-spatial-m3-close);
  }

  &__editor-content {
    min-width: 0;
  }

  &[data-leading] &__editor {
    margin-inline-start: calc(var(--kima-morph-composer-leading) + var(--kima-morph-composer-gap));
  }

  &[data-actions] &__editor {
    margin-inline-end: calc(var(--kima-morph-composer-actions) + var(--kima-morph-composer-gap));
  }

  /* 操作区：单行时锚在正文首行中线（与当前行数无关，回车增高那一帧按钮不跳）；
   * 展开时落到正文下方。inset-block-start 在 calc(px) 与 calc(100% + px)
   * 之间插值，和正文的让位共用同一条 morph 弹簧。 */
  &__actions {
    position: absolute;
    z-index: 2;
    inset-inline: 0;
    inset-block-start: calc(
      var(--kima-morph-composer-inline-center) - var(--kima-morph-composer-row-height) / 2
    );
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--kima-morph-composer-gap);
    min-width: 0;
    pointer-events: none;
    transition: inset-block-start var(--kima-spring-spatial-m3-close);
  }

  &__leading,
  &__ending {
    display: flex;
    align-items: center;
    gap: var(--kima-morph-composer-gap);
    flex: none;
    min-width: 0;
    pointer-events: auto;
  }

  &--expanded {
    padding-block-end: calc(
      var(--kima-morph-composer-padding) + var(--kima-morph-composer-row-height) +
        var(--kima-morph-composer-gap)
    );
  }

  &--expanded &__editor,
  &--expanded[data-leading] &__editor,
  &--expanded[data-actions] &__editor {
    margin-inline-start: 0;
    margin-inline-end: 0;
  }

  &--expanded &__actions {
    inset-block-start: calc(100% + var(--kima-morph-composer-gap));
  }

  /* 没有操作区时展开态不预留底部空间。 */
  &--expanded:not([data-actions]) {
    padding-block-end: var(--kima-morph-composer-padding);
  }

  /* 过渡开关：首帧落位完成后再打开，避免挂载时从 0 动画进来。 */
  &:not(.kima-morph-composer--ready) {
    transition: none;

    .kima-morph-composer__editor,
    .kima-morph-composer__actions,
    .kima-morph-composer__attachments {
      transition: none;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .kima-morph-composer,
  .kima-morph-composer__editor,
  .kima-morph-composer__actions,
  .kima-morph-composer__attachments {
    transition-duration: 0s;
    transition-delay: 0s;
  }
}
</style>
