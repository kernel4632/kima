<!--
通用 Morph 演示：输入区「单行横排 ↔ 多行堆叠」。
两态共用同一棵节点树：原生 textarea 不在两态间重建，焦点、选区与输入法全程保持。
  横排：正文两侧让出「+」与「发送」的实测宽度，操作行压在首行；
  堆叠：正文吃满整行，操作行落到正文下方。
高度分两段：正文行数（打字，必须瞬时）由 textarea 自然高度承担；
模式切换的底部内衬（48px）走弹簧。操作行顶边永远跟着 field 底边，
模式行程只由 translate 承担——按钮与外壳底边逐帧同轨，不会先落到底部。
自动规则由本演示的 auto 回调提供：换行数 > 1 或实际折行 → 展开；清空 → 收起。
-->
<script setup>
import { nextTick, ref, watch } from "vue";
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

/* 清空时允许宽度变化也保留高度补间（正文少掉的行跟着收），
 * 打字途中撤掉 ignore：宽度一变就放弃高度补间，
 * 避免「缩到一半又被下一次按键打断」的来回跳。
 * 用 sync watcher 在 v-model 写入的同一拍改属性，measure 永远读到新值。 */
watch(
  draft,
  (value) => {
    const editor = textarea.value?.closest(".composer__editor");
    if (!editor) return;
    if (value === "") editor.setAttribute("data-morph-reflow", "ignore");
    else editor.removeAttribute("data-morph-reflow");
  },
  { flush: "sync" },
);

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
 * 高度 = 正文实际高度（增长瞬时跟随）+ 底部内衬补间；宽度与模式位移共用同一颗弹簧。
 * 正文保留 data-morph-height：增长不补间（打字不能等），收缩补间
 * 让清空时少掉的那一行也平滑收起，而不是一帧塌下去。 */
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

/* 操作行压在正文首行；展开时落到正文下方。
 * 按钮顶边永远从 field 底边起算（100% + gap），只让 translate 承担模式行程：
 *   收起 = translate 负向抵消「一行控件高 + gap」，视觉位置回到首行；
 *   展开 = translate 归零，落到正文下方。
 * 这样正文行数变化（field 高度）与按钮同一帧到位，
 * 模式切换的 48px 与底部内衬共用同一条弹簧，按钮和外壳底边始终同轨。
 * 清空时正文收缩补间 20/40px、内衬与 translate 同曲线，
 * 三条通道一起收，不会先塌一截再追。 */
.composer__actions {
  position: absolute;
  z-index: 2;
  inset-inline: 0;
  inset-block-start: calc(100% + var(--composer-gap));
  translate: 0 calc(-1 * (var(--composer-row) + var(--composer-gap)));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--composer-gap);
  min-width: 0;
  pointer-events: none;

  .morph-demo__island[data-morph-ready] & {
    transition: translate var(--kima-morph-spring);
  }

  .morph-demo__island[data-morph-expanded="true"] & {
    translate: 0 0;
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
  /* 禁用态由 kima-disabled 写 opacity；kima-press 的 transition 列表没有 opacity，
   * 这里按同一组属性补齐，启用时是淡入而不是一帧跳亮。 */
  transition:
    transform var(--kima-press-release, 240ms) var(--kima-ease-spring),
    background-color var(--kima-duration-effects) var(--kima-curve-standard),
    color var(--kima-duration-effects) var(--kima-curve-standard),
    opacity var(--kima-duration-effects) var(--kima-curve-standard);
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
