<!--
  形变演示：卡片摘要 ↔ 详情。
  同一棵节点树，收起只露两行摘要，展开回到全文并多出一行标签。
  高度由 data-morph-height 一次性补间承载，标签行按同一颗弹簧长出来，
  页脚按钮跟在它们后面——按钮的下移不是自己另起一段过渡，而是高度通道的可见刻度。
-->
<script setup>
import { computed, nextTick, ref, useId, watch } from "vue";
import { ArrowDown01Icon, ArrowUp02Icon } from "@hugeicons/core-free-icons";
import { KimaBadge, KimaButton, KimaIcon, KimaMorph } from "../../index.js";

const expanded = ref(false);
const morph = ref(null);
const detailId = `morph-card-detail-${useId()}`;
const toggleText = computed(() => (expanded.value ? "收起" : "展开"));

/* 两态差异全写在 CSS 上（裁切高度），状态翻转不会产生 DOM 变更，
 * 原语的 MutationObserver 无从捕捉；它的 rAF 测量在下一帧才读到新自然高，
 * 高度补间就会晚一帧起步，先画出一帧终点高度再弹回。模板回写后的同一轮微任务里
 * 主动测量一次，补间在同一帧渲染前就位，首帧仍是旧高度。 */
watch(
  expanded,
  () => {
    nextTick(() => morph.value?.measure());
  },
  { flush: "post" },
);
</script>

<template>
  <KimaMorph
    ref="morph"
    v-model:expanded="expanded"
    class="morph-demo morph-demo--card"
    label="卡片摘要与详情"
  >
    <article class="card">
      <header class="card__header">
        <div class="card__overline">
          <KimaBadge variant="accent">形变原语</KimaBadge>
          <span class="card__eyebrow">CARD / SUMMARY ↔ DETAIL</span>
        </div>
        <h3 class="card__title">一棵节点树，两种排版</h3>
      </header>

      <div :id="detailId" class="card__body" data-morph-height data-morph-grow="animate">
        <div class="card__copy">
          <p class="card__lead">
            同一段文字在收起态只露出两行，展开后回到它在原文里的完整位置。高度不是写死的数值，
            而是由内容实测出来的自然高；按钮跟着正文一起下移，中间每一帧都是真实排版，
            不是等过渡结束才跳一下。收起的裁切也交给高度通道：它先把卡片压回去，再把内容让出来。
            段落、标签和按钮共用一条弹簧，所以整张卡看起来是一个东西在呼吸，而不是几块内容各自动了一下。
          </p>
          <div class="card__more">
            <p>
              第二段解释位移：标题、摘要、页脚从头到尾都是同一批 DOM 节点。展开只改变它们参与排版的方式，
              焦点、选区和读屏位置都不会被重建。
            </p>
            <p>
              第三段解释显隐：标签行挂在 data-morph-when 上，收起时不可聚焦；展开时先淡入，
              再由高度通道把位置腾出来。
            </p>
          </div>
        </div>
      </div>

      <div
        class="card__tags"
        data-morph-when="expanded"
        data-morph-hidden="fade"
        aria-label="本卡覆盖的形变通道"
      >
        <KimaBadge variant="secondary">高度通道</KimaBadge>
        <KimaBadge variant="outline">同一节点</KimaBadge>
        <KimaBadge variant="accent">逐帧连续</KimaBadge>
      </div>

      <footer class="card__footer">
        <KimaButton
          variant="tonal"
          :aria-controls="detailId"
          data-morph-toggle
        >
          {{ toggleText }}
          <template #trailing>
            <KimaIcon :icon="expanded ? ArrowUp02Icon : ArrowDown01Icon" :size="16" />
          </template>
        </KimaButton>
        <span class="card__hint">高度通道 · 按钮同轨</span>
      </footer>
    </article>
  </KimaMorph>
</template>

<style scoped lang="scss">
.morph-demo--card {
  display: block;
  width: 100%;
  min-width: 0;
  color: var(--kima-color-on-surface);
}

.card {
  box-sizing: border-box;
  width: 100%;
  padding: var(--kima-space-5);
  border-radius: var(--kima-radius-card);
  background: var(--kima-color-layer-1);
}

.card__header {
  min-width: 0;
}

.card__overline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kima-space-2);
}

.card__eyebrow {
  color: var(--kima-color-on-surface-tertiary);
  font-family: var(--kima-font-mono);
  font-size: var(--kima-font-size-label-small);
  letter-spacing: var(--kima-letter-spacing-wide);
}

.card__title {
  margin: var(--kima-space-2) 0 0;
  font-size: var(--kima-font-size-title-medium);
  font-weight: var(--kima-font-weight-semi-bold);
  line-height: var(--kima-line-height-tight);
  letter-spacing: var(--kima-letter-spacing-tight);
  text-wrap: balance;
}

/* 遮罩渐隐的长度做成可插值的自定义属性：收起态 12px、展开态 0，
 * 与高度通道同一颗弹簧，裁切边缘始终是软的，不会出现一刀切的直线。 */
@property --kima-morph-card-fade {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}

/* 高度宿主只负责「量」和「补间」；它同时是正文的裁切窗口：
 * 收起态的窗口高由 .card__copy 的两行高度决定，正文本身始终整篇在流内，
 * 宿主变矮时只裁掉超出窗口的部分——文字跟着高度逐帧让出，而不是先改行数。
 * 间距放在固定外壳上，不参与被裁切的内容，收起时底部不会留空 margin。 */
.card__body {
  margin-block-start: var(--kima-space-3);
  overflow: clip;
  --kima-morph-card-fade: 0px;
  mask-image: linear-gradient(
    to bottom,
    var(--kima-color-on-surface) calc(100% - clamp(0px, var(--kima-morph-card-fade), 12px)),
    transparent 100%
  );
  transition: --kima-morph-card-fade var(--kima-spring-spatial-m3-close);
}

.card__copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  /* 两行窗口 = 正文自身的字号与行高，不用写死像素；展开态交还自然高。 */
  height: calc(2 * var(--kima-font-size-body-small) * var(--kima-line-height-normal));
}

/* 窗口缩到两行时子项不参与 flex 收缩：全文继续按原排版占位，
 * 多出来的部分由 .card__body 裁掉，而不是把段落压扁。 */
.card__copy > * {
  flex: none;
}

.morph-demo--card[data-morph-expanded="true"] .card__copy {
  height: auto;
}

.morph-demo--card:not([data-morph-expanded="true"]) .card__body {
  --kima-morph-card-fade: 12px;
}

/* 收起终帧才落下两行 clamp：过渡全程保持全文排版，由高度窗口逐帧裁切；
 * 落定后再交给浏览器接管省略号，摘要态仍有「…」的终止感。
 * clamp 数量走可动画的整型自定义属性：line-clamp 本身是离散属性，
 * 直接写进 keyframes 在 WebKit 不会落地；动画变量则三家引擎都能到 2。 */
@property --kima-morph-card-clamp {
  syntax: "<integer>";
  inherits: false;
  initial-value: 999;
}

@keyframes card-summary-clamp {
  0%,
  99.9% {
    --kima-morph-card-clamp: 999;
  }
  100% {
    --kima-morph-card-clamp: 2;
  }
}

.morph-demo--card:not([data-morph-expanded="true"]) .card__lead {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: var(--kima-morph-card-clamp);
  line-clamp: var(--kima-morph-card-clamp);
  animation: card-summary-clamp var(--kima-spring-spatial-m3-close) both;
}

@media (prefers-reduced-motion: reduce) {
  .morph-demo--card:not([data-morph-expanded="true"]) .card__lead {
    animation-duration: 0s;
  }
}

.card__lead {
  margin: 0;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-body-small);
  line-height: var(--kima-line-height-normal);
}

/* 第二段起始终在流内：收起态只是被 .card__body 的窗口裁在下面，
 * 展开时随窗口长高逐帧露出来。 */
.card__more {
  display: grid;
  gap: var(--kima-space-2-5);
  margin-block-start: var(--kima-space-2-5);

  p {
    margin: 0;
    color: var(--kima-color-on-surface-variant);
    font-size: var(--kima-font-size-body-small);
    line-height: var(--kima-line-height-normal);
  }
}

/* 标签行：显隐通道成员走 fade（透明度 + 位移），高度和间距按同一颗
 * 弹簧从 0 长到内容高——它不在高度宿主里，所以按钮会同时读到两段增长，
 * 但两段用的是同一个 --kima-spring-spatial-m3-close，合起来仍是一条连续曲线。 */
.card__tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kima-space-1-5);
  height: 0;
  margin-block-start: 0;
  overflow: clip;
  --kima-morph-hide-shift: 4px;
}

.morph-demo--card[data-morph-expanded="true"] .card__tags {
  height: auto;
  margin-block-start: var(--kima-space-3);
}

.card__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--kima-space-2-5);
  margin-block-start: var(--kima-space-3);
}

.card__hint {
  color: var(--kima-color-on-surface-tertiary);
  font-size: var(--kima-font-size-label-small);
  line-height: var(--kima-line-height-hint);
}

/* 窄容器里按钮和提示各占一行，按钮仍跟在正文后面，不脱离高度通道。 */
@media (max-width: 359px) {
  .card {
    padding: var(--kima-space-4);
  }

  .card__footer {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
