<!--
附件条：折叠态只有一行（回形针 + 数量 + 箭头），展开后逐行铺开。
高度通道是主角：展开/收起、删除、追加、删到 0 换成空态，全部沿同一条高度通道连续变化。
  - 折叠/展开：data-morph-when="expanded" + data-morph-hidden="block"（纯 CSS，0 ↔ auto）
  - 内容增减：data-morph-height data-morph-grow="animate"（WAAPI 从旧实测高补到新实测高）
  - 触发器：data-morph-toggle，点击与 aria-expanded 由原语接管
节点树全程不重建：计数、列表、空态、按钮都在同一棵树上换内容。
-->
<script setup>
import { nextTick, ref } from "vue";
import {
  Add01Icon,
  ArrowDown01Icon,
  Attachment01Icon,
  Cancel01Icon,
  Download01Icon,
  File01Icon,
} from "@hugeicons/core-free-icons";
import { KimaButton, KimaIcon, KimaMorph } from "../../index.js";

const expanded = ref(false);
const morph = ref(null);
const body = ref(null);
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
  freezeHeight();
  const seed = mockPool[poolCursor % mockPool.length];
  const copy = Math.floor(poolCursor / mockPool.length);
  poolCursor += 1;
  const name = copy
    ? seed.name.replace(/(\.[^.]+)$/, ` (${copy + 1})$1`)
    : seed.name;
  files.value.push({ id: fileId++, name, size: seed.size });
  status.value = `已添加 ${name}`;
  syncHeightNow();
}

function removeFile(file) {
  freezeHeight();
  files.value = files.value.filter((item) => item.id !== file.id);
  status.value = files.value.length
    ? `已移除 ${file.name}`
    : "已清空，可继续添加";
  syncHeightNow();
}

function downloadFile(file) {
  status.value = `已模拟下载 ${file.name}`;
}

/* 内容增删会先改 DOM 再等 ResizeObserver 调度；等到下一帧才补间会先闪一帧新高度。
 * 先把当前高度钉成内联值，改完 DOM 立刻用 measure() 起动画；等补间真正接管
 * （两个 rAF 之后）再撤掉内联值，首帧就不会跳到新高度。 */
function freezeHeight() {
  const element = body.value;
  if (!element) return;
  element.style.height = `${element.getBoundingClientRect().height}px`;
}

function syncHeightNow() {
  nextTick(() => {
    morph.value?.measure();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (body.value) body.value.style.height = "";
      });
    });
  });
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
        ref="morph"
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
            <div ref="body" class="attach__body" data-morph-height data-morph-grow="animate">
              <div class="attach__inner">
                <ul v-if="files.length" class="attach__list" aria-label="附件列表">
                  <li
                    v-for="file in files"
                    :key="file.id"
                    class="attach__row"
                    :data-file-id="file.id"
                  >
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
                  </li>
                </ul>

                <p v-else class="attach__empty">
                  <span class="attach__empty-icon" aria-hidden="true">
                    <KimaIcon :icon="File01Icon" :size="18" />
                  </span>
                  暂无附件
                </p>

                <div class="attach__foot">
                  <KimaButton variant="tonal" class="attach__add" @click="addFile">
                    <template #leading>
                      <KimaIcon :icon="Add01Icon" :size="18" />
                    </template>
                    添加附件
                  </KimaButton>
                  <span class="attach__status" role="status" aria-live="polite">
                    {{ status }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </KimaMorph>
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
 * reveal = 显隐通道，CSS 在 0 ↔ auto 之间过渡；
 * body   = 内容通道，WAAPI 在旧实测高 → 新实测高之间补间。
 * 全部 padding 放进 inner，收起时 height: 0 干净归零，不留空行。 */
.attach__reveal {
  box-sizing: border-box;
  overflow: clip;
}

.attach__body {
  box-sizing: border-box;
}

.attach__inner {
  display: grid;
  gap: var(--kima-space-2);
  padding: 0 var(--kima-space-2) var(--kima-space-2);
}

.attach__list {
  display: grid;
  gap: var(--kima-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

/* 每个附件行：图标、文件名 + 大小、下载/移除。
 * 行高由内容撑起；操作钮是 40×40，行自然落在 48 上下。 */
.attach__row {
  display: flex;
  align-items: center;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  min-height: 48px;
  padding: var(--kima-space-1) var(--kima-space-1) var(--kima-space-1) var(--kima-space-2);
  border-radius: var(--kima-radius-lg);
  background: var(--kima-color-layer-1);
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
}

.attach__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--kima-space-1);
}

/* 空态：不是把整块拿掉，而是把列表换成这一行；高度由高度通道补到这里。 */
.attach__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--kima-space-2);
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
  padding-inline: var(--kima-space-1);
}

.attach__add {
  flex: none;
}

.attach__status {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  line-height: var(--kima-line-height-hint);
  text-align: end;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 减少动态效果：高度通道自己会跳过 WAAPI，这里把箭头的 CSS 过渡也收掉。 */
@media (prefers-reduced-motion: reduce) {
  .attach__chevron {
    transition-duration: 0s;
  }
}
</style>
