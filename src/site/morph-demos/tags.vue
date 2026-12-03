<!--
形变演示：标签组 折叠 ↔ 展开全部。
收起态只留前 2 个标签 +「+5」计数钮，一行；展开后 7 个标签换行铺开，计数钮淡出、右上角「收起」淡入。
主角是高度通道：标签换行把内容从 1 行撑到多行，<kima-morph> 的高度宿主逐帧补间，
中间帧靠 overflow: clip 把新行逐段放出来——不是一帧跳到位。
折叠掉的 5 个标签必须真正进出 DOM：MutationObserver 在改动后的微任务里就能把高度
钉在旧帧上，早于这次绘制。若只切 display:none，布局在同一帧先塌掉，高度补间
要等下一帧测量才开始，中间会露出一帧最终高度（Issue：收起首帧一帧塌到底）。
两态差异只写在本文件的 scoped CSS 与 data-morph-* 契约里，原语不掺业务语义。
-->
<script setup>
import { computed, nextTick, ref } from "vue";
import { ArrowUp02Icon } from "@hugeicons/core-free-icons";
import { KimaIcon, KimaMorph } from "../../index.js";

const tags = [
  { id: "design", label: "设计系统" },
  { id: "motion", label: "动效曲线" },
  { id: "a11y", label: "无障碍" },
  { id: "keyboard", label: "键盘导航" },
  { id: "dark", label: "深色模式" },
  { id: "icons", label: "图标语言" },
  { id: "morph", label: "形变布局" },
];

// 前两个标签收起态就可见，默认选中它们，折叠态也能看出"标签是可筛选项"。
const selected = ref(["design", "motion"]);
const expanded = ref(false);

/* 收起态只渲染前两个标签：多出来的标签从 DOM 里移除，而不是 display:none。
 * 结构增删会走原语的 MutationObserver 高度钉帧（改动后的微任务，早于绘制），
 * 收起/展开的首帧都保持旧高度；display 切换不触发结构观察，会慢一帧。 */
const visibleTags = computed(() => (expanded.value ? tags : tags.slice(0, 2)));

const moreButton = ref(null);
const collapseButton = ref(null);

function toggleTag(id) {
  const index = selected.value.indexOf(id);
  if (index === -1) selected.value.push(id);
  else selected.value.splice(index, 1);
}

function isSelected(id) {
  return selected.value.includes(id);
}

/* 显隐不是 display 切换：不可见的一方会被原语挂 inert，焦点会掉到 body。
 * 状态翻转后把焦点交给接棒的按钮，键盘用户不用从页首重新 Tab。 */
async function handleChange(value) {
  await nextTick();
  if (value) collapseButton.value?.focus({ preventScroll: true });
  else moreButton.value?.focus({ preventScroll: true });
}
</script>

<template>
  <div class="morph-demo morph-demo--tags">
    <KimaMorph
      v-model:expanded="expanded"
      grow="animate"
      label="标签筛选"
      class="tags-demo__morph"
      @change="handleChange"
    >
      <div class="tags-demo__panel">
        <div class="tags-demo__head">
          <span class="tags-demo__title">标签筛选</span>
          <span class="tags-demo__meta">已选 {{ selected.length }} / {{ tags.length }}</span>
          <button
            ref="collapseButton"
            type="button"
            class="tags-demo__collapse"
            data-morph-when="expanded"
            data-morph-hidden="fade"
            data-morph-toggle
            aria-controls="tags-demo-flow"
          >
            <KimaIcon :icon="ArrowUp02Icon" :size="14" aria-hidden="true" />
            <span>收起</span>
          </button>
        </div>

        <div class="tags-demo__body" data-morph-height data-morph-grow="animate">
          <div id="tags-demo-flow" class="tags-demo__flow">
            <button
              v-for="tag in visibleTags"
              :key="tag.id"
              type="button"
              class="tags-demo__chip"
              :class="{ 'tags-demo__chip--on': isSelected(tag.id) }"
              :aria-pressed="isSelected(tag.id)"
              @click="toggleTag(tag.id)"
            >
              {{ tag.label }}
            </button>
            <button
              ref="moreButton"
              type="button"
              class="tags-demo__chip tags-demo__chip--more"
              data-morph-when="collapsed"
              data-morph-hidden="fade"
              data-morph-toggle
              aria-controls="tags-demo-flow"
              :aria-label="`展开另外 ${tags.length - 2} 个标签`"
            >+{{ tags.length - 2 }}</button>
          </div>
        </div>
      </div>
    </KimaMorph>
  </div>
</template>

<style scoped lang="scss">
/* 演示卡：自己带表面与宽度。收窄到 300px 是刻意的——
 * 7 个四字标签在这条宽度里必须换行，高度通道才有戏可演。 */
.morph-demo {
  display: block;
  min-width: 0;
}

.morph-demo--tags {
  box-sizing: border-box;
  /* 演示面板宽度固定：换行是这条演示的主角，宽度不能跟着内容走。
   * 宽度一旦在两态间变化，原语会判定为 reflow 并放弃高度补间（防止宽高互相打架）。
   * 300px 下 7 个四字标签刚好排成三行。 */
  width: 300px;
  max-width: 100%;
  margin-inline: auto;
  padding: var(--kima-space-4);
  border-radius: var(--kima-radius-panel);
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-1);
  font-family: var(--kima-font-family);
}

.tags-demo__morph {
  display: block;
}

.tags-demo__panel {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-3);
  min-width: 0;
}

.tags-demo__head {
  display: flex;
  align-items: center;
  gap: var(--kima-space-2);
  min-height: var(--kima-control-height-md);
}

.tags-demo__title {
  font-size: var(--kima-font-size-section-headline);
  font-weight: var(--kima-font-weight-semi-bold);
  line-height: var(--kima-line-height-tight);
  white-space: nowrap;
}

.tags-demo__meta {
  color: var(--kima-color-on-surface-tertiary);
  font-size: var(--kima-font-size-label-small);
  font-variant-numeric: tabular-nums;
  line-height: 1;
  white-space: nowrap;
}

/* 计数钮与收起钮都走显隐通道的 fade：只淡出，不参与换行重排。
 * 注意别在这两个元素上写 transition——会覆盖 tokens 里 [data-morph-when] 的显隐轨道。 */
.tags-demo__collapse {
  display: inline-flex;
  align-items: center;
  gap: var(--kima-space-1);
  height: var(--kima-control-height-sm);
  margin-inline-start: auto;
  padding: 0 var(--kima-space-2);
  border: 0;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
  background: transparent;
  font: inherit;
  font-size: var(--kima-font-size-label-small);
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  --kima-morph-hide-shift: -2px;
}

.tags-demo__collapse:hover {
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-3);
}

.tags-demo__collapse:focus-visible {
  outline: var(--kima-focus-ring-width) solid var(--kima-color-focus-ring);
  outline-offset: var(--kima-focus-ring-offset);
}

/* 高度宿主：内容由 flow 的自然排版撑开，原语按实测高度补间。
 * overflow: clip 只在动画期间由原语临时挂上，稳态不裁焦点环。 */
.tags-demo__body {
  box-sizing: border-box;
  min-height: 0;
}

.tags-demo__flow {
  display: flex;
  flex-wrap: wrap;
  gap: var(--kima-space-1-5);
  min-width: 0;
}

.tags-demo__chip {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  max-width: 100%;
  height: var(--kima-control-height-md);
  padding: 0 var(--kima-space-2-5);
  border: 0;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-2);
  font: inherit;
  font-size: var(--kima-font-size-label-small);
  font-weight: var(--kima-font-weight-medium);
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
}

/* 触摸命中区：视觉 28，伪元素上下外扩到 44（官方 data-touch-target 同款思路），
 * 行内不外扩，避免相邻标签的命中区互相抢点击。 */
.tags-demo__chip::before {
  position: absolute;
  inset-block: -8px;
  inset-inline: 0;
  content: "";
}

/* 计数钮是 [data-morph-when] 成员，transition 交给显隐契约；
 * 其余标签自己用短过渡，别把契约轨道覆盖掉。 */
.tags-demo__chip:not([data-morph-when]) {
  transition:
    background-color var(--kima-duration-fast) var(--kima-curve-standard),
    color var(--kima-duration-fast) var(--kima-curve-standard),
    scale var(--kima-duration-fast) var(--kima-ease-spring);
}

.tags-demo__chip:hover {
  background: var(--kima-color-layer-3);
}

.tags-demo__chip:active {
  scale: 0.96;
}

/* 选中态：官方 accent-secondary 梯子 + on-accent-secondary 字。
 * 放在 hover 之后：同分时后写的赢，选中项的悬停不会被通用洗色盖掉。 */
.tags-demo__chip--on {
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-accent-secondary);
}

.tags-demo__chip--on:hover {
  background: var(--kima-color-accent-secondary-hover);
}

.tags-demo__chip:focus-visible {
  outline: var(--kima-focus-ring-width) solid var(--kima-color-focus-ring);
  outline-offset: var(--kima-focus-ring-offset);
}

/* 计数钮：中性洗底 + 次要字，和可选标签区分开。 */
.tags-demo__chip--more {
  color: var(--kima-color-on-surface-variant);
  background: var(--kima-color-layer-2);
  font-variant-numeric: tabular-nums;
  --kima-morph-hide-shift: 2px;
}

.tags-demo__chip--more:hover {
  background: var(--kima-color-layer-3);
}

/* 收起态只留前两个标签（visibleTags）：其余五个不在 DOM 里，
 * 高度宿主的 MutationObserver 因此能在同一帧把高度补间接上。
 * 默认（expanded=false）的首帧也只渲染两个标签，不闪 7 个。 */

@media (prefers-reduced-motion: reduce) {
  .tags-demo__chip:not([data-morph-when]),
  .tags-demo__collapse {
    transition: none;
  }
}
</style>
