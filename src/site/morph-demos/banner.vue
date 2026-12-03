<!--
通知条：单行摘要 ↔ 展开详情。
两态共用同一棵节点树：详情是 data-morph-when 的显隐子树，收起时高度 0、展开时回到
auto——高度通道由同一颗 close 弹簧连续驱动，正文、时间与操作在高度里露出来，不换 DOM。
关闭是另一条一次性高度通道：先把外层 stage 收到 0 再从 DOM 移除，避免一帧消失留下空行。
-->
<script setup>
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from "vue";
import {
  Alert02Icon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  InformationCircleIcon,
} from "@hugeicons/core-free-icons";
import { KimaButton, KimaIcon, KimaMorph } from "../../index.js";

const TONES = {
  info: {
    lead: "更新已完成",
    tail: "，3 个文件有变动",
    body:
      "main 分支的构建已通过。本次更新调整了通知条的布局与动效：收起时只保留一行摘要，" +
      "展开后正文、时间和操作按同一棵节点树继续露出，节点不重建，选区与焦点也不会丢。",
    time: "今天 14:32 · 来自 main 分支",
    files: 3,
  },
  warning: {
    lead: "同步遇到冲突",
    tail: "，2 个文件需要确认",
    body:
      "远端分支已更新，但本地有两处改动无法自动合并。请先查看差异，确认保留哪一版；" +
      "忽略后本次同步会暂停，直到下次手动触发。这两处改动都在样式层，合并后需要重新跑一遍截图回归。",
    time: "今天 14:36 · 同步自 origin/main",
    files: 2,
  },
};

const tone = ref("info");
const expanded = ref(false);
const reviewed = ref(false);
const closing = ref(false);
const closed = ref(false);
const root = ref(null);
const stage = ref(null);
const morph = ref(null);
const detailsId = useId();

const content = computed(() => TONES[tone.value]);
const reviewedText = computed(() => `已查看 · ${content.value.files} 个文件`);

let closeTimer = 0;
let closeFrame = 0;

/* 语气切换会换正文，行数可能变；DOM 已经重排后再补一次测量，
 * 让高度宿主从旧高度接上补间，而不是先画一帧目标高度再跳回来。 */
watch(tone, async () => {
  await nextTick();
  morph.value?.measure();
});

function setTone(next) {
  if (tone.value === next || closing.value) return;
  tone.value = next;
  reviewed.value = false;
}

function markReviewed() {
  if (reviewed.value) return;
  reviewed.value = true;
}

/* 关闭不是形变的两态之一：它没有反向状态。先把 stage 高度收到 0（内容留着，
 * 由 overflow: clip 逐帧裁掉），再从 DOM 移除整条通知。
 * 弹簧会在 450ms 窗口的中段冲过终点后被 0 夹住：视觉上早已收完，transitionend
 * 却要等到名义时长结束。这里逐帧看实际高度，一贴到 0 就移除，焦点不用在
 * 已经看不见的关闭钮上多等两百多毫秒。
 * 直接 display: none 会让周围内容一帧跳上去，正好丢掉这个演示要展示的高度连续性。 */
function dismiss() {
  if (closing.value || closed.value) return;
  closing.value = true;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if (reduced) {
    nextTick(finishClose);
    return;
  }
  closeTimer = window.setTimeout(finishClose, 560);
  closeFrame = window.requestAnimationFrame(watchStageHeight);
}

/* stage 的高度和行距用同一颗弹簧收：两轴都贴到 0 才移除，
 * 否则 stage 已经不可见、8px 行距还在，移除那一帧页脚会补跳一次。 */
function watchStageHeight() {
  if (!closing.value || closed.value || !root.value) return;
  const height = stage.value?.getBoundingClientRect().height ?? 0;
  const gap = Number.parseFloat(getComputedStyle(root.value).rowGap) || 0;
  if (height <= 0.5 && gap <= 0.5) {
    finishClose();
    return;
  }
  closeFrame = window.requestAnimationFrame(watchStageHeight);
}

function stopCloseClock() {
  window.clearTimeout(closeTimer);
  closeTimer = 0;
  if (closeFrame) {
    window.cancelAnimationFrame(closeFrame);
    closeFrame = 0;
  }
}

function onStageTransitionEnd(event) {
  /* 重新显示时 stage 也从 0 长回 auto，同一个 height transitionend 会再来一次；
   * 只有关闭通道可以把它当作「已收完」。 */
  if (!closing.value) return;
  if (event.target !== stage.value || event.propertyName !== "height") return;
  finishClose();
}

function finishClose() {
  if (closed.value) return;
  stopCloseClock();
  closed.value = true;
  closing.value = false;
  expanded.value = false;
  reviewed.value = false;
  nextTick(() => root.value?.querySelector(".banner-demo__restore")?.focus());
}

function restore() {
  if (!closed.value) return;
  closed.value = false;
  closing.value = false;
  expanded.value = false;
  reviewed.value = false;
  nextTick(() => root.value?.querySelector("[data-morph-toggle]")?.focus());
}

onBeforeUnmount(stopCloseClock);
</script>

<template>
  <div
    ref="root"
    class="morph-demo morph-demo--banner"
    :class="[`morph-demo--${tone}`, { 'morph-demo--closing': closing }]"
  >
    <Transition name="banner-restore">
      <div
        v-if="!closed"
        ref="stage"
        class="banner-demo__stage"
        :inert="closing"
        @transitionend="onStageTransitionEnd"
      >
        <KimaMorph ref="morph" v-model:expanded="expanded" label="更新通知" class="banner-demo__morph">
          <div class="banner">
            <header class="banner__head" data-morph-part="head">
              <span class="banner__glyph" aria-hidden="true">
                <KimaIcon
                  :icon="InformationCircleIcon"
                  :size="18"
                  class="banner__glyph-icon"
                  :class="{ 'banner__glyph-icon--active': tone === 'info' }"
                />
                <KimaIcon
                  :icon="Alert02Icon"
                  :size="18"
                  class="banner__glyph-icon"
                  :class="{ 'banner__glyph-icon--active': tone === 'warning' }"
                />
              </span>

              <p class="banner__summary">
                <strong>{{ content.lead }}</strong><span>{{ content.tail }}</span>
              </p>

              <div class="banner__controls">
                <KimaButton
                  variant="text"
                  class="banner__toggle"
                  data-morph-toggle
                  :aria-controls="detailsId"
                >
                  {{ expanded ? "收起" : "详情" }}
                  <template #trailing>
                    <KimaIcon
                      :icon="ArrowDown01Icon"
                      :size="14"
                      class="banner__chevron"
                      :class="{ 'banner__chevron--open': expanded }"
                      aria-hidden="true"
                    />
                  </template>
                </KimaButton>
                <KimaButton
                  variant="standard"
                  class="banner__close"
                  icon-only
                  label="关闭通知"
                  @click="dismiss"
                >
                  <KimaIcon :icon="Cancel01Icon" :size="18" aria-hidden="true" />
                </KimaButton>
              </div>
            </header>

            <div
              :id="detailsId"
              class="banner__details"
              data-morph-when="expanded"
              data-morph-hidden="block"
            >
              <div class="banner__details-inner" data-morph-height data-morph-grow="animate">
                <div class="banner__details-content">
                  <p class="banner__body">{{ content.body }}</p>
                  <p class="banner__meta" aria-live="polite">
                    {{ reviewed ? reviewedText : content.time }}
                  </p>
                  <div class="banner__actions">
                    <KimaButton variant="tonal" @click="markReviewed">
                      <template #leading>
                        <span class="banner__action-icon" aria-hidden="true">
                          <KimaIcon
                            :icon="ArrowRight01Icon"
                            :size="16"
                            class="banner__action-glyph"
                            :class="{ 'banner__action-glyph--active': !reviewed }"
                          />
                          <KimaIcon
                            :icon="CheckmarkCircle02Icon"
                            :size="16"
                            class="banner__action-glyph"
                            :class="{ 'banner__action-glyph--active': reviewed }"
                          />
                        </span>
                      </template>
                      {{ reviewed ? "已查看" : "查看变更" }}
                    </KimaButton>
                    <KimaButton variant="text" @click="dismiss">忽略</KimaButton>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </KimaMorph>
      </div>
    </Transition>

    <footer class="banner-demo__footer">
      <span class="banner-demo__legend">语义</span>

      <div class="banner-demo__tones" role="group" aria-label="通知语义">
        <KimaButton
          :variant="tone === 'info' ? 'tonal' : 'text'"
          :aria-pressed="tone === 'info'"
          :disabled="closing"
          @click="setTone('info')"
        >
          <template #leading>
            <span class="banner-demo__swatch banner-demo__swatch--info" aria-hidden="true" />
          </template>
          信息
        </KimaButton>
        <KimaButton
          :variant="tone === 'warning' ? 'tonal' : 'text'"
          :aria-pressed="tone === 'warning'"
          :disabled="closing"
          @click="setTone('warning')"
        >
          <template #leading>
            <span class="banner-demo__swatch banner-demo__swatch--warning" aria-hidden="true" />
          </template>
          警告
        </KimaButton>
      </div>

      <Transition name="banner-footer">
        <div v-if="closed" class="banner-demo__closed">
          <span class="banner-demo__status" role="status">通知已关闭</span>
          <KimaButton variant="text" class="banner-demo__restore" @click="restore">
            重新显示
          </KimaButton>
        </div>
      </Transition>
    </footer>
  </div>
</template>

<style scoped lang="scss">
.morph-demo--banner {
  --banner-tone: var(--kima-color-accent);
  --banner-tone-soft: color-mix(in srgb, var(--banner-tone) 16%, transparent);
  --banner-tone-wash: color-mix(in srgb, var(--banner-tone) 8%, var(--kima-color-layer-1));

  display: grid;
  gap: var(--kima-space-2);
  width: min(100%, 620px);
  min-width: 0;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
}

/* 交通灯原则：警告色是固定的语义色，不跟深浅主题翻转。 */
.morph-demo--warning {
  --banner-tone: var(--kima-color-warning);
}

.banner-demo__stage {
  width: 100%;
  min-width: 0;
  /* 不让网格把 stage 拉伸到行高：关闭时行高要跟着实测高度一起落到 0，
   * stretch 会让行继续按内容撑住，页脚吊在半空，等 DOM 移除才落下。 */
  align-self: start;
  /* stage 不在 .kima-morph 作用域里，自己开一次关键字插值：
   * 关闭时 auto → 0 才能逐帧插值，而不是一帧跳到 0。 */
  interpolate-size: allow-keywords;
  /* 关闭通道的高度跨度是整个展开态（约 200px 以上），close 弹簧中段单帧
   * 会超过 25% 的跳变预算；morph 弹簧同为 450ms 窗口、起速更缓，
   * 收起仍是连续的，只是不把整段距离压在最初 100ms 里。 */
  transition: height var(--kima-spring-spatial-m3-morph);
}

/* 关闭通道：stage 收到 0，内容仍按原排版绘制，由 clip 逐帧裁掉。
 * 行距也一起收到 0，否则 stage 归零后还留着 8px 空档，
 * 等 DOM 移除的那一帧页脚会再补跳 8px。 */
.morph-demo--closing {
  row-gap: 0;
  transition: row-gap var(--kima-spring-spatial-m3-morph);
}

.morph-demo--closing .banner-demo__stage {
  height: 0;
  overflow: clip;
  pointer-events: none;
}

/* 重新显示：v-if 把 stage 插回来时，从 0 高和透明起跑；
 * 离场仍走上面的 closing 通道，两段共用同一颗 morph 弹簧，方向相反、节奏一致。 */
.banner-restore-enter-active {
  overflow: clip;
  transition:
    height var(--kima-spring-spatial-m3-morph),
    opacity var(--kima-duration-morph) var(--kima-curve-standard);
}

.banner-restore-enter-from {
  height: 0;
  opacity: 0;
}

/* 离场已经被 closing 通道收到 0 了，这里只负责别让 stage 在留场期间
 * 因为根类被摘掉而按 height:auto 再弹回来；不加时长，收完即移除。 */
.banner-restore-leave-active {
  height: 0;
  overflow: clip;
  pointer-events: none;
  transition: none;
}

.banner {
  box-sizing: border-box;
  padding: var(--kima-space-2) var(--kima-space-2) var(--kima-space-2)
    var(--kima-space-3);
  border-radius: var(--kima-radius-alert);
  background: var(--banner-tone-wash);
  transition: background-color var(--kima-duration-effects) var(--kima-curve-standard);
}

/* LAB 平铺模式给所有演示卡 header 写了 flex-direction: column（站点排版），
 * 通知条自己的 header 是单行。多一层 .banner 压过站点规则，不然图标、
 * 摘要和操作会各占一行，高度凭空多出两行。 */
.morph-demo--banner .banner .banner__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: var(--kima-space-2);
  min-width: 0;
  min-height: 40px;
}

.banner__glyph {
  display: grid;
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: var(--kima-radius-full);
  color: var(--banner-tone);
  background: var(--banner-tone-soft);
  place-items: center;
  transition:
    color var(--kima-duration-effects) var(--kima-curve-standard),
    background-color var(--kima-duration-effects) var(--kima-curve-standard);
}

/* 语气图标用两个节点叠在同一格交叉淡入：换 tone 时路径不会一帧跳成另一个形状，
 * 和圆底的 color/background 过渡落在同一条时间线上。 */
.banner__glyph-icon {
  grid-area: 1 / 1;
  opacity: 0;
  scale: 0.88;
  transition:
    opacity var(--kima-duration-morph) var(--kima-curve-standard),
    scale var(--kima-duration-morph) var(--kima-curve-standard);
}

.banner__glyph-icon--active {
  opacity: 1;
  scale: 1;
}

.banner__summary {
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-body);
  line-height: var(--kima-line-height-compact);
  text-overflow: ellipsis;
  white-space: nowrap;

  strong {
    color: var(--kima-color-on-surface);
    font-weight: var(--kima-font-weight-semi-bold);
  }
}

.banner__controls {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--kima-space-1);
}

.banner__toggle {
  min-width: 0;
  padding-inline: var(--kima-space-2);
  font-size: var(--kima-font-size-chrome);
}

/* 同一个钮在两态之间只换标签与箭头，节点不换。 */
.banner__chevron {
  transition: rotate var(--kima-spring-spatial-m3-close);
}

.banner__chevron--open {
  rotate: 180deg;
}

.banner__close {
  flex: none;
}

.banner__details {
  /* 详情是显隐子树：高度 0 ↔ auto 由原语显隐通道连续补间。
   * 里面再挂一个高度宿主（data-morph-height）只负责语气切换时正文行数变化，
   * 两条通道分工，不把同一根高度轴交给两个驱动。 */
  --kima-morph-hide-shift: 4px;
}

/* 内容层单独淡入：显隐块的 opacity 跟高度共用 close 弹簧，30% 帧已接近终点；
 * 正文晚 70ms 起跑、150ms 到场，中间帧能看见文字还在到位。收起时高度在
 * 120ms 内基本归零，内容用同一档时长退场，不会先空出一块。 */
.banner__details-inner {
  opacity: 0;
  transition: opacity var(--kima-duration-fast) var(--kima-curve-standard);
}

.banner__details[data-morph-visible="true"] .banner__details-inner {
  opacity: 1;
  transition:
    opacity var(--kima-morph-duration-content) var(--kima-curve-standard)
      var(--kima-morph-delay-content);
}

.banner__details-content {
  padding-block: var(--kima-space-3) var(--kima-space-1);
  padding-inline: calc(30px + var(--kima-space-2)) var(--kima-space-1);
}

.banner__body {
  max-inline-size: 74ch;
  margin: 0;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-body-small);
  line-height: var(--kima-line-height-normal);
  text-wrap: pretty;
}

.banner__meta {
  margin: var(--kima-space-1-5) 0 0;
  color: var(--kima-color-on-surface-tertiary);
  font-size: var(--kima-font-size-hint);
  line-height: var(--kima-line-height-hint);
  font-variant-numeric: tabular-nums;
}

.banner__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--kima-space-2);
  margin-block-start: var(--kima-space-3);
}

/* 「查看变更 ↔ 已查看」的图标也在同一格里交叉淡入，按钮文字仍是即时状态反馈。 */
.banner__action-icon {
  display: inline-grid;
  inline-size: 16px;
  block-size: 16px;
  place-items: center;
}

.banner__action-glyph {
  grid-area: 1 / 1;
  opacity: 0;
  transition: opacity var(--kima-duration-fast) var(--kima-curve-standard);
}

.banner__action-glyph--active {
  opacity: 1;
}

.banner-demo__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kima-space-1);
  min-width: 0;
}

.banner-demo__legend {
  margin-inline-end: var(--kima-space-1);
  color: var(--kima-color-on-surface-tertiary);
  font-size: var(--kima-font-size-hint);
  line-height: var(--kima-line-height-hint);
}

.banner-demo__tones {
  display: flex;
  align-items: center;
  gap: var(--kima-space-1);
}

.banner-demo__swatch {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: var(--kima-radius-full);
}

.banner-demo__swatch--info {
  background: var(--kima-color-accent);
}

.banner-demo__swatch--warning {
  background: var(--kima-color-warning);
}

/* 关闭后的状态组也是 v-if 插入的：和 stage 一样给一段入/出场，
 * 不再一帧出现／消失。整组右对齐，页脚里的其他控件位置不变。 */
.banner-demo__closed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kima-space-1);
  margin-inline-start: auto;
}

.banner-footer-enter-active,
.banner-footer-leave-active {
  transition:
    opacity var(--kima-duration-base) var(--kima-curve-standard),
    translate var(--kima-duration-base) var(--kima-curve-standard);
}

.banner-footer-enter-from,
.banner-footer-leave-to {
  opacity: 0;
  translate: 0 4px;
}

.banner-demo__status {
  color: var(--kima-color-on-surface-tertiary);
  font-size: var(--kima-font-size-hint);
  line-height: var(--kima-line-height-hint);
}

@media (prefers-reduced-motion: reduce) {
  .banner-demo__stage {
    transition-duration: 0s !important;
  }

  .banner-restore-enter-active,
  .banner-footer-enter-active,
  .banner-footer-leave-active,
  .banner__glyph-icon,
  .banner__action-glyph,
  .banner__details-inner {
    transition-duration: 0s !important;
    transition-delay: 0s !important;
  }
}
</style>
