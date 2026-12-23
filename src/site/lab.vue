<!-- 首页：全部组件按六分类平铺，侧栏锚点导航，顶部三态亮暗切换（跟随系统 / 浅色 / 深色）。
     组件卡、示例和属性表都从组件目录自动生成。 -->
<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { catalog, groups } from "./catalog.ts";
import { applyThemeMode, type ThemeMode } from "./theme-transition.ts";
import { applyKimaTheme } from "../utils/theme.ts";

import KimaChoice from "../components/choice.ce.vue";
import KimaIcon from "../components/icon.ce.vue";
import KimaButton from "../components/button.ce.vue";
import KimaHint from "../components/hint.ce.vue";
import GlobalControls from "./global-controls.vue";

const themeMode = ref<ThemeMode>("auto");
function setMode(next: ThemeMode) {
  themeMode.value = next;
  /* 整页交叉淡入（View Transition）：切模式重算根变量是瞬时的，包一层让浏览器
   * 对旧/新两帧做交叉淡化；不支持的浏览器直接切。 */
  const run = () => {
    applyThemeMode(next);
    /* 统一计算：模式变了根上纯 hex 重算一次。 */
    applyKimaTheme();
  };
  if (document.startViewTransition) document.startViewTransition(run);
  else run();
}

/* lab variant 双向绑定：v-model 类组件（滑杆等）在演示行里也能改值。 */
const variantValues = reactive<Record<string, unknown>>({});
const variantKey = (slug: string, name: string) => `${slug}::${name}`;
function variantModel(item: any, variant: any) {
  const key = variantKey(item.slug, variant.name);
  return key in variantValues ? variantValues[key] : variant.props.modelValue;
}

const activeSection = ref("");
const bodyRoot = ref<HTMLElement | null>(null);
let sectionObserver: IntersectionObserver | null = null;

function scrollTo(id: string) {
  document
    .getElementById(`section-${id}`)
    ?.scrollIntoView({ behavior: "smooth" });
}

/* 点导航：立即把目标分类置为当前（高亮跟上），再平滑滚过去；滚动观察器随后确认。 */
function goTo(id: string) {
  activeSection.value = id;
  scrollTo(id);
}

onMounted(async () => {
  await nextTick();
  if (!bodyRoot.value) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting)
          activeSection.value = entry.target.id.replace("section-", "");
      }
    },
    { rootMargin: "-30% 0px -60% 0px" },
  );
  bodyRoot.value
    .querySelectorAll('[id^="section-"]')
    .forEach((el) => observer.observe(el));
  sectionObserver = observer;
});
onBeforeUnmount(() => sectionObserver?.disconnect());
</script>

<template>
  <div class="kima-lab">
    <header class="kima-lab__top">
      <div class="kima-lab__brand">
        <span class="kima-lab__title">KIMA</span>
        <span class="kima-lab__badge">LAB</span>
        <span class="kima-lab__hint">全部组件平铺，随便点</span>
      </div>
      <KimaHint
        trigger="click"
        radius="18"
        padding="6"
        background="var(--kima-surface-container-low)"
      >
        <KimaButton variant="text">
          <template #icon><KimaIcon icon="hugeicons:more" :size="20" /></template>
          母体值
        </KimaButton>
        <template #content>
          <GlobalControls :mode="themeMode" @set-mode="setMode" />
        </template>
      </KimaHint>
    </header>

    <div class="kima-lab__layout">
      <nav class="kima-lab__nav" aria-label="组件分类">
        <KimaChoice
          v-for="section in groups"
          :key="section.id"
          variant="tabs"
          direction="vertical"
          width="fill"
          :model-value="section.id === activeSection"
          @click="goTo(section.id)"
        >
          <template #icon><KimaIcon :icon="section.icon" :size="24" /></template>
          {{ section.label }}
        </KimaChoice>
      </nav>

      <main class="kima-lab__body" ref="bodyRoot">
        <p v-if="!catalog.length" class="kima-lab__empty">
          还没有组件。把 .ce.vue 放进 src/components/&lt;分类文件夹&gt;/
          就会出现在这里。
        </p>

        <section
          v-for="section in groups"
          :id="`section-${section.id}`"
          :key="section.id"
          class="kima-lab__section"
        >
          <h2 class="kima-lab__section-title">
            {{ section.label }} <span>{{ section.en }}</span>
          </h2>

          <article
            v-for="item in section.items"
            :key="item.slug"
            class="kima-gallery__demo"
          >
            <header>
              <h3 class="kima-lab__card-title">{{ item.name }}</h3>
              <small class="kima-lab__card-meta"
                ><code>&lt;{{ item.tag }}&gt;</code></small
              >
            </header>

            <div class="kima-lab__stage">
              <div v-if="item.variants.length" class="kima-lab__variants">
                <figure
                  v-for="variant in item.variants"
                  :key="variant.name"
                  class="kima-lab__variant"
                >
                  <figcaption>{{ variant.name }}</figcaption>
                  <div class="kima-lab__variant-stage">
                    <component
                      :is="item.component"
                      v-bind="variant.props"
                      :model-value="variantModel(item, variant)"
                      @update:model-value="variantValues[variantKey(item.slug, variant.name)] = $event"
                    >
                      <template
                        v-for="(text, slotName) in variant.slots"
                        :key="slotName"
                        #[slotName]
                        >{{ text }}</template
                      >
                    </component>
                  </div>
                </figure>
              </div>
              <component :is="item.demo" v-else-if="item.demo" />
              <em v-else
                >未提供示例（新增 src/demos/{{ item.slug }}.vue 自动显示）</em
              >
            </div>

            <details
              v-if="item.attributes.length || item.events.length"
              class="kima-lab__api"
            >
              <summary>属性与事件</summary>
              <table v-if="item.attributes.length">
                <thead>
                  <tr>
                    <th>属性</th>
                    <th>类型</th>
                    <th>默认</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="attr in item.attributes" :key="attr.name">
                    <td>
                      <code>{{ attr.name }}</code>
                    </td>
                    <td>
                      <code>{{ attr.type }}</code>
                    </td>
                    <td>
                      <code>{{ attr.default }}</code>
                    </td>
                  </tr>
                </tbody>
              </table>
              <p v-if="item.events.length" class="kima-lab__events">
                事件：<code v-for="event in item.events" :key="event">{{
                  event
                }}</code>
              </p>
            </details>
          </article>
        </section>
      </main>
    </div>
  </div>
</template>

<style scoped lang="scss">
.kima-lab {
  min-height: 100vh;
  color: var(--kima-on-surface);
  background: var(--kima-surface);
}

.kima-lab__top {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 24px;
  background: color-mix(in srgb, var(--kima-surface) 88%, transparent);
}

.kima-lab__brand {
  display: flex;
  align-items: center;
  gap: 8px;
}

.kima-lab__title {
  font-size: 20px;
  font-weight: 700;
}

.kima-lab__badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--kima-primary);
  color: var(--kima-on-primary);
  font-size: 12px;
  font-weight: 700;
}

.kima-lab__hint {
  color: var(--kima-on-surface-variant);
  font-size: 13px;
}

.kima-lab__layout {
  display: grid;
  /* 侧栏格子 auto：跟着内容（最宽的分类药丸）自己撑，不写死宽度；主体吃剩余。 */
  grid-template-columns: auto minmax(0, 1fr);
  /* 全宽贴边：窄条侧边栏贴左缘、主体吃满剩余宽度，不再居中限宽。
   * 侧栏宽 = 最宽分类药丸的内容宽（auto 格子），不写死。 */
}

.kima-lab__nav {
  position: sticky;
  top: 64px;
  align-self: start;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  /* 整条-sidebar：surfaceContainer 底色垫满全高、贴左缘，铺满分类项（同色无缝），多则竖滑。
   * 宽度不写死：跟着 auto 格子拉伸（格子 = 最宽药丸的内容宽），不会比格子宽压到主体上。 */
  height: calc(100dvh - 64px);
  padding: 12px 8px;
  background: var(--kima-surface-container);
  overflow-y: auto;
}

.kima-lab__body {
  min-width: 0;
  /* 吃满剩余宽度、自适应（不再限宽）；内边距给内容留呼吸。 */
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px 32px 64px;
}

.kima-lab__empty {
  color: var(--kima-on-surface-variant);
}

.kima-lab__section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.kima-lab__section-title {
  margin: 16px 0 0;
  font-size: 20px;
  font-weight: 650;
  text-wrap: balance;
}

.kima-lab__section:first-child .kima-lab__section-title {
  margin-top: 0;
}

.kima-lab__section-title span {
  color: var(--kima-on-surface-variant);
  font-size: 13px;
  font-weight: 500;
}

.kima-gallery__demo {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
  width: 100%;
  min-width: 0;
  padding: 16px;
  border-radius: 18px;
  color: var(--kima-on-surface);
  background: var(--kima-surface-container-low);
  text-align: start;
}

.kima-gallery__demo > header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kima-lab__card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 650;
}

.kima-lab__card-meta {
  color: var(--kima-on-surface-variant);
  font-size: 12px;
}

.kima-lab__card-meta code {
  background: var(--kima-surface-container-highest);
  padding: 1px 6px;
  border-radius: 6px;
}

.kima-lab__stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 48px;
  padding: 16px;
  border-radius: 12px;
  background: var(--kima-surface-container);
}

.kima-lab__stage em {
  color: var(--kima-on-surface-variant);
  font-size: 13px;
}

.kima-lab__variants {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px 20px;
  width: 100%;
}

.kima-lab__variant {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  margin: 0;
}

.kima-lab__variant figcaption {
  color: var(--kima-on-surface-variant);
  font-size: 12px;
}

.kima-lab__variant-stage {
  /* 展示栏也是表面：效果层组件（涟漪）放进来要有定位父级。 */
  position: relative;
  display: flex;
  flex-direction: column;
  /* 按钮这类内容宽组件不被拉伸，输入框自带 width:100% 不受影响。 */
  align-items: flex-start;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.kima-lab__api summary {
  cursor: pointer;
  font-size: 13px;
  color: var(--kima-on-surface-variant);
}

.kima-lab__api table {
  border-collapse: collapse;
  margin-top: 8px;
  font-size: 13px;
}

.kima-lab__api th,
.kima-lab__api td {
  border: 1px solid var(--kima-outline-variant);
  padding: 4px 8px;
  text-align: left;
}

.kima-lab__events {
  margin: 8px 0 0;
  font-size: 13px;
}

.kima-lab__events code {
  margin-right: 6px;
}

@media (max-width: 999px) {
  .kima-lab__top {
    padding-inline: 16px;
  }
}

@media (max-width: 759px) {
  .kima-lab__top {
    padding-inline: 8px;
  }

  .kima-lab__body {
    padding: 16px 12px 48px;
  }
}

@media (max-width: 360px) {
  .kima-lab__hint {
    display: none;
  }
}
</style>
