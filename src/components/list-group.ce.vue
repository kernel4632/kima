<!-- 列表组：标签式包装；组头 + 连排卡。
     属性 doc：title 组头文字（主色小标，不传不渲染）。
     默认槽装若干 list 行；group 固定样式：项间距 2、外圆角 20、overflow 裁孩子（RikkaHub CardGroup）。 -->
<script setup lang="ts">
withDefaults(defineProps<{
  title?: string;
}>(), {
  title: undefined,
});
</script>

<template>
  <div class="kima-list-group">
    <div v-if="title" class="kima-list-group__title">{{ title }}</div>
    <div class="kima-list-group__card">
      <slot></slot>
    </div>
  </div>
</template>

<style scoped>
.kima-list-group {
  display: flex;
  flex-direction: column;
}

/* 组头：RikkaHub titleSmallEmphasized 主色，上下 8 左 4。 */
.kima-list-group__title {
  padding: 8px 4px;
  color: var(--kima-primary);
  font-size: 14px;
  font-weight: 500;
}

/* 连排卡：项间距 2、外圆角 20、裁掉孩子超出圆角的部分。 */
.kima-list-group__card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  border-radius: 20px;
  overflow: hidden;
}
</style>