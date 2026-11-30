<!-- Image 图片：M3E 官方复刻。
     官方几何（m3e-canvas KIND_SPEC.image + M3E image）：默认 200×200、圆角 20；
     失败给占位底；尺寸由宿主定（容器纪律）。
     调用示例：<kima-image src="https://…" alt="描述" /> -->
<script setup>
import { computed, ref, watch } from "vue";
import { Image01Icon } from "@hugeicons/core-free-icons";
import KimaIcon from "../core/icon.ce.vue";
import { useNormalizedRadius } from "../../utils/radius.js";

const props = defineProps({
  src: {
    type: String,
    default: "",
  },
  alt: {
    type: String,
    default: "",
  },
  // 预设边长（图标墙小图档）；不给则占满可用宽度（容器纪律）。
  size: {
    type: [String, Number],
    default: "",
  },
  // 感知圆角：作用在图片框上；不传时保持 18px 原值。
  radius: {
    type: [String, Number],
    default: null,
  },
});
const failed = ref(false);
const root = ref(null);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(root, () => props.radius);
watch(() => props.src, () => { failed.value = false; });
function error() {
  failed.value = true;
}
const boxSize = computed(() => (props.size ? `${props.size}px` : "100%"));
</script>

<template>
  <figure ref="root" v-bind="radiusAttrs" :style="[radiusStyle, { width: boxSize }]" class="kima-image">
    <img v-if="src && !failed" class="kima-image__img" :src="src" :alt="alt" @error="error" />
    <div v-else class="kima-image__placeholder" role="img" :aria-label="alt || '图片占位'">
      <kima-icon :icon="Image01Icon" :size="32" />
    </div>
  </figure>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-image {
  @include kima-block-host;
  margin: 0;
  /* 圆角归一到图片框；不传 radius 时就是这一档。 */
  @include kima-radius(var(--kima-radius-card));
  overflow: hidden;
}

.kima-image__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* 官方占位态：图标 + 层底。 */
.kima-image__placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1 / 1;
  color: var(--kima-color-on-surface-variant);
  @include kima-layer(2);
}
</style>
