<!-- 图标：渲染任意 Hugeicons 图标对象，统一线宽 2。用别的图标库时直接用对应组件的图标插槽。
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
import { HugeiconsIcon } from "@hugeicons/vue";

defineProps({
  icon: { type: Array, default: null },
  size: { type: [Number, String], default: 20 },
  strokeWidth: { type: Number, default: 2 },
  color: { type: String, default: "currentColor" },
});
</script>

<template>
  <HugeiconsIcon
    v-if="Array.isArray(icon)"
    class="kima-icon"
    :icon="icon"
    :size="size"
    :color="color"
    :stroke-width="strokeWidth"
    aria-hidden="true"
  />
</template>

<style scoped>
.kima-icon {
  display: inline-block;
  flex: 0 0 auto;
  vertical-align: middle;
  line-height: 1;
}
</style>
