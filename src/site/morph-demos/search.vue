<!--
搜索框 ↔ 筛选面板：同一棵节点树、同一个 <input>，两态差异只写在下面的 scoped CSS 里。
  收起：左侧放大镜 + 输入框 + 右侧「筛选」钮，一条单行搜索框（宽 min(360px, 100%)）。
  展开：输入框占满整行，右侧按钮按 inline 显隐通道折到 0 宽；筛选区从 0 高长出来。
输入框宽度不是换节点换出来的：面板宽度与「筛选」钮的让位共用一条弹簧，
每一帧都由浏览器排版算出；输入框节点全程不重建，焦点 / 光标 / 选区原地保留。
-->
<script setup>
import { computed, ref, useId } from "vue";
import { ChevronUpIcon, FilterIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { KimaIcon, KimaMorph } from "../../index.js";

const expanded = ref(false);
const query = ref("");
const input = ref(null);
const filtersId = useId();

/* 三组 chip 全部多选：点一下选中、再点一下取消，互不牵连。
 * 组名 / 选项只影响展示与 aria，原语不知道筛选语义。 */
const groups = [
  {
    key: "type",
    label: "类型",
    options: [
      { value: "component", label: "组件" },
      { value: "document", label: "文档" },
      { value: "example", label: "示例" },
    ],
  },
  {
    key: "status",
    label: "状态",
    options: [
      { value: "published", label: "已发布" },
      { value: "draft", label: "草稿" },
      { value: "archived", label: "归档" },
    ],
  },
  {
    key: "time",
    label: "时间",
    options: [
      { value: "week", label: "近 7 天" },
      { value: "month", label: "近 30 天" },
      { value: "year", label: "今年" },
    ],
  },
];

const selected = ref({ type: [], status: [], time: [] });
const selectedCount = computed(() =>
  Object.values(selected.value).reduce((total, values) => total + values.length, 0),
);

function isSelected(group, value) {
  return selected.value[group].includes(value);
}

function toggleFilter(group, value) {
  const values = selected.value[group];
  const next = values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
  selected.value = { ...selected.value, [group]: next };
}

function clearFilters() {
  selected.value = { type: [], status: [], time: [] };
}

/* 切换布局只改样式，输入框节点不重建。点击切换钮时把焦点和选区送回输入框，
 * 展开后可以直接接着打字；收起时也不会把焦点留在即将 inert 的筛选区里。 */
function focusSearch() {
  const field = input.value;
  if (!field) return;
  const start = field.selectionStart;
  const end = field.selectionEnd;
  const direction = field.selectionDirection;
  field.focus({ preventScroll: true });
  if (start !== null && end !== null) {
    field.setSelectionRange(start, end, direction || "none");
  }
}
</script>

<template>
  <div class="morph-demo morph-demo--search">
    <KimaMorph
      v-model:expanded="expanded"
      label="搜索与筛选"
      class="morph-demo__morph"
    >
      <div class="morph-demo__search">
        <div class="morph-demo__row">
          <span class="morph-demo__glyph" aria-hidden="true">
            <KimaIcon :icon="Search01Icon" :size="18" />
          </span>

          <input
            ref="input"
            v-model="query"
            type="search"
            class="morph-demo__input"
            placeholder="搜索组件、文档或示例"
            aria-label="搜索"
            autocomplete="off"
            spellcheck="false"
          />

          <button
            type="button"
            class="morph-demo__filter-trigger"
            :class="{ 'morph-demo__filter-trigger--active': selectedCount > 0 }"
            data-morph-toggle
            data-morph-when="collapsed"
            data-morph-hidden="inline"
            :aria-controls="filtersId"
            @click="focusSearch"
          >
            <KimaIcon :icon="FilterIcon" :size="15" />
            <span>筛选</span>
            <span
              class="morph-demo__filter-count"
              :class="{ 'morph-demo__filter-count--active': selectedCount > 0 }"
              :aria-hidden="selectedCount > 0 ? undefined : 'true'"
            >{{ selectedCount || '' }}</span>
          </button>
        </div>

        <div
          :id="filtersId"
          class="morph-demo__filters"
          data-morph-when="expanded"
          data-morph-hidden="block"
          role="group"
          aria-label="筛选条件"
        >
          <div class="morph-demo__filters-inner">
            <div class="morph-demo__filters-head">
              <span class="morph-demo__filters-title">筛选</span>
              <span class="morph-demo__filters-count">
                {{ selectedCount ? `已选 ${selectedCount} 项` : '尚未选择条件' }}
              </span>
              <span class="morph-demo__filters-spacer"></span>
              <button
                type="button"
                class="morph-demo__clear"
                :disabled="selectedCount === 0"
                @click="clearFilters"
              >清除全部</button>
              <button
                type="button"
                class="morph-demo__collapse"
                data-morph-toggle
                :aria-controls="filtersId"
                @click="focusSearch"
              >
                <span>收起</span>
                <KimaIcon :icon="ChevronUpIcon" :size="15" />
              </button>
            </div>

            <div
              v-for="group in groups"
              :key="group.key"
              class="morph-demo__group"
            >
              <span class="morph-demo__group-label">{{ group.label }}</span>
              <div class="morph-demo__chips" role="group" :aria-label="group.label">
                <button
                  v-for="option in group.options"
                  :key="option.value"
                  type="button"
                  class="morph-demo__chip"
                  :class="{ 'morph-demo__chip--active': isSelected(group.key, option.value) }"
                  :aria-pressed="isSelected(group.key, option.value)"
                  @click="toggleFilter(group.key, option.value)"
                >{{ option.label }}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </KimaMorph>
  </div>
</template>

<style scoped lang="scss">
/* 演示件自带排版基线：放进任何宿主页都不靠页面级 reset。 */
.morph-demo--search,
.morph-demo--search *,
.morph-demo--search *::before,
.morph-demo--search *::after {
  box-sizing: border-box;
}

.morph-demo--search {
  /* 三通道同读官方搜索 morph 弹簧（k241 r0.77 = _searchMorphSpring）：
   * 面板宽度、「筛选」钮让位、筛选区高度和高度补间都从这一个变量取时钟。
   * 不写的话原语回退到通用 close 弹簧，展开时起速更陡、过冲更大。 */
  --kima-morph-spring: var(--kima-spring-spatial-m3-morph);

  display: block;
  inline-size: 100%;
  min-inline-size: 0;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-chrome);
  font-weight: var(--kima-font-weight-regular);
  line-height: var(--kima-line-height-normal);
  -webkit-font-smoothing: antialiased;
}

/* 外壳：收起态是搜索框，展开态是面板。宽度、圆角与「筛选」钮让位同钟同轨。
 * 用 min() 兜住窄容器：父容器比 360px 窄时按父容器宽度排，不溢出。 */
.morph-demo__search {
  display: block;
  inline-size: min(360px, 100%);
  padding: var(--kima-space-2);
  border: var(--kima-outline-width) solid var(--kima-color-input-border);
  /* 收起态是药丸，但不用 999px 饱和值：999 ↔ 16 的插值全程贴顶、尾部突然跌落
   * （观感即「弹一下」）。半高 20px 视觉同为完整药丸，插值全程可用。 */
  border-radius: 20px;
  background: var(--kima-color-input-bg);
  transition:
    inline-size var(--kima-morph-spring, var(--kima-spring-spatial-m3-close)),
    border-radius var(--kima-morph-spring, var(--kima-spring-spatial-m3-close)),
    border-color var(--kima-duration-effects) var(--kima-curve-standard);
}

.morph-demo__morph[data-morph-expanded="true"] .morph-demo__search {
  inline-size: 100%;
  border-radius: var(--kima-radius-panel);
}

/* 字段类只换描边档（官方 input-border-focus），不在输入框上再加一圈边框。 */
.morph-demo__search:has(.morph-demo__input:focus) {
  border-color: var(--kima-color-input-border-focus);
}

.morph-demo__search:has(.morph-demo__input:focus-visible) {
  outline: var(--kima-focus-ring-width) solid var(--kima-color-focus-ring);
  outline-offset: var(--kima-focus-ring-offset);
}

.morph-demo__row {
  display: flex;
  align-items: center;
  min-inline-size: 0;
}

.morph-demo__glyph {
  display: grid;
  flex: none;
  inline-size: 20px;
  block-size: 20px;
  margin-inline-end: var(--kima-space-2-5);
  color: var(--kima-color-on-surface-variant);
  place-items: center;
}

.morph-demo__input {
  flex: 1 1 auto;
  min-inline-size: 0;
  block-size: 32px;
  padding: 0;
  border: 0;
  outline: 0;
  color: var(--kima-color-on-surface);
  background: transparent;
  font: inherit;
  font-size: var(--kima-font-size-chrome);
  line-height: var(--kima-line-height-normal);
  caret-color: var(--kima-color-accent);
  appearance: none;
}

.morph-demo__input::placeholder {
  color: var(--kima-color-on-surface-tertiary);
}

.morph-demo__input::-webkit-search-decoration,
.morph-demo__input::-webkit-search-cancel-button {
  appearance: none;
}

/* 收起态的右侧触发钮。显隐契约会把宽度 / 内边距 / 外边距收到 0，
 * 输入框因此持续吃回这几十像素——宽度变化不是换态那一帧跳出来的。 */
.morph-demo__filter-trigger {
  /* 内容盒：收起时 width 走 max-content → 0、padding 同时归零。
   * border-box 下 max-content 会先按内容宽解析，padding 再单独补间一次，
   * 按钮外框就会比共用弹簧快一拍；content-box 让两者相加后严格落在同一条曲线上。 */
  box-sizing: content-box;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--kima-space-1);
  block-size: 32px;
  margin-inline-start: var(--kima-space-2);
  padding: 0 var(--kima-space-2-5);
  border: 0;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-2);
  font: inherit;
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-medium);
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  /* 颜色走皮肤档；宽度 / 内边距 / 外边距 / 透明度必须继续走显隐契约的弹簧，
   * 否则这里声明 transition 会把契约的列表整个替换掉，按钮一帧缩没、输入框一帧跳宽。 */
  transition:
    color var(--kima-duration-effects) var(--kima-curve-standard),
    background-color var(--kima-duration-effects) var(--kima-curve-standard),
    opacity var(--kima-morph-visibility-spring),
    width var(--kima-morph-visibility-spring),
    margin var(--kima-morph-visibility-spring),
    padding var(--kima-morph-visibility-spring);
}

/* 显隐契约的 inline 基础规则把 display 写成 inline-block；
 * 这里有图标 + 文字 + 计数，需要 flex 对齐，用更高优先级守住。 */
.morph-demo [data-kima-morph] .morph-demo__filter-trigger {
  display: inline-flex;
}

.morph-demo__filter-trigger:hover {
  background: var(--kima-color-layer-3);
}

.morph-demo__filter-trigger:active {
  background: var(--kima-color-wash-selected);
}

.morph-demo__filter-trigger--active {
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-accent-secondary);
}

.morph-demo__filter-trigger--active:hover {
  background: var(--kima-color-accent-secondary-hover);
}

.morph-demo__filter-trigger--active:active {
  background: var(--kima-color-accent-secondary-active);
}

/* 计数徽标常驻 DOM：出现 / 消失只补宽度、外边距、透明度与缩放，不插节点。
 * 不能靠 v-if：新插入的节点没有上一帧样式，宽度 0 → 18 不会起过渡。
 * 负 margin 把 flex gap 抵掉，收起时连那 4px 也不占。 */
.morph-demo__filter-count {
  display: inline-grid;
  inline-size: 0;
  block-size: 18px;
  padding-inline: 0;
  margin-inline-start: calc(-1 * var(--kima-space-1));
  overflow: clip;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-popup);
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-semi-bold);
  line-height: 1;
  opacity: 0;
  scale: 0.6;
  place-items: center;
  transition:
    inline-size var(--kima-morph-visibility-spring),
    margin-inline-start var(--kima-morph-visibility-spring),
    padding-inline var(--kima-duration-effects) var(--kima-curve-standard),
    opacity var(--kima-duration-base) var(--kima-ease-spring),
    scale var(--kima-duration-base) var(--kima-ease-spring);
}

.morph-demo__filter-count--active {
  inline-size: 18px;
  padding-inline: var(--kima-space-1);
  margin-inline-start: 0;
  opacity: 1;
  scale: 1;
}

/* 筛选区：显隐通道（block）收高度；--kima-morph-hide-shift 让内容从下方 6px 滑回原位。
 * 内衬与分隔线放在子节点里，收起时随高度一起裁掉，不留空白。 */
.morph-demo__filters {
  --kima-morph-hide-shift: 6px;
  margin-block-start: var(--kima-space-2);
}

.morph-demo__filters-inner {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-2);
  padding-block: var(--kima-space-2) var(--kima-space-1);
  border-block-start: var(--kima-outline-width) solid var(--kima-color-outline-tertiary);
}

.morph-demo__filters-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kima-space-1) var(--kima-space-2);
  min-block-size: 28px;
}

.morph-demo__filters-title {
  color: var(--kima-color-on-surface);
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-semi-bold);
}

.morph-demo__filters-count {
  color: var(--kima-color-on-surface-tertiary);
  font-size: var(--kima-font-size-hint);
}

.morph-demo__filters-spacer {
  flex: 1 1 auto;
}

.morph-demo__clear,
.morph-demo__collapse {
  display: inline-flex;
  align-items: center;
  gap: var(--kima-space-1);
  min-block-size: 28px;
  padding: 0 var(--kima-space-2);
  border: 0;
  border-radius: var(--kima-radius-full);
  font: inherit;
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-medium);
  line-height: 1;
  cursor: pointer;
  transition:
    color var(--kima-duration-effects) var(--kima-curve-standard),
    background-color var(--kima-duration-effects) var(--kima-curve-standard),
    opacity var(--kima-duration-effects) var(--kima-curve-standard);
}

.morph-demo__clear {
  color: var(--kima-color-fg-accent);
  background: transparent;
}

.morph-demo__clear:hover:not(:disabled) {
  background: var(--kima-color-layer-1);
}

.morph-demo__clear:disabled {
  color: var(--kima-color-on-surface-tertiary);
  opacity: var(--kima-opacity-disabled);
  cursor: default;
}

.morph-demo__collapse {
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-2);
}

.morph-demo__collapse:hover {
  background: var(--kima-color-layer-3);
}

.morph-demo__group {
  display: flex;
  align-items: flex-start;
  gap: var(--kima-space-2);
  min-inline-size: 0;
}

.morph-demo__group-label {
  flex: none;
  min-inline-size: 28px;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  line-height: 28px;
}

.morph-demo__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--kima-space-1-5);
  min-inline-size: 0;
}

.morph-demo__chip {
  min-block-size: 28px;
  padding: 0 var(--kima-space-2-5);
  border: var(--kima-outline-width) solid var(--kima-color-outline);
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
  background: transparent;
  font: inherit;
  font-size: var(--kima-font-size-hint);
  font-weight: var(--kima-font-weight-medium);
  line-height: 1;
  cursor: pointer;
  transition:
    color var(--kima-duration-effects) var(--kima-curve-standard),
    background-color var(--kima-duration-effects) var(--kima-curve-standard),
    border-color var(--kima-duration-effects) var(--kima-curve-standard),
    transform var(--kima-press-release, 240ms) var(--kima-ease-spring);
}

.morph-demo__chip:hover {
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-1);
}

.morph-demo__chip:active {
  transform: scale(0.97);
  transition: transform 60ms var(--kima-curve-accelerate);
}

.morph-demo__chip--active {
  border-color: transparent;
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-accent-secondary);
}

.morph-demo__chip--active:hover {
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-accent-secondary-hover);
}

.morph-demo__chip--active:active {
  background: var(--kima-color-accent-secondary-active);
}

.morph-demo__filter-trigger:focus-visible,
.morph-demo__clear:focus-visible,
.morph-demo__collapse:focus-visible,
.morph-demo__chip:focus-visible {
  outline: var(--kima-focus-ring-width) solid var(--kima-color-focus-ring);
  outline-offset: var(--kima-focus-ring-offset);
}

/* 演示件自己的宽度 / 圆角 / 按钮过渡不在 kima- 前缀的全局减动效规则里，
 * 这里单独归零；显隐通道与高度补间由原语和 tokens 契约负责。 */
@media (prefers-reduced-motion: reduce) {
  .morph-demo--search,
  .morph-demo--search * {
    transition-duration: 0s !important;
    transition-delay: 0s !important;
  }
}
</style>
