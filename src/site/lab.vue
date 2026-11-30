<!-- 首页：全部组件按六分类平铺（m3e-canvas 分类序），侧栏锚点导航。
     顶栏右侧是深浅主题切换（三态：跟随系统 / 浅色 / 深色）。 -->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import BaseExamples from './base-examples.vue';
import { KimaBadge, KimaButton, KimaIcon } from '../index.js';
import { Moon02Icon, Sun03Icon, ComputerIcon } from '@hugeicons/core-free-icons';
import { SECTION_ORDER } from './groups.js';

/* 主题切换：写 documentElement 的 color-scheme（light-dark() 全库自动跟随）。
 * 三态循环：跟随系统（默认）→ 浅 → 深 → 跟随系统。 */
const themeMode = ref('auto'); // auto | light | dark
function cycleTheme() {
  themeMode.value = { auto: 'light', light: 'dark', dark: 'auto' }[themeMode.value];
  document.documentElement.style.colorScheme = themeMode.value === 'auto' ? '' : themeMode.value;
}
const themeMeta = {
  auto: { label: '跟随系统', icon: ComputerIcon },
  light: { label: '浅色主题', icon: Sun03Icon },
  dark: { label: '深色主题', icon: Moon02Icon },
};

/* 滚动监听：当前可视分类高亮。 */
const activeSection = ref('actions');
const bodyRoot = ref(null);
let sectionObserver = null;

function scrollTo(id) {
  document.getElementById(`section-${id}`)?.scrollIntoView({ behavior: 'smooth' });
}

onMounted(async () => {
  await nextTick();
  if (typeof IntersectionObserver === 'undefined' || !bodyRoot.value) return;
  sectionObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) activeSection.value = entry.target.id.replace('section-', '');
    }
  }, { rootMargin: '-30% 0px -60% 0px' });
  bodyRoot.value.querySelectorAll('[id^="section-"]').forEach((el) => sectionObserver.observe(el));
});
onBeforeUnmount(() => sectionObserver?.disconnect());
</script>

<template>
  <!-- drawer-wrapper：kima-drawer 的背景缩放锚点（同 vaul data-vaul-drawer-wrapper）。 -->
  <div class="kima-lab" drawer-wrapper>
    <header class="kima-lab__top">
      <div class="kima-lab__brand">
        <span class="kima-lab__title">KIMA</span>
        <kima-badge value="LAB" variant="primary" />
        <span class="kima-lab__hint">全部组件平铺，随便点</span>
      </div>
      <kima-button variant="standard" icon-only :label="themeMeta[themeMode].label" @click="cycleTheme">
        <kima-icon :icon="themeMeta[themeMode].icon" :size="20" />
      </kima-button>
    </header>

    <div class="kima-lab__layout">
      <nav class="kima-lab__nav" aria-label="组件分类">
        <kima-button
          v-for="section in SECTION_ORDER"
          :key="section.id"
          variant="text"
          :class="{ 'kima-lab__nav-item--active': section.id === activeSection }"
          :aria-current="section.id === activeSection ? 'true' : undefined"
          @click="scrollTo(section.id)"
        >
          {{ section.label }} {{ section.en }}
        </kima-button>
      </nav>

      <main class="kima-lab__body" ref="bodyRoot">
        <BaseExamples component="*" />
      </main>
    </div>
  </div>
</template>

<style scoped lang="scss">
.kima-lab {
  min-height: 100vh;
  color: var(--kima-color-on-surface);
  background: var(--kima-color-surface);
}

.kima-lab__top {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--kima-space-3);
  padding: var(--kima-space-3) var(--kima-space-6);
  background: color-mix(in srgb, var(--kima-color-surface) 88%, transparent);
  backdrop-filter: blur(8px);
}

.kima-lab__brand {
  display: flex;
  align-items: center;
  gap: var(--kima-space-2);
}

.kima-lab__title {
  font-size: var(--kima-font-size-title-medium);
  font-weight: var(--kima-font-weight-bold);
}

.kima-lab__hint {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-medium);
}

.kima-lab__layout {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: var(--kima-space-8);
  max-width: 1480px;
  margin: 0 auto;
  padding: var(--kima-space-6) var(--kima-space-6) var(--kima-space-16);
}

.kima-lab__nav {
  position: sticky;
  top: 96px;
  align-self: start;
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-1);
  max-height: calc(100dvh - 120px);
  overflow-y: auto;
}

.kima-lab__nav :deep(.kima-button) {
  justify-content: flex-start;
  min-height: 44px;
  padding-inline: var(--kima-space-3);
  text-align: start;
}

.kima-lab__nav :deep(.kima-button__label) {
  white-space: normal;
  font-size: var(--kima-font-size-label-medium);
}

.kima-lab__nav :deep(.kima-lab__nav-item--active) {
  background: var(--kima-color-accent-secondary);
  color: var(--kima-color-on-accent-secondary);
}

.kima-lab__body {
  min-width: 0;
  max-width: 1280px;
}

/* 平铺模式下每个演示要能认出是谁：KimaTypography 自带尺寸/颜色 token，
 * 只负责排版间距。header 在 KimaCard 的 body 插槽里，用后代选择器命中。 */
.kima-lab__body :deep(.kima-gallery__demo header) {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-1);
  align-self: stretch;
}

/* 平铺模式把分组标题（KimaTypography）显出来，组标题上方让开一档（24px），
 * 与上一组的末卡拉开呼吸感；下方靠 section gap 16 承担。 */
.kima-lab__body :deep(.kima-gallery__section > .kima-typography) {
  display: block;
  margin: var(--kima-space-6) 0 0;
}

.kima-lab__body :deep(.kima-gallery__section:first-child > .kima-typography) {
  margin-top: 0;
}

/* 单列一排排：demo 卡片占满行宽。 */
.kima-lab__body :deep(.kima-gallery__main),
.kima-lab__body :deep(.kima-gallery__section) {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-4);
}

.kima-lab__body :deep(.kima-gallery__section .kima-gallery__demo) {
  align-items: stretch;
  text-align: start;
  width: 100%;
}

@media (max-width: 1000px) {
  .kima-lab__layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .kima-lab__nav {
    position: static;
    flex-direction: row;
    flex-wrap: wrap;
    max-height: none;
    overflow-x: auto;
  }
}
</style>
