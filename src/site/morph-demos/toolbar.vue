<!--
  形变原语演示 · 工具栏紧凑 ↔ 宽松。
  同一棵节点树，宽度、高度、显隐三个通道同时过渡：
    - 紧凑态只留图标，按钮宽度由 KimaButton 的 icon-only 最小几何撑住；
    - 宽松态文字标签从 0 宽展开（data-morph-when + inline），按钮随之变宽；
    - 工具栏内衬、按钮高度、组间距一起变大，外壳高度连续长出来。
  两态宽高都来自内容与 token，没有写死的 px 端点；触发器自己带 data-morph-toggle，
  点击与 aria-expanded 由原语接管。
-->
<script setup>
import { computed, ref } from "vue";
import {
  ChevronRightIcon,
  MoreHorizontalIcon,
  TextBoldIcon,
  TextItalicIcon,
  TextUnderlineIcon,
} from "@hugeicons/core-free-icons";
import { KimaButton, KimaIcon, KimaMorph } from "../../index.js";

const expanded = ref(false);

const tools = ref([
  { value: "bold", label: "加粗", icon: TextBoldIcon, active: true },
  { value: "italic", label: "斜体", icon: TextItalicIcon, active: false },
  { value: "underline", label: "下划线", icon: TextUnderlineIcon, active: false },
  { value: "more", label: "更多", icon: MoreHorizontalIcon, active: false },
]);

const lastAction = ref("等待操作");
const stateLabel = computed(() => (expanded.value ? "宽松：图标 + 文字" : "紧凑：仅图标"));

function runTool(tool) {
  if (tool.value === "more") {
    lastAction.value = "更多操作";
    return;
  }
  tool.active = !tool.active;
  lastAction.value = `${tool.label}${tool.active ? " 已启用" : " 已关闭"}`;
}
</script>

<template>
  <div class="morph-demo morph-demo--toolbar">
    <KimaMorph
      v-model:expanded="expanded"
      class="morph-demo__morph"
      label="编辑器工具栏"
    >
      <div class="morph-demo__bar" data-morph-part="bar">
        <div class="morph-demo__tools" role="toolbar" aria-label="文本格式">
          <KimaButton
            v-for="tool in tools"
            :key="tool.value"
            class="morph-demo__tool"
            :variant="tool.active ? 'tonal' : 'standard'"
            icon-only
            :label="tool.label"
            :aria-pressed="tool.value === 'more' ? undefined : tool.active"
            @click="runTool(tool)"
          >
            <template #leading>
              <KimaIcon :icon="tool.icon" :size="20" />
            </template>
            <span
              class="morph-demo__label"
              data-morph-when="expanded"
              data-morph-hidden="inline"
            >{{ tool.label }}</span>
          </KimaButton>
        </div>

        <span class="morph-demo__divider" aria-hidden="true"></span>

        <KimaButton
          class="morph-demo__toggle"
          variant="filled"
          icon-only
          data-morph-toggle
          :label="expanded ? '收起工具栏' : '展开工具栏'"
          :title="expanded ? '收起工具栏' : '展开工具栏'"
        >
          <template #leading>
            <KimaIcon class="morph-demo__chevron" :icon="ChevronRightIcon" :size="20" />
          </template>
          <span
            class="morph-demo__label"
            data-morph-when="expanded"
            data-morph-hidden="inline"
          >收起</span>
        </KimaButton>
      </div>
    </KimaMorph>

    <p class="morph-demo__status" aria-live="polite">
      <span>{{ stateLabel }}</span>
      <span aria-hidden="true">·</span>
      <span>{{ lastAction }}</span>
    </p>
  </div>
</template>

<style scoped lang="scss">
.morph-demo--toolbar {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--kima-space-3);
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
}

/* 外壳仍占满父容器（演示卡片的排版场地），形变根按内容收缩：
 * 宽度随图标/文字与内衬一起长，max-width 保证窄容器下不溢出。 */
.morph-demo--toolbar .morph-demo__morph {
  width: fit-content;
  max-width: 100%;
  min-width: 0;
}

/* 视觉工具栏本身同样按内容收缩，不写死 px 端点。 */
.morph-demo__bar {
  display: flex;
  align-items: center;
  gap: var(--kima-space-1);
  box-sizing: border-box;
  width: fit-content;
  max-width: 100%;
  padding: var(--kima-space-1);
  border-radius: var(--kima-radius-island);
  background: var(--kima-color-layer-2);
  transition:
    gap var(--kima-spring-spatial-m3-close),
    padding var(--kima-spring-spatial-m3-close),
    border-radius var(--kima-spring-spatial-m3-close);
}

.morph-demo__tools {
  display: flex;
  align-items: center;
  gap: var(--kima-space-1);
  min-width: 0;
  transition: gap var(--kima-spring-spatial-m3-close);
}

.morph-demo__divider {
  flex: none;
  width: 1px;
  height: var(--kima-space-4);
  margin-inline: var(--kima-space-1);
  background: var(--kima-color-outline-variant);
  transition:
    height var(--kima-spring-spatial-m3-close),
    margin var(--kima-spring-spatial-m3-close);
}

/* 紧凑态：图标钮的方形几何由 icon-only 提供；
 * 这里只把宽度的决定权交回内容（aspect-ratio:auto），让文字展开时按钮跟着变宽。
 * min-height 40 → 44、gap 0 → 8、内衬 8 → 12 全部同钟同轨。 */
.morph-demo__bar :deep(.kima-button.kima-button--icon-only) {
  aspect-ratio: auto;
  min-width: var(--kima-button-height-s);
  padding-inline: var(--kima-space-2);
  gap: 0;
  transition:
    min-height var(--kima-spring-spatial-m3-close),
    gap var(--kima-spring-spatial-m3-close),
    padding-inline var(--kima-spring-spatial-m3-close),
    transform var(--kima-duration-spring) var(--kima-ease-spring),
    background-color 100ms var(--kima-curve-standard),
    color 100ms var(--kima-curve-standard);
}

.morph-demo__bar :deep(.morph-demo__chevron) {
  transition: rotate var(--kima-spring-spatial-m3-close);
}

.morph-demo__label {
  font-size: var(--kima-font-size-label-medium);
  font-weight: var(--kima-font-weight-medium);
  line-height: 1;
}

.morph-demo__status {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--kima-space-1);
  margin: 0;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-small);
  line-height: 1.4;
}

/* 宽松态：工具栏内衬、按钮高度、组间距一起放大；
 * 文字标签由 tokens 的显隐契约从 0 宽展开，按钮宽度自动跟随标签。 */
.morph-demo__morph[data-morph-expanded="true"] .morph-demo__bar {
  gap: var(--kima-space-2);
  padding: var(--kima-space-2);
}

.morph-demo__morph[data-morph-expanded="true"] .morph-demo__tools {
  gap: var(--kima-space-2);
}

.morph-demo__morph[data-morph-expanded="true"] .morph-demo__divider {
  height: calc(var(--kima-space-4) + var(--kima-space-1));
  margin-inline: var(--kima-space-2);
}

.morph-demo__morph[data-morph-expanded="true"] .morph-demo__bar :deep(.kima-button.kima-button--icon-only) {
  min-height: var(--kima-button-height-m);
  padding-inline: var(--kima-space-3);
  gap: var(--kima-space-2);
}

.morph-demo__morph[data-morph-expanded="true"] .morph-demo__bar :deep(.morph-demo__chevron) {
  rotate: 180deg;
}

@media (prefers-reduced-motion: reduce) {
  .morph-demo__bar,
  .morph-demo__tools,
  .morph-demo__divider,
  .morph-demo__bar :deep(.kima-button),
  .morph-demo__bar :deep(.morph-demo__chevron) {
    transition-duration: 0s;
    transition-delay: 0s;
  }
}
</style>
