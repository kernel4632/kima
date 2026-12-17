<!-- 图标：基于 Hugeicons，统一线宽 2；传入图标对象或内置名称即可。
效果：
{
  "搜索": { "name": "search" },
  "邮箱": { "name": "mail" },
  "锁定": { "name": "lock" },
  "用户": { "name": "user" },
  "链接": { "name": "link" },
  "电话": { "name": "phone" },
  "日历": { "name": "calendar" },
  "关闭": { "name": "close" }
}
-->
<script setup>
import { computed } from "vue";
import { HugeiconsIcon } from "@hugeicons/vue";
import {
  Calendar03Icon,
  CallIcon,
  Link01Icon,
  LockIcon,
  Mail01Icon,
  MultiplicationSignIcon,
  Search01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";

const ICONS = {
  search: Search01Icon,
  mail: Mail01Icon,
  lock: LockIcon,
  user: UserIcon,
  link: Link01Icon,
  phone: CallIcon,
  calendar: Calendar03Icon,
  close: MultiplicationSignIcon,
};

const props = defineProps({
  name: { type: String, default: "" },
  icon: { type: Array, default: null },
  size: { type: [Number, String], default: 20 },
  strokeWidth: { type: Number, default: 2 },
  color: { type: String, default: "currentColor" },
});

const iconData = computed(() => (Array.isArray(props.icon) ? props.icon : ICONS[props.name] || null));
</script>

<template>
  <HugeiconsIcon
    v-if="iconData"
    class="kima-icon"
    :icon="iconData"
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
