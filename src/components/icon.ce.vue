<!-- 图标：基于 Iconify，200 多个图标库按名字懒加载，用到哪个才请求哪个。
     请求到的图标 JSON 落 localStorage（kima-icon:库:名），之后直接喂进 Iconify 内存、不再发请求。
名字写成「图标库:图标名」，如 hugeicons:search-01、mdi:home、lucide:lock；描边类图标线宽统一为 2。
     属性 doc：icon 图标名 / size 图标边长 / strokeWidth 线宽（不传走全局 --kima-icon-stroke 缺省 2；传 0 用图标自己的）。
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
import { computed, ref, watch } from "vue";
import { Icon, addCollection } from "@iconify/vue";

/* ---- props 与默认值（逐属性 doc 见头注释） ---- */
const props = withDefaults(defineProps<{
  icon?: string;
  size?: number;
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

/* ---- 图标 JSON 落 localStorage：第一次请求完存本地，之后直接 addCollection 喂进
 * Iconify 内存，Icon 组件发现已有就不再发请求。坏缓存/配额满都忽略走网络。 ---- */
const ICON_API = "https://api.iconify.design";
const LS_KEY_PREFIX = "kima-icon:";
const ready = ref(false);

async function ensureIcon(name: string) {
  ready.value = false;
  if (!name) return;
  const [prefix, icon] = name.split(":");
  if (!prefix || !icon) return;
  const key = LS_KEY_PREFIX + prefix + ":" + icon;
  try {
    const cached = localStorage.getItem(key);
    if (cached) {
      addCollection(JSON.parse(cached));
      ready.value = true;
      return;
    }
  } catch {
    /* 坏缓存忽略，走网络 */
  }
  try {
    const res = await fetch(`${ICON_API}/${prefix}.json?icons=${icon}`);
    if (!res.ok) return;
    const text = await res.text();
    try {
      localStorage.setItem(key, text);
    } catch {
      /* 配额满忽略 */
    }
    addCollection(JSON.parse(text));
  } catch {
    /* 网络失败：ready 保持 false，Icon 不渲染，下次换图标再试 */
  }
  ready.value = true;
}

watch(() => props.icon, ensureIcon, { immediate: true });
</script>

<template>
  <span
    class="kima-icon"
    :class="{ 'kima-icon--own-stroke': strokeWidth === 0 }"
    :style="{ width: box, height: box, ...strokeStyle }"
    aria-hidden="true"
  >
    <Icon v-if="icon && ready" :icon="icon" :width="box" :height="box" />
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
