<!--
形变输入区：单行横排 ↔ 多行堆叠的布局过渡（聊天输入区外壳）。
通用形变能力来自 utils/morph.js（与 <kima-morph> 同一引擎）；这里只保留聊天语义：
  横排：正文两侧让出操作区实测宽度，操作区压在正文首行；
  堆叠：正文占满整行，操作区落到正文下方，外壳高度由正文与操作区自然撑起。
尺寸全部来自实际排版：引擎把操作区宽高、首行中线写成 CSS 变量，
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
import { computed, ref } from "vue";
import { useNavigationModel, useNavigationRoot } from "../../utils/navigation.js";
import { useNormalizedRadius } from "../../utils/radius.js";
import { useMorphLayout } from "../../utils/morph.js";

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

const editorContent = ref(null);
const attachmentsContent = ref(null);

const hasLeading = ref(false);
const hasActions = ref(false);
const hasAttachments = ref(false);

let composing = false;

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

/* 首行门控与显隐、高度通道都在引擎里；这里只接收每次测量的结果。 */
const { ready, measure } = useMorphLayout(root, {
  expanded: () => isExpanded.value,
  setExpanded,
  grow: "instant",
  onMeasure({ parts }) {
    const leading = parts.get("leading");
    const row = parts.get("row");
    const attachments = parts.get("attachments");
    const nextLeading = (leading?.width ?? 0) > 0.5;
    const nextActions = (row?.height ?? 0) > 0.5;
    const nextAttachments = (attachments?.height ?? 0) > 0.5;
    if (hasLeading.value !== nextLeading) hasLeading.value = nextLeading;
    if (hasActions.value !== nextActions) hasActions.value = nextActions;
    if (hasAttachments.value !== nextAttachments) hasAttachments.value = nextAttachments;
    syncAuto();
  },
});

/* ---- 以下是聊天语义，不属于通用原语 ---- */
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
  const px = (value) => parseFloat(value) || 0;
  return (
    (parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5) +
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

/* 自动态只有两条规则（原语不猜业务语义，规则由这里提供）：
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
    setExpanded(false);
  }
}

function handleInput(event) {
  // 输入法组合中先不动布局，提交后再按实际排版收/展。
  if (composing || event.isComposing) return;
  // 内容变化可能不改变尺寸（例如空行→字符），主动补一次测量再判自动态。
  measure();
}

function handleCompositionStart() {
  composing = true;
}

function handleCompositionEnd() {
  composing = false;
  measure();
}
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
    :aria-expanded="isExpanded ? 'true' : 'false'"
  >
    <div
      class="kima-morph-composer__attachments"
      data-morph-height
      data-morph-grow="animate"
      data-morph-reflow="ignore"
    >
      <div
        ref="attachmentsContent"
        class="kima-morph-composer__attachments-content"
        data-morph-part="attachments"
        data-morph-height-source
      >
        <slot name="attachments" />
      </div>
    </div>
    <div class="kima-morph-composer__field" data-morph-part="field">
      <div class="kima-morph-composer__editor" data-morph-height>
        <div
          ref="editorContent"
          class="kima-morph-composer__editor-content"
          data-morph-part="editor"
          data-morph-anchor
          data-morph-height-source
          @input="handleInput"
          @compositionstart="handleCompositionStart"
          @compositionend="handleCompositionEnd"
        >
          <slot />
        </div>
      </div>
      <div class="kima-morph-composer__actions" data-morph-part="row">
        <div class="kima-morph-composer__leading" data-morph-part="leading">
          <slot name="leading" />
        </div>
        <div class="kima-morph-composer__ending" data-morph-part="actions">
          <slot name="actions" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

/* 布局通道唯一：正文两侧 = 操作区实测宽度 + gap。
 * 宽度不是固定值：引擎把操作区实测宽度写成 --kima-morph-leading-width / -actions-width；
 * 展开时两侧让位归零、底部让出操作区实测高度。 */
.kima-morph-composer {
  --kima-morph-composer-padding: var(--kima-space-3);
  --kima-morph-composer-gap: var(--kima-space-2);
  /* 形变弹簧：CSS 通道与高度通道的 WAAPI 共用这一颗（引擎按 token 拆时长 + 曲线）。 */
  --kima-morph-spring: var(--kima-spring-spatial-m3-close);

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
    padding-block-end var(--kima-morph-spring),
    border-color var(--kima-duration-effects) var(--kima-curve-standard),
    background-color var(--kima-duration-effects) var(--kima-curve-standard);

  @include kima-radius(var(--kima-radius-island));

  &:focus-within {
    border-color: var(--kima-color-input-border-focus);
  }

  /* 附件区：高度由宿主内容决定；引擎按实测高度播一次性过渡，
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
      margin-inline-start var(--kima-morph-spring),
      margin-inline-end var(--kima-morph-spring);
  }

  &__editor-content {
    min-width: 0;
  }

  &[data-leading] &__editor {
    margin-inline-start: calc(var(--kima-morph-leading-width, 0px) + var(--kima-morph-composer-gap));
  }

  &[data-actions] &__editor {
    margin-inline-end: calc(var(--kima-morph-actions-width, 0px) + var(--kima-morph-composer-gap));
  }

  /* 操作区：单行时锚在正文首行中线（与当前行数无关，回车增高那一帧按钮不跳）；
   * 展开时落到正文下方。两个量都来自引擎实测：首行中线是根坐标，减掉 field 的 y
   * 换成 field 局部坐标，再减半行高对齐中线。 */
  &__actions {
    position: absolute;
    z-index: 2;
    inset-inline: 0;
    inset-block-start: calc(
      var(--kima-morph-editor-line-center, 20px) - var(--kima-morph-field-y, 0px) -
        var(--kima-morph-row-height, 0px) / 2
    );
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--kima-morph-composer-gap);
    min-width: 0;
    pointer-events: none;
    transition: inset-block-start var(--kima-morph-spring);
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
      var(--kima-morph-composer-padding) + var(--kima-morph-row-height, 0px) +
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
