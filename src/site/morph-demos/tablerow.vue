<!--
  表格行：紧凑 ↔ 展开详情。
  收起态是一行 56px 摘要；展开后同一棵节点树在行下方长出详情区，节点不重建。
  高度是主角：详情区用 data-morph-when="expanded" + data-morph-hidden="block"，
  高度 0 ↔ auto 由 tokens 的显隐契约连续插值；摘要行本身不参与尺寸变化，只转箭头。
  点击整行切换：data-morph-toggle 挂在摘要按钮上，aria-expanded 由原语接管。
-->
<script setup>
import { ref, useId } from "vue";
import { KimaBadge, KimaButton, KimaIcon, KimaMorph } from "../../index.js";
import { ChevronRightIcon, Mail01Icon, UserCircleIcon } from "@hugeicons/core-free-icons";

const expanded = ref(false);
const detailsId = useId();

const member = {
  name: "林知夏",
  initial: "林",
  status: "在线",
  email: "zhixia.lin@kima.design",
  department: "设计系统 · 交互组",
  joined: "2024 年 3 月 12 日",
  note: "负责 KIMA 组件库的动效与交互规范，正在打磨表格行的形变过渡。",
};
</script>

<template>
  <div class="morph-demo morph-demo--tablerow">
    <KimaMorph v-model:expanded="expanded" label="成员详情" class="tablerow">
      <button
        type="button"
        class="tablerow__summary"
        data-morph-toggle
        :aria-controls="detailsId"
      >
        <span class="tablerow__avatar" aria-hidden="true">{{ member.initial }}</span>
        <span class="tablerow__name">{{ member.name }}</span>
        <KimaBadge class="tablerow__status" variant="secondary">
          <template #leading><span class="tablerow__status-dot"></span></template>
          {{ member.status }}
        </KimaBadge>
        <span class="tablerow__chevron" aria-hidden="true">
          <KimaIcon :icon="ChevronRightIcon" :size="18" />
        </span>
      </button>

      <div
        :id="detailsId"
        class="tablerow__details"
        data-morph-when="expanded"
        data-morph-hidden="block"
      >
        <div class="tablerow__details-inner">
          <dl class="tablerow__facts">
            <div class="tablerow__fact">
              <dt>邮箱</dt>
              <dd>{{ member.email }}</dd>
            </div>
            <div class="tablerow__fact">
              <dt>部门</dt>
              <dd>{{ member.department }}</dd>
            </div>
            <div class="tablerow__fact">
              <dt>加入时间</dt>
              <dd>{{ member.joined }}</dd>
            </div>
            <div class="tablerow__fact">
              <dt>备注</dt>
              <dd>{{ member.note }}</dd>
            </div>
          </dl>

          <div class="tablerow__actions">
            <KimaButton variant="tonal">
              <template #leading><KimaIcon :icon="Mail01Icon" :size="18" /></template>
              发邮件
            </KimaButton>
            <KimaButton variant="outlined">
              <template #leading><KimaIcon :icon="UserCircleIcon" :size="18" /></template>
              查看资料
            </KimaButton>
          </div>
        </div>
      </div>
    </KimaMorph>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.morph-demo--tablerow {
  @include kima-block-host;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
}

/* 表体：一整行 + 行下详情。layer 底、分隔线在摘要行下沿，展开后正好分开两块。 */
.tablerow {
  container-type: inline-size;
  box-sizing: border-box;
  overflow: clip;
  border-radius: var(--kima-radius-card);
  background: var(--kima-color-layer-1);
  corner-shape: var(--kima-shape-mode);
}

/* 收起 56：40 头像 + 上下 8。整行按钮吃满宽度，键盘 Enter/Space 与鼠标点击同一条路径。 */
.tablerow__summary {
  @include kima-state-layer;

  display: flex;
  align-items: center;
  gap: var(--kima-space-3);
  box-sizing: border-box;
  width: 100%;
  min-height: 56px;
  padding: var(--kima-space-2) var(--kima-space-4);
  border: 0;
  /* 分隔线用 inset 阴影：不占行高，56 是内容（40 头像 + 上下 8）自己撑出来的。 */
  box-shadow: inset 0 calc(-1 * var(--kima-outline-width)) 0 var(--kima-color-outline-variant);
  color: inherit;
  background: transparent;
  font: inherit;
  text-align: start;
  cursor: pointer;

  /* 焦点环内收：卡片 overflow: clip，外扩的环会被裁掉。 */
  &:focus-visible {
    outline: var(--kima-focus-ring-width) solid var(--kima-color-focus-ring);
    outline-offset: calc(-1 * var(--kima-focus-ring-offset));
  }
}

.tablerow__avatar {
  display: grid;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-accent-secondary);
  font-size: var(--kima-font-size-body);
  font-weight: var(--kima-font-weight-semi-bold);
  place-items: center;
}

.tablerow__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: var(--kima-font-size-body);
  font-weight: var(--kima-font-weight-semi-bold);
  line-height: var(--kima-line-height-compact);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tablerow__status {
  flex: none;
}

.tablerow__status-dot {
  display: block;
  width: 6px;
  height: 6px;
  border-radius: var(--kima-radius-full);
  background: var(--kima-color-fg-success);
}

/* 箭头是同一个节点：只转 90°，不换图标。弹簧和详情区高度共用同一条链：
   宿主覆盖 --kima-morph-spring 时箭头跟着换挡，退回显隐契约默认的 close 弹簧。 */
.tablerow__chevron {
  display: grid;
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
  rotate: 0deg;
  place-items: center;
  transition:
    rotate var(--kima-morph-spring, var(--kima-spring-spatial-m3-close)),
    color var(--kima-duration-effects) var(--kima-curve-standard);
}

.tablerow[data-morph-expanded="true"] .tablerow__chevron {
  color: var(--kima-color-on-surface);
  rotate: 90deg;
}

/* 详情区：外层由显隐契约裁高度，内层保留完整排版；padding 放在内层，
   收起时随高度一起被裁掉，不会留下空行。 */
.tablerow__details {
  --kima-morph-hide-shift: 4px;

  overflow: clip;
}

.tablerow__details-inner {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-4);
  box-sizing: border-box;
  padding: var(--kima-space-4);
  background: var(--kima-color-layer-1);
  opacity: 0;
  /* 内容层单独淡入：高度和显隐走 close 弹簧，30% 帧已接近终点；
   * 文字晚 70ms 起跑、150ms 到场，中间帧能看见内容还在到位，而不是跟着高度一起弹满。
   * 收起时高度在 120ms 内基本归零，内容用同一档时长退场，不会先空出一块。 */
  transition: opacity var(--kima-duration-fast) var(--kima-curve-standard);
}

.tablerow[data-morph-expanded="true"] .tablerow__details-inner {
  opacity: 1;
  transition:
    opacity var(--kima-morph-duration-content) var(--kima-curve-standard)
      var(--kima-morph-delay-content);
}

.tablerow__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kima-space-4) var(--kima-space-6);
  margin: 0;
}

.tablerow__fact {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-1);
  min-width: 0;

  dt {
    color: var(--kima-color-on-surface);
    font-size: var(--kima-font-size-label-small);
    font-weight: var(--kima-font-weight-medium);
    line-height: var(--kima-line-height-hint);
    letter-spacing: var(--kima-letter-spacing-wide);
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
    font-size: var(--kima-font-size-label-medium);
    line-height: var(--kima-line-height-normal);
  }
}

/* 窄容器里两列键值会把邮箱这类长值硬折断，改单列让每一条都有整行宽度。
 * 列数只在容器跨过 420px 时随宽度重排，不参与展开/收起：两态在同一宽度下
 * 列数相同，所以形变途中不会触发这一跳。grid-template-columns 的轨道数
 * 不是可插值属性；固定两列会让 190px 场地把邮箱折成三行，保留按宽度单列。 */
@container (max-width: 420px) {
  .tablerow__facts {
    grid-template-columns: 1fr;
  }
}

.tablerow__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--kima-space-2);
}

@media (prefers-reduced-motion: reduce) {
  .tablerow__chevron,
  .tablerow__details-inner {
    transition-duration: 0s !important;
    transition-delay: 0s !important;
  }
}
</style>
