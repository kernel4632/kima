<!--
  Morph 演示：步骤条 简略 ↔ 完整。
  收起态只有一行「第 N 步 / 共 M 步 · 当前步」和一条进度线；
  展开态长出完整四步：编号圆点、名称、连接线，当前步高亮、已完成打勾。
  两个形态共用同一棵节点树，高度由 data-morph-when + data-morph-hidden="block"
  的 block 轴收敛驱动，逐帧连续；步骤切换只改数据，不重建节点。
  两套内容不是同帧交叉淡化：退场先走完、进场再起（opacity 分段交接），
  各自 overflow: clip 在自己的当前高度内显示，展开途中不会把整棵树提前摊到操作区上。
-->
<script setup>
import { computed, ref, useId } from "vue";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { KimaButton, KimaIcon, KimaMorph } from "../../index.js";

const steps = [
  { label: "填写信息", hint: "收货地址与联系方式" },
  { label: "确认订单", hint: "核对商品与金额" },
  { label: "支付", hint: "选择支付方式" },
  { label: "完成", hint: "订单已提交" },
];

// 从第 2 步开始：收起态能同时看到「第 2 步」与已完成的第一步，展开态有勾可选。
const current = ref(1);
const expanded = ref(false);
const panelId = `morph-steps-${useId()}`;

const currentStep = computed(() => steps[current.value]);
const progress = computed(() => `${((current.value + 1) / steps.length) * 100}%`);

function goPrevious() {
  current.value = Math.max(0, current.value - 1);
}

function goNext() {
  current.value = Math.min(steps.length - 1, current.value + 1);
}
</script>

<template>
  <div class="morph-demo morph-demo--steps">
    <kima-morph
      :id="panelId"
      v-model:expanded="expanded"
      label="结账步骤"
      class="steps-demo__morph"
    >
      <div class="steps-demo__head">
        <div class="steps-demo__heading">
          <span class="steps-demo__eyebrow">结账流程</span>
          <span class="steps-demo__mode">{{ expanded ? "完整四步" : "简略进度" }}</span>
        </div>
        <kima-button variant="tonal" data-morph-toggle :aria-controls="panelId">
          {{ expanded ? "收起步骤" : "展开步骤" }}
        </kima-button>
      </div>

      <!-- 收起态：单行读数 + 进度线。显隐通道走 block 轴，高度收敛到 0。 -->
      <div class="steps-demo__compact" data-morph-when="collapsed" data-morph-hidden="block">
        <span class="steps-demo__compact-row">
          <span class="steps-demo__count">第 {{ current + 1 }} 步 / 共 {{ steps.length }} 步</span>
          <span class="steps-demo__dot" aria-hidden="true">·</span>
          <strong class="steps-demo__compact-name">{{ currentStep.label }}</strong>
        </span>
        <span class="steps-demo__track" aria-hidden="true">
          <span class="steps-demo__bar" :style="{ width: progress }"></span>
        </span>
      </div>

      <!-- 完整态：四步节点树。0 ↔ auto 的高度插值由 tokens 的 interpolate-size 接管。 -->
      <div class="steps-demo__full" data-morph-when="expanded" data-morph-hidden="block">
        <ol class="steps-demo__list" aria-label="结账步骤">
          <li
            v-for="(step, index) in steps"
            :key="step.label"
            class="steps-demo__step"
            :class="{
              'is-complete': index < current,
              'is-current': index === current,
            }"
            :aria-current="index === current ? 'step' : undefined"
            :aria-label="`第 ${index + 1} 步：${step.label}${index < current ? '，已完成' : index === current ? '，当前步骤' : ''}`"
          >
            <span class="steps-demo__node">
              <span class="steps-demo__marker" aria-hidden="true">
                <span class="steps-demo__marker-layer steps-demo__marker-number">{{ index + 1 }}</span>
                <span class="steps-demo__marker-layer steps-demo__marker-tick">
                  <kima-icon :icon="Tick02Icon" :size="16" />
                </span>
              </span>
              <span
                v-if="index < steps.length - 1"
                class="steps-demo__connector"
                :class="{ 'is-complete': index < current }"
                aria-hidden="true"
              ></span>
            </span>
            <span class="steps-demo__step-name">
              <span class="steps-demo__step-name-layer">{{ step.label }}</span>
              <span
                class="steps-demo__step-name-layer steps-demo__step-name-layer--strong"
                aria-hidden="true"
              >{{ step.label }}</span>
            </span>
            <span class="steps-demo__step-hint">{{ step.hint }}</span>
          </li>
        </ol>
      </div>
    </kima-morph>

    <div class="steps-demo__controls">
      <kima-button variant="outlined" :disabled="current === 0" @click="goPrevious">上一步</kima-button>
      <kima-button variant="tonal" :disabled="current === steps.length - 1" @click="goNext">下一步</kima-button>
      <span class="steps-demo__readout" role="status" aria-live="polite">
        第 {{ current + 1 }} / {{ steps.length }} 步 · {{ currentStep.label }}
      </span>
    </div>
  </div>
</template>

<style scoped lang="scss">
/* 演示场地：页面内组件用半透明叠层，深色主题自动跟随 tokens。 */
.morph-demo--steps {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-4);
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding: var(--kima-space-5);
  border-radius: var(--kima-radius-card);
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-1);
  font-family: var(--kima-font-family);
}

.steps-demo__morph {
  display: block;
  width: 100%;
  min-width: 0;
  /* 两态布局互换是形变，弹簧取 morph 档：起始比 close 档缓，单帧步长约减半，
   * 过冲也从 2.85% 降到 1.78%（与 media 演示同一颗）。 */
  --kima-morph-spring: var(--kima-spring-spatial-m3-morph);
}

/* 两态内容的交接规则（两块共用）：
 * - overflow: clip 让内容只在自己的当前高度内出现。缺了它，展开时完整态一拿到
 *   data-morph-visible="true" 就恢复 overflow: visible，高度还是 0 时整棵树已经
 *   全部画出来，压在下面的操作区上——那不是淡化，是重叠。
 * - opacity 分段交接：退场 fast + 加速曲线，进场 delay 一个 fast + base + 减速曲线。
 *   任何一帧最多只有一套内容处于半透明，交接点不靠瞬间替换。
 * - 高度 / 内外边距继续走显隐契约的同一颗弹簧，两套通道同一时钟。 */
.steps-demo__morph .steps-demo__compact,
.steps-demo__morph .steps-demo__full {
  overflow: clip;
  transition:
    opacity var(--kima-duration-fast) var(--kima-curve-accelerate),
    width var(--kima-morph-visibility-spring),
    height var(--kima-morph-visibility-spring),
    margin var(--kima-morph-visibility-spring),
    padding var(--kima-morph-visibility-spring),
    translate var(--kima-morph-visibility-spring);
}

.steps-demo__morph .steps-demo__compact[data-morph-visible="true"],
.steps-demo__morph .steps-demo__full[data-morph-visible="true"] {
  transition:
    opacity var(--kima-duration-base) var(--kima-curve-decelerate) var(--kima-duration-fast),
    width var(--kima-morph-visibility-spring),
    height var(--kima-morph-visibility-spring),
    margin var(--kima-morph-visibility-spring),
    padding var(--kima-morph-visibility-spring),
    translate var(--kima-morph-visibility-spring);
}

/* 标题行常驻两态：只有下面的 block 参与高度变化。 */
.steps-demo__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kima-space-3);
  margin-block-end: var(--kima-space-2);
  min-width: 0;
}

.steps-demo__heading {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.steps-demo__eyebrow {
  font-size: var(--kima-font-size-section-headline);
  font-weight: var(--kima-font-weight-semi-bold);
  line-height: var(--kima-line-height-tight);
}

.steps-demo__mode {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  line-height: var(--kima-line-height-normal);
  font-variant-numeric: tabular-nums;
}

/* ---- 收起态 ---- */
.steps-demo__compact {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  min-width: 0;
  padding-block: var(--kima-space-3);
}

.steps-demo__compact-row {
  display: flex;
  align-items: baseline;
  gap: var(--kima-space-2);
  min-width: 0;
  white-space: nowrap;
}

.steps-demo__count {
  flex: none;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-body-small);
  line-height: var(--kima-line-height-compact);
  font-variant-numeric: tabular-nums;
}

.steps-demo__dot {
  flex: none;
  color: var(--kima-color-on-surface-tertiary);
}

.steps-demo__compact-name {
  overflow: hidden;
  color: var(--kima-color-on-surface);
  font-size: var(--kima-font-size-body);
  font-weight: var(--kima-font-weight-semi-bold);
  line-height: var(--kima-line-height-compact);
  text-overflow: ellipsis;
}

.steps-demo__track {
  display: block;
  width: 100%;
  height: 4px;
  overflow: hidden;
  border-radius: var(--kima-radius-full);
  background: var(--kima-color-track);
}

.steps-demo__bar {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--kima-color-accent);
  transition: width var(--kima-spring-spatial-m3-close);
}

/* ---- 完整态 ---- */
.steps-demo__full {
  box-sizing: border-box;
  min-width: 0;
  padding-block: var(--kima-space-4);
}

.steps-demo__list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
}

.steps-demo__step {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  text-align: center;
}

.steps-demo__node {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 32px;
  margin-block-end: var(--kima-space-2);
}

.steps-demo__marker {
  position: relative;
  z-index: 1;
  display: inline-grid;
  place-items: center;
  box-sizing: border-box;
  width: 32px;
  height: 32px;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
  background: var(--kima-color-layer-2);
  box-shadow: inset 0 0 0 1px var(--kima-color-outline-variant);
  font-size: var(--kima-font-size-body-small);
  font-weight: var(--kima-font-weight-medium);
  font-variant-numeric: tabular-nums;
  transition:
    background-color var(--kima-duration-base) var(--kima-ease-spring),
    color var(--kima-duration-base) var(--kima-ease-spring),
    box-shadow var(--kima-duration-base) var(--kima-ease-spring);
}

/* 外扩环单独一层：current 的外阴影与 complete 的内描边 inset 标志不同，
 * 直接写在同一 box-shadow 上时浏览器按离散切换（声明了 transition 也不补间）。
 * 拆成伪元素只淡 opacity，内描边留在 marker 上做同标志插值。 */
.steps-demo__marker::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: 0 0 0 4px var(--kima-color-accent-secondary);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--kima-duration-base) var(--kima-ease-spring);
}

/* 数字与勾选常驻同一格：完成态只切两层的 opacity / scale，不换节点。
 * 换节点没有上一帧，勾选会在状态翻转当帧凭空出现；
 * 两层叠放后，颜色、背景与图标走同一条 180ms 曲线。 */
.steps-demo__marker-layer {
  grid-area: 1 / 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition:
    opacity var(--kima-duration-base) var(--kima-ease-spring),
    scale var(--kima-duration-base) var(--kima-ease-spring);
}

.steps-demo__marker-tick {
  opacity: 0;
  scale: 0.65;
}

.steps-demo__step.is-complete .steps-demo__marker-number {
  opacity: 0;
  scale: 0.65;
}

.steps-demo__step.is-complete .steps-demo__marker-tick {
  opacity: 1;
  scale: 1;
}

/* 连接线从当前圆点右缘接到下一圆点左缘：100% 是单元格宽，两端各让 16px。 */
.steps-demo__connector {
  position: absolute;
  top: 50%;
  left: calc(50% + 16px);
  width: calc(100% - 32px);
  height: 2px;
  border-radius: var(--kima-radius-full);
  background: var(--kima-color-track);
  transform: translateY(-1px);
  transition: background-color var(--kima-duration-base) var(--kima-ease-spring);
}

.steps-demo__connector.is-complete {
  background: color-mix(in srgb, var(--kima-color-success) 58%, transparent);
}

/* 步骤名同一格叠两层：常规层留给读屏，粗体层只做视觉。
 * 字重本身在静态字体上不可插值，所以 current 只切两层 opacity，
 * 完成 / 当前之间是字重与颜色一起的交叉淡化。 */
.steps-demo__step-name {
  display: inline-grid;
  justify-items: center;
  max-width: 100%;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-body-small);
  line-height: var(--kima-line-height-normal);
  transition: color var(--kima-duration-base) var(--kima-ease-spring);
}

.steps-demo__step-name-layer {
  grid-area: 1 / 1;
  font-weight: var(--kima-font-weight-regular);
  transition: opacity var(--kima-duration-base) var(--kima-ease-spring);
}

.steps-demo__step-name-layer--strong {
  font-weight: var(--kima-font-weight-semi-bold);
  opacity: 0;
}

.steps-demo__step-hint {
  max-width: 100%;
  margin-block-start: 2px;
  /* 12px 小字不用 tertiary：浅色主题下对比度不够，退到 variant 档保证可读。 */
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  line-height: var(--kima-line-height-normal);
}

/* 当前步：实色 accent 圆点 + 外扩状态环，名称同色加粗；不只靠颜色，还带 aria-current。 */
.steps-demo__step.is-current .steps-demo__marker {
  color: var(--kima-color-on-primary);
  background: var(--kima-color-accent);
  box-shadow: inset 0 0 0 1px transparent;
}

.steps-demo__step.is-current .steps-demo__marker::after {
  opacity: 1;
}

.steps-demo__step.is-current .steps-demo__step-name {
  color: var(--kima-color-accent);
}

.steps-demo__step.is-current .steps-demo__step-name-layer {
  opacity: 0;
}

.steps-demo__step.is-current .steps-demo__step-name-layer--strong {
  opacity: 1;
}

/* 已完成：柔和 success 底 + 勾选图标，连接线同步换成 success。 */
.steps-demo__step.is-complete .steps-demo__marker {
  color: var(--kima-color-success);
  background: color-mix(in srgb, var(--kima-color-success) 16%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--kima-color-success) 32%, transparent);
}

.steps-demo__step.is-complete .steps-demo__step-name {
  color: var(--kima-color-on-surface);
}

/* ---- 操作区 ---- */
.steps-demo__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kima-space-2);
  min-width: 0;
}

.steps-demo__readout {
  margin-inline-start: auto;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-small);
  line-height: var(--kima-line-height-normal);
  font-variant-numeric: tabular-nums;
}

/* 窄场地：四列还排得下，但注释行会挤成两行；直接省略，保高度稳定。 */
@media (max-width: 559px) {
  .morph-demo--steps {
    padding: var(--kima-space-4);
  }

  .steps-demo__step-hint {
    display: none;
  }
}
</style>
