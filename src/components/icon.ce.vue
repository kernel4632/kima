<!-- 图标：渲染 Hugeicons 图标，统一线宽 2。
icon 可传图标对象，也可传图标名（如 "Search01Icon"）；传名字时按需懒加载，用到哪个才下载哪个。
加载期间先占好图标大小的位置，加载完淡入，页面不跳动。用别的图标库时直接用对应组件的图标插槽。
效果：
{
  "搜索": { "icon": "Search01Icon" },
  "邮箱": { "icon": "Mail01Icon" },
  "密码": { "icon": "LockPasswordIcon" },
  "用户": { "icon": "UserIcon" },
  "关闭": { "icon": "MultiplicationSignIcon" },
  "加大加粗": { "icon": "FavouriteIcon", "size": 28, "strokeWidth": 2.5 }
}
-->
<script setup>
import { computed, shallowRef, watch } from "vue";
import { HugeiconsIcon } from "@hugeicons/vue";

const props = defineProps({
  icon: { type: [Array, String], default: null },
  size: { type: [Number, String], default: 20 },
  strokeWidth: { type: Number, default: 2 },
  color: { type: String, default: "currentColor" },
});

const data = shallowRef(null);
watch(() => props.icon, async (icon) => {
  if (typeof icon !== "string" || !icon) {
    data.value = Array.isArray(icon) ? icon : null;
    return;
  }
  data.value = null;
  // 加载器只在传名字时才下载：只传图标对象的宿主不承担六千个图标的对照表。
  const { loadIcon } = await import("@hugeicons/core-free-icons/loader");
  const loaded = await loadIcon(icon).catch(() => null);
  if (props.icon === icon) data.value = loaded;
}, { immediate: true });

const box = computed(() => `${Number.parseFloat(props.size) || 20}px`);
</script>

<template>
  <span class="kima-icon" :style="{ width: box, height: box }" aria-hidden="true">
    <HugeiconsIcon
      v-if="data"
      class="kima-icon__svg"
      :icon="data"
      :size="size"
      :color="color"
      :stroke-width="strokeWidth"
    />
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

.kima-icon__svg {
  animation: kima-icon-in var(--kima-duration-fast) var(--kima-ease-standard);
}

@keyframes kima-icon-in {
  from { opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .kima-icon__svg {
    animation: none;
  }
}
</style>
