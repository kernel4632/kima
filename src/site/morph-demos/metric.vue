<!--
  指标卡：总值 ↔ 明细。
  收起态只露大号数值、标签与环比；展开后数值区原地不动，下方长出迷你趋势条、
  三项拆分与「查看报表」。高度通道是主角：明细用 data-morph-when 的 block 收敛
  （height 0 ↔ auto，由 tokens 的 interpolate-size 负责插值），收起时内容被裁切，
  不换 DOM、不重建节点。数值区用 data-morph-part 实测并锁住卡片最小高度，
  展开只向下长，头部全程零位移。
-->
<script setup>
import { computed, onBeforeUnmount, ref, useId } from "vue";
import { ArrowDown01Icon, ArrowRight01Icon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { KimaButton, KimaIcon, KimaMorph } from "../../index.js";

const expanded = ref(false);
const detailId = useId();

const metric = {
  value: "12,480",
  label: "本月活跃",
  delta: "8.4%",
  peak: "1,284",
};

/* 近 14 天日活 / 峰值。高度是百分比，纯 CSS 柱状，不引图表库。 */
const trend = [32, 41, 37, 48, 44, 55, 47, 60, 52, 66, 58, 72, 67, 100];

/* 三项之和 = 12,480，读数与总值对得上。 */
const splits = [
  { label: "新增", value: "3,240", share: "26%", tone: "new" },
  { label: "回访", value: "8,610", share: "69%", tone: "returning" },
  { label: "流失", value: "630", share: "5%", tone: "churned" },
];

const trendLabelId = useId();
const reportNote = ref("更新于 2 分钟前");
let reportTimer = 0;

/* 「查看报表」是演示里的真实反馈：点击后状态行换成已打开，两秒后回到更新时间。
 * 行高固定，文字变化不会让展开区高度抖动。 */
function openReport() {
  reportNote.value = "报表页已打开";
  clearTimeout(reportTimer);
  reportTimer = window.setTimeout(() => {
    reportNote.value = "更新于 2 分钟前";
  }, 2000);
}

onBeforeUnmount(() => clearTimeout(reportTimer));

const toggleLabel = computed(() => (expanded.value ? "收起明细" : "展开明细"));
</script>

<template>
  <KimaMorph
    v-model:expanded="expanded"
    class="morph-demo morph-demo--metric"
    label="本月活跃指标"
  >
    <article class="metric">
      <!-- 用 div 而不是 header：站点外壳对 .kima-gallery__demo 里所有 header
           有一条 display:flex 的排版规则（.kima-lab__body :deep(... header)），
           会把这个网格打散成竖排，切换钮被挤到第三行。卡片头不是地标，
           div 语义足够，也不受宿主的 header 规则牵连。 -->
      <div class="metric__head" data-morph-part="head">
        <p class="metric__value" data-morph-part="value">
          <span class="metric__number">{{ metric.value }}</span>
          <span class="metric__unit">人</span>
        </p>

        <div class="metric__meta">
          <span class="metric__label">{{ metric.label }}</span>
          <span class="metric__delta" aria-label="较上月增长 8.4%">
            <KimaIcon :icon="ArrowUpRight01Icon" :size="13" aria-hidden="true" />
            <span>{{ metric.delta }}</span>
          </span>
        </div>

        <KimaButton
          class="metric__toggle"
          variant="standard"
          icon-only
          data-morph-toggle
          :aria-controls="detailId"
          :label="toggleLabel"
        >
          <span class="metric__chevron" :class="{ 'metric__chevron--open': expanded }">
            <KimaIcon :icon="ArrowDown01Icon" :size="18" />
          </span>
        </KimaButton>
      </div>

      <div
        :id="detailId"
        class="metric__detail"
        data-morph-when="expanded"
        data-morph-hidden="block"
      >
        <div class="metric__detail-inner">
          <section class="metric__trend" :aria-labelledby="trendLabelId">
            <div class="metric__trend-head">
              <h3 :id="trendLabelId" class="metric__trend-title">近 14 天活跃</h3>
              <span class="metric__peak">峰值 {{ metric.peak }}</span>
            </div>
            <div
              class="metric__bars"
              role="img"
              aria-label="近 14 天活跃趋势柱状图，峰值 1,284 人"
            >
              <span
                v-for="(height, index) in trend"
                :key="index"
                class="metric__bar"
                :style="{ '--metric-bar': `${height}%` }"
                aria-hidden="true"
              />
            </div>
          </section>

          <dl class="metric__split">
            <div
              v-for="item in splits"
              :key="item.label"
              class="metric__split-item"
              :class="`metric__split-item--${item.tone}`"
            >
              <dt class="metric__split-label">
                <span class="metric__dot" aria-hidden="true" />
                {{ item.label }}
              </dt>
              <dd class="metric__split-value">
                {{ item.value }}
                <span class="metric__split-share">{{ item.share }}</span>
              </dd>
            </div>
          </dl>

          <div class="metric__actions">
            <span class="metric__updated" aria-live="polite">{{ reportNote }}</span>
            <KimaButton class="metric__report" variant="tonal" @click="openReport">
              查看报表
              <template #trailing>
                <KimaIcon :icon="ArrowRight01Icon" :size="16" aria-hidden="true" />
              </template>
            </KimaButton>
          </div>
        </div>
      </div>
    </article>
  </KimaMorph>
</template>

<style scoped lang="scss">
/* 根元素只负责占满宿主给的宽度；卡片自己收在 460px，居中放进演示场。 */
.morph-demo--metric {
  inline-size: 100%;
}

.metric {
  --metric-value-size: 38px;
  --metric-value-line: 40px;
  /* 数字专用等宽：Windows 没装 IBM Plex Mono 时，token 末尾的 generic monospace
   * 会落到 NSimSun（宋体数字），补两条本机无衬线等宽再回落到 token。 */
  --metric-mono: "Cascadia Mono", "Consolas", var(--kima-font-mono);

  box-sizing: border-box;
  inline-size: min(100%, 460px);
  margin-inline: auto;
  /* 数值区头高由原语实测写成变量：锁住收起态高度，展开只向下长，
   * 头部不会因为容器变高而被重新分配空间。 */
  min-block-size: calc(var(--kima-morph-head-height, 0px) + 2 * var(--kima-space-4));
  padding: var(--kima-space-4);
  border-radius: var(--kima-radius-card);
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-2);
  font-family: var(--kima-font-family);
}

.metric__head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas:
    "value toggle"
    "meta toggle";
  align-items: start;
  column-gap: var(--kima-space-3);
  row-gap: var(--kima-space-1);
}

.metric__value {
  display: flex;
  grid-area: value;
  align-items: baseline;
  gap: var(--kima-space-1);
  min-inline-size: 0;
  min-block-size: var(--kima-morph-value-height, var(--metric-value-line));
  margin: 0;
}

.metric__number {
  color: var(--kima-color-on-surface);
  font-family: var(--metric-mono);
  font-size: var(--metric-value-size);
  font-variant-numeric: tabular-nums;
  font-weight: var(--kima-font-weight-medium);
  letter-spacing: -0.04em;
  line-height: var(--metric-value-line);
}

.metric__unit {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  line-height: 1;
}

.metric__meta {
  display: flex;
  flex-wrap: wrap;
  grid-area: meta;
  align-items: center;
  gap: var(--kima-space-2);
  min-inline-size: 0;
}

.metric__label {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-section-headline);
  line-height: var(--kima-line-height-compact);
}

.metric__delta {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-block-size: 20px;
  padding-inline: var(--kima-space-1-5);
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-fg-success);
  background: color-mix(in srgb, var(--kima-color-fg-success) 12%, transparent);
  font-family: var(--metric-mono);
  font-size: var(--kima-font-size-hint);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.metric__toggle {
  grid-area: toggle;
  justify-self: end;
  margin-block-start: calc(-1 * var(--kima-space-1));
  margin-inline-end: calc(-1 * var(--kima-space-1));
}

.metric__chevron {
  display: inline-flex;
  transition: rotate var(--kima-spring-spatial-m3-close);
  rotate: 0deg;
}

.metric__chevron--open {
  rotate: 180deg;
}

/* 明细的裁剪盒横向外扩 8px（负 margin + 同值内衬），给报表按钮的焦点环留位置；
 * 纵向仍是 0 ↔ auto 的高度通道，收起时连内衬一起裁掉，不留空行。 */
.metric__detail {
  margin-inline: calc(-1 * var(--kima-space-2));
  padding-inline: var(--kima-space-2);
  overflow: clip;
}

.metric__detail-inner {
  padding-block-start: var(--kima-space-4);
  opacity: 0;
  /* 内容层单独淡入：显隐块的 opacity 跟高度共用 close 弹簧，30% 帧已接近终点；
   * 趋势条、三项拆分和报表按钮晚 70ms 起跑、150ms 到场，中间帧能看见内容还在到位。
   * 收起时高度在 120ms 内基本归零，内容用同一档时长退场，不会先空出一块。 */
  transition: opacity var(--kima-duration-fast) var(--kima-curve-standard);
}

.metric__detail[data-morph-visible="true"] .metric__detail-inner {
  opacity: 1;
  transition:
    opacity var(--kima-morph-duration-content) var(--kima-curve-standard)
      var(--kima-morph-delay-content);
}

.metric__trend-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--kima-space-2);
  margin-block-end: var(--kima-space-2);
}

.metric__trend-title {
  margin: 0;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-medium);
  line-height: var(--kima-line-height-hint);
}

.metric__peak {
  color: var(--kima-color-on-surface-tertiary);
  font-family: var(--metric-mono);
  font-size: var(--kima-font-size-hint);
  font-variant-numeric: tabular-nums;
  line-height: var(--kima-line-height-hint);
}

.metric__bars {
  display: flex;
  align-items: flex-end;
  gap: var(--kima-space-1);
  block-size: 48px;
  border-block-end: var(--kima-outline-width) solid var(--kima-color-outline-tertiary);
}

.metric__bar {
  flex: 1 1 0;
  min-inline-size: 0;
  min-block-size: 3px;
  block-size: var(--metric-bar);
  border-radius: var(--kima-radius-xs) var(--kima-radius-xs) 2px 2px;
  background: color-mix(in srgb, var(--kima-color-fg-accent) 26%, transparent);
}

.metric__bar:nth-last-child(-n + 4) {
  background: color-mix(in srgb, var(--kima-color-fg-accent) 52%, transparent);
}

.metric__bar:last-child {
  background: var(--kima-color-fg-accent);
}

.metric__split {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--kima-space-2);
  margin: var(--kima-space-3-5) 0 0;
}

.metric__split-item {
  min-inline-size: 0;
  padding: var(--kima-space-2-5) var(--kima-space-3);
  border-radius: var(--kima-radius-lg);
  background: var(--kima-color-layer-1);
}

.metric__split-label {
  display: flex;
  align-items: center;
  gap: var(--kima-space-1-5);
  margin: 0;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  line-height: var(--kima-line-height-hint);
}

.metric__dot {
  flex: none;
  inline-size: 6px;
  block-size: 6px;
  border-radius: var(--kima-radius-full);
  background: var(--kima-color-on-surface-tertiary);
}

.metric__split-item--new .metric__dot {
  background: var(--kima-color-fg-accent);
}

.metric__split-item--churned .metric__dot {
  background: var(--kima-color-error);
}

.metric__split-value {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--kima-space-1-5);
  margin: 2px 0 0;
  color: var(--kima-color-on-surface);
  font-family: var(--metric-mono);
  font-size: var(--kima-font-size-title-small);
  font-variant-numeric: tabular-nums;
  font-weight: var(--kima-font-weight-medium);
  line-height: var(--kima-line-height-compact);
}

.metric__split-share {
  color: var(--kima-color-on-surface-tertiary);
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-regular);
}

.metric__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kima-space-3);
  margin-block-start: var(--kima-space-4);
}

/* 状态行是 aria-live 的即时反馈：换字保持瞬时，不延迟确认；行高固定，
 * 文字变长/变短不会推动右侧按钮。两态之间的数值本身没有变化。 */
.metric__updated {
  min-inline-size: 0;
  color: var(--kima-color-on-surface-tertiary);
  font-size: var(--kima-font-size-hint);
  line-height: var(--kima-line-height-hint);
  font-variant-numeric: tabular-nums;
}

.metric__report {
  flex: none;
}

/* 三列在 360px 级卡片里放不下「数值 + 占比」时，占比统一换到下一行，
 * 不出现有的换行、有的不换行的参差。这里的 display 切换由窗口宽度触发，
 * 不属于展开/收起两态；两态之间三列轨道不变，内容走上面的整体淡入。 */
@media (max-width: 420px) {
  .metric__split-value {
    display: block;
  }

  .metric__split-share {
    display: block;
    margin-block-start: 2px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .metric__chevron,
  .metric__detail-inner {
    transition-duration: 0s !important;
    transition-delay: 0s !important;
  }
}
</style>
