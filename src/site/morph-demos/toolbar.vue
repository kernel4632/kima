<!--
  形变原语演示 · 工具栏紧凑 ↔ 宽松。
  同一棵节点树，宽度、高度、显隐三个通道同时过渡：
    - 紧凑态只留图标，按钮宽度由 KimaButton 的 icon-only 最小几何撑住；
    - 宽松态文字标签从 0 宽展开（data-morph-when + inline），按钮随之变宽；
    - 工具栏内衬、按钮高度、组间距一起变大，外壳高度连续长出来。
  两态宽高都来自内容与 token，没有写死的 px 端点；触发器自己带 data-morph-toggle，
  点击与 aria-expanded 由原语接管。

  宽度通道的容量约束：两列网格的场地最窄 412px，宽松态自然宽必须留在里面。
  5 个按钮全展开文字要 487px，超出后 max-width: 100% 会把外壳钉在场地宽
  （实测 1280 视口 446px），标签被压窄、宽度 131ms 就停住，高度却还在长——
  两个通道看起来不同速。所以「更多」是溢出菜单，恒用图标钮不占文字；
  宽松态按钮内衬与工具组间距也不超过紧凑档，把自然宽收到 407px。
  这样宽度不再撞上限，和高度跑完同一颗弹簧。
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
            <!-- 溢出菜单不是格式开关，两态都保持图标钮：文字留着会超出场地宽，
                 把外壳顶到 max-width 上限，宽度通道提前到终点。 -->
            <span
              v-if="tool.value !== 'more'"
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
 * min-height 40 → 44、gap 0 → 8 同钟同轨。
 * 内衬保持 8：宽松态还要再加 4px 的话，五个按钮合起来会把自然宽顶出两列场地。 */
.morph-demo__bar :deep(.kima-button.kima-button--icon-only) {
  aspect-ratio: auto;
  min-width: var(--kima-button-height-s);
  padding-inline: var(--kima-space-2);
  gap: 0;
  transition:
    min-height var(--kima-spring-spatial-m3-close),
    gap var(--kima-spring-spatial-m3-close),
    transform var(--kima-duration-spring) var(--kima-ease-spring),
    background-color 100ms var(--kima-curve-standard),
    color 100ms var(--kima-curve-standard);
}

.morph-demo__bar :deep(.morph-demo__chevron) {
  transition: rotate var(--kima-spring-spatial-m3-close);
}

.morph-demo--toolbar .morph-demo__label {
  font-size: var(--kima-font-size-label-medium);
  font-weight: var(--kima-font-weight-medium);
  line-height: 1;
  /* 内容层交接：宽度/位移仍走显隐契约的形变弹簧，透明度单独提前收尾。
   * 收起时先让字淡出、再让宽度收拢——宽度前段收得很快，若透明度慢慢退，
   * 文字会先被裁成半截字；decelerate 前段掉得快，字在切到一半前就没了。
   * 展开时等宽度张开后再淡入。与 steps 演示共用「先退后进」的交接规则。
   * 选择器带上演示根类：token 契约是 0,2,0，这里必须稳定压过它，不能靠样式顺序。 */
  transition:
    opacity var(--kima-duration-fast) var(--kima-curve-decelerate),
    width var(--kima-morph-visibility-spring),
    height var(--kima-morph-visibility-spring),
    margin var(--kima-morph-visibility-spring),
    padding var(--kima-morph-visibility-spring),
    translate var(--kima-morph-visibility-spring);
}

.morph-demo--toolbar .morph-demo__label[data-morph-visible="true"] {
  transition:
    opacity var(--kima-duration-base) var(--kima-curve-decelerate) var(--kima-duration-fast),
    width var(--kima-morph-visibility-spring),
    height var(--kima-morph-visibility-spring),
    margin var(--kima-morph-visibility-spring),
    padding var(--kima-morph-visibility-spring),
    translate var(--kima-morph-visibility-spring);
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

/* 宽松态：工具栏内衬、按钮高度、按钮内间距一起放大；
 * 文字标签由 tokens 的显隐契约从 0 宽展开，按钮宽度自动跟随标签。
 * 工具组间距不放大：图标本就成组，再加宽只会把外壳推出场地。 */
.morph-demo__morph[data-morph-expanded="true"] .morph-demo__bar {
  gap: var(--kima-space-2);
  padding: var(--kima-space-2);
}

.morph-demo__morph[data-morph-expanded="true"] .morph-demo__divider {
  height: calc(var(--kima-space-4) + var(--kima-space-1));
  margin-inline: var(--kima-space-2);
}

.morph-demo__morph[data-morph-expanded="true"] .morph-demo__bar :deep(.kima-button.kima-button--icon-only) {
  min-height: var(--kima-button-height-m);
  gap: var(--kima-space-2);
}

.morph-demo__morph[data-morph-expanded="true"] .morph-demo__bar :deep(.morph-demo__chevron) {
  rotate: 180deg;
}

@media (prefers-reduced-motion: reduce) {
  .morph-demo__bar,
  .morph-demo__divider,
  .morph-demo__bar :deep(.kima-button),
  .morph-demo__bar :deep(.morph-demo__chevron) {
    transition-duration: 0s;
    transition-delay: 0s;
  }
}
</style>
