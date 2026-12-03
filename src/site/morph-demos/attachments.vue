<!--
附件条：折叠态只有一行（回形针 + 数量 + 箭头），展开后逐行铺开。
高度通道是主角：展开/收起、删除、追加、删到 0 换成空态，全部沿同一条高度通道连续变化。
  - 折叠/展开：data-morph-when="expanded" + data-morph-hidden="block"（纯 CSS，0 ↔ auto）
  - 内容增减：data-morph-height data-morph-grow="animate"（WAAPI 从旧实测高补到新实测高）
    MutationObserver 在改动后的微任务里自动钉住当前帧，宿主只负责改数据，不手动写高度。
  - 行退场：transition-group 先把退场行冻结成绝对定位（让列表自然高立即变成新值），
    再在同一个弹簧上收高度 + 淡出；存活行走 Vue 的 move FLIP，和高度收缩同轨。
  - 空态：也是列表里的一项，进出场与行同一套过渡，删到 0 不会先塌再换内容。
  - 触发器：data-morph-toggle，点击与 aria-expanded 由原语接管
节点树全程不重建：计数、列表、空态、按钮都在同一棵树上换内容。
-->
<script setup>
import { ref } from "vue";
import {
  Add01Icon,
  ArrowDown01Icon,
  Attachment01Icon,
  Cancel01Icon,
  Download01Icon,
  File01Icon,
} from "@hugeicons/core-free-icons";
import { KimaButton, KimaIcon, KimaMorph } from "../../index.js";
import { freezeLeaveLayout, prefersReducedMotion, restoreLeaveLayout } from "../../utils/motion.js";
import { springTiming } from "../../utils/morph.js";

const expanded = ref(false);
const files = ref([
  { id: 1, name: "季度预算.xlsx", size: "248 KB" },
  { id: 2, name: "品牌手册.pdf", size: "3.1 MB" },
  { id: 3, name: "会议纪要.docx", size: "86 KB" },
]);

// 模拟数据池：添加按钮按顺序取，取完一轮加「副本」后缀，保证文件名可区分。
const mockPool = [
  { name: "设计规范.pdf", size: "1.2 MB" },
  { name: "发布清单.md", size: "18 KB" },
  { name: "客户反馈.csv", size: "64 KB" },
  { name: "主页草图.png", size: "860 KB" },
  { name: "访谈摘要.txt", size: "9 KB" },
];
let fileId = 4;
let poolCursor = 0;
const status = ref("高度随内容连续生长");

function addFile() {
  const seed = mockPool[poolCursor % mockPool.length];
  const copy = Math.floor(poolCursor / mockPool.length);
  poolCursor += 1;
  const name = copy
    ? seed.name.replace(/(\.[^.]+)$/, ` (${copy + 1})$1`)
    : seed.name;
  files.value.push({ id: fileId++, name, size: seed.size });
  status.value = `已添加 ${name}`;
}

function removeFile(file) {
  files.value = files.value.filter((item) => item.id !== file.id);
  status.value = files.value.length
    ? `已移除 ${file.name}`
    : "已清空，可继续添加";
}

function downloadFile(file) {
  status.value = `已模拟下载 ${file.name}`;
}

/* 行退场：先冻结原位并从排版中脱离，列表的自然高立刻变成「删完一行」的新值，
 * 原语的 MutationObserver 才能从旧高起一次干净的补间；随后退场行在同一个弹簧上
 * 收高度、淡出，存活行由 transition-group 的 move FLIP 补位——三者同一条时间线。
 * 退场行若在动画途中回来，restoreLeaveLayout 把它放回排版，不留下绝对定位残影。 */
const leavePaddings = new WeakMap();
const leaveAnimations = new WeakMap();

function beforeLeave(element) {
  const view = element.ownerDocument.defaultView;
  const style = view.getComputedStyle(element);
  leavePaddings.set(element, {
    top: style.paddingTop,
    bottom: style.paddingBottom,
  });
  freezeLeaveLayout(element);
  element.style.minHeight = "0";
  element.style.overflow = "clip";
}

function leave(element, done) {
  if (prefersReducedMotion(element) || !element.animate) {
    done();
    return;
  }
  const padding = leavePaddings.get(element) || { top: "0px", bottom: "0px" };
  const height = element.getBoundingClientRect().height;
  const timing = springTiming(element);
  const animation = element.animate(
    [
      {
        height: `${height}px`,
        paddingTop: padding.top,
        paddingBottom: padding.bottom,
        opacity: 1,
      },
      { height: "0px", paddingTop: "0px", paddingBottom: "0px", opacity: 0 },
    ],
    { duration: timing.duration, easing: timing.easing, fill: "both" },
  );
  leaveAnimations.set(element, animation);
  animation.finished
    .then(() => {
      if (leaveAnimations.get(element) !== animation) return;
      leaveAnimations.delete(element);
      animation.cancel();
      done();
    })
    .catch(() => {});
}

function leaveCancelled(element) {
  leaveAnimations.get(element)?.cancel();
  leaveAnimations.delete(element);
  restoreLeaveLayout(element);
  element.style.minHeight = "";
  element.style.overflow = "";
  leavePaddings.delete(element);
}

/* 进场只做淡入：新行/空态一进来就占完整自然高，高度由原语补间；
 * 高度若也在这里再补一次，会和原语抢同一条通道。 */
const enterAnimations = new WeakMap();

function enter(element, done) {
  if (prefersReducedMotion(element) || !element.animate) {
    done();
    return;
  }
  const timing = springTiming(element);
  const animation = element.animate(
    [{ opacity: 0 }, { opacity: 1 }],
    { duration: timing.duration, easing: timing.easing, fill: "both" },
  );
  enterAnimations.set(element, animation);
  animation.finished
    .then(() => {
      if (enterAnimations.get(element) !== animation) return;
      enterAnimations.delete(element);
      animation.cancel();
      done();
    })
    .catch(() => {});
}

function enterCancelled(element) {
  enterAnimations.get(element)?.cancel();
  enterAnimations.delete(element);
}
</script>

<template>
  <section class="morph-demo morph-demo--attachments">
    <header class="morph-demo__intro">
      <span class="morph-demo__eyebrow">Morph · 高度通道</span>
      <h2 class="morph-demo__title">附件条</h2>
      <p class="morph-demo__hint">
        收起只留一行。展开、删除、追加都由同一段高度补间承接；删到 0 时换成空态，整块不消失。
      </p>
    </header>

    <div class="morph-demo__stage">
      <KimaMorph
        v-model:expanded="expanded"
        label="任务附件"
        class="morph-demo__morph"
      >
        <div class="attach">
          <button
            id="morph-attachments-toggle"
            type="button"
            class="attach__summary"
            data-morph-toggle
            aria-controls="morph-attachments-body"
          >
            <span class="attach__summary-icon" aria-hidden="true">
              <KimaIcon :icon="Attachment01Icon" :size="20" />
            </span>
            <span class="attach__summary-copy">
              <span class="attach__count">{{ files.length }} 个附件</span>
            </span>
            <span class="attach__chevron" aria-hidden="true">
              <KimaIcon :icon="ArrowDown01Icon" :size="18" />
            </span>
          </button>

          <div
            id="morph-attachments-body"
            class="attach__reveal"
            data-morph-when="expanded"
            data-morph-hidden="block"
          >
            <!-- body 是整块内容（列表 + 操作行），作为 reveal 的高度来源；
                 真正做补间的 list-body 只包列表。操作行留在补间宿主外，
                 列表收缩时按钮跟着下沿连续移动，不会被宿主裁掉。
                 退场行由 transition-group 冻结成幽灵，列表自然高在同一微任务里
                 就是新值。 -->
            <div class="attach__body">
              <div class="attach__list-body" data-morph-height data-morph-grow="animate">
                <TransitionGroup
                  tag="ul"
                  name="attach-row"
                  move-class="attach-row-move"
                  :css="false"
                  class="attach__list"
                  aria-label="附件列表"
                  @before-leave="beforeLeave"
                  @leave="leave"
                  @leave-cancelled="leaveCancelled"
                  @enter="enter"
                  @enter-cancelled="enterCancelled"
                >
                  <li
                    v-for="file in files"
                    :key="file.id"
                    class="attach__row"
                    :data-file-id="file.id"
                  >
                    <!-- 行外壳只负责高度与裁切；内容放在 48px 保底的内层里。
                         退场时外壳高度收 0，内层内容因为不参与收缩，只会被下沿
                         干净地裁掉，不会跟着外壳居中收缩而被上下同时切掉。 -->
                    <div class="attach__row-inner">
                      <span class="attach__file-icon" aria-hidden="true">
                        <KimaIcon :icon="File01Icon" :size="18" />
                      </span>
                      <span class="attach__file">
                        <span class="attach__name" :title="file.name">{{ file.name }}</span>
                        <span class="attach__size">{{ file.size }}</span>
                      </span>
                      <span class="attach__actions">
                        <KimaButton
                          variant="standard"
                          icon-only
                          class="attach__action"
                          :label="`下载 ${file.name}`"
                          @click="downloadFile(file)"
                        >
                          <KimaIcon :icon="Download01Icon" :size="18" />
                        </KimaButton>
                        <KimaButton
                          variant="standard"
                          icon-only
                          class="attach__action"
                          :label="`移除 ${file.name}`"
                          @click="removeFile(file)"
                        >
                          <KimaIcon :icon="Cancel01Icon" :size="18" />
                        </KimaButton>
                      </span>
                    </div>
                  </li>

                  <!-- 空态也当列表项：和行一样有进/退场，删到 0 时是「行退 + 空态进」
                       的交叉过渡，而不是先塌成 0 再换一块内容。 -->
                  <li v-if="!files.length" key="empty" class="attach__empty" role="status">
                    <span class="attach__empty-inner">
                      <span class="attach__empty-icon" aria-hidden="true">
                        <KimaIcon :icon="File01Icon" :size="18" />
                      </span>
                      暂无附件
                    </span>
                  </li>
                </TransitionGroup>
              </div>

              <div class="attach__foot">
                <KimaButton variant="tonal" class="attach__add" @click="addFile">
                  <template #leading>
                    <KimaIcon :icon="Add01Icon" :size="18" />
                  </template>
                  添加附件
                </KimaButton>
              </div>
            </div>
          </div>
        </div>
      </KimaMorph>

      <!-- 状态文本放在 morph 外面：它是 live region，不在高度通道里；
           若留在 reveal 内，文字更新会触发 block 通道对整块做一次多余补间。 -->
      <p class="attach__status" role="status" aria-live="polite">
        {{ status }}
      </p>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

/* 演示外壳：只负责排版与舞台底色，真正的两态差异全部写在下面的附件条里。 */
.morph-demo--attachments {
  display: grid;
  align-self: start;
  gap: var(--kima-space-4);
  box-sizing: border-box;
  width: 100%;
  max-width: 600px;
  margin-inline: auto;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
}

.morph-demo__intro {
  display: grid;
  gap: var(--kima-space-1);
}

.morph-demo__eyebrow {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-medium);
  letter-spacing: var(--kima-letter-spacing-wide);
  line-height: var(--kima-line-height-hint);
  text-transform: uppercase;
}

.morph-demo__title {
  margin: 0;
  font-size: var(--kima-font-size-title-small);
  font-weight: var(--kima-font-weight-semi-bold);
  letter-spacing: var(--kima-letter-spacing-tight);
  line-height: var(--kima-line-height-tight);
}

.morph-demo__hint {
  max-width: 52ch;
  margin: 0;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-body-small);
  line-height: var(--kima-line-height-normal);
}

.morph-demo__stage {
  display: grid;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  padding: var(--kima-space-4);
  border-radius: var(--kima-radius-card);
  background: var(--kima-color-layer-1);
}

.morph-demo__morph {
  display: block;
  width: 100%;
}

/* 附件条本体：页面内组件，不给自己上实色，用叠层透出舞台底色。 */
.attach {
  box-sizing: border-box;
  border-radius: var(--kima-radius-panel);
  background: var(--kima-color-layer-2);
}

/* 折叠态的那一行：回形针、数量、箭头。整行都是触发器（data-morph-toggle）。 */
.attach__summary {
  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-ripple-host;
  @include kima-press(0.995);
  display: flex;
  align-items: center;
  gap: var(--kima-space-3);
  box-sizing: border-box;
  width: 100%;
  min-height: 60px;
  padding: var(--kima-space-2) var(--kima-space-3);
  border: 0;
  border-radius: var(--kima-radius-panel);
  color: inherit;
  background: transparent;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.attach__summary-icon {
  display: grid;
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: var(--kima-radius-control);
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-accent-secondary);
  place-items: center;
}

.attach__summary-copy {
  flex: 1;
  min-width: 0;
}

.attach__count {
  display: block;
  overflow: hidden;
  font-size: var(--kima-font-size-body);
  font-weight: var(--kima-font-weight-medium);
  line-height: var(--kima-line-height-compact);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attach__chevron {
  display: grid;
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
  transition:
    rotate var(--kima-spring-spatial-m3-close),
    color var(--kima-duration-effects) var(--kima-curve-standard);
  place-items: center;
}

.attach__summary:hover .attach__chevron {
  color: var(--kima-color-on-surface);
}

.morph-demo__morph[data-morph-expanded="true"] .attach__chevron {
  rotate: 180deg;
}

/* 两个高度通道分开挂，互不抢 height：
 * reveal    = 显隐通道，CSS 在 0 ↔ auto 之间过渡；
 * list-body = 内容通道，WAAPI 在旧实测高 → 新实测高之间补间。
 * padding 放进 reveal，收起时随 padding-block 归零；操作行留在补间宿主外，
 * 按钮跟着下沿走，不会被宿主裁掉。 */
.attach__reveal {
  box-sizing: border-box;
  padding-inline: var(--kima-space-2);
  overflow: clip;
}

/* 底 padding 挂在 body 上：body 就是 reveal 的高度来源，测试与视觉都拿
 * 完整的「列表 + 操作行 + 下边距」；真正补间的仍然只有里面的 list-body。 */
.attach__body {
  display: block;
  padding-block-end: var(--kima-space-2);
}

.attach__list-body {
  box-sizing: border-box;
}

.attach__list {
  position: relative;
  display: grid;
  gap: var(--kima-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 存活行补位：只走 transform，和高度通道同一个弹簧；退场行由 transition-group
 * 的 JS 钩子冻结在绝对坐标上收高度，不参与这里的排版位移。 */
.attach-row-move {
  transition: transform var(--kima-spring-spatial-m3-close);
}

/* 每个附件行：图标、文件名 + 大小、下载/移除。
 * 外壳只负责高度和裁切；内容在 .attach__row-inner 里保持 48px 保底，
 * 退场时外壳高度收 0，内层被下沿裁掉，文字不会跟着收缩变形。 */
.attach__row {
  display: block;
  box-sizing: border-box;
  min-height: 48px;
  border-radius: var(--kima-radius-lg);
  background: var(--kima-color-layer-1);
}

.attach__row-inner {
  display: flex;
  align-items: center;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  min-height: 48px;
  padding: var(--kima-space-1) var(--kima-space-1) var(--kima-space-1) var(--kima-space-2);
}

.attach__file-icon {
  display: grid;
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: var(--kima-radius-md);
  color: var(--kima-color-on-surface-variant);
  background: var(--kima-color-layer-2);
  place-items: center;
}

.attach__file {
  display: grid;
  flex: 1;
  gap: 1px;
  min-width: 0;
}

.attach__name {
  overflow: hidden;
  font-size: var(--kima-font-size-chrome);
  font-weight: var(--kima-font-weight-medium);
  line-height: var(--kima-line-height-compact);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attach__size {
  color: var(--kima-color-on-surface);
  font-size: var(--kima-font-size-hint);
  line-height: var(--kima-line-height-hint);
  white-space: nowrap;
}

.attach__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--kima-space-1);
}

/* 空态：不是把整块拿掉，而是把列表换成这一行；高度由高度通道补到这里。
 * 和附件行同一套外壳/内层：外壳收高度，内层保持 64px，文字只被下沿裁掉。 */
.attach__empty {
  display: block;
  box-sizing: border-box;
  min-height: 64px;
  margin: 0;
  border-radius: var(--kima-radius-lg);
  color: var(--kima-color-on-surface-variant);
  background: var(--kima-color-layer-1);
  font-size: var(--kima-font-size-chrome);
  font-weight: var(--kima-font-weight-medium);
  line-height: var(--kima-line-height-compact);
}

.attach__empty-inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  min-height: 64px;
}

.attach__empty-icon {
  display: grid;
  color: var(--kima-color-on-surface-tertiary);
  place-items: center;
}

.attach__foot {
  display: flex;
  align-items: center;
  gap: var(--kima-space-3);
  min-height: 40px;
  margin-block-start: var(--kima-space-2);
  padding-inline: var(--kima-space-1);
}

.attach__add {
  flex: none;
}

.attach__status {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  line-height: var(--kima-line-height-hint);
  text-align: end;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 减少动态效果：高度通道与行进出场自己会跳过 WAAPI，这里把 CSS 过渡也收掉。 */
@media (prefers-reduced-motion: reduce) {
  .attach__chevron,
  .attach-row-move {
    transition-duration: 0s;
  }
}
</style>
