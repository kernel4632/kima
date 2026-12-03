<!--
  媒体卡：缩略 ↔ 大图信息。
  同一棵节点树，两条尺寸通道同轨：
    - 缩略图宽度 / 高度：72×72 → 100% × 16:9，用同一个弹簧过渡；
    - 正文从图片右侧滑到图片下方：margin-inline / margin-block 同步过渡。
  图片本来应该来自媒体文件，这里用纯 CSS 渐变占位，不引外链、不依赖网络。
  展开态多出来的描述、标签、播放钮走 data-morph-when 显隐通道，收起时高度真收敛到 0。
-->
<script setup>
import { ref, useId } from "vue";
import {
  ChevronDownIcon,
  Clock01Icon,
  PauseIcon,
  PlayIcon,
} from "@hugeicons/core-free-icons";
import { KimaButton, KimaIcon, KimaMorph } from "../../index.js";

const expanded = ref(false);
const playing = ref(false);
const panelId = useId();
</script>

<template>
  <div class="morph-demo morph-demo--media">
    <KimaMorph v-model:expanded="expanded" label="媒体卡" class="media-morph">
      <article :id="panelId" class="media-card">
        <!-- 缩略图是本演示的测量件：原语把每一帧的实测宽高写成 --kima-morph-thumb-*。 -->
        <div class="media-card__stage" data-morph-part="thumb" aria-hidden="true">
          <span class="media-card__badge" data-morph-when="expanded" data-morph-hidden="fade">Kima Original</span>
        </div>

        <div class="media-card__body">
          <div class="media-card__heading">
            <div class="media-card__titles">
              <h3 class="media-card__title">夜航电台 · 第 12 期</h3>
              <span class="media-card__duration">
                <KimaIcon :icon="Clock01Icon" :size="14" />
                12:48
              </span>
            </div>
            <KimaButton
              variant="tonal"
              icon-only
              class="media-card__toggle"
              data-morph-toggle
              :aria-label="expanded ? '收起媒体卡' : '展开媒体卡'"
              :aria-controls="panelId"
            >
              <span class="media-card__chevron" :class="{ 'is-open': expanded }">
                <KimaIcon :icon="ChevronDownIcon" :size="18" />
              </span>
            </KimaButton>
          </div>

          <p class="media-card__desc" data-morph-when="expanded" data-morph-hidden="block">
            从合成器的第一颗音符到城市凌晨的底噪，四十分钟的声景漫游。标题、描述和播放钮全程是同一棵节点树，展开不重建。
          </p>

          <div class="media-card__reveal" data-morph-when="expanded" data-morph-hidden="fade">
            <div class="media-card__footer">
              <div class="media-card__footer-clip">
                <div class="media-card__footer-row">
                  <ul class="media-card__tags" aria-label="媒体标签">
                    <li>#音乐</li>
                    <li>#现场</li>
                    <li>#深夜</li>
                  </ul>
                  <KimaButton
                    variant="filled"
                    class="media-card__play"
                    :aria-pressed="playing"
                    @click="playing = !playing"
                  >
                    <template #leading>
                      <span class="media-card__play-icon" aria-hidden="true">
                        <span class="media-card__play-glyph" :class="{ 'is-active': !playing }">
                          <KimaIcon :icon="PlayIcon" :size="18" />
                        </span>
                        <span class="media-card__play-glyph" :class="{ 'is-active': playing }">
                          <KimaIcon :icon="PauseIcon" :size="18" />
                        </span>
                      </span>
                    </template>
                    <span class="media-card__play-label">
                      <span
                        class="media-card__play-text"
                        :class="{ 'is-active': !playing }"
                        :aria-hidden="playing ? 'true' : undefined"
                      >播放</span>
                      <span
                        class="media-card__play-text"
                        :class="{ 'is-active': playing }"
                        :aria-hidden="playing ? undefined : 'true'"
                      >暂停</span>
                    </span>
                  </KimaButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>
    </KimaMorph>
  </div>
</template>

<style scoped lang="scss">
/* 描述区底部渐隐：0 ↔ auto 的高度过渡只在展开/收起时裁切，
 * 裁切边缘若直接压到字上，中间帧就是一刀切。这个长度随展开/收起状态变化：
 * 收起时 16px（遮住裁切边），展开完成时归零（最后一行不再发灰）。
 * 注册成可插值长度，才能在 .media-card 上走 transition；
 * 未注册的自定义属性只能整帧跳变，中间帧仍会硬切。 */
@property --media-desc-fade {
  syntax: "<length>";
  inherits: true;
  initial-value: 0px;
}

/* 尺寸以缩略图边长为唯一源头：改 --media-thumb，正文让位和收起高度一起跟着变。 */
.morph-demo--media {
  --media-thumb: 72px;
  --media-gap: var(--kima-space-3);
  /* 宽度 channel、高度 channel、显隐 channel 以及高度补间读同一颗弹簧。 */
  --media-spring: var(--kima-morph-spring, var(--kima-spring-spatial-m3-morph));
  --kima-morph-spring: var(--kima-spring-spatial-m3-morph);

  box-sizing: border-box;
  width: min(100%, 460px);
  margin-inline: auto;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
}

.media-morph {
  width: 100%;
}

.media-card {
  /* 收起态保留一圈底部渐隐，展开完成时归零；过渡挂在卡片上，
   * 避免覆盖 [data-morph-when] 的显隐轨道（高度/透明度由 tokens 统一驱动）。
   * 展开时延迟 120ms 再收掉渐隐：高度弹簧前半段跑得最快，
   * 遮罩必须留在原位，等最后几行露出来再退场，否则中间帧仍是硬切。 */
  --media-desc-fade: 16px;

  box-sizing: border-box;
  container-type: inline-size;
  overflow: clip;
  padding: var(--kima-space-3);
  border-radius: var(--kima-radius-card);
  corner-shape: var(--kima-shape-mode);
  /* 页面内组件用半透明叠层，不给自己上实色底。 */
  background: var(--kima-color-layer-2);
  color: var(--kima-color-on-surface);
  transition: --media-desc-fade var(--kima-duration-slow) var(--kima-curve-standard);
}

/* ---- 缩略图 / 大图 ---------------------------------------------------- */
.media-card__stage {
  position: relative;
  overflow: clip;
  width: var(--media-thumb);
  height: var(--media-thumb);
  border-radius: var(--kima-radius-lg);
  corner-shape: var(--kima-shape-mode);
  /* 纯 CSS 占位图：天空 + 暖光 + 地平线，全部由主题 token 派生。 */
  background:
    radial-gradient(
      80% 90% at 74% 20%,
      color-mix(in srgb, var(--kima-color-accent) 42%, var(--kima-color-surface-container-high)) 0%,
      transparent 62%
    ),
    radial-gradient(
      100% 80% at 12% 100%,
      color-mix(in srgb, var(--kima-color-accent) 20%, var(--kima-color-surface)) 0%,
      transparent 65%
    ),
    linear-gradient(
      155deg,
      color-mix(in srgb, var(--kima-color-accent) 24%, var(--kima-color-surface-container-high)) 0%,
      color-mix(in srgb, var(--kima-color-accent) 8%, var(--kima-color-surface)) 100%
    );
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--kima-color-on-surface) 8%, transparent);
  transition:
    width var(--media-spring),
    height var(--media-spring),
    border-radius var(--media-spring);
}

/* 太阳：位置和大小都用百分比，缩略图长成大图时跟着画面一起放大。 */
.media-card__stage::before {
  content: "";
  position: absolute;
  inset-block-start: 15%;
  inset-inline-end: 13%;
  width: 34%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: color-mix(in srgb, var(--kima-color-surface-container-high) 78%, var(--kima-color-accent));
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--kima-color-surface-container-high) 55%, transparent);
}

/* 前景地平线：底部压一层同色系的暗面，正文在过渡途中经过图像下缘时仍有对比。 */
.media-card__stage::after {
  content: "";
  position: absolute;
  inset-inline: -18%;
  inset-block-end: -30%;
  height: 64%;
  border-radius: 50% 50% 0 0 / 38% 38% 0 0;
  background: color-mix(in srgb, var(--kima-color-accent) 30%, var(--kima-color-surface));
  opacity: 0.86;
  transform: rotate(-5deg);
}

.media-card__badge {
  position: absolute;
  z-index: 1;
  inset-block-start: var(--kima-space-2);
  inset-inline-start: var(--kima-space-2);
  padding: 2px var(--kima-space-2);
  border-radius: var(--kima-radius-full);
  corner-shape: var(--kima-shape-mode-full);
  background: color-mix(in srgb, var(--kima-color-surface) 68%, transparent);
  color: var(--kima-color-on-surface);
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-medium);
  line-height: var(--kima-line-height-hint);
  letter-spacing: var(--kima-letter-spacing-wide);
  text-transform: uppercase;
  white-space: nowrap;
  backdrop-filter: blur(8px);
}

/* ---- 正文：右侧 → 下方 ------------------------------------------------ */
.media-card__body {
  /* 图片是 position: relative，会盖住静态正文；标题在过渡途中正要经过图像下缘，
   * 这一层把正文抬到图片之上，前景地平线的对比才有意义。 */
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: var(--media-thumb);
  /* 收起态：负上边距把正文提到缩略图顶边，左边距让出图宽 + gap；
   * 展开态两项归零，正文自然落到图片下方。两项与图片尺寸同颗弹簧。 */
  margin-block-start: calc(-1 * var(--media-thumb));
  margin-inline-start: calc(var(--media-thumb) + var(--media-gap));
  transition:
    margin-block-start var(--media-spring),
    margin-inline-start var(--media-spring);
}

.media-card__heading {
  display: flex;
  align-items: center;
  gap: var(--kima-space-2);
  min-width: 0;
}

.media-card__titles {
  display: flex;
  flex: 1 1 auto;
  align-items: baseline;
  gap: var(--kima-space-2);
  min-width: 0;
}

.media-card__title {
  margin: 0;
  overflow: hidden;
  color: var(--kima-color-on-surface);
  font-size: var(--kima-font-size-title-small);
  font-weight: var(--kima-font-weight-semi-bold);
  line-height: var(--kima-line-height-tight);
  letter-spacing: var(--kima-letter-spacing-tight);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.media-card__duration {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--kima-space-1);
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  font-variant-numeric: tabular-nums;
  line-height: var(--kima-line-height-hint);
}

.media-card__toggle {
  flex: none;
}

/* 同一个箭头节点旋转，不在 Down / Up 两个图标之间换节点：
 * 换节点是一帧跳变，旋转才能跟上卡片展开的同一颗弹簧。 */
.media-card__chevron {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  transition: rotate var(--media-spring);
}

.media-card__chevron.is-open {
  rotate: 180deg;
}

.media-card__desc {
  overflow: hidden;
  margin: var(--kima-space-3) 0 0;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-chrome);
  line-height: var(--kima-line-height-normal);
  text-wrap: pretty;
  /* 不再用 line-clamp 截断：展开态要看到全文，尤其窄卡里 2 行放不下时。
   * 展开/收起仍由 [data-morph-when][data-morph-hidden="block"] 的高度轨道裁切，
   * 这里只把裁切边缘做成渐隐，中间帧不会切在字形中间。 */
  mask-image: linear-gradient(to bottom, #000 calc(100% - var(--media-desc-fade)), transparent);
  -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - var(--media-desc-fade)), transparent);
}

.media-card__footer {
  display: grid;
  grid-template-rows: 0fr;
  margin-block-start: 0;
  transition:
    grid-template-rows var(--media-spring),
    margin-block-start var(--media-spring);
}

.media-card__footer-clip {
  min-height: 0;
  overflow: clip;
}

/* 显隐高度用 grid-template-rows 0fr ↔ 1fr 过渡，不依赖 0 ↔ auto。
 * 内层才是横向排版；栅格行高变化时内容被裁切，不会先撑满再收回。 */
.media-card__footer-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--kima-space-2);
}

.media-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--kima-space-1-5);
  margin: 0;
  padding: 0;
  list-style: none;
}

.media-card__tags li {
  padding: 2px var(--kima-space-2);
  border-radius: var(--kima-radius-full);
  corner-shape: var(--kima-shape-mode-full);
  background: var(--kima-color-accent-secondary);
  color: var(--kima-color-on-accent-secondary);
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-medium);
  line-height: var(--kima-line-height-hint);
  white-space: nowrap;
}

.media-card__play {
  flex: none;
}

/* 播放 ↔ 暂停：图标和文字都保留两个节点叠在同一格，靠透明度交叉淡入。
 * 换节点（v-if / 三元表达式）会让图标和“播放/暂停”在按下瞬间整块跳掉。 */
.media-card__play-icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
}

.media-card__play-glyph {
  position: absolute;
  inset: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity var(--kima-duration-fast) var(--kima-curve-standard);
}

.media-card__play-glyph.is-active {
  opacity: 1;
}

.media-card__play-label {
  display: inline-grid;
}

.media-card__play-text {
  grid-area: 1 / 1;
  opacity: 0;
  transition: opacity var(--kima-duration-fast) var(--kima-curve-standard);
}

.media-card__play-text.is-active {
  opacity: 1;
}

/* ---- 展开态：目标布局只写差异 ----------------------------------------- */
/* 宽度 100%、高度按卡片内容区宽度算 16:9；高度从 72px 插值到这里，不是一帧换档。 */
.media-morph[data-morph-expanded="true"] .media-card__stage {
  width: 100%;
  height: 56.25cqw;
  border-radius: var(--kima-radius-panel);
}

.media-morph[data-morph-expanded="true"] .media-card__body {
  margin-block-start: var(--media-gap);
  margin-inline-start: 0;
}

.media-morph[data-morph-expanded="true"] .media-card__footer {
  grid-template-rows: 1fr;
  margin-block-start: var(--kima-space-3);
}

.media-morph[data-morph-expanded="true"] .media-card {
  --media-desc-fade: 0px;
  transition: --media-desc-fade var(--kima-duration-slow) var(--kima-curve-standard) var(--kima-duration-fast);
}

/* 减速动效：图片由原语统一关过渡；正文的 margin 是本演示自己的通道，这里补一刀。
 * 显隐通道由 tokens 里的全局契约处理。 */
@media (prefers-reduced-motion: reduce) {
  .media-card,
  .media-card__body,
  .media-card__footer,
  .media-card__chevron,
  .media-card__play-glyph,
  .media-card__play-text {
    transition-duration: 0s;
    transition-delay: 0s;
  }
}
</style>
