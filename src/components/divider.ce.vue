<!-- divider：分隔线——面板/列表/设置组内的一段细线，色取 outline-variant。
     无属性：就是一根线，宽度跟父容器、间距由父容器排（popover 面板、list 卡片都靠 gap）。
     调用示例：<kima-divider></kima-divider> -->
<script setup lang="ts">
defineOptions({ inheritAttrs: false });
</script>

<template>
  <div class="kima-divider" role="separator" v-bind="$attrs" />
</template>

<style scoped lang="scss">
.kima-divider {
  box-sizing: border-box;
  width: 100%;
  height: 1px;
  background: var(--kima-outline-variant);
}
</style>
