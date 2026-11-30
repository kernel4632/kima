<!-- Box 盒子容器：M3E 官方复刻（m3e-canvas box 原语）。
     官方几何（KIND_SPEC.box）：默认 412×220、圆角 28；尺寸由宿主/内容定（容器纪律：禁固定宽高）；
     默认 surfaceContainerHigh 填充，可选透明。
     调用示例：<kima-box radius="20" fill>内容</kima-box> -->
<script setup>
import { computed } from "vue";

const props = defineProps({
  // 圆角档（px 数值或 CSS 值；官方默认 28）。
  radius: {
    type: String,
    default: "28",
  },
  // 是否实底填充（官方 surfaceContainerHigh）；false 时用半透明层。
  fill: Boolean,
});

const boxRadius = computed(() => `var(--kima-radius-xl, ${props.radius}px)`);
</script>

<template>
  <div class="kima-box" :class="{ 'kima-box--fill': fill }" :style="{ borderRadius: boxRadius }">
    <slot />
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-box {
  @include kima-block-host;
  display: block;
  box-sizing: border-box;
  padding: var(--kima-space-4);
  color: var(--kima-color-on-surface);
  /* 页面内组件：默认半透明叠层（kima-layer），不给自己上实色底。 */
  @include kima-layer(1);
}

.kima-box--fill {
  background: var(--kima-color-surface-container-high);
}
</style>
