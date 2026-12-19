<!-- 图标：基于 Iconify，200 多个图标库按名字懒加载，用到哪个才请求哪个。
名字写成「图标库:图标名」，如 hugeicons:search-01、mdi:home、lucide:lock；描边类图标线宽统一为 2。
效果：
{
  "搜索": { "icon": "hugeicons:search-01" },
  "邮箱": { "icon": "hugeicons:mail-01" },
  "密码": { "icon": "hugeicons:lock-password" },
  "用户": { "icon": "hugeicons:user" },
  "关闭": { "icon": "hugeicons:multiplication-sign" },
  "其他图标库": { "icon": "mdi:home" },
  "加大": { "icon": "hugeicons:favourite", "size": 28 }
}
-->
<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";

const props = withDefaults(defineProps<{
  /** 图标名：「图标库:图标名」，如 hugeicons:search-01。 */
  icon?: string;
  /** 图标边长（像素）。 */
  size?: number;
  /** 描边类图标的线宽；不传就用图标自己的默认值（hugeicons 为 1.5）。 */
  strokeWidth?: number;
}>(), {
  icon: "",
  size: 20,
  strokeWidth: 0,
});

const box = computed(() => `${props.size}px`);
</script>

<template>
  <span
    class="kima-icon"
    :class="{ 'kima-icon--stroke': strokeWidth > 0 }"
    :style="{ width: box, height: box, '--kima-icon-stroke': strokeWidth }"
    aria-hidden="true"
  >
    <Icon v-if="icon" :icon="icon" :width="box" :height="box" />
  </span>
</template>

<style scoped>
.kima-icon {
  display: inline-grid;
  place-items: center;
  flex: 0 0 auto;
  vertical-align: middle;
  line-height: 0;
}

.kima-icon :deep(svg) {
  animation: kima-icon-in var(--kima-duration-fast) var(--kima-ease-standard);
}

/* 传了 strokeWidth 才覆盖图标自己的线宽。 */
.kima-icon--stroke :deep([stroke-width]) {
  stroke-width: var(--kima-icon-stroke);
}

@keyframes kima-icon-in {
  from { opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .kima-icon :deep(svg) {
    animation: none;
  }
}
</style>
