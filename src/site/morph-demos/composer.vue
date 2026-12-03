<!--
通用 Morph 演示：输入区「单行横排 ↔ 多行堆叠」。
两态共用同一棵节点树：原生 textarea 不在两态间重建，焦点、选区与输入法全程保持。
  横排：正文两侧让出「+」与「发送」的实测宽度，操作行压在首行；
  堆叠：正文吃满整行，操作行落到正文下方。
自动规则由本演示的 auto 回调提供：换行数 > 1 或实际折行 → 展开；清空 → 收起。
-->
<script setup>
import { nextTick, ref } from "vue";
import { KimaMorph } from "../../index.js";

const morph = ref(null);
const textarea = ref(null);
const draft = ref("");
const status = ref("");
let composing = false;

function singleLineHeight(element) {
  const view = element.ownerDocument.defaultView;
  if (!view) return 0;
  const style = view.getComputedStyle(element);
  const px = (value) => parseFloat(value) || 0;
  return (
    (parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5) +
    px(style.paddingTop) +
    px(style.paddingBottom)
  );
}

/* 业务规则留在宿主：换行超过一行或内容实际折行时展开，清空后收起。
 * 展开后不再按新宽度回算行数——否则会形成「展开→变宽→一行→收起→变窄→折行」的回路。 */
function autoExpand({ expanded }) {
  const element = textarea.value;
  if (!element || composing) return null;
  if (expanded) return element.value === "" ? false : null;
  const multiline = element.value.includes("\n");
  const wrapped = element.scrollHeight > singleLineHeight(element) + 1;
  return multiline || wrapped ? true : null;
}

/* 内容变化不一定改变尺寸（空行 → 字符），主动补一次测量让 auto 立刻判定。 */
function measure() {
  if (composing) return;
  morph.value?.measure();
}

function handleInput(event) {
  status.value = "";
  if (event.isComposing) return;
  measure();
}

function handleCompositionStart() {
  composing = true;
}

function handleCompositionEnd() {
  composing = false;
  nextTick(measure);
}

function focusInput() {
  textarea.value?.focus();
}

/* 「+」在本演示里插入一个空行：不碰键盘也能看到展开。 */
function insertLineBreak() {
  const element = textarea.value;
  if (!element) return;
  const start = element.selectionStart ?? element.value.length;
  const end = element.selectionEnd ?? start;
  const value = `${element.value.slice(0, start)}\n${element.value.slice(end)}`;
  draft.value = value;
  nextTick(() => {
    element.focus();
    element.setSelectionRange(start + 1, start + 1);
    measure();
  });
}

async function send() {
  if (!draft.value.trim()) return;
  draft.value = "";
  status.value = "已发送，输入区已清空";
  await nextTick();
  measure();
  textarea.value?.focus();
}
</script>

<template>
  <div class="morph-demo morph-demo--composer">
    <KimaMorph
      ref="morph"
      class="morph-demo__island"
      :auto="autoExpand"
      label="消息输入区"
      @click="focusInput"
    >
      <div class="composer__field" data-morph-part="field">
        <div
          class="composer__editor"
          data-morph-height
          data-morph-grow="instant"
          data-morph-reflow="ignore"
        >
          <div
            class="composer__editor-inner"
            data-morph-part="editor"
            data-morph-anchor
            data-morph-height-source
          >
            <textarea
              ref="textarea"
              v-model="draft"
              class="composer__input"
              rows="1"
              placeholder="输入消息，回车换行"
              aria-label="消息"
              @input="handleInput"
              @compositionstart="handleCompositionStart"
              @compositionend="handleCompositionEnd"
            ></textarea>
          </div>
        </div>

        <div class="composer__actions" data-morph-part="row">
          <div class="composer__leading" data-morph-part="leading">
            <button
              type="button"
              class="composer__round"
              aria-label="插入换行"
              title="插入换行（演示展开）"
              @click="insertLineBreak"
            >
              <span aria-hidden="true">+</span>
            </button>
          </div>
          <div class="composer__ending" data-morph-part="actions">
            <button
              type="button"
              class="composer__send"
              :disabled="!draft.trim()"
              @click="send"
            >
              <span>发送</span>
            </button>
          </div>
        </div>
      </div>
    </KimaMorph>

    <p class="morph-demo__hint" aria-live="polite">
      {{ status || "换行或折行自动展开 · 清空自动收起" }}
    </p>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.morph-demo--composer {
  --composer-gap: var(--kima-space-2);
  --composer-padding: var(--kima-space-3);
  --composer-line: var(--kima-line-height-compact);
  --composer-row: var(--kima-control-height-xl);
  --composer-spring: var(--kima-spring-spatial-m3-close);

  display: flex;
  flex-direction: column;
  gap: var(--kima-space-2);
  width: 100%;
  max-width: 620px;
  min-width: 0;
}

/* 根节点就是输入岛：内衬里留出操作行的位置，展开时底部让位。
 * 高度通道 = 底部内衬补间 + 正文实际高度；宽度与按钮位移共用同一颗弹簧。 */
.morph-demo__island {
  --kima-morph-spring: var(--composer-spring);

  padding: var(--composer-padding);
  border: var(--kima-outline-width) solid var(--kima-color-input-border);
  border-radius: var(--kima-radius-island);
  background: var(--kima-color-layer-2);
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);

  &:focus-within {
    border-color: var(--kima-color-input-border-focus);
  }

  &[data-morph-ready] {
    transition:
      padding-block-end var(--kima-morph-spring),
      border-color var(--kima-duration-effects) var(--kima-curve-standard);
  }

  &[data-morph-expanded="true"] {
    padding-block-end: calc(
      var(--composer-padding) + var(--kima-morph-row-height, 0px) + var(--composer-gap)
    );
  }
}

.composer__field {
  position: relative;
  min-width: 0;
}

/* 正文左右让位 = 操作区实测宽度 + gap，margin 的逐帧插值就是正文宽度的逐帧变化。
 * 展开态把两侧让位归零，正文吃满整行。 */
.composer__editor {
  min-width: 0;
  margin-inline-start: calc(var(--kima-morph-leading-width, 0px) + var(--composer-gap));
  margin-inline-end: calc(var(--kima-morph-actions-width, 0px) + var(--composer-gap));

  .morph-demo__island[data-morph-ready] & {
    transition:
      margin-inline-start var(--kima-morph-spring),
      margin-inline-end var(--kima-morph-spring);
  }

  .morph-demo__island[data-morph-expanded="true"] & {
    margin-inline-start: 0;
    margin-inline-end: 0;
  }
}

.composer__editor-inner {
  min-width: 0;
}

/* 原生 textarea：rows=1，内容自己长高（field-sizing），不写两态高度。 */
.composer__input {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  max-height: calc(var(--composer-row) * 5);
  margin: 0;
  padding-block: calc((var(--composer-row) - var(--composer-line)) / 2);
  padding-inline: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: var(--kima-font-size-chrome);
  font-weight: var(--kima-font-weight-regular);
  line-height: var(--composer-line);
  field-sizing: content;
  resize: none;
  overflow-y: auto;

  &::placeholder {
    color: var(--kima-color-on-surface-variant);
    opacity: 1;
  }
}

/* 操作行压在正文首行；展开时落到正文下方。两个端点都来自实测：
 * 首行中线（根坐标）− field 的 y = field 局部坐标，再减半行高对齐中线。 */
.composer__actions {
  position: absolute;
  z-index: 2;
  inset-inline: 0;
  inset-block-start: calc(
    var(--kima-morph-editor-line-center, var(--composer-line)) - var(--kima-morph-field-y, 0px) -
      var(--kima-morph-row-height, 0px) / 2
  );
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--composer-gap);
  min-width: 0;
  pointer-events: none;

  .morph-demo__island[data-morph-ready] & {
    transition: inset-block-start var(--kima-morph-spring);
  }

  .morph-demo__island[data-morph-expanded="true"] & {
    inset-block-start: calc(100% + var(--composer-gap));
  }
}

.composer__leading,
.composer__ending {
  display: flex;
  align-items: center;
  flex: none;
  min-width: 0;
  pointer-events: auto;
}

.composer__round,
.composer__send {
  appearance: none;
  border: 0;
  font-family: inherit;
  cursor: pointer;

  @include kima-focus-ring;

  /* 视觉 40，命中区按触摸标准外扩到 --kima-touch-target，不动布局。 */
  &::before {
    content: "";
    position: absolute;
    inset: calc((var(--kima-touch-target) - var(--composer-row)) / -2);
    border-radius: var(--kima-radius-full);
  }
}

.composer__round {
  display: grid;
  place-items: center;
  width: var(--composer-row);
  height: var(--composer-row);
  padding: 0;
  border-radius: var(--kima-radius-full);
  background: var(--kima-color-layer-3);
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-title-medium);
  font-weight: var(--kima-font-weight-regular);
  line-height: 1;

  @include kima-state-layer;
  @include kima-press;
}

.composer__send {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--kima-space-16);
  height: var(--composer-row);
  padding-inline: var(--kima-space-4);
  border-radius: var(--kima-radius-full);
  background: var(--kima-color-primary);
  color: var(--kima-color-on-primary);
  font-size: var(--kima-font-size-chrome);
  font-weight: var(--kima-font-weight-medium);
  line-height: 1;

  @include kima-state-layer;
  @include kima-press;
  @include kima-disabled;
}

.morph-demo__hint {
  margin: 0;
  padding-inline: var(--kima-space-1);
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-regular);
  line-height: var(--kima-line-height-normal);
}

@media (prefers-reduced-motion: reduce) {
  .morph-demo__island[data-morph-ready],
  .morph-demo__island .composer__editor,
  .morph-demo__island .composer__actions {
    transition-duration: 0s;
    transition-delay: 0s;
  }
}
</style>
