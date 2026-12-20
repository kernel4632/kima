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
  /** 描边类图标的线宽：不传走全局 --kima-icon-stroke（缺省 2）；传数覆盖单个图标；传 0 用图标自己的线宽。 */
  strokeWidth?: number;
}>(), {
  icon: "",
  size: 20,
});

const box = computed(() => `${props.size}px`);
/* 不传就不内联变量：宿主在 :root 或祖先设 --kima-icon-stroke 能级联进来（#29）。 */
const strokeStyle = computed(() =>
  props.strokeWidth === undefined ? {} : { '--kima-icon-stroke': props.strokeWidth },
);
</script>

<template>
  <span
    class="kima-icon"
    :class="{ 'kima-icon--own-stroke': strokeWidth === 0 }"
    :style="{ width: box, height: box, ...strokeStyle }"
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

  /* svg 是 Icon 组件的根（继承本 scope id），scoped 直接够到，不用 :deep；
   * stroke-width 的路径在 Icon 子树里层，才要 :deep。 */
  svg {
    animation: kima-icon-in var(--kima-duration-fast) var(--kima-ease-standard);
  }

  /* 线宽统一走变量：缺省 2（KIMA 档），宿主设全局 --kima-icon-stroke 级联生效；
   * 组件传了 strokeWidth 时内联变量压过级联。 */
  :deep([stroke-width]) {
    stroke-width: var(--kima-icon-stroke, 2);
  }

  /* 传 0：回退图标自己的线宽（revert 回 svg 属性）。 */
  &--own-stroke :deep([stroke-width]) {
    stroke-width: revert;
  }

  @media (prefers-reduced-motion: reduce) {
    svg {
      animation: none;
    }
  }
}

@keyframes kima-icon-in {
  from { opacity: 0; }
}
</style>
