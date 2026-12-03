<!--
形变演示：侧边导航「图标态 ↔ 图标 + 标签态」。
宽度是唯一的显式端点通道：导航外壳 64px ↔ 200px，和标签淡入共用同一颗弹簧
（同一条时长 + 曲线）；高度不写死，由导航项与列表间距自然撑起。
标签走 data-morph-when="expanded" + data-morph-hidden="fade"：只淡入淡出，
不参与宽度分配——宽度通道是主角，标签只负责在变宽的过程中露出来。
弹簧取库内非过冲的 ease-spring（400ms）：宽度会推动右侧面板，
过冲会让已完全显影的标签和面板文字一起回摆，收尾变成一段无信息量的拖尾。
-->
<script setup>
import { computed, ref, useId } from "vue";
import {
  ChevronRightIcon,
  Folder01Icon,
  Home01Icon,
  Mail01Icon,
  MoreHorizontalIcon,
  Settings01Icon,
} from "@hugeicons/core-free-icons";
import { KimaIcon, KimaMorph } from "../../index.js";
import { presenceTransition } from "../../utils/motion.js";

const items = [
  { id: "home", label: "首页", icon: Home01Icon },
  { id: "messages", label: "消息", icon: Mail01Icon },
  { id: "files", label: "文件", icon: Folder01Icon },
  { id: "settings", label: "设置", icon: Settings01Icon },
  { id: "more", label: "更多", icon: MoreHorizontalIcon },
];

const expanded = ref(false);
const active = ref("home");
const navId = `morph-demo-nav-${useId()}`;

const activeItem = computed(() => items.find((item) => item.id === active.value) ?? items[0]);
</script>

<template>
  <div class="morph-demo morph-demo--nav">
    <KimaMorph
      v-model:expanded="expanded"
      class="morph-demo__rail"
      label="侧边导航演示"
    >
      <nav :id="navId" class="morph-demo__nav" aria-label="主导航" data-morph-part="rail">
        <ul class="morph-demo__list">
          <li v-for="item in items" :key="item.id">
            <button
              type="button"
              class="morph-demo__item"
              :class="{ 'morph-demo__item--active': active === item.id }"
              :aria-current="active === item.id ? 'page' : undefined"
              :aria-label="item.label"
              @click="active = item.id"
            >
              <span class="morph-demo__icon" aria-hidden="true">
                <KimaIcon :icon="item.icon" :size="20" />
              </span>
              <span
                class="morph-demo__label"
                data-morph-when="expanded"
                data-morph-hidden="fade"
              >{{ item.label }}</span>
            </button>
          </li>
        </ul>

        <div class="morph-demo__foot">
          <button
            type="button"
            class="morph-demo__item morph-demo__toggle"
            data-morph-toggle
            :aria-label="expanded ? '收起导航栏' : '展开导航栏'"
            :aria-controls="navId"
          >
            <span class="morph-demo__icon" aria-hidden="true">
              <KimaIcon class="morph-demo__chevron" :icon="ChevronRightIcon" :size="20" />
            </span>
            <span
              class="morph-demo__label"
              data-morph-when="expanded"
              data-morph-hidden="fade"
            >收起</span>
          </button>
        </div>
      </nav>
    </KimaMorph>

    <section class="morph-demo__view" aria-live="polite">
      <span class="morph-demo__eyebrow">当前页面</span>
      <h3 class="morph-demo__title">
        <Transition name="morph-title" v-bind="presenceTransition">
          <span :key="activeItem.id" class="morph-demo__title-text">{{ activeItem.label }}</span>
        </Transition>
      </h3>
      <p class="morph-demo__copy">
        点击导航项切换当前页；底部按钮把图标栏展开成完整标签。
        宽度与标签淡入由同一颗弹簧驱动，逐帧连续。
      </p>
      <p class="morph-demo__status">
        <span class="morph-demo__dot" aria-hidden="true"></span>
        <span>{{ expanded ? "标签态 · 图标 + 文字" : "图标态 · 仅图标" }}</span>
      </p>
    </section>
  </div>
</template>

<style scoped lang="scss">
.morph-demo--nav {
  /* 两态宽度端点：演示件的主角通道。高度不设限，内容撑多少就是多少。 */
  --morph-nav-rail-collapsed: 64px;
  --morph-nav-rail-expanded: 200px;
  /* 全演示共用一颗时钟：宽度、标签淡入、箭头转向都读这一条。
   * 原语显隐契约本身优先读 --kima-morph-spring，标签不用再重复声明。
   * 取非过冲的 ease-spring：容器宽度会推动右侧面板，2.85% 行程
   * （约 3.9px）的弹回会让标签显影后又横移，收尾变成一段拖尾。 */
  --kima-morph-spring: var(--kima-duration-spring) var(--kima-spring-snappy);

  display: flex;
  align-items: flex-start;
  gap: var(--kima-space-6);
  box-sizing: border-box;
  padding: var(--kima-space-6);
  border-radius: var(--kima-radius-panel);
  background: var(--kima-color-layer-1);
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
}

/* 形变外壳：宽度通道挂在这里。KimaMorph 根默认块级 100%，这里用双类压过它。 */
.morph-demo--nav .morph-demo__rail {
  flex: none;
  box-sizing: border-box;
  width: var(--morph-nav-rail-collapsed);
  border-radius: var(--kima-radius-island);
  background: var(--kima-color-layer-2);
  box-shadow: var(--kima-shadow-raised);
  transition: width var(--kima-morph-spring);
}

.morph-demo--nav .morph-demo__rail[data-morph-expanded="true"] {
  width: var(--morph-nav-rail-expanded);
}

.morph-demo__nav {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding: var(--kima-space-2-5);
}

.morph-demo__list {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

.morph-demo__list > li {
  margin: 0;
  padding: 0;
}

/* 导航行：44 高触摸靶。收起态 64 - 10×2 内衬 = 44，图标 20 + 12×2 正好居中。 */
.morph-demo__item {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  min-height: 44px;
  padding: 0 var(--kima-space-3);
  border: 0;
  border-radius: var(--kima-radius-lg);
  background: transparent;
  color: var(--kima-color-on-surface-variant);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-chrome);
  font-weight: var(--kima-font-weight-medium);
  line-height: var(--kima-line-height-tight);
  text-align: start;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color var(--kima-duration-effects) var(--kima-curve-standard),
    color var(--kima-duration-effects) var(--kima-curve-standard);
}

.morph-demo__item:hover {
  background: var(--kima-color-layer-1);
  color: var(--kima-color-on-surface);
}

.morph-demo__item:active {
  background: var(--kima-color-layer-3);
}

.morph-demo__item:focus-visible {
  outline: var(--kima-focus-ring-width) solid var(--kima-color-focus-ring);
  outline-offset: var(--kima-focus-ring-offset);
}

/* 选中态：accent-secondary 梯子（与库内 nav-item 同一套用色）。 */
.morph-demo__item--active,
.morph-demo__item--active:hover,
.morph-demo__item--active:active {
  background: var(--kima-color-accent-secondary);
  color: var(--kima-color-on-accent-secondary);
}

.morph-demo__item--active:hover {
  background: var(--kima-color-accent-secondary-hover);
}

.morph-demo__item--active:active {
  background: var(--kima-color-accent-secondary-active);
}

.morph-demo__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 20px;
  height: 20px;
}

/* 标签：宽度由行内剩余空间分配，不反向撑宽外壳。
 * data-morph-hidden="fade" 只动 opacity；收起时 flex 收缩到 0 并被裁掉。
 * 但透明度不能和宽度跑同一颗弹簧：宽度在前 30% 就收得只剩一条缝，
 * 字还接近全不透明，会在收起途中露出被裁掉一半的字形。
 * 所以透明度提前收尾（收起 fast + decelerate 前段掉得快；展开等宽度张开后再淡入），
 * 宽度/位移继续走 --kima-morph-spring。
 * 选择器带上演示根类：token 契约是 0,2,0，这里必须稳定压过它，不能靠样式顺序。 */
.morph-demo--nav .morph-demo__label {
  flex: 1 1 auto;
  min-width: 0;
  margin-inline-start: 0;
  overflow: clip;
  white-space: nowrap;
  text-overflow: clip;
  transition:
    opacity var(--kima-duration-fast) var(--kima-curve-decelerate),
    width var(--kima-morph-visibility-spring),
    height var(--kima-morph-visibility-spring),
    margin var(--kima-morph-visibility-spring),
    padding var(--kima-morph-visibility-spring),
    translate var(--kima-morph-visibility-spring);
}

.morph-demo--nav .morph-demo__label[data-morph-visible="true"] {
  transition:
    opacity var(--kima-duration-base) var(--kima-curve-decelerate) var(--kima-duration-fast),
    width var(--kima-morph-visibility-spring),
    height var(--kima-morph-visibility-spring),
    margin var(--kima-morph-visibility-spring),
    padding var(--kima-morph-visibility-spring),
    translate var(--kima-morph-visibility-spring);
}

/* 展开态给图标与文字之间让出间距；收起时归零，不占 64px 的任何宽度。 */
.morph-demo--nav .morph-demo__rail[data-morph-expanded="true"] .morph-demo__label {
  margin-inline-start: var(--kima-space-2-5);
}

.morph-demo__foot {
  margin-block-start: var(--kima-space-2);
  padding-block-start: var(--kima-space-2);
  border-block-start: 1px solid var(--kima-color-outline-tertiary);
}

/* 切换钮的方向指示：收起时朝右（展开），展开时转 180° 朝左（收起）。 */
.morph-demo__chevron {
  transform-origin: center;
  transition: transform var(--kima-morph-spring);
}

.morph-demo--nav .morph-demo__rail[data-morph-expanded="true"] .morph-demo__chevron {
  transform: rotate(180deg);
}

/* 右侧预览：让“当前页”和“宽度态”可见，同时给宽度变化一个参照物。 */
.morph-demo__view {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--kima-space-2);
  min-width: 0;
  padding-block: var(--kima-space-2);
}

.morph-demo__eyebrow {
  color: var(--kima-color-on-surface-tertiary);
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-medium);
  letter-spacing: var(--kima-letter-spacing-wide);
  text-transform: uppercase;
}

.morph-demo__title {
  position: relative;
  margin: 0;
  font-size: var(--kima-font-size-title-medium);
  font-weight: var(--kima-font-weight-semi-bold);
  line-height: var(--kima-line-height-tight);
  letter-spacing: var(--kima-letter-spacing-tight);
}

/* 当前页标题是点导航项后换的内容：新标题占位、旧标题脱流交叉淡出，
 * 不在排版里叠出第二行。退场的一侧还会被 presenceTransition 挂上 inert/aria-hidden。 */
.morph-demo__title-text {
  display: block;
  white-space: nowrap;
}

.morph-title-enter-active,
.morph-title-leave-active {
  transition: opacity var(--kima-duration-fast) var(--kima-curve-standard);
}

.morph-title-enter-from,
.morph-title-leave-to {
  opacity: 0;
}

.morph-title-leave-active {
  position: absolute;
  inset-block-start: 0;
  inset-inline-start: 0;
  pointer-events: none;
}

.morph-demo__copy {
  max-width: 34ch;
  margin: 0;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-body-small);
  line-height: var(--kima-line-height-normal);
}

.morph-demo__status {
  display: inline-flex;
  align-items: center;
  gap: var(--kima-space-2);
  margin: var(--kima-space-2) 0 0;
  padding: var(--kima-space-1) var(--kima-space-2-5);
  border-radius: var(--kima-radius-full);
  background: var(--kima-color-layer-2);
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  line-height: var(--kima-line-height-hint);
}

.morph-demo__dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: var(--kima-radius-full);
  background: var(--kima-color-accent);
}

@media (prefers-reduced-motion: reduce) {
  .morph-demo--nav .morph-demo__rail,
  .morph-demo__chevron,
  .morph-title-enter-active,
  .morph-title-leave-active {
    transition-duration: 0s !important;
  }
}
</style>
