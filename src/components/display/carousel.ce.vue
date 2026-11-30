<!-- Carousel 轮播：M3E 官方复刻。
     官方几何（CarouselGeometry + m3e-canvas cardWidths）：
     multi-browse：大卡 56% / 中卡 30% / 小卡 14%，随容器宽取值；
     卡间 8px（CARD_GAP）；吸附点每卡一张（stride = 大卡宽 + gap）；
     高度档 140/180/260（CAROUSEL_HEIGHTS）；圆角 16。
     调用示例：<kima-carousel v-model="index" :items="items" /> -->
<script setup>
import { computed, ref } from "vue";

const props = defineProps({
  items: {
    type: Array,
    default: () => [],
  },
  // M3E CAROUSEL_HEIGHTS: s 140 / m 180 / l 260。
  height: {
    type: [String, Number],
    default: 180,
  },
  // M3E CarouselLayout: multiBrowse | uncontained | hero | fullScreen。
  layout: {
    type: String,
    default: "multiBrowse",
  },
});
const index = defineModel({ type: Number, default: 0 });

const track = ref(null);
const heightValue = computed(() => ({ 140: "140px", 180: "180px", 260: "260px" }[props.height] || "180px"));

/* 官方 cardWidths：大 56% / 中 30% / 小 14%（按容器宽取整）。
 * CSS 按内容宽派生（容器纪律：不定死 px 端点）。 */
const cardClasses = computed(() => {
  const layouts = ["multiBrowse", "uncontained", "hero", "fullScreen"];
  return layouts.includes(props.layout) ? props.layout : "multiBrowse";
});

function scrollByCard(direction) {
  const next = Math.max(0, Math.min(props.items.length - 1, index.value + direction));
  index.value = next;
  track.value?.children[next]?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
}
</script>

<template>
  <div class="kima-carousel" :class="`kima-carousel--${cardClasses}`" :style="{ '--kima-carousel-h': heightValue }">
    <div ref="track" class="kima-carousel__track" role="list">
      <div
        v-for="(item, i) in items"
        :key="item.value"
        class="kima-carousel__card"
        :class="{ 'kima-carousel__card--active': i === index }"
        role="listitem"
        :aria-label="item.label"
        @click="index = i"
      >
        <slot :item="item" :index="i">
          <span class="kima-carousel__label">{{ item.label }}</span>
        </slot>
      </div>
    </div>
    <div class="kima-carousel__nav">
      <button type="button" class="kima-carousel__arrow" aria-label="上一张" :disabled="index === 0" @click="scrollByCard(-1)">‹</button>
      <button type="button" class="kima-carousel__arrow" aria-label="下一张" :disabled="index === items.length - 1" @click="scrollByCard(1)">›</button>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-carousel {
  @include kima-block-host;
  height: var(--kima-carousel-h);
}

/* 官方：横向滚动，卡间 8px。 */
.kima-carousel__track {
  display: flex;
  gap: var(--kima-space-2);
  height: 100%;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.kima-carousel__card {
  flex: none;
  display: flex;
  align-items: flex-end;
  box-sizing: border-box;
  height: 100%;
  padding: var(--kima-space-4);
  border-radius: var(--kima-radius-panel);
  color: var(--kima-color-on-surface);
  scroll-snap-align: start;
  cursor: pointer;
  @include kima-layer(2);
  transition: background-color var(--kima-duration-effects) var(--kima-curve-standard);
}

/* 官方 multi-browse 卡宽：56% / 30% / 14%。 */
.kima-carousel--multiBrowse .kima-carousel__card {
  width: 56%;

  &:nth-child(2) { width: 30%; }
  &:nth-child(n + 3) { width: 14%; }
}

.kima-carousel--uncontained .kima-carousel__card {
  width: 40%;
}

.kima-carousel--hero .kima-carousel__card {
  width: 14%;

  &:first-child { width: 72%; }
}

.kima-carousel--fullScreen .kima-carousel__card {
  width: 86%;
}

.kima-carousel__card--active {
  background: var(--kima-color-accent-secondary);
  color: var(--kima-color-on-accent-secondary);
}

.kima-carousel__label {
  font-size: var(--kima-font-size-label-large);
  font-weight: var(--kima-font-weight-medium);
}

.kima-carousel__nav {
  display: flex;
  gap: var(--kima-space-2);
  margin-top: var(--kima-space-2);
}

.kima-carousel__arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: var(--kima-radius-full);
  background: transparent;
  color: var(--kima-color-on-surface);
  font-size: var(--kima-font-size-display);
  cursor: pointer;
  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-disabled;
}
</style>
