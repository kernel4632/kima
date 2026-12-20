<!-- menu 展示位：触发件（文字变体图标按钮，三点）+ 锚定弹层面板——
     分组标题 + radio 条目行（方向键漫游、选中行垫胶囊、选中即收面板）+ 分隔线 +
     多选 checkbox 条目（保持展开）+ 破坏性红字行。 -->
<script setup lang="ts">
import { ref } from "vue";
import KimaMenu from "../components/menu.ce.vue";
import KimaChoice from "../components/choice.ce.vue";
import KimaButton from "../components/button.ce.vue";

const open = ref(false);
const modelA = ref(true);
const modelB = ref(false);
const keepHistory = ref(true);
const deleteRow = ref(false);
</script>

<template>
  <div class="menu-demo">
    <KimaMenu v-model:open="open" label="更多操作">
      <div class="menu-demo__group">模型</div>
      <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-menu" icon="hugeicons:chart" v-model="modelA">模型 A</KimaChoice>
      <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-menu" icon="hugeicons:chart" v-model="modelB">模型 B</KimaChoice>
      <div class="menu-demo__divider" />
      <div class="menu-demo__group">操作</div>
      <KimaChoice variant="tabs" direction="vertical" type="checkbox" icon="hugeicons:archive-01" v-model="keepHistory">保留历史</KimaChoice>
      <KimaChoice variant="tabs" direction="vertical" type="checkbox" icon="hugeicons:multiplication-sign" class="menu-demo__danger" v-model="deleteRow">删除服务</KimaChoice>
      <div class="menu-demo__divider" />
      <div class="menu-demo__group">动作</div>
      <KimaButton variant="text" class="menu-demo__action">重复</KimaButton>
      <KimaButton variant="text" class="menu-demo__action">移动</KimaButton>
    </KimaMenu>
  </div>
</template>

<style scoped lang="scss">
.menu-demo {
  display: flex;
}

/* 分组标题行：小字加重，与条目行拉开层级。 */
.menu-demo__group {
  padding: 6px 12px 2px;
  font-size: 12px;
  font-weight: 600;
  color: var(--kima-on-surface-variant);
}

.menu-demo__divider {
  height: 1px;
  margin: 6px 8px;
  background: color-mix(in srgb, var(--kima-on-surface) 12%, transparent);
}

/* 破坏性行：红字语义，与 button 的 danger 同源。 */
.menu-demo__danger {
  color: var(--kima-error);
}

/* 动作行：按钮条目独占一行，文字左对齐跟菜单行观感一致。 */
.menu-demo__action {
  width: 100%;
  justify-content: flex-start;
}
</style>
